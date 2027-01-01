/* SERVICE 2.0 — accès : connexion des gradés, codes personnels, mode dev, code maître. */
'use strict';
// liste de tous les fonctionnaires (groupe A, groupe B, puis accès gradés hors effectif)
function devPinOptions() {
  const roster = E.allAgents(state), extra = state.users.map(u => normId(u.login)).filter(id => !roster.includes(id));
  const opt = id => `<option value="${esc(id)}">${esc(id)}</option>`;
  const grp = (lbl, ids) => ids.length ? `<optgroup label="${lbl}">${ids.map(opt).join('')}</optgroup>` : '';
  return grp('Groupe A', state.order.A || []) + grp('Groupe B', state.order.B || []) + grp('Autres accès', extra);
}
function viewDev() {
  const json = JSON.stringify(state);
  const n = k => Object.keys(state[k]).length;
  /* v2.6.3 : code développeur (administrateur) de 12 caractères minimum, lettres, chiffres et signes. Seule son empreinte (PBKDF2,
     600 000 itérations, sel aléatoire) est gardée, dans les données partagées chiffrées : jamais le code, jamais dans le code public. */
  const devSec = `<div class="card"><h2>Code développeur</h2><p class="hint">${devStrong() ? 'Code personnalisé : seule son empreinte est gardée, dans les données chiffrées.' : 'Code d\'origine ou trop court : change-le.'} 12 caractères minimum (lettres, chiffres, signes).</p>
    ${devFields()}
    <button class="btn wide" data-act="devcode">Changer le code développeur</button></div>`;
  // v2.2.2 : le développeur peut aussi afficher le QR code d'accès (même QR que celui des gradés, chiffré avec le code maître)
  const qrSec = `<div class="card"><h2>QR code d'accès</h2><p class="hint">${Sync.token && Crypt.code ? 'À scanner par l\'agent, devant toi, depuis l\'écran « Accès aux données » de son appli, après avoir saisi le code maître. Ne le photographie pas et ne l\'envoie pas.' : 'Indisponible : ce téléphone n\'a pas encore le jeton d\'accès ou le code maître.'}</p>
    <button class="btn wide primary" data-act="tkqr" ${Sync.token && Crypt.code ? '' : 'disabled'}>Afficher le QR code d'accès</button></div>`;
  if (window.Canal) setTimeout(() => Canal.box(document.getElementById('dvCanal')));   // v3.0.0 : canal développeur (canal.js)
  return '<div class="card" id="dvCanal"></div>' + qrSec + devSec + (window.PUSH ? PUSH.card() : '') + `<div class="card devbox"><h2>Mode développeur</h2>
    <ul class="list">
      <li><small>Version</small><b>${esc(VERSION)}</b></li>
      <li><small>Données</small><b>${(json.length / 1024).toFixed(1)} Ko · ${n('weeks')} sem. · ${n('locks')} verrous · ${state.log.length} logs</b></li>
      <li><small>Dépôt</small><b>${REPO.owner}/${REPO.repo} @ ${REPO.branch}</b></li>
      <li><small>Synchro</small><b>${esc(Sync.status)} · jeton ${Sync.token ? 'oui' : 'non'} · sha ${esc((Sync.sha || '—').slice(0, 7))}</b></li>
      <li><small>Semaine / index</small><b>${ui.week} · ${E.weekIndex(state, ui.week)} · matin ${E.morningGroup(state, ui.week)}</b></li>
    </ul>
    <h3 class="sub">Code oublié : réinitialiser un code personnel</h3>
    <p class="hint">Pour tous les fonctionnaires, agents compris. Il en choisira un nouveau à sa prochaine ouverture de l'appli (pour un gradé, c'est aussi son code du mode gradé).</p>
    <div class="row"><label class="f">Fonctionnaire<select id="devPin">${devPinOptions()}</select></label></div>
    <div class="actions"><button class="btn danger" data-act="devpinreset">Réinitialiser le code</button></div>
    <div class="row" style="margin-top:8px">
      <button class="btn" data-act="devtest">Auto-test semaine</button>
      <button class="btn" data-act="devsim">Simulation 12 semaines</button>
      <button class="btn" data-act="devgen4">Générer 4 semaines</button>
      <button class="btn" data-act="devsync">Forcer la synchro</button>
      <button class="btn" data-act="devjson">Voir les données</button>
      <button class="btn danger" data-act="devclear">Vider le cache local</button>
      <button class="btn" data-act="devoff">Quitter le mode développeur</button>
    </div></div>`;
}

function selfTest(W) {
  const wk = state.weeks[W];
  if (!wk) return ['Semaine non générée'];
  const out = [];
  E.coverage(state, W).forEach((c, d) => { if (c.unfilled.length) out.push(`${E.DAYS[d]} : non pourvu ${c.unfilled.join(', ')}`); });
  for (const id in wk.cells) {
    const row = wk.cells[id], r = row.filter(c => E.REST_CODES.has(c)).length;
    if (r < state.settings.restDays && !row.some(c => c === 'CA' || c === 'M' || c === 'AT')) out.push(`${id} : ${r} repos`);
  }
  for (let d = 0; d < 7; d++) {
    E.checkDay(state, W, d).forEach(m => out.push(`${E.DAYS[d]} : ${m}`));
    for (const sh of ['M', 'A']) for (const code of E.DISPO_CODES) {
      const n = Object.keys(wk.cells).filter(id => wk.cells[id][d] === code && E.shiftFor(state, id, W) === sh).length;
      if (n !== 1) out.push(`${E.DAYS[d]} : ${sh === 'M' ? 'matin' : 'après-midi'}, ${n} ${code}`);
    }
  }
  return out;
}

function viewSvc() {
  return `<div class="card"><h2>Code maître</h2>
    <p class="hint">Le planning partagé est chiffré (AES-256) avec ce code. Tout le monde le saisit une fois sur son téléphone, consultation comprise. Sans lui, le fichier sur GitHub est illisible.</p>
    <p>État sur ce téléphone : <b>${Crypt.code ? 'code enregistré' : 'aucun code'}</b></p>
    ${Crypt.code ? `<button class="btn wide" data-act="svcgen">Générer un code sécurisé (12 caractères)</button><div id="svcGenBox"></div>` : ''}
    <label class="f">${Crypt.code ? 'Nouveau code maître' : 'Code maître'}<input type="password" id="svcNew" inputmode="text" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="off"></label>
    <label class="f">Confirmer<input type="password" id="svcNew2" inputmode="text" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="off"></label>
    <button class="btn primary wide" data-act="svcsave">${Crypt.code ? 'Changer le code et rechiffrer' : 'Définir le code'}</button>
    <p class="hint">Changer le code rechiffre les données : tous les autres téléphones devront saisir le nouveau code, et les gradés afficher le nouveau QR code d'accès. Un nouveau code doit faire au moins 12 caractères ; le plus sûr est de le générer ici.</p></div>
  ${Crypt.code ? `<div class="card"><h2>Fichiers chiffrés avec un ancien code</h2>
    <p class="hint">Répertoire des infractions, photos des diffusions, stationnements abusifs et leurs photos : chacun est un fichier chiffré à part dans le dépôt. Si un changement de code ne les a pas tous rechiffrés, CIF 2.0 ne peut plus les ouvrir (« code maître changé ? »).</p>
    <button class="btn wide" data-act="rkscan">Vérifier les fichiers</button>
    <div id="rkBox"></div></div>` : ''}`;
}
/* v2.3.5 — Rechiffrement de tous les fichiers chiffrés du dépôt privé (pas seulement le planning).
   Chaque fichier garde sa version de chiffrement (v1 ou v2) : seule la clé change. Les fichiers déjà lisibles avec le code
   actuel ne sont pas touchés. Intitulés d'enregistrement sans contenu. */
const Rekey = {
  async list() {
    const r = await Sync.api(`git/trees/${REPO.branch}?recursive=1`); if (!r.ok) throw new Error('liste des fichiers illisible (HTTP ' + r.status + ')');
    return ((await r.json()).tree || []).filter(t => t.type === 'blob' && /\.json$/.test(t.path) && t.path !== REPO.path);
  },
  async open(doc, keys) {   /* → octets en clair, ou null si aucune de ces clés n'ouvre le fichier */
    for (const v of [doc.v === 2 ? 2 : 1, doc.v === 2 ? 1 : 2]) { const k = keys && keys[v]; if (!k) continue;
      try { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(doc.iv) }, k, b64ToBytes([].concat(doc.ct).join('')))); } catch (e) {} }
    return null;
  },
  /* oldSets : jeux de clés {1,2} des anciens codes. Rend {ok, deja, reste, err} ; prog(n, total) pour l'affichage */
  async run(oldSets, prog) {
    const files = await this.list(), res = { ok: 0, deja: 0, reste: [], err: 0, total: 0 };
    let i = 0;
    for (const f of files) {
      i++; prog && prog(i, files.length);
      let doc; try { const t = await repoGet(f.path); doc = t && JSON.parse(t); } catch (e) { res.err++; continue; }
      if (!doc || !doc.enc || !doc.iv || !doc.ct) continue;
      res.total++;
      if (await this.open(doc, Crypt.keys)) { res.deja++; continue; }
      let pt = null; for (const ks of oldSets || []) { pt = await this.open(doc, ks); if (pt) break; }
      if (!pt) { res.reste.push(f.path); continue; }
      const v = doc.v === 2 ? 2 : 1, iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, Crypt.keys[v], pt));
      const nd = Object.assign({}, doc, { iv: bytesToB64(iv), ct: bytesToB64(ct) });
      const put = await Sync.api(`contents/${f.path}`, { method: 'PUT', body: JSON.stringify({ message: `Rechiffrement avec le code maître actuel — ${by()}`, content: b64enc(JSON.stringify(nd)), sha: f.sha, branch: REPO.branch }) });
      if (put.ok) res.ok++; else res.err++;
    }
    return res;
  },
  label: p => /^infractions/.test(p) ? 'répertoire des infractions' : /^abusifs/.test(p) ? 'liste des stationnements abusifs' : /^abus\//.test(p) ? 'photo de stationnement abusif' : /^diff\//.test(p) ? 'photo de diffusion' : p,
  sum(paths) { const c = {}; paths.forEach(p => { const l = this.label(p); c[l] = (c[l] || 0) + 1; }); return Object.entries(c).map(([l, n]) => n > 1 ? `${n} × ${l}` : l).join(', '); },
};
/* v2.6.3 : code développeur fort = choisi depuis la 2.6.3 (12 caractères minimum) ; l'ancien (4 chiffres d'origine ou 8 chiffres) doit être changé */
const devStrong = () => !!(state.cfg && state.cfg.dev && state.cfg.dev.v >= 2);
const devFields = () => `<label class="f">Nouveau code<input type="password" id="dvNew" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="new-password"></label>
    <label class="f">Confirmer<input type="password" id="dvNew2" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="new-password"></label>`;
function devForce() {
  openModal(`<div class="force"><h3>Change ton code développeur</h3>
    <p class="hint">Le code actuel est trop court. Choisis-en un de <b>12 caractères minimum</b>, avec des lettres et des chiffres (les signes sont permis). Il n'est gardé nulle part en clair : seule son empreinte, dans les données chiffrées.</p>
    ${devFields()}
    <div class="actions"><button class="btn" data-act="devlater">Plus tard</button><button class="btn primary" data-act="devcode">Enregistrer</button></div></div>`);
  setTimeout(() => { const i = $('#sheet .force #dvNew'); if (i) i.focus(); }, 50);
}

/* v2.3.3 : code maître vraiment aléatoire — 12 caractères tirés par le générateur cryptographique du téléphone, au moins 2 majuscules,
   2 minuscules, 2 chiffres et 1 signe, sans les caractères qui se confondent (0 O o, 1 l I, 5 S…). Environ 70 bits : hors de portée
   d'un essai systématique, même avec de gros moyens. */
const SVC_SETS = ['ABCDEFGHJKMNPQRTUVWXYZ', 'abcdefghijkmnpqrtuvwxyz', '2346789', '!#?%+=@'];
const rndIdx = n => { const lim = Math.floor(4294967296 / n) * n, b = new Uint32Array(1); for (;;) { crypto.getRandomValues(b); if (b[0] < lim) return b[0] % n; } };
function svcGenerate() {
  const all = SVC_SETS.join(''), out = [];
  [2, 2, 2, 1].forEach((k, i) => { for (let j = 0; j < k; j++) out.push(SVC_SETS.at(i).charAt(rndIdx(SVC_SETS.at(i).length))); });
  while (out.length < 12) out.push(all.charAt(rndIdx(all.length)));
  for (let i = out.length - 1; i > 0; i--) { const j = rndIdx(i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out.join('');
}

function openLogin() {
  // v2.1.9 : plus de code gradé partagé. Le mode gradé s'ouvre avec le code personnel, vérifié sur cet appareil.
  const u = ui.me && gradeUser(ui.me);
  if (!u) { toast('Le mode gradé s\'ouvre depuis l\'indicatif d\'un gradé, avec son code personnel'); return; }
  gInit();
  if (!gActive(ui.me)) {
    openModal(`<h3>Activer le mode gradé sur ce téléphone</h3>
      <p class="hint">Une seule fois par téléphone. Saisis le code d'activation à 8 chiffres donné par un administrateur (Réglages → Accès gradés → « Activer un téléphone », valable 30 min, une seule fois)${u.owner ? ', ou le code développeur' : ''}.</p>
      <label class="f">Code d'activation<input type="password" id="gaCode" ${u.owner ? 'autocapitalize="off" autocorrect="off" spellcheck="false"' : 'inputmode="numeric" pattern="[0-9]*"'} autocomplete="off"></label>
      <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn primary" data-act="gact">Activer</button></div>`);
    setTimeout(() => { const i = $('#gaCode'); if (i) i.focus(); }, 50);
    return;
  }
  openModal(`<h3>${esc(u.name || u.login)} — mode gradé</h3>
    <label class="f">Code personnel<input type="password" id="lgCode" inputmode="numeric" pattern="[0-9]*" autocomplete="current-password"></label>
    <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn primary" data-act="lgok" data-l="${esc(u.login)}">Se connecter</button></div>`);
  setTimeout(() => { const i = $('#lgCode'); if (i) i.focus(); }, 50);
}

// ---------- Code personnel (à chaque ouverture ; pour un gradé, il ouvre aussi le mode gradé) ----------
// v2.1.9 : le code est vérifié sur cet appareil uniquement. Seule une empreinte lente y est gardée (PBKDF2, 300 000
// itérations, sel tiré au hasard), jamais dans les données partagées. 6 chiffres minimum, à changer tous les 60 jours,
// jamais deux fois le même d'affilée. Un gradé qui réinitialise un code ne pose qu'une date (state.pinReset) : l'appareil
// demande alors un nouveau code. Les anciennes empreintes (state.pins, users[].hash) servent une dernière fois puis sont effacées.
const PIN_OK = 'planningOp.pinOk', PIN_LOC = 'planningOp.pinLocal', PIN_V2 = 'planningOp.pin2', PIN_IDLE = 10 * 60 * 1000;
const PIN_DAYS = 60, PIN_RE = /^\d{6,}$/;
const pin = { mode: 'check', hiddenAt: 0 };
const gradeUser = id => (id === OWNER ? ownerUser() : state.users.find(u => normId(u.login) === id));
// v2.2.3 : un code personnel ne suffit plus à ouvrir le mode gradé sur un téléphone neuf (n'importe qui peut y choisir l'indicatif
// d'un gradé et y créer « son » code). Le mode gradé s'ouvre seulement sur un téléphone activé : code d'activation à usage unique
// donné par un administrateur (valable 30 min), ou code développeur. Les téléphones où le gradé avait déjà son code restent activés.
const GDEV = 'planningOp.gdev';
const gdev = () => { try { return JSON.parse(lsGet(GDEV) || '{}'); } catch (e) { return {}; } };
const gActive = id => !!gdev()[id];
const gActivate = id => { const a = gdev(); a[id] = new Date().toISOString(); lsSet(GDEV, JSON.stringify(a)); };
function gInit() {
  if (lsGet(GDEV) != null) return;
  const a = {}; Object.keys(pins2()).forEach(id => { if (gradeUser(id)) a[id] = 'reprise'; });
  lsSet(GDEV, JSON.stringify(a));
}
async function actDerive(code, s) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
  return bytesToB64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: b64ToBytes(s), iterations: 600000, hash: 'SHA-256' }, base, 256)));
}
async function actCheck(id, code) {
  const r = (state.gAct || {})[id];
  return !!r && Date.parse(r.exp) > Date.now() && /^\d{8}$/.test(code) && await actDerive(code, r.s) === r.h;
}
const localPins = () => { try { return JSON.parse(lsGet(PIN_LOC) || '{}'); } catch (e) { return {}; } };
const pins2 = () => { try { return JSON.parse(lsGet(PIN_V2) || '{}'); } catch (e) { return {}; } };
const pinLogin = id => { const u = gradeUser(id); return u ? u.login : id; };
const legacyHash = id => { const u = gradeUser(id); return (u && u.hash) || (state.pins || {})[id] || localPins()[id] || null; };
const pinRec = id => { const r = pins2()[id], reset = (state.pinReset || {})[id]; return r && !(reset && reset > r.at) ? r : null; };
const pinReset = id => { const r = pins2()[id], reset = (state.pinReset || {})[id]; return !!(reset && (!r || reset > r.at)); };
const hasPin = id => !!pinRec(id) || (!pinReset(id) && !!legacyHash(id));
const pinHash = hasPin;   // compatibilité : « a un code »
async function pinDerive(code, s) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
  return bytesToB64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: b64ToBytes(s), iterations: 300000, hash: 'SHA-256' }, base, 256)));
}
async function pinCheck(id, code) {
  const r = pinRec(id); if (r) return await pinDerive(code, r.s) === r.h;
  const h = !pinReset(id) && legacyHash(id); return !!h && await hashCode(pinLogin(id), code) === h;
}
const pinStale = (id, code) => { const r = pinRec(id); return !r || Date.now() - Date.parse(r.at) > PIN_DAYS * 864e5 || !PIN_RE.test(code); };
const pinOpen = () => !!ui.me && ssGet(PIN_OK) === ui.me;
async function savePin(id, code) {
  const s = bytesToB64(crypto.getRandomValues(new Uint8Array(16))), all = pins2();
  all[id] = { s, h: await pinDerive(code, s), at: new Date().toISOString() }; lsSet(PIN_V2, JSON.stringify(all));
  const l = localPins(); if (l[id]) { delete l[id]; lsSet(PIN_LOC, JSON.stringify(l)); }
  let ch = false; const u = gradeUser(id);                                   // plus aucune empreinte de ce code dans les données partagées
  if (u && u.hash) { u.hash = null; ch = true; }
  if (state.pins && state.pins[id]) { delete state.pins[id]; ch = true; }
  if (ch && Sync.tk() && Crypt.code) commit('Sécurité des codes personnels'); else save();
}
function pinUi() {
  const gr = !!gradeUser(ui.me), m = pin.mode;
  $('#pinInfo').textContent = m === 'create' ? (pinReset(ui.me) ? 'Ton code a été réinitialisé par un gradé : choisis-en un nouveau (6 chiffres minimum).'
      : `Choisis ton code personnel (6 chiffres minimum). Il n'est gardé que sur cet appareil.${gr ? ' Il ouvre aussi le mode gradé.' : ''}`)
    : m === 'renew' ? 'Ton code doit être renouvelé (tous les 2 mois, 6 chiffres minimum) : choisis-en un nouveau, différent de l\'ancien.'
    : `Saisis ton code personnel.${gr ? ' Il ouvre aussi le mode gradé.' : ''}`;
  $('#pinIn2').hidden = m === 'check';
  $('#pinIn').placeholder = m === 'check' ? 'Code personnel' : 'Nouveau code (6 chiffres)';
  $('#pinBtn').textContent = m === 'create' ? 'Créer mon code' : m === 'renew' ? 'Changer mon code' : 'Valider';
  $('#pinIn').value = ''; $('#pinIn2').value = '';
  setTimeout(() => $('#pinIn').focus(), 80);
}
async function pinGate() {
  const g = $('#pin');
  if (!ui.me || pinOpen() || !$('#idpick').classList.contains('hidden') || !$('#lock').classList.contains('hidden')) { g.classList.add('hidden'); return; }
  pin.mode = hasPin(ui.me) ? 'check' : 'create';
  $('#pinWho').textContent = ui.me; $('#pinErr').textContent = '';
  pinUi(); g.classList.remove('hidden');
}
function pinOpened() {
  ssSet(PIN_OK, ui.me); gInit();
  const u = gradeUser(ui.me), ok = !!u && gActive(ui.me);
  if (ok) { session = u.login; ssSet(SS_KEY, session); }
  $('#pin').classList.add('hidden'); render();
  toast(ok ? `Bonjour ${u.name || u.login} — mode gradé` : u ? `Bonjour ${ui.me} — mode gradé à activer sur ce téléphone (menu ☰ → Connexion gradés)` : `Bonjour ${ui.me}`);
}
$('#pinForm').addEventListener('submit', async e => {
  e.preventDefault();
  const a = $('#pinIn').value.trim(), err = $('#pinErr');
  gInit();                                    // reprise des téléphones déjà gradés, avant tout nouveau code
  if (pin.mode !== 'check') {
    if (!PIN_RE.test(a)) { err.textContent = '6 chiffres minimum.'; return; }
    if (a !== $('#pinIn2').value.trim()) { err.textContent = 'Les deux codes sont différents.'; return; }
    if (pin.mode === 'renew' && await pinCheck(ui.me, a)) { err.textContent = 'Le nouveau code doit être différent de l\'ancien.'; $('#pinIn').value = $('#pinIn2').value = ''; return; }
    await savePin(ui.me, a); err.textContent = '';
    return pinOpened();
  }
  if (Guard.wait('pin')) { err.textContent = Guard.blocked('pin'); return; }
  const hadRec = !!pinRec(ui.me);
  if (await pinCheck(ui.me, a)) {
    Guard.ok('pin'); err.textContent = '';
    if (!hadRec && gradeUser(ui.me)) { gInit(); gActivate(ui.me); }   // ancien code gradé partagé reconnu : ce téléphone est légitime
    if (pinStale(ui.me, a)) { pin.mode = 'renew'; bioDrop(ui.me); return pinUi(); }      // plus de 2 mois, ou ancien code (moins de 6 chiffres, ancienne empreinte)
    return pinOpened();
  }
  $('#pinIn').value = ''; err.textContent = Guard.fail('pin');
});

/* ---------- v2.3.4 : déverrouillage par Face ID (WebAuthn + PRF, comme CIF 2.0) ----------
   Le téléphone crée une clé d'accès (passkey) liée à Face ID. Son extension PRF ne délivre un secret qu'après Face ID :
   ce secret chiffre le code personnel, gardé sur cet appareil seulement. Le code reste utilisable en secours ;
   à son renouvellement (tous les 2 mois), Face ID est à réactiver. */
const BIO_KEY = 'planningOp.bio';
const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const bioName = () => IS_IOS ? 'Face ID' : 'la biométrie';
const bioAll = () => { try { return JSON.parse(lsGet(BIO_KEY) || '{}'); } catch (e) { return {}; } };
const bioRec = id => bioAll()[id] || null;
const bioDrop = id => { const a = bioAll(); if (a[id]) { delete a[id]; lsSet(BIO_KEY, JSON.stringify(a)); } };
async function bioAvailable() { try { return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch (e) { return false; } }
const prfKey = out => crypto.subtle.importKey('raw', out, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
async function prfGet(credId, salt) {
  const cred = await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rpId: location.hostname, userVerification: 'required', timeout: 60000,
    allowCredentials: [{ type: 'public-key', id: credId }], extensions: { prf: { eval: { first: salt } } } } });
  const out = cred.getClientExtensionResults()?.prf?.results?.first; if (!out) throw new Error('noprf'); return out;
}
async function bioEnable(id, code) {
  if (!await bioAvailable()) throw new Error('Biométrie non disponible sur cet appareil');
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const cred = await navigator.credentials.create({ publicKey: { rp: { name: 'SERVICE 2.0', id: location.hostname }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: `SERVICE 2.0 · ${id}`, displayName: `SERVICE 2.0 · ${id}` },
    challenge: crypto.getRandomValues(new Uint8Array(32)), timeout: 60000, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', userVerification: 'required' }, extensions: { prf: { eval: { first: salt } } } } });
  const ext = cred.getClientExtensionResults()?.prf; if (ext && ext.enabled === false) throw new Error('noprf');
  const credId = new Uint8Array(cred.rawId), out = ext?.results?.first || await prfGet(credId, salt);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await prfKey(out), new TextEncoder().encode(code)));
  const a = bioAll(); a[id] = { c: bytesToB64(credId), s: bytesToB64(salt), iv: bytesToB64(iv), d: bytesToB64(ct) }; lsSet(BIO_KEY, JSON.stringify(a));
}
let bioBusy = false;
async function bioUnlock(auto) {
  const r = bioRec(ui.me); if (!r || bioBusy || pin.mode !== 'check' || $('#pin').classList.contains('hidden')) return;
  bioBusy = true;
  try {
    const out = await prfGet(b64ToBytes(r.c), b64ToBytes(r.s));
    const code = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(r.iv) }, await prfKey(out), b64ToBytes(r.d)));
    if (!await pinCheck(ui.me, code)) { bioDrop(ui.me); bioUi(); $('#pinErr').textContent = `${bioName()} désactivé (code changé) : saisis ton code.`; return; }
    Guard.ok('pin'); $('#pinErr').textContent = '';
    if (pinStale(ui.me, code)) { pin.mode = 'renew'; bioDrop(ui.me); bioUi(); return pinUi(); }
    pinOpened();
  } catch (e) {
    if (!auto && e.name !== 'NotAllowedError' && e.name !== 'AbortError') $('#pinErr').textContent = `${bioName()} indisponible : saisis ton code.`;
  } finally { bioBusy = false; }
}
function bioUi() { const on = pin.mode === 'check' && !!bioRec(ui.me); $('#bioBtn').classList.toggle('hidden', !on); $('#bioLbl').textContent = IS_IOS ? 'Ouvrir avec Face ID' : 'Ouvrir avec la biométrie'; return on; }
$('#bioBtn').addEventListener('click', () => bioUnlock(false));
{ const _g = pinGate; pinGate = async function (...a) { const r = await _g.apply(this, a); if (!$('#pin').classList.contains('hidden') && bioUi()) setTimeout(() => bioUnlock(true), 300); return r; }; }
$('#pinHelp').addEventListener('click', () => {
  $('#pinErr').textContent = 'Code oublié : demande à un gradé de le réinitialiser (Réglages → Effectif → touche ton indicatif). Tu en choisiras un nouveau.';
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { pin.hiddenAt = Date.now(); return; }
  if (pin.hiddenAt && Date.now() - pin.hiddenAt > PIN_IDLE && pinOpen()) {
    ssSet(PIN_OK, null); if (session) { session = null; ssSet(SS_KEY, null); }
    render(); pinGate();
  }
  pin.hiddenAt = 0;
});
Object.assign(PAGES, { dev: viewDev, svc: viewSvc });
Object.assign(ACTIONS, {
  pinreset(el) {
    const id = el.dataset.id;
    if (!confirm(`Réinitialiser le code personnel de ${id} ? Il en choisira un nouveau à sa prochaine ouverture.`)) return;
    state.pinReset = Object.assign({}, state.pinReset, { [id]: new Date().toISOString() });   // une date seulement, aucun code
    const u = gradeUser(id); if (u) u.hash = null;
    if (state.pins) delete state.pins[id];
    const l = localPins(); delete l[id]; lsSet(PIN_LOC, JSON.stringify(l));
    E.log(state, by(), 'Accès', `Code personnel réinitialisé : ${id}`); commit('Code personnel réinitialisé'); closeModal(); render(); toast(`Code de ${id} réinitialisé`);
  },
  mypin() {
    closeMenu();
    openModal(`<h3>Mon code personnel — ${esc(ui.me)}</h3>
      <label class="f">Code actuel<input type="password" id="mpOld" inputmode="numeric" pattern="[0-9]*" autocomplete="current-password"></label>
      <label class="f">Nouveau code (6 chiffres minimum)<input type="password" id="mpNew" inputmode="numeric" pattern="[0-9]*" autocomplete="new-password"></label>
      <label class="f">Confirmer<input type="password" id="mpNew2" inputmode="numeric" pattern="[0-9]*" autocomplete="new-password"></label>
      <p class="hint">Gardé uniquement sur cet appareil. À changer tous les 2 mois.${gradeUser(ui.me) ? ' Il ouvre aussi le mode gradé.' : ''}</p>
      <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn primary" data-act="mypinsave">Enregistrer</button></div>
      <h3 style="margin-top:22px">${bioName()}</h3>
      <p class="hint">${bioRec(ui.me) ? `L'appli s'ouvre avec ${bioName()}. Ton code reste utilisable en secours.` : `Ouvre l'appli avec ${bioName()} au lieu de taper ton code (iOS 18 ou Android récent). Saisis ton code actuel ci-dessus, puis active.`}</p>
      <div class="actions" style="justify-content:flex-start">${bioRec(ui.me) ? `<button class="btn danger" data-act="biooff">Désactiver ${bioName()}</button>` : `<button class="btn primary" data-act="bioon">Activer ${bioName()}</button>`}</div>`);
  },
  async bioon() {
    const code = ($('#mpOld').value || '').trim();
    if (!code) return toast('Saisis d\'abord ton code actuel');
    if (Guard.wait('pin')) return toast(Guard.blocked('pin'));
    if (!await pinCheck(ui.me, code)) return toast(Guard.fail('pin', 'Code actuel incorrect'));
    Guard.ok('pin');
    try { await bioEnable(ui.me, code); closeModal(); toast(IS_IOS ? 'Face ID activé : l\'appli s\'ouvrira avec ton visage' : 'Biométrie activée'); }
    catch (e) { toast(e.name === 'NotAllowedError' || e.name === 'AbortError' ? 'Activation annulée' : e.message === 'noprf' ? 'Appareil non compatible (iOS 18 ou Android récent requis)' : 'Activation impossible : ' + (e.message || e.name)); }
  },
  biooff() { bioDrop(ui.me); closeModal(); toast(IS_IOS ? 'Face ID désactivé' : 'Biométrie désactivée'); },
  async mypinsave() {
    const has = hasPin(ui.me), a = $('#mpNew').value.trim();
    if (has && Guard.wait('pin')) return toast(Guard.blocked('pin'));
    if (has && !await pinCheck(ui.me, $('#mpOld').value.trim())) return toast(Guard.fail('pin', 'Code actuel incorrect'));
    if (has) Guard.ok('pin');
    if (!PIN_RE.test(a)) return toast('6 chiffres minimum');
    if (a !== $('#mpNew2').value.trim()) return toast('Les deux codes sont différents');
    if (has && await pinCheck(ui.me, a)) return toast('Le nouveau code doit être différent de l\'ancien');
    const hadBio = !!bioRec(ui.me); bioDrop(ui.me);
    await savePin(ui.me, a); closeModal(); render(); toast(hadBio ? `Code personnel modifié — réactive ${bioName()} (Mon code)` : 'Code personnel modifié');
  },
  svcgen() {
    const c = svcGenerate(); $('#svcNew').value = c; $('#svcNew2').value = c;
    const show = c.match(/.{1,4}/g).join(' ');
    $('#svcGenBox').innerHTML = `<div class="svcgen"><div class="svcgen-code">${esc(show)}</div>
      <p class="hint">Les espaces ne font pas partie du code (lecture par groupes de 4). Recopie-le avant d'enregistrer : il ne sera plus jamais affiché. À transmettre de vive voix ou sur papier remis en main propre, jamais par messagerie.</p>
      <div class="actions" style="justify-content:flex-start"><button class="btn" data-act="svccopy">Copier</button><button class="btn" data-act="svcgen">Autre code</button></div></div>`;
    ui.svcGen = c;
  },
  async svccopy() { try { await navigator.clipboard.writeText(ui.svcGen || ''); toast('Code copié : colle-le puis efface le presse-papiers'); } catch (e) { toast('Copie impossible : recopie-le à la main'); } },
  async svcsave() {
    const a = $('#svcNew').value, b = $('#svcNew2').value;
    if (Crypt.code ? a.length < 12 : a.length < 6) return toast(Crypt.code ? '12 caractères minimum pour un nouveau code maître' : 'Code maître trop court');
    if (/\s/.test(a)) return toast('Pas d\'espace dans le code maître');
    if (a !== b) return toast('Les deux codes diffèrent');
    if (Crypt.code && !confirm('Changer le code maître ? Tous les téléphones devront saisir le nouveau code.')) return;
    const old = Crypt.code ? Object.assign({}, Crypt.keys) : null;
    await Crypt.set(a); if (Sync.token) await saveToken(Sync.token);
    E.log(state, by(), 'Code maître', 'Code maître défini / modifié');
    ui.svcGen = null; commit('Code maître modifié — données rechiffrées'); render(); toast('Code maître enregistré');
    /* v2.3.5 : les autres fichiers chiffrés (infractions, photos, stationnements abusifs) suivent le nouveau code */
    if (old && Sync.tk()) {
      try { const r = await Rekey.run([old], (n, t) => toast(`Rechiffrement des fichiers… ${n}/${t}`));
        toast(r.reste.length || r.err ? `Rechiffrement : ${r.ok} fichier(s) faits, ${r.reste.length + r.err} en échec — Code maître › Vérifier les fichiers` : `Code maître enregistré — ${r.ok} fichier(s) rechiffré(s)`); }
      catch (e) { toast('Rechiffrement des fichiers interrompu : ' + e.message + ' — Code maître › Vérifier les fichiers'); }
    }
  },
  async rkscan() {
    const box = $('#rkBox'); if (!Sync.tk()) return toast('Jeton d\'accès manquant sur ce téléphone');
    box.innerHTML = '<p class="hint">Vérification…</p>';
    try { const r = await Rekey.run([], (n, t) => { box.innerHTML = `<p class="hint">Vérification… ${n}/${t}</p>`; });
      ui.rkLeft = r.reste;
      box.innerHTML = !r.reste.length ? `<p class="hint"><b>Tout est lisible</b> avec le code actuel (${r.deja} fichier(s) chiffré(s)).</p>`
        : `<p class="hint"><b>${r.reste.length} fichier(s) illisible(s)</b> avec le code actuel : ${esc(Rekey.sum(r.reste))}.</p>
          <p class="hint">Saisis le ou les anciens codes maîtres (séparés par un espace si plusieurs). Ils servent seulement à ouvrir ces fichiers pour les rechiffrer avec le code actuel, et ne sont pas gardés.</p>
          <label class="f">Ancien(s) code(s) service<input type="password" id="rkOld" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="off"></label>
          <button class="btn primary wide" data-act="rkfix">Rechiffrer avec le code actuel</button>`;
    } catch (e) { box.innerHTML = `<p class="hint">Vérification impossible : ${esc(e.message)}</p>`; }
  },
  async rkfix() {
    const box = $('#rkBox'), codes = ($('#rkOld')?.value || '').split(/\s+/).filter(Boolean);
    if (!codes.length) return toast('Saisis au moins un ancien code');
    box.innerHTML = '<p class="hint">Préparation des clés (quelques secondes par code)…</p>';
    const sets = []; for (const c of codes) sets.push({ 1: await Crypt.derive(c, 1), 2: await Crypt.derive(c, 2) });
    try { const r = await Rekey.run(sets, (n, t) => { box.innerHTML = `<p class="hint">Rechiffrement… ${n}/${t}</p>`; });
      box.innerHTML = `<p class="hint"><b>${r.ok} fichier(s) rechiffré(s)</b> avec le code actuel.${r.reste.length ? ` Encore illisible(s) : ${esc(Rekey.sum(r.reste))} — essaie un autre ancien code.` : ' Tout est de nouveau lisible.'}${r.err ? ` ${r.err} envoi(s) en échec : relance.` : ''}</p>
        ${r.reste.length || r.err ? '<button class="btn wide" data-act="rkscan">Vérifier à nouveau</button>' : ''}`;
      E.log(state, by(), 'Code maître', `Fichiers rechiffrés avec le code actuel (${r.ok})`); commit('Fichiers rechiffrés avec le code maître actuel');
    } catch (e) { box.innerHTML = `<p class="hint">Rechiffrement interrompu : ${esc(e.message)}</p>`; }
  },
  devon() {
    closeMenu();
    openModal(`<h3>Mode développeur</h3><label class="f">Code<input type="password" id="devCode" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="off"></label>
      <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn primary" data-act="devok">Valider</button></div>`);
    setTimeout(() => $('#devCode') && $('#devCode').focus(), 50);
  },
  async devok() {
    if (Guard.wait('dev')) return toast(Guard.blocked('dev'));
    if (!await devCheck($('#devCode').value)) return toast(Guard.fail('dev'));
    Guard.ok('dev');
    devMode = true; ssSet(DEV_KEY, '1'); closeModal(); ui.page = 'dev'; render();
    if (!devStrong()) return devForce();
    toast('Mode développeur activé');
  },
  async devcode() {
    const box = $('#sheet .force'), forced = !!box, q = sel => (box || document).querySelector(sel);   // fenêtre imposée : ses propres champs
    const a = q('#dvNew').value;
    if (a.length < 12) return toast('12 caractères minimum');
    if (!/[A-Za-z]/.test(a) || !/\d/.test(a)) return toast('Mélange au moins des lettres et des chiffres');
    if (a !== q('#dvNew2').value) return toast('Les deux codes sont différents');
    if (await devCheck(a)) return toast('Choisis un code différent de l\'actuel');
    if (!Sync.tk() || !Crypt.code) return toast('Enregistrement partagé non activé sur cet appareil');
    const s = 'SERVICE2.0|dev|' + bytesToB64(crypto.getRandomValues(new Uint8Array(12)));
    state.cfg = Object.assign({}, state.cfg, { dev: { s, h: await devDerive(a, s), v: 2 } });
    E.log(state, by(), 'Sécurité', 'Code développeur modifié');
    commit('Sécurité : code développeur modifié'); if (forced) closeModal(); render(); toast('Code développeur modifié');
  },
  devlater() { closeModal(); ACTIONS.devoff(); toast('Mode développeur fermé : le code doit d\'abord être changé'); },
  devpinreset() { const id = $('#devPin') && $('#devPin').value; if (id) ACTIONS.pinreset({ dataset: { id } }); },
  devoff() { devMode = false; ssSet(DEV_KEY, null); ui.page = null; render(); },
  devtest() {
    const r = selfTest(ui.week);
    openModal(`<h3>Auto-test — semaine du ${dmy(ui.week)}</h3>${r.length ? `<ul class="list">${r.slice(0, 80).map(x => `<li><small>${esc(x)}</small></li>`).join('')}</ul>` : '<p>Tout est conforme : vacations et équipages complets, règles des PS, 1 DISPO + 1 DISPO2 par créneau, repos.</p>'}
      <div class="actions"><button class="btn primary" data-act="close">Fermer</button></div>`);
  },
  async devsync() { await Sync.refresh(); toast('Synchro : ' + Sync.status); render(); },
  devjson() {
    openModal(`<h3>Données brutes</h3><pre class="json">${esc(JSON.stringify(Object.assign({}, state, { cfg: undefined }), null, 1).slice(0, 200000))}</pre>
      <div class="actions"><button class="btn primary" data-act="close">Fermer</button></div>`);
  },
  devclear() {
    if (!confirm('Vider les données locales de cet appareil ? (les données partagées sont conservées)')) return;
    lsSet(LS_KEY, null); KV.del('state').then(() => location.reload());
  },
  chgcode() { ACTIONS.mypin(); },
  lgnext() { openLogin(); },
  lgcreate() { ACTIONS.mypin(); },
  async gact() {
    const u = gradeUser(ui.me), code = ($('#gaCode').value || '').trim();
    if (!u || !code) return;
    if (Guard.wait('gact')) return toast(Guard.blocked('gact'));
    toast('Vérification…');
    let act = await actCheck(ui.me, code); const dev = !act && u.owner && await devCheck(code);
    // v2.8.1 : code créé il y a quelques secondes sur un autre téléphone, pas encore reçu ici → on relit les données avant de refuser
    if (!act && !dev) try { const r = (await Sync.pull())?.state?.gAct?.[ui.me]; if (r) { state.gAct = Object.assign({}, state.gAct, { [ui.me]: r }); act = await actCheck(ui.me, code); } } catch (e) {}
    if (!act && !dev) return toast(Guard.fail('gact', 'Code d\'activation incorrect ou expiré'));
    Guard.ok('gact'); gActivate(ui.me);
    if (dev && !devStrong()) setTimeout(devForce, 400);   // v2.6.3 : activé avec l'ancien code développeur → changement imposé
    if (act) { state.gAct = Object.assign({}, state.gAct); delete state.gAct[ui.me]; }
    session = u.login; ssSet(SS_KEY, session); closeModal();
    E.log(state, by(), 'Accès', `Mode gradé activé sur un téléphone : ${ui.me}`);
    commit('Activation du mode gradé'); render(); toast(`Mode gradé activé — ${u.name || u.login}`);
  },
  async lgok(el) {
    const u = gradeUser(normId(el.dataset.l));
    if (!u || normId(u.login) !== ui.me) return toast('Le mode gradé s\'ouvre depuis ton propre indicatif');
    if (!gActive(ui.me)) { closeModal(); return openLogin(); }
    if (Guard.wait('pin')) return toast(Guard.blocked('pin'));
    if (!await pinCheck(ui.me, $('#lgCode').value.trim())) return toast(Guard.fail('pin'));
    Guard.ok('pin');
    session = u.login; ssSet(SS_KEY, session); closeModal(); render(); Sync.setStatus(Sync.status); toast(`Connecté : ${u.login}`);
  },
});
