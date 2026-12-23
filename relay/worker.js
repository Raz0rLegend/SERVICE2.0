/* SERVICE 2.0 / CIF 2.0 — relais de notifications (Cloudflare Worker).
   Rôle unique : faire sonner un téléphone (« Réponse à ta demande », « Mission du jour dans 15 minutes »…).
   Il ne lit jamais les données du service et ne voit ni le jeton GitHub ni le code maître.
   - POST /sub    {id, app, sub}            : un téléphone s'abonne (indicatif, appli « svc » ou « cif », adresse de notification)
   - POST /unsub  {id, app, endpoint}       : il se désabonne
   - POST /ping   {to:[ids], kind, who}     : prévenir des indicatifs maintenant ; le texte et l'appli visée sont fixés ICI (who : indicatif cité, codes faux)
   - POST /later  {ref, at, to:[ids], kind} : prévenir plus tard (rappel de mission, abusif à 48 h) ; même ref = remplacé
   - POST /cancel {ref}                     : annuler un envoi prévu
   - POST /check  {}                        : version du relais et dernier passage du déclencheur planifié (aucune autre donnée)
   Chaque appel porte « Authorization: Relay <clé du relais> » (générée dans SERVICE 2.0, rangée chiffrée dans les données).
   Le contenu des notifications est chiffré de bout en bout (RFC 8291) : Apple / Google ne le lisent pas.
   Secrets : RELAY_KEY, VAPID_PUBLIC, VAPID_PRIVATE, VAPID_SUBJECT. Stockage : espace KV « SUBS ».
   Déclencheur planifié (Cron) : toutes les minutes, pour les envois prévus. */
const ORIGINS = ['https://raz0rlegend.github.io'];
const TEXTS = {   // kind : [appli, titre, texte]
  req:    ['svc', 'SERVICE 2.0', 'Réponse à ta demande'],
  ech:    ['svc', 'SERVICE 2.0', 'Un collègue te propose un échange'],
  new:    ['svc', 'SERVICE 2.0', 'Nouvelle demande à traiter'],
  pub:    ['svc', 'SERVICE 2.0', 'Nouveau planning publié'],
  mod:    ['svc', 'SERVICE 2.0', 'Ton service a été modifié'],
  bo:     ['svc', 'SERVICE 2.0', 'Un collègue a pris ton jour en bourse'],
  camp:   ['svc', 'SERVICE 2.0', 'Déclaration de campagne à valider'],
  tk:     ['svc', 'SERVICE 2.0', 'Le jeton GitHub arrive bientôt à expiration'],
  code6:  ['svc', 'SERVICE 2.0', '6 codes faux sur le téléphone de {who}'],
  code10: ['svc', 'SERVICE 2.0', '10 codes faux : accès effacé du téléphone de {who}'],
  codeok: ['svc', 'SERVICE 2.0', 'Bon code retrouvé sur le téléphone de {who}'],
  codecf: ['svc', 'SERVICE 2.0', 'CIF rouvert après 6 codes faux ou plus : {who}'],
  test:   ['svc', 'SERVICE 2.0', 'Les notifications fonctionnent sur ce téléphone'],
  mis:    ['cif', 'CIF 2.0', 'Nouvelle mission du jour pour ton secteur'],
  mist:   ['cif', 'CIF 2.0', 'Mission du jour mise à jour par un collègue'],
  soon:   ['cif', 'CIF 2.0', 'Mission du jour dans 15 minutes'],
  now:    ['cif', 'CIF 2.0', 'Mission du jour : c\'est l\'heure'],
  campn:  ['cif', 'CIF 2.0', 'Nouvelle campagne'],
  campok: ['cif', 'CIF 2.0', 'Réponse à ta déclaration de campagne'],
  abn:    ['cif', 'CIF 2.0', 'Nouveau stationnement abusif constaté'],
  abus:   ['cif', 'CIF 2.0', 'Un stationnement abusif est à vérifier'],
  diff:   ['cif', 'CIF 2.0', 'Nouvelle diffusion de recherche'],
  testc:  ['cif', 'CIF 2.0', 'Les notifications fonctionnent sur ce téléphone'],
};
const VERSION = 3;
const ID_RE = /^[A-Z]{1,4}\d{1,3}$/, APPS = ['svc', 'cif'];
/* Envois par exécution : 8 par défaut, pour tenir dans les 10 ms de calcul de l'offre gratuite (≈ 1 ms par notification chiffrée).
   Avec l'offre payante : ajouter la variable MAX_SEND = 200 (Settings › Variables). Le reste part à la minute suivante. */
const maxSend = env => Math.min(Math.max(parseInt(env.MAX_SEND, 10) || 8, 1), 500);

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
  return cat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([asPub.length]), asPub, ct);
}
/* En-tête VAPID (JWT ES256) */
const VAPID = new Map();   // en-tête signé gardé une heure par service de notification (Apple, Google…) : moins de calcul
export async function vapidAuth(endpoint, env){
  const aud = new URL(endpoint).origin, c = VAPID.get(aud);
  if (c && c.k === env.VAPID_PUBLIC && c.until > Date.now()) return c.h;
  const h = await vapidMake(aud, env); VAPID.set(aud, {h, k:env.VAPID_PUBLIC, until:Date.now() + 3600e3}); return h;
}
async function vapidMake(aud, env){
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const head = b64u(enc.encode(JSON.stringify({typ:'JWT', alg:'ES256'}))), body = b64u(enc.encode(JSON.stringify({aud, exp, sub:env.VAPID_SUBJECT})));
  const pub = unb64u(env.VAPID_PUBLIC);
  const jwk = {kty:'EC', crv:'P-256', d:env.VAPID_PRIVATE, x:b64u(pub.slice(1, 33)), y:b64u(pub.slice(33, 65))};
  const k = await crypto.subtle.importKey('jwk', jwk, {name:'ECDSA', namedCurve:'P-256'}, false, ['sign']);
  const sig = await crypto.subtle.sign({name:'ECDSA', hash:'SHA-256'}, k, enc.encode(head + '.' + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${env.VAPID_PUBLIC}`;
}
async function sendOne(s, kind, env, who){
  const [, title, text] = TEXTS[kind], body = text.replace('{who}', who || '?');
  const payload = await encryptPush(s, JSON.stringify({title, body, kind}));
  return fetch(s.endpoint, {method:'POST', headers:{'Content-Encoding':'aes128gcm', 'Content-Type':'application/octet-stream', TTL:'86400', Urgency: kind === 'soon' || kind === 'now' ? 'high' : 'normal', Authorization: await vapidAuth(s.endpoint, env)}, body:payload});
}
/* Abonnements : une clé par indicatif, « s:A12 » → [{app, endpoint, keys}] (pas de listage, peu d'écritures) */
const getSubs = async (env, id) => (await env.SUBS.get('s:' + id, 'json')) || [];
const putSubs = (env, id, a) => a.length ? env.SUBS.put('s:' + id, JSON.stringify(a)) : env.SUBS.delete('s:' + id);
/* Envoie « kind » aux indicatifs ; rend ceux qui restent si la limite d'envois est atteinte */
async function deliver(env, ids, kind, budget, who){
  const app = TEXTS[kind][0]; let sent = 0;
  const rest = ids.slice();
  while (rest.length) {
    const id = rest[0], subs = await getSubs(env, id), mine = subs.filter(s => s.app === app);
    if (mine.length > budget.n && sent) break;
    let gone = false;
    for (const s of mine) {
      const r = await sendOne(s, kind, env, who).catch(() => null); budget.n--;
      if (r && (r.status === 404 || r.status === 410)) { s.dead = 1; gone = true; } else if (r && r.ok) sent++;
    }
    if (gone) await putSubs(env, id, subs.filter(s => !s.dead));
    rest.shift();
  }
  return {sent, rest};
}
/* Clé du relais : comparaison à durée constante */
async function allowed(req, env){
  const m = /^Relay (\S{32,128})$/.exec(req.headers.get('Authorization') || ''); if (!m || !env.RELAY_KEY) return false;
  const [x, y] = await Promise.all([m[1], env.RELAY_KEY].map(v => crypto.subtle.digest('SHA-256', enc.encode(v))));
  const a = new Uint8Array(x), b = new Uint8Array(y); let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0;
}
const ids = v => [...new Set((Array.isArray(v) ? v : []).map(x => String(x).toUpperCase()).filter(x => ID_RE.test(x)))].slice(0, 150);
const REF_RE = /^[a-z0-9:_-]{4,60}$/i;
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
      const id = String(b.id || '').toUpperCase(), app = b.app, s = b.sub;
      if (!ID_RE.test(id) || !APPS.includes(app) || !s || !/^https:\/\//.test(s.endpoint || '') || !s.keys?.p256dh || !s.keys?.auth) return out({error:'sub'}, 400);
      const a = (await getSubs(env, id)).filter(x => x.endpoint !== s.endpoint);
      a.push({app, endpoint:s.endpoint, keys:{p256dh:s.keys.p256dh, auth:s.keys.auth}});
      await putSubs(env, id, a.slice(-6)); return out({ok:true});
    }
    if (path === '/unsub') {
      const id = String(b.id || '').toUpperCase(); if (!ID_RE.test(id) || !b.endpoint) return out({error:'unsub'}, 400);
      await putSubs(env, id, (await getSubs(env, id)).filter(x => x.endpoint !== b.endpoint)); return out({ok:true});
    }
    if (path === '/ping') {
      const kind = String(b.kind || ''), to = ids(b.to), who = ids([b.who])[0] || '';
      if (!TEXTS[kind] || !to.length) return out({error:'ping'}, 400);
      const r = await deliver(env, to, kind, {n:maxSend(env)}, who);
      if (r.rest.length) await addLater(env, {ref:'p:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at:Date.now() + 60e3, to:r.rest, kind, who});   // le reste part à la minute suivante
      return out({ok:true, sent:r.sent, later:r.rest.length});
    }
    if (path === '/later') {
      const kind = String(b.kind || ''), to = ids(b.to), at = +b.at, ref = String(b.ref || '');
      if (!TEXTS[kind] || !to.length || !REF_RE.test(ref) || !(at > Date.now() - 60e3 && at < Date.now() + 4 * 86400e3)) return out({error:'later'}, 400);
      await addLater(env, {ref, at, to, kind}); return out({ok:true});
    }
    if (path === '/cancel') {
      const ref = String(b.ref || ''); if (!REF_RE.test(ref)) return out({error:'cancel'}, 400);
      await env.SUBS.put('r:' + ref, '0', {expirationTtl:4 * 86400 + 3600});
      return out({ok:true});
    }
    if (path === '/check') return out({ok:true, v:VERSION, cron:+(await env.SUBS.get('cron', 'json')) || 0});
    return out({error:'path'}, 404);
  },
  /* Toutes les minutes : les envois rangés pour cette minute, et ceux de la minute d'avant si le déclencheur l'a sautée */
  async scheduled(ev, env){
    const M = Math.floor((+ev.scheduledTime || Date.now()) / 60e3), budget = {n:maxSend(env)};
    if (M % 15 === 0) await env.SUBS.put('cron', String(M * 60e3));   // signe de vie, lu par /check
    for (const m of [M - 2, M - 1, M]) {
      const L = (await Promise.all(SLOTS.map(k => env.SUBS.get(`l:${m}:${k}`, 'json')))).flatMap(x => x || []); if (!L.length) continue;
      if (m < M && await env.SUBS.get('d:' + m, 'json')) continue;   // minute déjà traitée
      await env.SUBS.put('d:' + m, '1', {expirationTtl:600});        // marquée avant l'envoi : jamais deux fois
      for (const x of L) {
        if (!TEXTS[x.kind] || (await env.SUBS.get('r:' + x.ref, 'json')) !== x.at) continue;   // déplacé ou annulé entre-temps
        const r = budget.n > 0 ? await deliver(env, x.to, x.kind, budget, x.who) : {rest:x.to};
        if (r.rest.length) await addLater(env, {ref:'p:' + M.toString(36) + '-' + Math.random().toString(36).slice(2, 8), at:(M + 1) * 60e3, to:r.rest, kind:x.kind, who:x.who}, true);
      }
    }
    /* envois prévus par la version précédente du relais (une seule liste) : terminés puis plus jamais relus en écriture */
    const O = (await env.SUBS.get('later', 'json')) || []; if (!O.length) return;
    const now = Date.now(), keep = [];
    for (const x of O) { if (x.at > now) { keep.push(x); continue; }
      if (now - x.at > 30 * 60e3 || !TEXTS[x.kind] || (await env.SUBS.get('r:' + x.ref, 'json')) !== null) continue;
      if (budget.n <= 0) { keep.push(x); continue; }
      const r = await deliver(env, x.to, x.kind, budget, x.who); if (r.rest.length) keep.push({...x, to:r.rest}); }
    if (keep.length !== O.length) await env.SUBS.put('later', JSON.stringify(keep));
  }
};
/* v3 : un envoi prévu = « r:<ref> » (son heure exacte, ou 0 s'il est annulé : la dernière écriture gagne) et une ligne dans la case de sa
   minute « l:<minute>:<0 à 7> ». Avant, tout tenait dans une seule liste : deux téléphones, ou deux missions saisies coup sur coup,
   pouvaient s'effacer l'un l'autre et le rappel ne partait jamais. */
const SLOTS = [0, 1, 2, 3, 4, 5, 6, 7];
const slotOf = ref => { let h = 7; for (const c of ref) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 8; };
async function addLater(env, item, exact){
  const m = Math.max(Math.ceil(item.at / 60e3), Math.floor(Date.now() / 60e3) + (exact ? 0 : 1)), k = `l:${m}:${slotOf(item.ref)}`, ttl = {expirationTtl:Math.max(600, Math.round(m * 60 - Date.now() / 1000) + 3600)};
  await env.SUBS.put('r:' + item.ref, String(item.at), ttl);
  for (let i = 0; i < 3; i++) {   // relu après écriture : si un autre a écrit dans la même case en même temps, on se remet dedans
    const L = ((await env.SUBS.get(k, 'json')) || []).filter(x => x.ref !== item.ref); L.push(item);
    await env.SUBS.put(k, JSON.stringify(L.slice(-60)), ttl);
    if (((await env.SUBS.get(k, 'json')) || []).some(x => x.ref === item.ref)) break;
  }
}
