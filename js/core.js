/* SERVICE 2.0 — cœur de l'interface : données, chiffrement, synchronisation, outils communs.
   Les autres fichiers (ui, gestion, acces, demandes, generation, equite, bourse, campagnes, main) s'appuient sur ce
   qui est déclaré ici et s'enregistrent dans les registres PAGES / ACTIONS / HOOKS (fin du fichier). */
'use strict';
const E = window.Engine;
const SEEN_KEY = 'planningOp.seen';
const normId = E.normId;
const LS_KEY = 'planningOp.v1', SS_KEY = 'planningOp.session', ME_KEY = 'planningOp.me', TK_KEY = 'planningOp.token', DEV_KEY = 'planningOp.dev', SVC_KEY = 'planningOp.svc', MEAT_KEY = 'planningOp.meAt';
// v2.1.9 : code développeur en empreinte lente (PBKDF2 600 000 itérations). Dès qu'il est changé (Mode développeur →
// Changer le code), sa nouvelle empreinte n'est plus dans le code public mais dans les données partagées chiffrées.
const DEV_KDF = { s: 'SERVICE2.0|dev|v2', h: 'IPLieM+dONDo28RzgmCbOb94xueLbLB4hcEzBs+mmQE=' };
async function devDerive(code, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 600000, hash: 'SHA-256' }, base, 256))));
}
async function devCheck(code) { const d = (state.cfg && state.cfg.dev) || DEV_KDF; return !!code && await devDerive(code, d.s) === d.h; }
const VERSION = window.APP_VERSION || '?';
// HB : Responsable SPG (chef de section hors rotation, horaire de bureau) — 09h00 – 16h30, affiché « RSPG »
E.SPECIALS.HB = { label: 'Responsable SPG', work: true };
{ const base = E.hoursFor;
  E.hoursFor = (s, id, W, c) => c === 'HB' ? (f => (f && f.hb) || { start: '09:00', end: '16:30' })((s.settings.fixed || {})[id]) : base(s, id, W, c); }
// JE1WE tient le poste JE1 : à l'affichage, la ligne JE1 montre aussi qui tient le JE1WE (une seule ligne, pas d'alerte)
const ALIAS = {};
Object.keys(E.VACS).forEach(c => { const p = E.VACS[c].of; if (p) (ALIAS[p] = ALIAS[p] || []).push(c); });
{ const base = E.whoAll; E.whoAll = (wk, code, d) => (ALIAS[code] ? [code, ...ALIAS[code]].flatMap(c => base(wk, c, d)) : base(wk, code, d)); }
// v2.2.0 : données partagées dans un dépôt PRIVÉ. Sans jeton d'accès (remis par QR code), rien ne se télécharge.
const REPO = { owner: 'Raz0rLegend', repo: 'SERVICE2.0-data', branch: 'main', path: 'planning.json' };
// lecture d'un fichier du dépôt privé (texte brut) : null si absent
async function repoGet(path) {
  const r = await Sync.api(`contents/${path}?ref=${REPO.branch}`, { headers: { Accept: 'application/vnd.github.raw' } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}

let state = load();
// v2.8.0 : page d'accueil au choix (menu ☰ › Mon compte), « Mon planning » par défaut
const START_KEY = 'planningOp.start';
const startView = () => { const v = lsGet(START_KEY); return ['ops', 'agents', 'moi', 'gest'].includes(v) ? v : 'moi'; };
const ui = { page: null, view: startView(), week: E.mondayOf(E.todayISO()), group: 'A', me: lsGet(ME_KEY) || '', icsAbs: true };
let session = ssGet(SS_KEY);
let devMode = ssGet(DEV_KEY) === '1';

// ---------- Stockage local ----------
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
/* jour local d'un horodatage (la nuit, l'heure universelle est encore à la veille) */
const dayOf = t => { const d = new Date(t); return isNaN(d) ? String(t || '').slice(0, 10) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function lsSet(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); return true; } catch (e) { return false; } }
function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
function ssSet(k, v) { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch (e) {} }
// v2.1.8 : protection contre les essais de code (code personnel, code maître, mode gradé, mode développeur).
// 4 erreurs permises ; à la 5e blocage 1 min, puis 5 min, 15 min, 1 h et 3 h à chaque nouvelle erreur. Compteur gardé sur
// l'appareil (fermer l'appli ne le remet pas à zéro), un par code, remis à zéro au premier bon code.
const Guard = (() => {
  const K = 'planningOp.guard', STEPS = [60, 300, 900, 3600, 10800], FREE = 4, MAX = 10;   // v2.8.9 : 10e erreur du code personnel → accès effacé de ce téléphone (phoneWipe, demarrage.js)
  const all = () => { try { return JSON.parse(lsGet(K) || '{}'); } catch (e) { return {}; } };
  const fmt = s => s >= 3600 ? `${Math.round(s / 3600)} h` : s >= 60 ? `${Math.ceil(s / 60)} min` : `${s} s`;
  const wait = k => { const g = all()[k]; return g && g.until > Date.now() ? Math.ceil((g.until - Date.now()) / 1000) : 0; };
  return {
    fmt, wait,
    blocked: k => { const w = wait(k); return w ? `Trop d'essais : réessaie dans ${fmt(w)}.` : ''; },
    fail(k, what = 'Code incorrect') {
      const a = all(), g = a[k] || { n: 0, until: 0 }; g.n++;
      g.until = g.n > FREE ? Date.now() + 1000 * STEPS[Math.min(g.n - FREE - 1, STEPS.length - 1)] : 0;
      a[k] = g; lsSet(K, JSON.stringify(a));
      const told = k === 'pin' && window.CODES ? CODES.fail(g.n) : '';
      if (k === 'pin' && g.n >= MAX) { phoneWipe(); return 'Trop d\'essais : accès effacé de ce téléphone.'; }
      if (k === 'pin' && g.n >= MAX - 3) return `${what}. Bloqué ${fmt(Math.ceil((g.until - Date.now()) / 1000))}. Encore ${MAX - g.n} erreur${MAX - g.n > 1 ? 's' : ''} et l'accès sera effacé de ce téléphone.`;
      return g.until ? `${what}. Trop d'essais : bloqué ${fmt(Math.ceil((g.until - Date.now()) / 1000))}.${told}`
        : `${what}. Encore ${FREE + 1 - g.n} essai${FREE + 1 - g.n > 1 ? 's' : ''} avant blocage.`;
    },
    spent: () => ((all().pin || {}).n || 0) >= MAX,
    ok(k) { const a = all(); if (a[k]) { const n = a[k].n; delete a[k]; lsSet(K, JSON.stringify(a));  if (k === 'pin' && window.CODES) CODES.ok(n); } },
  };
})();
function load() {
  try { const raw = lsGet(LS_KEY); if (raw) return E.migrate(JSON.parse(raw)); } catch (e) {}
  return E.defaultState();
}
// v2.1.9 : la copie locale des données (planning, diffusions, jeton partagé…) est chiffrée avec la clé du code maître
// et rangée dans la base locale ; plus rien en clair dans le stockage du navigateur. Sans clé (code maître pas encore
// saisi), il n'y a pas de données partagées à protéger : copie simple.
let saveChain = Promise.resolve();
function save() {
  const snap = JSON.stringify(state);
  if (!Crypt.code) { if (!lsSet(LS_KEY, snap)) toast('Enregistrement impossible sur cet appareil'); return; }
  saveChain = saveChain.then(async () => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await Crypt.getKey(2), new TextEncoder().encode(snap));
    await KV.set('state', { iv, ct }); lsSet(LS_KEY, null);
  }).catch(() => toast('Enregistrement impossible sur cet appareil'));
}
// démarrage : clés, copie locale chiffrée, jeton personnel ; conversion des anciennes copies en clair
async function secureInit() {
  await Crypt.init();
  if (!Crypt.code) return;
  const enc = await KV.get('state');
  if (enc) { try { state = E.migrate(JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: enc.iv }, await Crypt.getKey(2), enc.ct)))); } catch (e) {} }
  else if (lsGet(LS_KEY)) save();
  const tk = await KV.get('tk');
  if (tk) { try { Sync.token = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: tk.iv }, await Crypt.getKey(2), tk.ct)); } catch (e) {} }
  else if (Sync.token) await saveToken(Sync.token);
}
async function saveToken(t) {
  Sync.token = t || '';
  if (!t) { await KV.del('tk'); lsSet(TK_KEY, null); return; }
  if (!Crypt.code) { lsSet(TK_KEY, t); return; }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  await KV.set('tk', { iv, ct: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await Crypt.getKey(2), new TextEncoder().encode(t)) }); lsSet(TK_KEY, null);
}

// ---------- Partage via GitHub (branche "data" du dépôt) ----------
const b64enc = str => { const b = new TextEncoder().encode(str); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
const b64dec = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));

// Chiffrement des données partagées : AES-GCM 256, clé dérivée du code maître (PBKDF2, 600 000 itérations depuis la v2.1.9)
const bytesToB64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const b64ToBytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
// v2.1.9 : le code maître n'est plus jamais gardé en clair. Seules deux clés non exportables sont rangées dans
// la base locale (IndexedDB) : v1 (150 000 itérations, anciens fichiers : répertoire, photos, fichiers de CIF) et
// v2 (600 000 itérations, tout ce qui est écrit maintenant). Un fichier dit lui-même sa version (v: 2), sinon v1.
const KV = (() => {
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('service2', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = async (mode, f) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('kv', mode), q = f(t.objectStore('kv'));
    t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
  return { get: k => tx('readonly', s => s.get(k)).catch(() => null), set: (k, v) => tx('readwrite', s => s.put(v, k)).catch(() => {}),
    del: k => tx('readwrite', s => s.delete(k)).catch(() => {}) };
})();
const KDF = { 1: { salt: 'SERVICE2.0|planning|v1', it: 150000 }, 2: { salt: 'SERVICE2.0|planning|v2', it: 600000 } };
const Crypt = {
  keys: {},
  get code() { return this.keys[2] ? '•' : ''; },          // '•' = clé présente sur cet appareil (le code lui-même n'est pas gardé)
  async derive(code, v = 2) {
    const enc = new TextEncoder();
    const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: enc.encode(KDF[v].salt), iterations: KDF[v].it, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  },
  async init() {
    const k = await KV.get('svcKeys'); if (k && k[1] && k[2]) this.keys = k;
    const legacy = lsGet(SVC_KEY);                                   // ancien code en clair : converti en clés puis effacé
    if (legacy) { if (!this.keys[2]) await this.set(legacy); lsSet(SVC_KEY, null); }
  },
  async getKey(v = 2) { return this.keys[v === 1 ? 1 : 2] || null; },
  async set(code) {
    this.keys = code ? { 1: await this.derive(code, 1), 2: await this.derive(code, 2) } : {};
    if (code) await KV.set('svcKeys', this.keys); else await KV.del('svcKeys');
  },
  async encrypt(obj) {
    const key = await this.getKey(2); if (!key) throw new Error('code maître manquant');
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
    return { enc: 'AES-GCM', v: 2, iv: bytesToB64(iv), ct: bytesToB64(new Uint8Array(ct)) };
  },
  async decrypt(doc) {
    if (!doc || !doc.enc) { const e = new Error('fichier non chiffré refusé'); e.code = 'PLAIN'; throw e; }   // v2.9.2 : l'appli n'écrit que du chiffré ; un fichier en clair n'a pas été écrit avec le code maître
    const key = await this.getKey(doc.v === 2 ? 2 : 1); if (!key) { const e = new Error('code maître requis'); e.code = 'NEEDKEY'; throw e; }
    try {
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(doc.iv) }, key, b64ToBytes([].concat(doc.ct).join('')));
      return JSON.parse(new TextDecoder().decode(pt));
    } catch (err) { const e = new Error('code maître incorrect'); e.code = 'BADKEY'; throw e; }
  },
};

const Sync = {
  token: lsGet(TK_KEY) || '',
  tk() { return this.token || ''; },   // v2.2.0 : jeton propre à l'appareil, remis par QR code (plus de jeton partagé dans les données)
  sha: null, busy: false, queued: null, unsent: lsGet('planningOp.unsent') || null, branchOk: false, status: 'local', at: null, pending: [], timer: null,
  base: null,   // dernière version partagée connue (sert à fusionner si un autre gradé enregistre en même temps)
  lastBy: '',   // auteur de la dernière modification partagée (affiché dans le bandeau)
  // adopte la version partagée telle quelle
  adopt(rem) { state = E.migrate(rem.state); this.sha = rem.sha; this.base = JSON.stringify(state); this.lastBy = lastAuthor(state); save();
    // écran du code personnel ouvert et vide : son mode (créer / saisir) suit les données reçues (réinitialisation, nouveau gradé…)
    const pg = $('#pin'); if (pg && !pg.classList.contains('hidden') && !$('#pinIn').value && typeof pinGate === 'function') pinGate(); },
  api(path, opt) {
    opt = opt || {};
    const headers = Object.assign({ Accept: 'application/vnd.github+json' }, this.tk() ? { Authorization: 'Bearer ' + this.tk() } : {}, opt.headers || {});
    return fetch(`https://api.github.com/repos/${REPO.owner}/${REPO.repo}${path ? '/' + path : ''}`, Object.assign({}, opt, { headers, cache: 'no-store' }));
  },
  etag: '',   // version déjà reçue : la relecture de fond ne retélécharge pas un planning inchangé (réponse 304, gratuite pour le quota GitHub)
  async pull(cond) {
    const noTk = m => { const e = new Error(m); e.code = 'NOTOKEN'; return e; };
    if (!this.tk()) throw noTk('jeton d\'accès manquant');
    const r = await this.api(`contents/${REPO.path}?ref=${REPO.branch}`, cond && this.etag ? { headers: { 'If-None-Match': this.etag } } : {});
    { const x = r.headers.get('github-authentication-token-expiration'); if (x && /^\d{4}-\d\d-\d\d/.test(x)) this.tkExp = x.slice(0, 10); }   // v2.8.9 : date de fin du jeton, si GitHub la donne
    if (r.status === 304) return { same: true };
    if (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0') throw new Error('trop de requêtes, réessai plus tard');
    if (r.status === 401 || r.status === 403) throw noTk('jeton d\'accès refusé ou expiré');
    if (r.status === 404) { const a = await this.api(''); if (!a.ok) throw noTk('jeton d\'accès sans droit sur les données'); return null; }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    this.etag = r.headers.get('ETag') || '';
    // le contenu d'un gros fichier n'est pas renvoyé en JSON : relecture en brut
    const txt = j.content ? b64dec(j.content) : await repoGet(REPO.path);
    const st = await Crypt.decrypt(JSON.parse(txt));
    if (st && st.cfg && st.cfg.tk) delete st.cfg.tk;   // ancien jeton partagé (dépôt public) : abandonné
    return { state: st, sha: j.sha };
  },
  async ensureBranch() {
    if (this.branchOk) return;
    let r = await this.api(`git/ref/heads/${REPO.branch}`);
    if (r.status === 404) {
      const m = await this.api('git/ref/heads/main');
      if (!m.ok) throw new Error('Branche main introuvable');
      const sha = (await m.json()).object.sha;
      r = await this.api('git/refs', { method: 'POST', body: JSON.stringify({ ref: `refs/heads/${REPO.branch}`, sha }) });
      if (!r.ok) throw new Error('Création de la branche impossible (HTTP ' + r.status + ')');
    } else if (!r.ok) throw new Error('HTTP ' + r.status);
    this.branchOk = true;
  },
  // regroupe les modifications rapprochées en un seul commit
  queue(desc) {
    if (!this.tk()) return;
    this.pending.push(desc);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      const list = this.pending.splice(0);
      const msg = (list.length === 1 ? list[0] : `${list[0]} (+${list.length - 1})`) + ` — ${by()}`;
      this.push(msg);
    }, 1500);
  },
  async push(msg) {
    if (this.unsent && msg !== this.unsent && !/\(envoyé au retour du réseau\)$/.test(msg)) { this.unsent = null; lsSet('planningOp.unsent', null); }   // ce nouvel envoi emporte aussi l'ancien (tout l'état part)
    if (this.busy) { this.queued = msg; return; }
    this.busy = true; this.setStatus('envoi');
    try {
      await this.ensureBranch();
      const body = { message: msg, content: b64enc(JSON.stringify(await Crypt.encrypt(state))), branch: REPO.branch };
      if (this.sha) body.sha = this.sha;
      const r = await this.api(`contents/${REPO.path}`, { method: 'PUT', body: JSON.stringify(body) });
      if (r.ok) { const prev = this.base; this.sha = (await r.json()).content.sha; this.base = JSON.stringify(state); this.lastBy = by(); this.setStatus('ok'); HOOKS.pushed.forEach(f => { try { f(prev, state); } catch (e) {} }); }
      else if (r.status === 409 || r.status === 422) {
        // quelqu'un a enregistré entre-temps : on fusionne ses changements et les nôtres au lieu d'écraser
        const rem = await this.pull();
        if (rem) {
          const base = this.base ? JSON.parse(this.base) : rem.state, conf = [];
          const merged = merge3(base, JSON.parse(JSON.stringify(state)), rem.state, '', conf);
          const who = othersSince(base, rem.state);
          state = E.migrate(merged); this.sha = rem.sha; this.base = JSON.stringify(E.migrate(rem.state)); save(); render();
          alertMerge(who, conf);
          this.busy = false; return this.push(msg + ' (fusion)');
        }
        this.setStatus('ok');
      } else if (r.status === 401 || r.status === 403) this.setStatus('err', 'jeton refusé');
      else this.setStatus('err', 'HTTP ' + r.status);
    } catch (e) {
      // v2.8.6 : pas de réseau (parking, tunnel) : l'enregistrement reste sur le téléphone et repart tout seul au retour du réseau
      if (!e.code && (!navigator.onLine || e instanceof TypeError)) { this.unsent = msg; lsSet('planningOp.unsent', msg); this.setStatus('err', 'hors réseau : envoi au retour du réseau'); }
      else { this.setStatus('err', e.message); if (e.code) showLock(e.code); }
    }
    this.busy = false;
    if (this.queued) { const m = this.queued; this.queued = null; this.push(m); }
  },
  async refresh(silent) {
    if (this.busy || this.pending.length || !$('#modal').classList.contains('hidden')) return;
    if (this.unsent) { if (navigator.onLine) { const m = this.unsent; this.unsent = null; lsSet('planningOp.unsent', null); this.push(m + ' (envoyé au retour du réseau)'); } return; }   // ne jamais relire par-dessus un envoi en attente
    try {
      const rem = await this.pull(true);
      if (rem && rem.same) { this.setStatus('ok'); return; }
      if (rem) {
        const changed = this.tk() ? rem.sha !== this.sha : JSON.stringify(rem.state) !== JSON.stringify(state);
        if (changed) {
          const who = this.base ? othersSince(JSON.parse(this.base), rem.state) : [];
          this.adopt(rem); render();
          if (!silent || (isGrade() && who.length)) toast(who.length ? `Planning mis à jour par ${who.join(', ')}` : 'Planning mis à jour');
        }
      }
      this.setStatus(this.tk() ? 'ok' : rem ? 'read' : 'local');
    } catch (e) { this.setStatus('err', e.message); if (e.code) showLock(e.code); }
  },
  setStatus(st, detail) {
    this.status = st; this.at = new Date();
    const b = $('#banner'); if (!b) return;
    const t = this.at.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    b.className = 'banner' + (st === 'ok' || st === 'read' ? ' ok' : st === 'err' ? ' err' : '');
    b.textContent = {
      ok: `● à jour à ${t}${this.lastBy && isGrade() ? ' · modif. ' + this.lastBy : ''}`,   /* v2.4.0 : bandeau réduit */
      read: `● à jour à ${t}`,
      envoi: 'Enregistrement en cours…',
      err: `Synchronisation impossible (${detail || 'erreur'}) — modifications gardées sur cet appareil`,
      local: 'Mode local — données sur cet appareil uniquement',
    }[st];
  },
};

// Enregistre localement puis envoie au dépôt partagé
function commit(desc) { save(); Sync.queue(desc); }

// ---------- Utilitaires ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDT = iso => new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
const dm = date => { const d = E.parse(date); return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
const dmy = date => `${dm(date)}/${date.slice(0, 4)}`;
const dayLabel = (W, d) => `${E.DAYS[d]} ${dm(E.addDays(W, d))}`;
// v2.2.3 : A29 (développeur de l'appli) est administrateur sans passer par le mode développeur ; ses modifications sont signées « Dev ».
// Comme tout gradé, il n'ouvre le mode gradé que sur un téléphone activé (voir acces.js).
const OWNER = 'A29';
const ownerUser = () => Object.assign({}, state.users.find(x => normId(x.login) === OWNER) || { login: OWNER }, { name: 'Dev', role: 'admin', owner: true });
const currentUser = () => (!session ? null : normId(session) === OWNER ? ownerUser() : state.users.find(u => u.login === session) || null);
const isGrade = () => !!currentUser();
// v2.8.1 : tous les gradés ont les outils d'administration (comptes gradés, jeton, code maître, toutes les demandes…).
// Seul le mode développeur (code développeur, relais des notifications) reste au développeur.
const isAdmin = () => isGrade();
// v2.8.3 : seul le développeur (A29) change l'indicatif affiché ; les autres gardent celui choisi à la première connexion
const isOwnerDev = () => !!(currentUser() || {}).owner;
const isAdminRole = () => { const u = currentUser(); return !!u && u.role === 'admin'; };
// v2.2.7 : indicatif suivi du nom du fonctionnaire quand il est renseigné (« A1 - NOM »)
const idNom = id => { const n = ((state.info || {})[id] || {}).nom; return n ? `${id} - ${n}` : String(id); };
const by = () => { const u = currentUser(); return u ? (u.name || u.login) : (ui.me || '?'); };
const codeLabel = c => (c === 'DISPO' ? 'DISP' : c === 'DISPO2' ? 'DIS2' : c === 'HB' ? 'RSPG' : E.OCC[c] ? E.OCC[c].name : c || '');
// famille de couleur d'une position (PS, CP, MV, SBM, SR, JE, WURT, dispo, urgence, CHPG, provisoire, absences)
const famOf = c => {
  if (!c) return '';
  if (c === 'HB') return 'CS';
  if (E.OCC[c]) return 'H';
  if (E.DISPO_CODES.includes(c)) return 'DI';
  const v = E.vacOf(state, c);
  if (!v) return /^SO[A-Z]/.test(c) ? 'U' : c;   // SO… : service d'ordre (ex. SOMAT, importé du service réel)
  if (v.block === 'U') return 'U';
  if (v.block === 'X') return v.ps ? 'PS' : 'X';
  const m = /^(PS|ACP|CP|MV|SBM|SR|JE|WURT)/.exec(c);
  return m ? (m[1] === 'ACP' ? 'CP' : m[1]) : 'X';
};
const catClass = c => (c ? 'v-' + famOf(c) : '');
// blocs d'affichage (tableau, feuille de service) : les vacations ajoutées se rangent dans l'ordre de prise de service.
// Mêmes horaires qu'un bloc existant → dans ce bloc (un PS juste après les PS) ; sinon nouveau bloc à son heure (ex. 12h00 – 19h00).
const hm = t => t.replace(':', 'h');
function dispBlocks(from, to) {
  const out = E.BLOCKS.map(b => ({ id: b.id, label: b.label, shift: b.shift, start: b.start, end: b.end, vacs: b.vacs.slice() }));
  const ext = {};
  state.extraVacs.filter(x => x.from <= to && x.to >= from).forEach(x => {
    ext[x.id] = x;
    let b = out.find(o => o.shift === x.shift && o.start === x.start && o.end === x.end);
    if (!b) { b = { id: 'X', label: `${hm(x.start)} – ${hm(x.end)}`, shift: x.shift, start: x.start, end: x.end, vacs: [] }; out.push(b); }
    const lastPS = b.vacs.map((v, i) => (E.isPS(state, v) ? i : -1)).reduce((a, i) => Math.max(a, i), -1);
    if (x.ps) b.vacs.splice(lastPS + 1, 0, x.id); else b.vacs.push(x.id);
  });
  // vacations ponctuelles du service réel (PS5…) et services d'ordre (SO…) : affichées seulement les jours où quelqu'un les tient
  const occ = new Set(), allV = new Set(E.ALL_VACS);
  Object.keys(state.weeks).filter(W => W <= to && E.addDays(W, 6) >= from).forEach(W => {
    const wk = state.weeks[W];
    for (const id in wk.cells) wk.cells[id].forEach((c, d) => { const date = E.addDays(W, d);
      if (date < from || date > to || allV.has(c) || ext[c] || (E.VACS[c] && E.VACS[c].of)) return;
      if ((E.VACS[c] && !E.OCC[c]) || (state.settings.customCodes || {})[c]) occ.add(c); });
  });
  [...occ].sort().forEach(c => {
    const v = E.VACS[c]; ext[c] = { occ: true };
    if (!v) { let b = out.find(o => o.id === 'SO'); if (!b) out.push(b = { id: 'SO', label: 'Services d\'ordre', shift: 'S', start: '99', end: '', vacs: [] }); b.vacs.push(c); return; }
    let b = out.find(o => o.shift === v.shift && o.start === v.start && o.end === v.end);
    if (!b) { b = { id: 'X', label: `${hm(v.start)} – ${hm(v.end)}`, shift: v.shift, start: v.start, end: v.end, vacs: [] }; out.push(b); }
    const lastPS = b.vacs.map((x, i) => (E.isPS(state, x) ? i : -1)).reduce((a, i) => Math.max(a, i), -1);
    if (E.isPS(state, c)) b.vacs.splice(lastPS + 1, 0, c); else b.vacs.push(c);
  });
  const so = { M: 0, A: 1, S: 2 };
  out.sort((a, b) => so[a.shift] - so[b.shift] || a.start.localeCompare(b.start));
  return { blocks: out, ext };
}
// postes non pourvus dans les semaines déjà générées, à partir d'aujourd'hui
function gapsAhead() {
  const today = E.todayISO(), from = E.mondayOf(today), out = [];
  Object.keys(state.weeks).filter(W => W >= from).sort().forEach(W => {
    const days = [];
    E.coverage(state, W).forEach((c, d) => { if (c.unfilled.length && E.addDays(W, d) >= today) days.push({ d, list: c.unfilled }); });
    const n = days.reduce((a, x) => a + x.list.length, 0);
    if (n) out.push({ W, n, days });
  });
  return out;
}
const vacLabel = c => { const v = E.vacOf(state, c); return v ? v.label : (E.SPECIALS[c] ? E.SPECIALS[c].label : c); };

let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3500);
}
function openModal(html) { $('#sheet').innerHTML = html; $('#modal').classList.remove('hidden'); }
function closeModal() { $('#modal').classList.add('hidden'); $('#sheet').innerHTML = ''; }
function download(name, content, type) {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

async function hashCode(login, code) {
  const txt = `${login.toLowerCase()}|${code}|planning-op`;
  if (window.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 2166136261; for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619); }
  return 'f' + (h >>> 0).toString(16);
}


// ---------- Enregistrements simultanés : fusion à trois voies ----------
// base = dernière version partagée connue, local = la mienne, remote = celle qu'un autre vient d'enregistrer.
// Ce que chacun a changé est gardé ; si les deux ont changé la même chose (ex. la même ligne d'un agent la même semaine),
// la version déjà enregistrée par l'autre est gardée et c'est signalé.
const MERGE_KEYS = {   // listes dont les éléments ont un identifiant : fusion élément par élément
  requests: x => x.id, campaigns: x => x.id, diffP: x => x.id, diffV: x => x.id, diffOld: x => x.id, campReports: x => x.id, secu: x => x.id, offers: x => x.id, extraVacs: x => x.id,
  users: x => x.login, sick: x => `${x.id}|${x.code || 'M'}|${x.from}`, urgents: x => `${x.code}|${x.from}`,
  wishes: x => x.id, forces: x => `${x.id}|${x.code}|${x.from}`, removed: x => `${x.code}|${x.from}`, renames: x => `${x.a}|${x.b}|${x.at}`,
};
const jeq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
function merge3(b, l, r, path, conf) {
  if (jeq(l, b)) return r;
  if (jeq(r, b) || jeq(l, r)) return l;
  const key = path.split('.').pop();
  if (key === 'log' && Array.isArray(l) && Array.isArray(r)) {
    const k = x => `${x.at}|${x.by}|${x.action}|${x.detail}`, seen = new Set(), out = [];
    r.concat(l).forEach(x => { if (!seen.has(k(x))) { seen.add(k(x)); out.push(x); } });
    return out.sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0)).slice(-2000);
  }
  if (MERGE_KEYS[key] && Array.isArray(l) && Array.isArray(r)) {
    const kf = MERGE_KEYS[key], bm = new Map((Array.isArray(b) ? b : []).map(x => [kf(x), x]));
    const lm = new Map(l.map(x => [kf(x), x])), rm = new Map(r.map(x => [kf(x), x])), out = [];
    r.forEach(x => {
      const k = kf(x);
      if (!lm.has(k)) { if (!bm.has(k) || !jeq(bm.get(k), x)) out.push(x); return; }   // supprimé chez moi, gardé s'il a changé chez l'autre
      out.push(merge3(bm.get(k), lm.get(k), x, path + '.' + k, conf));
    });
    l.forEach(x => { const k = kf(x); if (!rm.has(k) && !bm.has(k)) out.push(x); });   // ajouts de mon côté
    return out;
  }
  if (isObj(b) && isObj(l) && isObj(r)) {
    const out = {};
    new Set([...Object.keys(r), ...Object.keys(l)]).forEach(k => {
      const inL = k in l, inR = k in r, inB = k in b;
      if (inL && inR) out[k] = merge3(inB ? b[k] : undefined, l[k], r[k], path ? path + '.' + k : k, conf);
      else if (inR) { if (!inB || !jeq(b[k], r[k])) out[k] = r[k]; }   // supprimé chez moi : on suit, sauf s'il a changé chez l'autre
      else if (!inB || !jeq(b[k], l[k])) out[k] = l[k];                 // ajouté chez moi (ou supprimé chez l'autre mais changé chez moi)
    });
    return out;
  }
  conf.push(path);
  return r;
}
// qui d'autre a enregistré depuis la version de référence (d'après l'historique)
function othersSince(base, remote) {
  const seen = new Set((base.log || []).map(x => `${x.at}|${x.by}|${x.detail}`)), me = by();
  return [...new Set((remote.log || []).filter(x => !seen.has(`${x.at}|${x.by}|${x.detail}`) && x.by !== me).map(x => x.by))];
}
const lastAuthor = s => { const l = (s.log || [])[s.log.length - 1]; return l ? l.by : ''; };
// libellé lisible d'un conflit (ex. weeks.2026-12-07.cells.A29 → « A29, semaine du 07/12 »)
function conflictLabel(p) {
  const m = /^weeks\.(\d{4}-\d{2}-\d{2})\.cells\.([^.]+)/.exec(p);
  if (m) return `${m[2]}, semaine du ${dm(m[1])}`;
  if (p.startsWith('settings')) return 'réglages';
  if (p.startsWith('locks.')) return 'verrou ' + p.slice(6).replace('|', ' ');
  return p.split('.')[0];
}
function alertMerge(who, conf) {
  const qui = who.length ? who.join(', ') : 'un autre gradé';
  if (!conf.length) return toast(`${qui} a enregistré en même temps que toi : vos deux modifications sont conservées.`);
  const list = [...new Set(conf.map(conflictLabel))];
  openModal(`<h3>Modification simultanée</h3>
    <p>${esc(qui)} a enregistré le planning en même temps que toi. Vos modifications ont été fusionnées.</p>
    <p class="hint">Vous avez tous les deux modifié ${list.length > 1 ? 'les mêmes éléments' : 'le même élément'} ci-dessous : c'est la version de ${esc(qui)}, enregistrée en premier, qui est gardée. Vérifie et refais ta modification si besoin.</p>
    <ul class="list">${list.slice(0, 20).map(x => `<li><small>${esc(x)}</small></li>`).join('')}</ul>
    <div class="actions"><button class="btn primary" data-act="close">Compris</button></div>`);
}

// feuille de style propre à une rubrique
function addCss(css) { const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); }

// ---------- Registres partagés entre les fichiers ----------
const PAGES = {}, ACTIONS = {};
const PAGE_TITLES = { urgence: 'Services d\'urgence et CHPG', newreq: 'Faire une demande', maladie: 'Maladies et accidents du travail', conges: 'Congés annuels (CA)', notifs: 'Notifications', reglages: 'Réglages', demandes: 'Demandes verrouillées', histo: 'Historique', about: 'À propos', dev: 'Mode développeur', svc: 'Code maître' };
// pages réservées aux gradés (le mode dev, lui, est protégé par son propre code)
const GRADE_PAGES = ['urgence', 'maladie', 'conges', 'reglages', 'demandes', 'histo', 'svc'];
// points d'extension : chaque fichier y ajoute ses éléments (menu, cloche, page des notifications)
const HOOKS = {
  drawerGestion: [],   // f(go) → html : entrées du menu, section Gestion (gradés)
  drawerAll: [],       // f(go) → html : entrées du menu pour tout le monde
  notifCount: [],      // f() → nombre à ajouter à la cloche
  pushed: [],          // v2.7.0 : f(ancienJSON, état) après un enregistrement réussi (notifications sur le téléphone)
  seen: [],            // f() : la page des notifications vient d'être lue
  notifTop: [],        // f() → html en haut de la page des notifications
  afterPage: [],       // f(page) : juste après l'affichage d'une page
};
// bloc repliable : une ligne avec une flèche, ouvert à la demande (l'état ouvert/fermé est gardé)
const folds = {};
const fold = (k, title, body, badge) => `<details class="card fold" data-fold="${k}" ${folds[k] ? 'open' : ''}><summary><h2>${title}</h2>${badge ? `<span class="tagv">${badge}</span>` : ''}</summary>${body}</details>`;
document.addEventListener('toggle', e => { const d = e.target; if (d.dataset && d.dataset.fold) folds[d.dataset.fold] = d.open; }, true);
