/* SERVICE 2.0 — relais de notifications (Cloudflare Worker), PRÉPARÉ, NON DÉPLOYÉ.
   Rôle unique : faire sonner un téléphone (« SERVICE 2.0 : réponse à ta demande »). Il ne lit jamais les données du service.
   - POST /sub   {id, sub}       : un téléphone s'abonne (indicatif + adresse de notification du navigateur)
   - POST /unsub {id, endpoint}  : il se désabonne
   - POST /ping  {to:[ids], kind}: une appli demande de prévenir des indicatifs ; le texte est choisi ICI parmi une liste fixe
   Chaque appel porte « Authorization: Relay <clé du relais> » : une clé propre au relais, générée par l'administrateur dans
   SERVICE 2.0 et rangée chiffrée dans les données partagées. Le relais ne voit jamais le jeton GitHub ni le code maître.
   Rien n'est enregistré à part indicatif → abonnements.
   Le contenu des notifications est chiffré de bout en bout (RFC 8291) : Apple / Google ne le lisent pas.
   Secrets (jamais dans le dépôt) : RELAY_KEY (clé du relais), VAPID_PUBLIC, VAPID_PRIVATE (vapid.mjs), VAPID_SUBJECT (mailto:…).
   Stockage : un espace KV nommé SUBS. */
const ORIGINS = ['https://raz0rlegend.github.io'];
const TEXTS = {
  req: ['SERVICE 2.0', 'Réponse à ta demande'],
  ech: ['SERVICE 2.0', 'Un collègue te propose un échange'],
  new: ['SERVICE 2.0', 'Nouvelle demande à traiter'],
  pub: ['SERVICE 2.0', 'Nouveau planning publié'],
  camp: ['SERVICE 2.0', 'Déclaration de campagne à valider'],
  test: ['SERVICE 2.0', 'Les notifications fonctionnent sur ce téléphone'],
};
const ID_RE = /^[A-Z]{1,4}\d{1,3}$/;

const enc = new TextEncoder();
const b64u = buf => { let s = ''; for (const c of new Uint8Array(buf)) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const cat = (...a) => { const n = a.reduce((t, x) => t + x.length, 0), o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
async function hkdf(salt, ikm, info, len){
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF', hash:'SHA-256', salt, info}, k, len * 8));
}
/* Chiffrement aes128gcm d'un message pour un abonnement (RFC 8291 + RFC 8188) */
export async function encryptPush(sub, text){
  const uaPub = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const as = await crypto.subtle.generateKey({name:'ECDH', namedCurve:'P-256'}, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPub, {name:'ECDH', namedCurve:'P-256'}, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH', public:uaKey}, as.privateKey, 256));
  const ikm = await hkdf(auth, shared, cat(enc.encode('WebPush: info\0'), uaPub, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM', iv:nonce}, key, cat(enc.encode(text), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]);   // 4096
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}
/* En-tête VAPID (JWT ES256) */
export async function vapidAuth(endpoint, env){
  const aud = new URL(endpoint).origin, exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const head = b64u(enc.encode(JSON.stringify({typ:'JWT', alg:'ES256'}))), body = b64u(enc.encode(JSON.stringify({aud, exp, sub:env.VAPID_SUBJECT})));
  const pub = unb64u(env.VAPID_PUBLIC);
  const jwk = {kty:'EC', crv:'P-256', d:env.VAPID_PRIVATE, x:b64u(pub.slice(1, 33)), y:b64u(pub.slice(33, 65))};
  const k = await crypto.subtle.importKey('jwk', jwk, {name:'ECDSA', namedCurve:'P-256'}, false, ['sign']);
  const sig = await crypto.subtle.sign({name:'ECDSA', hash:'SHA-256'}, k, enc.encode(head + '.' + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${env.VAPID_PUBLIC}`;
}
async function send(sub, kind, env){
  const [title, body] = TEXTS[kind];
  const payload = await encryptPush(sub, JSON.stringify({title, body, kind}));
  return fetch(sub.endpoint, {method:'POST', headers:{'Content-Encoding':'aes128gcm', 'Content-Type':'application/octet-stream', TTL:'86400', Urgency:'normal', Authorization: await vapidAuth(sub.endpoint, env)}, body:payload});
}
/* Clé du relais : comparaison à durée constante */
async function allowed(req, env){
  const m = /^Relay (\S{32,128})$/.exec(req.headers.get('Authorization') || ''); if (!m || !env.RELAY_KEY) return false;
  const [x, y] = await Promise.all([m[1], env.RELAY_KEY].map(v => crypto.subtle.digest('SHA-256', enc.encode(v))));
  const a = new Uint8Array(x), b = new Uint8Array(y); let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0;
}
const subKey = async (id, endpoint) => `sub:${id}:${b64u(await crypto.subtle.digest('SHA-256', enc.encode(endpoint))).slice(0, 16)}`;
export default {
  async fetch(req, env){
    const origin = req.headers.get('Origin') || '', cors = {'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], 'Access-Control-Allow-Headers':'Authorization, Content-Type', 'Access-Control-Allow-Methods':'POST, OPTIONS', 'Vary':'Origin'};
    const out = (o, s = 200) => new Response(JSON.stringify(o), {status:s, headers:{...cors, 'Content-Type':'application/json'}});
    if (req.method === 'OPTIONS') return new Response(null, {headers:cors});
    if (req.method !== 'POST') return out({error:'method'}, 405);
    if (!ORIGINS.includes(origin)) return out({error:'origin'}, 403);
    if (!await allowed(req, env)) return out({error:'key'}, 401);
    let b; try { b = await req.json(); } catch { return out({error:'json'}, 400); }
    const path = new URL(req.url).pathname;
    if (path === '/sub') {
      const id = String(b.id || '').toUpperCase(), s = b.sub;
      if (!ID_RE.test(id) || !s || !/^https:\/\//.test(s.endpoint || '') || !s.keys?.p256dh || !s.keys?.auth) return out({error:'sub'}, 400);
      await env.SUBS.put(await subKey(id, s.endpoint), JSON.stringify({endpoint:s.endpoint, keys:{p256dh:s.keys.p256dh, auth:s.keys.auth}}), {expirationTtl: 3600 * 24 * 120});
      return out({ok:true});
    }
    if (path === '/unsub') {
      const id = String(b.id || '').toUpperCase(); if (!ID_RE.test(id) || !b.endpoint) return out({error:'unsub'}, 400);
      await env.SUBS.delete(await subKey(id, b.endpoint)); return out({ok:true});
    }
    if (path === '/ping') {
      const kind = String(b.kind || ''), to = [...new Set((Array.isArray(b.to) ? b.to : []).map(x => String(x).toUpperCase()).filter(x => ID_RE.test(x)))].slice(0, 120);
      if (!TEXTS[kind] || !to.length) return out({error:'ping'}, 400);
      let sent = 0;
      for (const id of to) {
        const list = await env.SUBS.list({prefix:`sub:${id}:`});
        for (const k of list.keys) {
          const s = await env.SUBS.get(k.name, 'json'); if (!s) continue;
          const r = await send(s, kind, env).catch(() => null);
          if (r && (r.status === 404 || r.status === 410)) await env.SUBS.delete(k.name);   // abonnement périmé
          else if (r && r.ok) sent++;
        }
      }
      return out({ok:true, sent});
    }
    return out({error:'path'}, 404);
  }
};
