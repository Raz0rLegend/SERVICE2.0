/* Planning opérationnel — interface */
'use strict';
const E = window.Engine;
const SEEN_KEY = 'planningOp.seen';
const LS_KEY = 'planningOp.v1', SS_KEY = 'planningOp.session', ME_KEY = 'planningOp.me', TK_KEY = 'planningOp.token', DEV_KEY = 'planningOp.dev', SVC_KEY = 'planningOp.svc', MEAT_KEY = 'planningOp.meAt';
const DEV_HASH = '315399aff3f26ac0bb6579885196ea65d69980950d40ed03f6f086e5e03a5c35';
const VERSION = window.APP_VERSION || '?';
const REPO = { owner: 'Raz0rLegend', repo: 'SERVICE2.0', branch: 'data', path: 'planning.json' };

let state = load();
const ui = { page: null, view: 'ops', week: E.mondayOf(E.todayISO()), group: 'A', me: lsGet(ME_KEY) || '', icsAbs: true };
let session = ssGet(SS_KEY);
let devMode = ssGet(DEV_KEY) === '1';

// ---------- Stockage local ----------
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); return true; } catch (e) { return false; } }
function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
function ssSet(k, v) { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch (e) {} }
function load() {
  try { const raw = lsGet(LS_KEY); if (raw) return E.migrate(JSON.parse(raw)); } catch (e) {}
  return E.defaultState();
}
function save() { if (!lsSet(LS_KEY, JSON.stringify(state))) toast('Enregistrement impossible sur cet appareil'); }

// ---------- Partage via GitHub (branche "data" du dépôt) ----------
const b64enc = str => { const b = new TextEncoder().encode(str); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
const b64dec = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));

// Chiffrement des données partagées : AES-GCM 256, clé dérivée du code service (PBKDF2, 150 000 itérations)
const bytesToB64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const b64ToBytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
const Crypt = {
  code: lsGet(SVC_KEY) || '', key: null,
  async derive(code) {
    const enc = new TextEncoder();
    const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: enc.encode('SERVICE2.0|planning|v1'), iterations: 150000, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  },
  async getKey() { if (!this.key && this.code) this.key = await this.derive(this.code); return this.key; },
  async set(code) { this.code = code; this.key = code ? await this.derive(code) : null; lsSet(SVC_KEY, code || null); },
  async encrypt(obj) {
    const key = await this.getKey(); if (!key) throw new Error('code service manquant');
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
    return { enc: 'AES-GCM', v: 1, iv: bytesToB64(iv), ct: bytesToB64(new Uint8Array(ct)) };
  },
  async decrypt(doc) {
    if (!doc || !doc.enc) return doc;                       // ancien format non chiffré
    const key = await this.getKey(); if (!key) { const e = new Error('code service requis'); e.code = 'NEEDKEY'; throw e; }
    try {
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(doc.iv) }, key, b64ToBytes(doc.ct));
      return JSON.parse(new TextDecoder().decode(pt));
    } catch (err) { const e = new Error('code service incorrect'); e.code = 'BADKEY'; throw e; }
  },
};

const Sync = {
  token: lsGet(TK_KEY) || '',
  tk() { return this.token || (state.cfg && state.cfg.tk) || ''; },
  sha: null, busy: false, queued: null, branchOk: false, status: 'local', at: null, pending: [], timer: null,
  api(path, opt) {
    opt = opt || {};
    const headers = Object.assign({ Accept: 'application/vnd.github+json' }, this.tk() ? { Authorization: 'Bearer ' + this.tk() } : {}, opt.headers || {});
    return fetch(`https://api.github.com/repos/${REPO.owner}/${REPO.repo}${path ? '/' + path : ''}`, Object.assign({}, opt, { headers, cache: 'no-store' }));
  },
  async pull() {
    if (this.tk()) {
      const r = await this.api(`contents/${REPO.path}?ref=${REPO.branch}`);
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      return { state: await Crypt.decrypt(JSON.parse(b64dec(j.content))), sha: j.sha };
    }
    const r = await fetch(`https://raw.githubusercontent.com/${REPO.owner}/${REPO.repo}/${REPO.branch}/${REPO.path}?t=${Date.now()}`, { cache: 'no-store' });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return { state: await Crypt.decrypt(JSON.parse(await r.text())), sha: null };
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
    if (this.busy) { this.queued = msg; return; }
    this.busy = true; this.setStatus('envoi');
    try {
      await this.ensureBranch();
      const body = { message: msg, content: b64enc(JSON.stringify(await Crypt.encrypt(state))), branch: REPO.branch };
      if (this.sha) body.sha = this.sha;
      const r = await this.api(`contents/${REPO.path}`, { method: 'PUT', body: JSON.stringify(body) });
      if (r.ok) { this.sha = (await r.json()).content.sha; this.setStatus('ok'); }
      else if (r.status === 409 || r.status === 422) {
        const rem = await this.pull();
        if (rem) { state = E.migrate(rem.state); this.sha = rem.sha; save(); render(); }
        this.setStatus('ok');
        toast('Un autre gradé a modifié le planning entre-temps : données rechargées. Refais ta dernière modification.');
      } else if (r.status === 401 || r.status === 403) this.setStatus('err', 'jeton refusé');
      else this.setStatus('err', 'HTTP ' + r.status);
    } catch (e) { this.setStatus('err', e.message); if (e.code) showLock(e.code); }
    this.busy = false;
    if (this.queued) { const m = this.queued; this.queued = null; this.push(m); }
  },
  async refresh(silent) {
    if (this.busy || this.pending.length || !$('#modal').classList.contains('hidden')) return;
    try {
      const rem = await this.pull();
      if (rem) {
        const changed = this.tk() ? rem.sha !== this.sha : JSON.stringify(rem.state) !== JSON.stringify(state);
        if (changed) { state = E.migrate(rem.state); this.sha = rem.sha; save(); render(); if (!silent) toast('Planning mis à jour'); }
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
      ok: `🔒 Données partagées chiffrées · à jour à ${t}`,
      read: `🔒 Données partagées chiffrées · à jour à ${t}${isGrade() ? ' — jeton GitHub à ajouter (menu ☰ → Réglages) pour enregistrer' : ''}`,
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
const currentUser = () => (session ? state.users.find(u => u.login === session) : null);
const isGrade = () => !!currentUser();
const isAdmin = () => { const u = currentUser(); return !!u && u.role === 'admin'; };
const by = () => { const u = currentUser(); return u ? (u.name || u.login) : (ui.me || '?'); };
const codeLabel = c => (c === 'DISPO' ? 'DISP' : c === 'DISPO2' ? 'DIS2' : E.OCC[c] ? E.OCC[c].name : c || '');
// famille de couleur d'une position (PS, CP, MV, SBM, SR, JE, WURT, dispo, urgence, CHPG, provisoire, absences)
const famOf = c => {
  if (!c) return '';
  if (E.OCC[c]) return 'H';
  if (E.DISPO_CODES.includes(c)) return 'DI';
  const v = E.vacOf(state, c);
  if (!v) return c;
  if (v.block === 'U') return 'U';
  if (v.block === 'X') return 'X';
  const m = /^(PS|ACP|CP|MV|SBM|SR|JE|WURT)/.exec(c);
  return m ? (m[1] === 'ACP' ? 'CP' : m[1]) : 'X';
};
const catClass = c => (c ? 'v-' + famOf(c) : '');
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
const normId = E.normId;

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

// ---------- Rendu principal ----------
const PAGE_TITLES = { urgence: 'Services d\'urgence et CHPG', newreq: 'Faire une demande', maladie: 'Maladies et accidents du travail', conges: 'Congés annuels (CA)', notifs: 'Notifications', reglages: 'Réglages', demandes: 'Demandes', histo: 'Historique', about: 'À propos', dev: 'Mode dev', svc: 'Code service' };
const GRADE_PAGES = ['urgence', 'maladie', 'conges', 'reglages', 'demandes', 'histo', 'dev', 'svc'];
// un gradé a changé l'indicatif de ce téléphone : on suit le changement
function followRenames() {
  if (!ui.me) return;
  const since = lsGet(MEAT_KEY) || '';
  const list = (state.renames || []).filter(r => r.at > since);
  if (!list.length) return;
  const old = ui.me;
  list.forEach(r => { if (ui.me === r.a) ui.me = r.b; else if (ui.me === r.b) ui.me = r.a; });
  lsSet(MEAT_KEY, list[list.length - 1].at);
  if (ui.me !== old) { lsSet(ME_KEY, ui.me); setTimeout(() => toast(`Ton indicatif est maintenant ${ui.me} (changé par un gradé)`), 300); }
}
function render() {
  followRenames();
  if (!isGrade() && GRADE_PAGES.includes(ui.page)) ui.page = null;
  if (ui.page === 'dev' && !devMode) ui.page = null;
  if (ui.view === 'agents' && !isGrade()) ui.view = 'ops';
  document.querySelector('#tabs [data-view=agents]').hidden = !isGrade();
  $('#who').textContent = isGrade() ? `${by()} · gradé${isAdmin() ? ' (admin)' : ''}` : (ui.me || 'Consultation');
  $('#btnUser').classList.toggle('on', isGrade());
  const nb = notifCount();
  $('#btnBell').hidden = !isGrade() && !ui.me;
  $('#btnPlus').hidden = isGrade() || !ui.me;
  $('#bellN').textContent = nb > 9 ? '9+' : nb; $('#bellN').hidden = !nb;
  if (ui.bell != null && nb > ui.bell) toast('🔔 Nouvelle notification');
  ui.bell = nb;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.view === ui.view));
  const gaps = isGrade() ? gapsAhead() : [], nGap = gaps.reduce((a, g) => a + g.n, 0), ga = $('#gapAlert');
  ga.hidden = !nGap;
  if (nGap) ga.innerHTML = `<b>⚠ ${nGap} poste${nGap > 1 ? 's' : ''} non pourvu${nGap > 1 ? 's' : ''}</b><span>${gaps.slice(0, 4).map(g => `sem. ${dm(g.W)} : ${g.n}`).join(' · ')}${gaps.length > 4 ? ' …' : ''}</span><i>Voir ›</i>`;
  $('#opsN').textContent = nGap > 99 ? '99+' : nGap; $('#opsN').hidden = !nGap;
  const W = ui.week, m = E.morningGroup(state, W);
  $('#weekLabel').textContent = `Semaine du ${dmy(W)}`;
  $('#weekSub').textContent = `Matin : groupe ${m} · Après-midi : groupe ${m === 'A' ? 'B' : 'A'}`;
  $('#weeknav').hidden = !['ops', 'agents'].includes(ui.view);
  // une page (réglages…) recouvre tout l'écran : inutile de reconstruire le tableau dessous (gain net pendant les glisser-déposer)
  if (!ui.page || !$('#view').innerHTML) $('#view').innerHTML = VIEWS[ui.view]();
  const pg = $('#page');
  if (ui.page) {
    $('#pageTitle').textContent = PAGE_TITLES[ui.page];
    const y = $('#pageBody').scrollTop, same = pg.dataset.p === ui.page;
    $('#pageBody').innerHTML = PAGES[ui.page]();
    if (ui.page === 'notifs') markSeen();
    if (ui.page === 'newreq') rqLive();
    if (same) $('#pageBody').scrollTop = y;
    pg.dataset.p = ui.page; pg.classList.remove('hidden');
  } else { pg.classList.add('hidden'); pg.dataset.p = ''; }
  if (!$('#drawer').classList.contains('hidden')) renderDrawer();
  fitTable();
}

const ICON = {
  login: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/>',
  logout: '<path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3M16 17l5-5-5-5M21 12H9"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2"/><circle cx="4.5" cy="12" r="1.2"/><circle cx="4.5" cy="18" r="1.2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  code: '<path d="m8 8-5 4 5 4M16 8l5 4-5 4M14 5l-4 14"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
  sick: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/>',
  plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  alert: '<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17v.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
};
const ico = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;
function renderDrawer() {
  const it = (act, icon, label, extra, cls) => `<button class="ditem ${cls || ''}" data-act="${act}"${extra || ''}>${ico(icon)}<span>${label}</span></button>`;
  const go = (p, icon, label, tag) => `<button class="ditem" data-act="go" data-p="${p}">${ico(icon)}<span>${label}</span>${tag ? `<span class="tagv">${tag}</span>` : ''}</button>`;
  let h = `<div class="dhead"><img src="logo.png" onerror="this.onerror=null;this.src='assets/logo.svg'" alt=""><div><b>SERVICE 2.0</b><small>${isGrade() ? esc(by()) + ' · gradé' + (isAdmin() ? ' (admin)' : '') : 'Consultation'}</small></div></div>`;
  h += isGrade() ? it('logout', 'logout', 'Déconnexion') : it('user', 'login', 'Connexion gradés');
  if (isGrade()) {
    h += '<div class="dsect">Gestion</div>';
    h += go('demandes', 'lock', 'Demandes verrouillées', Object.keys(state.locks).length || '');
    h += go('urgence', 'alert', 'Services d\'urgence / CHPG', (state.urgents || []).filter(u => E.uEnd(u) >= E.todayISO()).length || '');
    h += go('maladie', 'sick', 'Maladies / AT', (state.sick || []).filter(x => x.code !== 'CA' && (!x.to || x.to >= E.todayISO())).length || '');
    h += go('conges', 'sun', 'Congés (CA)', (state.sick || []).filter(x => x.code === 'CA' && x.to >= E.todayISO()).length || '');
    h += go('histo', 'clock', 'Historique des modifications');
    h += go('reglages', 'gear', 'Réglages');
    if (isAdmin()) h += go('svc', 'key', 'Code service', Crypt.code ? 'défini' : 'à définir');
  }
  if (isGrade()) h += go('notifs', 'bell', 'Demandes des agents', notifCount() || '');
  else if (ui.me) { h += go('newreq', 'plus', 'Faire une demande (RC, échange)'); h += go('notifs', 'bell', 'Notifications', notifCount() || ''); }
  h += '<div class="dsect">Application</div>';
  h += `<button class="ditem" data-act="theme">${ico('sun')}<span>Affichage jour / nuit</span><span class="tagv">${Theme.label()}</span></button>`;
  if (ui.me) h += it('mypin', 'key', 'Changer mon code personnel');
  h += it('checkupd', 'refresh', 'Rechercher une mise à jour');
  h += go('about', 'info', 'Changelog', 'v' + esc(VERSION));
  h += devMode ? go('dev', 'code', 'Mode dev', 'actif') : it('devon', 'code', 'Mode dev', '', 'dev');
  $('#drawerBody').innerHTML = h;
}
function openMenu() { renderDrawer(); $('#drawer').classList.remove('hidden'); }
function closeMenu() { $('#drawer').classList.add('hidden'); }

// Premier lancement : choix de l'indicatif (définitif pour un agent, modifiable par un gradé)
function showIdPick() {
  const ids = E.allAgents(state);
  $('#idSel').innerHTML = '<option value="">— Choisir —</option>' + E.GROUPS.map(g =>
    `<optgroup label="Groupe ${g}">${state.order[g].slice().sort((a, b) => a.localeCompare(b, 'fr', { numeric: true })).map(id => `<option>${id}</option>`).join('')}</optgroup>`).join('');
  $('#idErr').textContent = '';
  $('#idpick').classList.toggle('hidden', !ids.length);
}
$('#idForm').addEventListener('submit', e => {
  e.preventDefault();
  const id = $('#idSel').value;
  if (!id) { $('#idErr').textContent = 'Choisis ton indicatif.'; return; }
  if (!confirm(`Confirmer l'indicatif ${id} ? Il ne pourra être changé que par un gradé.`)) return;
  ui.me = id; lsSet(ME_KEY, id); lsSet(MEAT_KEY, new Date().toISOString()); $('#idpick').classList.add('hidden');
  ui.view = 'moi'; render(); toast(`Indicatif ${id} enregistré`);
  pinGate();
});

// Écran du code service (données chiffrées)
function showLock(why) {
  $('#lockErr').textContent = why === 'BADKEY' ? 'Code service incorrect ou modifié : saisis le code en vigueur.' : '';
  $('#lock').classList.remove('hidden');
  setTimeout(() => $('#svcIn').focus(), 80);
}
$('#lockForm').addEventListener('submit', async e => {
  e.preventDefault();
  const code = $('#svcIn').value.trim();
  if (!code) return;
  await Crypt.set(code);
  try {
    const rem = await Sync.pull();
    if (rem) { state = E.migrate(rem.state); Sync.sha = rem.sha; save(); }
    $('#lock').classList.add('hidden'); $('#svcIn').value = '';
    Sync.setStatus(Sync.tk() ? 'ok' : 'read'); render(); toast('Code service enregistré sur ce téléphone');
    pinGate();
  } catch (err) {
    $('#lockErr').textContent = err.code === 'BADKEY' ? 'Code service incorrect.' : 'Connexion impossible : ' + err.message;
  }
});

function notGenerated() {
  return `<div class="card empty">Cette semaine n'est pas encore générée.${isGrade()
    ? '<br><button class="btn primary" data-act="gen">Générer la semaine</button> <button class="btn" data-act="gen4">Générer 4 semaines</button>' : ''}</div>`;
}

function legend() {
  const fams = [['PS', 'PS'], ['CP', 'CPM · ACPM'], ['MV', 'MV'], ['SBM', 'SBM'], ['SR', 'SR'], ['JE', 'JE'], ['WURT', 'WURT'], ['DI', 'Dispo'],
    ['U', 'Urgence'], ['H', 'CHPG'], ['X', 'Provisoire'], ['CS', 'Chef de section'], ['R', 'Repos'], ['RC', 'RC'], ['CA', 'CA'], ['M', 'Maladie'], ['AT', 'Accident du travail']];
  return `<details class="legend"><summary>Légende des couleurs</summary><div>${fams.map(([k, l]) => `<span class="v-${k}">${l}</span>`).join('')}
    <span class="locked">Verrouillé</span><span class="lg-dot">modifié</span></div></details>`;
}

// le tableau occupe la hauteur restante de l'écran : il défile seul, la page n'a plus besoin de défiler
const isTyping = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
function fitTable() {
  const tw = document.querySelector('#view .tablewrap');
  if (!tw || isTyping()) return;               // clavier ouvert : on ne touche pas à la hauteur
  const top = tw.getBoundingClientRect().top + window.scrollY;
  const tabs = $('#tabs').offsetHeight || 0;
  let h = Math.max(240, Math.floor(window.innerHeight - top - tabs - 10));
  tw.style.height = h + 'px';
  const over = (document.scrollingElement || document.documentElement).scrollHeight - window.innerHeight;
  if (over > 0 && h - over >= 240) tw.style.height = (h - over) + 'px';
}
// après la fermeture du clavier : on remet la page en place (le navigateur la laisse parfois décalée) et on recalcule
let settleT;
function settle() {
  clearTimeout(settleT);
  settleT = setTimeout(() => {
    if (isTyping() || !document.querySelector('#view .tablewrap')) return;
    if (window.scrollY) window.scrollTo(0, 0);
    fitTable();
  }, 250);
}
document.addEventListener('focusout', settle, true);
// iPhone : le clavier ne réduit pas l'écran, on cale la fenêtre et les pages sur la zone visible pour qu'elles restent au-dessus du clavier
function fitOverlays() {
  const vv = window.visualViewport; if (!vv) return;
  ['#modal', '#page'].forEach(sel => { const m = $(sel); if (!m) return; m.style.top = vv.offsetTop + 'px'; m.style.height = vv.height + 'px'; m.style.bottom = 'auto'; });
}
if (window.visualViewport) { window.visualViewport.addEventListener('resize', fitOverlays); window.visualViewport.addEventListener('scroll', fitOverlays); }
document.addEventListener('focusin', () => { fitOverlays(); setTimeout(fitOverlays, 300); }, true);
if (window.visualViewport) window.visualViewport.addEventListener('resize', settle);
document.addEventListener('toggle', fitTable, true);
window.addEventListener('resize', settle);
window.addEventListener('orientationchange', () => setTimeout(fitTable, 200));

// texte de l'infobulle : motif du verrou, puis dernière modification
const lockTip = (L, ed) => [L ? `🔒 ${L.motif ? L.motif : 'Verrouillé (sans motif)'}\npar ${L.by}${L.at ? ' le ' + fmtDT(L.at) : ''}` : '', ed ? `Modifié par ${ed.by} le ${fmtDT(ed.at)}` : ''].filter(Boolean).join('\n');
// infobulle immédiate au survol de la souris (plus rapide et plus lisible que l'infobulle du navigateur)
(function () {
  let tip;
  document.addEventListener('mouseover', e => {
    const el = e.target.closest && e.target.closest('[data-tip]');
    if (!el) { if (tip) tip.hidden = true; return; }
    if (!tip) { tip = document.createElement('div'); tip.id = 'tip'; document.body.appendChild(tip); }
    tip.textContent = el.dataset.tip; tip.hidden = false;
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    let x = r.left + r.width / 2 - w / 2, y = r.top - h - 8;
    if (y < 4) y = r.bottom + 8;
    tip.style.left = Math.max(4, Math.min(innerWidth - w - 4, x)) + 'px'; tip.style.top = y + 'px';
  });
  document.addEventListener('scroll', () => { if (tip) tip.hidden = true; }, true);
})();
function cellTd(id, W, d, content, extra) {
  const date = E.addDays(W, d), k = E.key(id, date);
  const L = state.locks[k], ed = state.edits[k];
  const tip = lockTip(L, ed);
  return `<td class="cell ${extra || ''} ${L ? 'locked' : ''}" data-act="cell" data-id="${id}" data-d="${d}"${tip ? ` data-tip="${esc(tip)}"` : ''}>${esc(content)}${ed ? '<i class="dot"></i>' : ''}</td>`;
}

function crewSpan(id, W, d, cls) {
  const k = E.key(id, E.addDays(W, d)), L = state.locks[k], ed = state.edits[k], inf = state.info[id] || {};
  const tip = lockTip(L, ed);
  return `<span class="mate ${cls || ''} ${L ? 'locked' : ''}" data-act="cell" data-id="${id}" data-d="${d}"${tip ? ` data-tip="${esc(tip)}"` : ''}>${id}${inf.f ? '<sup>F</sup>' : ''}${ed ? '<i class="dot"></i>' : ''}</span>`;
}

// bouton protégé (actions destructrices) : 1er appui le cadenas s'ouvre, 2e il disparaît, 3e l'action est lancée
const PAD = '<svg class="pad" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path class="shackle" d="M8 11V7.5a4 4 0 0 1 8 0V11"/><rect x="5" y="11" width="14" height="10" rx="2.5"/></svg>';
const guardBtn = (act, label) => `<button class="tb guard" data-act="guard" data-do="${act}" data-step="0" data-label="${esc(label)}">${PAD}<span>${esc(label)}</span></button>`;
let guardT;
function guardReset() { document.querySelectorAll('.guard').forEach(b => { b.dataset.step = '0'; b.querySelector('span').textContent = b.dataset.label; }); }

// ---------- Vue opérationnelle (par vacation) ----------
function viewOps() {
  const W = ui.week, wk = state.weeks[W];
  if (!wk) return notGenerated();
  const morning = E.morningGroup(state, W), aft = morning === 'A' ? 'B' : 'A';
  const cov = E.coverage(state, W);
  let h = '';
  const nU = cov.reduce((a, c) => a + c.unfilled.length, 0);
  if (isGrade() && nU) {
    h += `<div class="gapcard"><div class="gh">⚠ ${nU} poste${nU > 1 ? 's' : ''} non pourvu${nU > 1 ? 's' : ''} cette semaine</div>
      <ul>${cov.map((c, d) => c.unfilled.length ? `<li><b>${dayLabel(W, d)}</b> ${[...new Set(c.unfilled)].map(v => { const k = c.unfilled.filter(x => x === v).length; return `<span>${esc(codeLabel(v))}${k > 1 ? ' ×' + k : ''}</span>`; }).join('')}</li>` : '').join('')}</ul>
      <div class="actions"><button class="tb" data-act="gapshow">Voir dans le tableau</button></div></div>`;
  }
  h += legend() + `<div class="meta">Généré par ${esc(wk.by)} le ${fmtDT(wk.generatedAt)}</div>`;
  if (isGrade()) h += `<div class="toolbar">${nU ? '<button class="tb blue" data-act="fillgaps"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><span>Compléter</span></button>' : ''}${guardBtn('gen', 'Régénérer')}${guardBtn('gen4', '4 semaines')}${guardBtn('delweek', 'Supprimer')}</div>`;
  h += '<div class="tablewrap"><table class="grid"><thead><tr><th class="sticky">Vacation</th>';
  for (let d = 0; d < 7; d++) {
    const c = cov[d];
    h += `<th>${dayLabel(W, d)}<div class="cov ${c.unfilled.length ? 'bad' : 'ok'}">${c.filled}/${c.total}</div></th>`;
  }
  h += '</tr></thead><tbody>';
  const vacRow = (v, cls, activeOn) => {
    cls = catClass(v);
    let r = `<tr><th class="sticky ${cls}">${esc(codeLabel(v))}${E.isRestricted(state, v) ? ' <span class="tag">CP</span>' : ''}</th>`;
    for (let d = 0; d < 7; d++) {
      if (activeOn && !activeOn(E.addDays(W, d))) { r += '<td class="cell off">·</td>'; continue; }
      const crew = E.whoAll(wk, v, d), cap = E.capOf(state, v);
      if (!crew.length && (E.removedOn(state, v, E.addDays(W, d)) || E.droppable(state).includes(v))) { r += '<td class="cell off" title="Vacation retirée">retirée</td>'; continue; }
      if (!crew.length) { r += `<td class="cell unfilled" data-act="fill" data-v="${v}" data-d="${d}">⚠</td>`; continue; }
      if (cap === 1 && crew.length === 1) { r += cellTd(crew[0], W, d, crew[0], cls); continue; }
      r += `<td class="cell crew ${crew.length < cap ? 'partial' : ''}">${crew.map(id => crewSpan(id, W, d, cls)).join('')}${crew.length < cap ? `<span class="mate unfilled" data-act="fill" data-v="${v}" data-d="${d}">⚠</span>` : ''}</td>`;
    }
    return r + '</tr>';
  };
  for (const b of E.BLOCKS) {
    const g = b.shift === 'M' ? morning : aft;
    h += `<tr class="blockrow"><td colspan="8" class="c-${b.id}"><span class="bl">${b.label} — groupe ${g}</span></td></tr>`;
    b.vacs.forEach(v => { h += vacRow(v, 'c-' + b.id); });
  }
  const extras = state.extraVacs.filter(x => x.from <= E.addDays(W, 6) && x.to >= W);
  if (extras.length) {
    h += '<tr class="blockrow"><td colspan="8" class="c-X"><span class="bl">Vacations provisoires</span></td></tr>';
    extras.forEach(x => { h += vacRow(x.id, 'c-X', date => x.from <= date && date <= x.to); });
  }
  const urg = (state.urgents || []).filter(u => u.from <= E.addDays(W, 6) && E.uEnd(u) >= W);
  if (urg.length) {
    h += '<tr class="blockrow"><td colspan="8" class="c-U"><span class="bl">Services d\'urgence et CHPG</span></td></tr>';
    [...new Set(urg.map(u => u.code))].forEach(code => { h += vacRow(code, E.OCC[code] ? 'c-H' : 'c-U', date => urg.some(u => u.code === code && u.from <= date && date <= E.uEnd(u))); });
  }
  const fx = Object.keys(state.settings.fixed || {}).filter(id => wk.cells[id]);
  if (fx.length) {
    h += '<tr class="blockrow"><td colspan="8" class="c-CS"><span class="bl">Hors rotation</span></td></tr>';
    fx.forEach(id => {
      h += `<tr><th class="sticky v-CS">${id}</th>`;
      for (let d = 0; d < 7; d++) { const c = wk.cells[id][d]; h += cellTd(id, W, d, codeLabel(c), catClass(c)); }
      h += '</tr>';
    });
  }
  h += '<tr class="blockrow"><td colspan="8"><span class="bl">Effectifs du jour</span></td></tr>';
  for (const [label, sh] of [['Dispo matin', 'M'], ['Dispo aprèm', 'A']]) {
    h += `<tr><th class="sticky v-DI">${label}</th>`;
    for (let d = 0; d < 7; d++) {
      const n = cov[d].dispo[sh];
      h += `<td class="cell ${n >= E.DISPO_CODES.length ? '' : 'warn'}" data-act="day" data-d="${d}">${n}</td>`;
    }
    h += '</tr>';
  }
  for (const [label, codes] of [['Repos', ['R', 'RC']], ['CA / M / AT', ['CA', 'M', 'AT']]]) {
    h += `<tr><th class="sticky">${label}</th>`;
    for (let d = 0; d < 7; d++) {
      const n = Object.keys(wk.cells).filter(id => codes.includes(wk.cells[id][d])).length;
      h += `<td class="cell" data-act="day" data-d="${d}">${n}</td>`;
    }
    h += '</tr>';
  }
  h += '</tbody></table></div>';
  return h;
}

// ---------- Vue par agent ----------
function viewAgents() {
  const W = ui.week, wk = state.weeks[W];
  let h = `<div class="row">${E.GROUPS.map(g => `<button class="btn ${ui.group === g ? 'on' : ''}" data-act="group" data-g="${g}">Groupe ${g}</button>`).join('')}
    <span class="hint">★ gradé · CP habilité · F fille · CG chef de groupe · Jr junior</span></div>`;
  if (!wk) return h + notGenerated();
  const year = W.slice(0, 4);
  h += legend() + `<p class="hint" style="margin-top:0">CA · RC = jours restants en ${year} (touche la case pour le détail).</p>`;
  h += `<div class="tablewrap"><table class="grid"><thead><tr><th class="sticky">Agent</th><th title="Restants ${year}">CA · RC</th>`;
  for (let d = 0; d < 7; d++) h += `<th>${dayLabel(W, d)}</th>`;
  h += '</tr></thead><tbody>';
  for (const id of state.order[ui.group]) {
    const inf = state.info[id] || {}, row = wk.cells[id];
    if (!row) continue;
    h += `<tr><th class="sticky">${id}${inf.grade ? '<span class="mk">★</span>' : ''}${inf.cp ? '<span class="mk">CP</span>' : ''}${inf.f ? '<span class="mk">F</span>' : ''}${inf.chef ? '<span class="mk">CG</span>' : ''}${inf.jr ? '<span class="mk">Jr</span>' : ''}</th>`;
    const b = E.balance(state, id, year), neg = v => v < 0 ? ' style="color:var(--danger)"' : '';
    h += `<td class="cell bal" data-act="bal" data-id="${id}" data-y="${year}"><span${neg(b.ca)}>${b.ca}</span><i>·</i><span${neg(b.rc)}>${b.rc}</span></td>`;
    for (let d = 0; d < 7; d++) h += cellTd(id, W, d, codeLabel(row[d]), catClass(row[d]));
    h += '</tr>';
  }
  return h + '</tbody></table></div>';
}

// ---------- Mon planning (consultation) ----------
function viewMoi() {
  const ids = E.allAgents(state);
  let h;
  if (isGrade()) {
    if (!ids.includes(ui.me)) ui.me = ids[0] || '';
    h = `<div class="card"><h2>Mon planning</h2>
      <label class="f">Indicatif affiché<select data-act="me">${ids.map(id => `<option ${id === ui.me ? 'selected' : ''}>${id}</option>`).join('')}</select></label>
      <p class="hint">En tant que gradé, tu peux afficher n'importe quel indicatif. Le choix est mémorisé comme indicatif de ce téléphone.</p></div>`;
  } else {
    if (!ids.includes(ui.me)) return `<div class="card empty">Aucun indicatif choisi sur ce téléphone.<br><button class="btn primary" data-act="idpick">Choisir mon indicatif</button></div>`;
    h = `<div class="card"><h2>Mon planning</h2><div class="meid">${esc(ui.me)}</div>
      <p class="hint">Indicatif de ce téléphone. Pour le modifier, demande à un gradé.</p></div>`;
  }
  if (!isGrade()) h += `<div class="card"><h2>Demandes</h2><p class="hint">RC spécial ou échange de vacation avec un collègue : les gradés reçoivent une notification et tu es prévenu dès qu'ils ont répondu.</p><button class="btn primary wide" data-act="go" data-p="newreq">Faire une demande</button></div>`;
  if (ids.includes(ui.me)) {
    const y = E.todayISO().slice(0, 4), b = E.balance(state, ui.me, y);
    h += `<div class="card"><h2>Mes compteurs ${y}</h2><ul class="list">
      <li><span>CA restants<br><small>${b.caUsed} posé(s) sur ${b.caRight}</small></span><span class="pill v-CA">${b.ca}</span></li>
      <li><span>RC restants<br><small>${b.rcUsed} posé(s) · crédit ${b.rcCredit}</small></span><span class="pill v-RC">${b.rc}</span></li></ul></div>`;
  }
  const start = E.mondayOf(E.todayISO());
  for (let w = 0; w < 4; w++) {
    const W = E.addDays(start, 7 * w), wk = state.weeks[W];
    h += `<div class="card"><h2>Semaine du ${dmy(W)}</h2>`;
    if (!wk || !wk.cells[ui.me]) { h += '<p class="hint">Pas encore publiée.</p></div>'; continue; }
    h += '<ul class="list daylist">';
    for (let d = 0; d < 7; d++) {
      const date = E.addDays(W, d), c = wk.cells[ui.me][d], hr = E.hoursFor(state, ui.me, W, c);
      const L = state.locks[E.key(ui.me, date)];
      h += `<li><span>${dayLabel(W, d)}<br><small>${esc(vacLabel(c))}${hr && !E.vacOf(state, c) ? ` · ${hr.start}–${hr.end}` : ''}</small></span>
        <span class="code ${catClass(c)} ${L ? 'locked' : ''}">${codeLabel(c)}</span></li>`;
    }
    h += '</ul></div>';
  }
  h += `<div class="card"><h2>Google Agenda</h2>
    <label class="chk"><input type="checkbox" data-act="icsabs" ${ui.icsAbs ? 'checked' : ''}> Inclure repos, CA et maladie</label>
    <button class="btn primary" data-act="ics">Exporter mon planning (.ics)</button>
    <p class="hint">Sur ordinateur : Google Agenda → Paramètres → Importer. Sur iPhone : ouvrir le fichier l'ajoute au Calendrier.
    La mise à jour automatique (abonnement) viendra avec l'hébergement sécurisé.</p></div>`;
  return h;
}

function buildICS(id, withAbs) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Planning operationnel//FR', 'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH', `X-WR-CALNAME:Service ${id}`, 'X-WR-TIMEZONE:Europe/Monaco'];
  const from = E.mondayOf(E.todayISO());
  let n = 0;
  Object.keys(state.weeks).sort().filter(W => W >= from).forEach(W => {
    const row = state.weeks[W].cells[id];
    if (!row) return;
    row.forEach((c, d) => {
      const date = E.addDays(W, d), ymd = date.replace(/-/g, '');
      const hr = E.hoursFor(state, id, W, c);
      const ev = ['BEGIN:VEVENT', `UID:${id}-${date}@planning-op`, `DTSTAMP:${stamp}`];
      if (hr) {
        ev.push(`DTSTART;TZID=Europe/Monaco:${ymd}T${hr.start.replace(':', '')}00`,
          `DTEND;TZID=Europe/Monaco:${ymd}T${hr.end.replace(':', '')}00`, `SUMMARY:${c === 'DISPO' ? 'Dispo' : c === 'DISPO2' ? 'Dispo 2' : c}`);
      } else if (withAbs && c) {
        const nx = E.addDays(date, 1).replace(/-/g, '');
        ev.push(`DTSTART;VALUE=DATE:${ymd}`, `DTEND;VALUE=DATE:${nx}`, `SUMMARY:${E.SPECIALS[c] ? E.SPECIALS[c].label : c}`, 'TRANSP:TRANSPARENT');
      } else return;
      L.push(...ev, 'END:VEVENT'); n++;
    });
  });
  L.push('END:VCALENDAR');
  return { text: L.join('\r\n'), n };
}

// ---------- Demandes / verrous ----------
function viewDemandes() {
  const ids = E.allAgents(state);
  const sat = E.addDays(ui.week, 5), sun = E.addDays(ui.week, 6);
  const codes = ['R', 'RC', 'CA', 'M', 'AT', 'DISPO', 'DISPO2', ...E.ALL_VACS, ...state.extraVacs.map(x => x.id)];
  let h = `<div class="card"><h2>Nouvelle demande verrouillée</h2>
    <div class="row">
      <label class="f">Agent<select id="dqId">${ids.map(id => `<option>${id}</option>`).join('')}</select></label>
      <label class="f">Position<select id="dqCode">${codes.map(c => `<option value="${c}">${c}${E.SPECIALS[c] ? ' — ' + E.SPECIALS[c].label : ''}</option>`).join('')}</select></label>
    </div>
    <div class="row">
      <label class="f">Du<input type="date" id="dqFrom" value="${sat}"></label>
      <label class="f">Au<input type="date" id="dqTo" value="${sun}"></label>
    </div>
    <label class="f">Motif (facultatif)<input id="dqMotif" placeholder="ex. week-end demandé"></label>
    <div class="actions"><button class="btn primary" data-act="addlock">Verrouiller</button></div>
    <p class="hint">Le verrou est respecté à chaque génération. Si la semaine est déjà générée, la case est mise à jour tout de suite.</p></div>`;
  const today = E.todayISO();
  const locks = Object.entries(state.locks).map(([k, L]) => { const [id, date] = k.split('|'); return Object.assign({ k, id, date }, L); })
    .filter(x => x.date >= E.addDays(today, -31)).sort((a, b) => (a.date + a.id).localeCompare(b.date + b.id));
  h += `<div class="card"><h2>Demandes en cours (${locks.length})</h2><ul class="list">`;
  h += locks.map(x => `<li><span><b>${x.id}</b> · ${E.DAYS[(E.parse(x.date).getUTCDay() + 6) % 7]} ${dmy(x.date)} · <span class="locked" style="padding:1px 5px;border-radius:4px">${x.code}</span>
      <br><small>${esc(x.motif)} — par ${esc(x.by)} le ${fmtDT(x.at)}</small></span>
      <button class="btn small danger" data-act="unlock" data-k="${esc(x.k)}">Retirer</button></li>`).join('') || '<li><small>Aucune demande.</small></li>';
  return h + '</ul></div>';
}

// ---------- Historique ----------
function viewHisto() {
  const items = state.log.slice(-400).reverse();
  return `<div class="card"><h2>Historique des modifications</h2><ul class="list">${items.map(l =>
    `<li><span><b>${esc(l.action)}</b> — ${esc(l.detail)}<br><small>${esc(l.by)} · ${fmtDT(l.at)}</small></span></li>`).join('')
    || '<li><small>Rien pour l\'instant.</small></li>'}</ul></div>`;
}

// ---------- Effectif : tuiles déplaçables (priorité, groupe, indicatif, création, suppression) ----------
const FLAGS = [['grade', '★', 'Gradé'], ['cp', 'CP', 'Habilité CP'], ['f', 'F', 'Fille'], ['chef', 'CG', 'Chef de groupe'], ['jr', 'Jr', 'Junior']];
function effectifBoard() {
  const col = g => {
    const ord = state.order[g], nG = ord.filter(id => (state.info[id] || {}).grade).length;
    return `<div class="bcol" data-g="${g}"><div class="bhead"><b>Groupe ${g}</b><small>${nG} gradé(s) · ${ord.length - nG} agent(s)</small></div>
      <div class="tiles" data-g="${g}">${ord.map((id, i) => { const inf = state.info[id] || {};
        return `<div class="tile ${inf.grade ? 'gr' : ''} ${inf.jr ? 'jr' : ''}" data-id="${id}"><span class="hd" aria-label="Déplacer">⠿</span><span class="rk">${i + 1}</span>
          <button class="tid" data-act="tedit" data-id="${id}">${esc(id)}</button><span class="fl">${FLAGS.filter(([k]) => inf[k]).map(([k, t]) => `<i class="f-${k}">${t}</i>`).join('')}${((state.settings.fixed || {})[id] || {}).code === 'CS' ? '<i class="f-cs">CS</i>' : ''}${((state.settings.restFixed || {})[id] || []).length ? `<i class="f-rf" title="Repos fixes">R ${state.settings.restFixed[id].map(d => E.DAYS[d].slice(0, 2)).join('·')}</i>` : ''}</span>
          <button class="tx" data-act="tdel" data-id="${id}" aria-label="Supprimer ${id}">✕</button></div>`; }).join('')}</div>
      <div class="tadd"><input id="nw${g}" placeholder="Nouvel indicatif" autocapitalize="characters" autocomplete="off"><button class="tb blue" data-act="tadd" data-g="${g}">＋ Ajouter</button></div></div>`;
  };
  const nb = g => state.order[g].length;
  return fold('eff', 'Effectif et priorité', `
    <p class="hint">Du plus prioritaire (en haut) au moins prioritaire. <b>Glisse une tuile</b> par sa poignée ⠿ pour la classer ou la faire passer dans l'autre groupe. <b>Touche l'indicatif</b> pour le renommer, changer son groupe, son rang ou ses cases (★ gradé, CP, F, chef, junior) et ses jours de repos fixes. <b>✕</b> deux fois pour supprimer. Après un changement de groupe, régénère les semaines à venir.</p>
    <div class="board">${col('A')}${col('B')}</div>`, `A ${nb('A')} · B ${nb('B')}`);
}
function openTile(id) {
  const inf = state.info[id] || {}, g = E.groupOf(id, state), rf = (state.settings.restFixed || {})[id] || [], cs = ((state.settings.fixed || {})[id] || {}).code === 'CS';
  openModal(`<h3>Fonctionnaire ${esc(id)}</h3>
    <div class="row">
      <label class="f">Indicatif<input id="teId" value="${esc(id)}" autocapitalize="characters" autocomplete="off"></label>
      <label class="f">Groupe<select id="teG">${E.GROUPS.map(x => `<option ${x === g ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <label class="f">Rang<input type="number" id="teRk" min="1" max="${state.order[g].length}" value="${state.order[g].indexOf(id) + 1}"></label>
    </div>
    <div class="row">${FLAGS.map(([k, t, l]) => `<label class="mini"><input type="checkbox" class="teF" value="${k}" ${inf[k] ? 'checked' : ''}>${t} ${l}</label>`).join('')}</div>
    <label class="chk"><input type="checkbox" id="teCS" ${cs ? 'checked' : ''}> Chef de section (CS 09h–17h, hors rotation, repos = jours fixes ci-dessous ou mer. + jeu.)</label>
    <h3 class="sub">Jours de repos fixes</h3>
    <div class="row">${E.DAYS.map((n, d) => `<label class="mini"><input type="checkbox" class="teR" value="${d}" ${rf.includes(d) ? 'checked' : ''}>${n}</label>`).join('')}</div>
    <p class="hint">Ex. samedi + dimanche : ces jours sont toujours en repos à la génération (ils comptent dans les 2 repos minimum). Laisser vide = repos tirés normalement.</p>
    <p class="hint">Nouvel indicatif déjà pris : les deux fonctionnaires échangent leurs indicatifs. Planning, verrous, maladies, demandes et droits suivent la personne ; son téléphone bascule tout seul.</p>
    <h3 class="sub">Code personnel</h3><p class="hint">${pinHash(id) ? 'Code créé.' : 'Pas encore de code (il le choisira à sa prochaine ouverture).'}</p>
    ${pinHash(id) ? `<div class="actions" style="justify-content:flex-start;margin-top:0"><button class="btn small danger" data-act="pinreset" data-id="${esc(id)}">Réinitialiser son code</button></div>` : ''}
    <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn primary" data-act="tsave" data-id="${esc(id)}">Enregistrer</button></div>`);
}
let delArm = null, delT;
// glisser-déposer des tuiles (souris : toute la tuile ; doigt : la poignée ⠿)
(function () {
  let drag = null;
  const pageBody = () => $('#pageBody');
  document.addEventListener('pointerdown', e => {
    const t = e.target.closest('.tile'); if (!t || e.button > 0) return;
    if (e.target.closest('button')) return;
    if (e.pointerType !== 'mouse' && !e.target.closest('.hd')) return;
    drag = { t, id: t.dataset.id, x: e.clientX, y: e.clientY, on: false, pid: e.pointerId };
  });
  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.pid) return;
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      const r = drag.t.getBoundingClientRect();
      drag.on = true; drag.dx = e.clientX - r.left; drag.dy = e.clientY - r.top;
      drag.ghost = drag.t.cloneNode(true); drag.ghost.classList.add('ghost'); drag.ghost.style.width = r.width + 'px';
      document.body.appendChild(drag.ghost);
      drag.ph = document.createElement('div'); drag.ph.className = 'tile ph'; drag.ph.style.height = r.height + 'px';
      drag.t.after(drag.ph); drag.t.classList.add('lift');
    }
    e.preventDefault();
    drag.ghost.style.left = (e.clientX - drag.dx) + 'px'; drag.ghost.style.top = (e.clientY - drag.dy) + 'px';
    const pb = pageBody(), br = pb.getBoundingClientRect();
    if (e.clientY < br.top + 50) pb.scrollTop -= 14; else if (e.clientY > br.bottom - 50) pb.scrollTop += 14;
    // colonne visée : celle sous le pointeur (ou la plus proche horizontalement) ; on ne bouge pas l'emplacement hors du tableau
    drag.ghost.style.display = 'none';
    const under = document.elementFromPoint(e.clientX, e.clientY);
    drag.ghost.style.display = '';
    const col = under && under.closest('.bcol');
    let box = col ? col.querySelector('.tiles') : null;
    if (!box) {
      const boxes = [...document.querySelectorAll('.board .tiles')], hit = boxes.find(b => { const r = b.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right; });
      if (!hit) return;
      box = hit;
    }
    // emplacement = avant la première tuile dont le milieu est sous le pointeur (les interstices et l'emplacement lui-même ne renvoient plus en bas de liste)
    const tiles = [...box.querySelectorAll('.tile:not(.ph):not(.lift)')];
    // (marche en liste simple comme en grille à plusieurs colonnes : on lit les tuiles ligne par ligne)
    const multi = tiles.length > 1 && Math.abs(tiles[0].getBoundingClientRect().top - tiles[1].getBoundingClientRect().top) < 4;
    const next = tiles.find(t => { const r = t.getBoundingClientRect();
      return multi ? e.clientY < r.top || (e.clientY <= r.bottom && e.clientX < r.left + r.width / 2) : e.clientY < r.top + r.height / 2; });
    if (next) { if (drag.ph.nextElementSibling !== next) next.before(drag.ph); }
    else if (box.lastElementChild !== drag.ph) box.appendChild(drag.ph);
  }, { passive: false });
  const end = (e, cancel) => {
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.on) return;
    if (cancel) { d.ghost.remove(); d.ph.remove(); d.t.classList.remove('lift'); return; }   // glissement interrompu : rien ne bouge
    d.ghost.remove(); d.t.classList.remove('lift');
    const box = d.ph.closest('.tiles'), g = box.dataset.g;
    const idx = [...box.children].filter(x => x !== d.t).indexOf(d.ph);
    d.ph.remove();
    const r = E.moveAgentTo(state, d.id, g, idx, by());
    if (!r.ok) return render();
    commit(r.moved ? `${d.id} → groupe ${g}` : `Priorité ${d.id}`); render();
    toast(r.moved ? `${d.id} passe dans le groupe ${g} — régénère les semaines à venir` : `${d.id} : rang ${idx + 1}`);
  };
  document.addEventListener('pointerup', e => end(e)); document.addEventListener('pointercancel', e => end(e, true));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && drag) end(e, true); });
})();

// ---------- Réglages ----------
// bloc repliable : une ligne avec une flèche, ouvert à la demande (l'état ouvert/fermé est gardé)
const folds = {};
const fold = (k, title, body, badge) => `<details class="card fold" data-fold="${k}" ${folds[k] ? 'open' : ''}><summary><h2>${title}</h2>${badge ? `<span class="tagv">${badge}</span>` : ''}</summary>${body}</details>`;
document.addEventListener('toggle', e => { const d = e.target; if (d.dataset && d.dataset.fold) folds[d.dataset.fold] = d.open; }, true);
function viewReglages() {
  const s = state.settings;
  let h = `<div class="card"><h2>Mon accès</h2><p class="hint">Connecté en tant que <b>${esc(session)}</b>.</p>
    <button class="btn" data-act="chgcode">Changer mon code</button></div>`;
  h += effectifBoard();

  h += fold('prov', `Vacations provisoires`, `
    <p class="hint">Pour un renfort ou un événement : la vacation est ajoutée aux jours indiqués et pourvue à la prochaine génération (pense à régénérer la semaine).</p>
    <ul class="list">${state.extraVacs.map(x => `<li><span><b>${esc(x.id)}</b> · ${x.start}–${x.end} · ${x.shift === 'M' ? 'groupe du matin' : "groupe de l'après-midi"}${x.cp ? ' · CP' : ''}
      <br><small>du ${dmy(x.from)} au ${dmy(x.to)} — créée par ${esc(x.by)}</small></span>
      <button class="btn small danger" data-act="delextra" data-v="${esc(x.id)}">Suppr.</button></li>`).join('') || '<li><small>Aucune.</small></li>'}</ul>
    <div class="row" style="margin-top:8px">
      <label class="f">Code<input id="xvId" placeholder="ex. RENF1" autocapitalize="characters"></label>
      <label class="f">Groupe<select id="xvShift"><option value="M">Groupe du matin</option><option value="A">Groupe de l'après-midi</option></select></label>
    </div>
    <div class="row">
      <label class="f">Début<input type="time" id="xvStart" value="09:00"></label>
      <label class="f">Fin<input type="time" id="xvEnd" value="17:00"></label>
    </div>
    <div class="row">
      <label class="f">Du<input type="date" id="xvFrom" value="${ui.week}"></label>
      <label class="f">Au<input type="date" id="xvTo" value="${E.addDays(ui.week, 6)}"></label>
    </div>
    <label class="chk"><input type="checkbox" id="xvCp"> Réservée aux habilités CP</label>
    <div class="actions"><button class="btn primary" data-act="addextra">Créer</button></div>`);

  // Retrait de vacations quand le service est trop chargé
  const drop = E.droppable(state);
  const allVacs = E.ALL_VACS.concat(state.extraVacs.map(x => x.id));
  h += fold('ret', `Retrait de vacations (service chargé)`, `
    <p class="hint"><b>Automatique</b> : si l'effectif ne suffit pas, ces vacations sont laissées en dernier et affichées « retirées » (pas comme un trou).</p>
    <div class="row">${allVacs.filter(v => E.vacOf(state, v) && E.vacOf(state, v).shift === 'A' || ['SR1', 'SR2', 'JE1', 'JE2'].includes(v) || drop.includes(v)).map(v => `<label class="mini"><input type="checkbox" class="dropCk" value="${v}" ${drop.includes(v) ? 'checked' : ''}>${v}</label>`).join('')}</div>
    <div class="actions"><button class="btn" data-act="savedrop">Enregistrer</button></div>
    <p class="hint" style="margin-top:12px"><b>Manuel</b> : retirer une vacation sur une période (elle n'est plus pourvue).</p>
    <ul class="list">${(state.removed || []).map((x, i) => `<li><span><b>${x.code}</b> retirée du ${dmy(x.from)} au ${dmy(x.to)}<br><small>par ${esc(x.by)}</small></span><button class="btn small danger" data-act="delrem" data-i="${i}">Rétablir</button></li>`).join('') || '<li><small>Aucun retrait.</small></li>'}</ul>
    <div class="row" style="margin-top:8px">
      <label class="f">Vacation<select id="rmCode">${allVacs.map(v => `<option ${v === 'SR3' ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="f">Du<input type="date" id="rmFrom" value="${ui.week}"></label>
      <label class="f">Au<input type="date" id="rmTo" value="${E.addDays(ui.week, 6)}"></label>
    </div>
    <div class="actions"><button class="btn primary" data-act="addrem">Retirer</button></div>`);

  // Droits particuliers : créneau imposé, vacation imposée
  const sl = s.shiftLock || {}, ids = E.allAgents(state);
  const allCodes = E.ALL_VACS.concat(state.extraVacs.map(x => x.id)).concat(Object.keys(E.OCC)).concat(['DISPO', 'DISPO2', 'R', 'RC', 'CA', 'AT']);
  h += fold('droits', `Droits particuliers`, `
    <p class="hint"><b>Créneau imposé</b> : l'agent travaille toujours l'après-midi (ou toujours le matin), quelle que soit la semaine de son groupe.</p>
    <ul class="list">${Object.keys(sl).map(id => `<li><span><b>${id}</b> · toujours ${sl[id] === 'A' ? "l'après-midi" : 'le matin'}</span>
      <button class="btn small danger" data-act="delshl" data-id="${id}">Retirer</button></li>`).join('') || '<li><small>Aucun.</small></li>'}</ul>
    <div class="row" style="margin-top:8px">
      <label class="f">Agent<select id="slId">${ids.filter(id => !sl[id]).map(id => `<option>${id}</option>`).join('')}</select></label>
      <label class="f">Créneau<select id="slSh"><option value="A">Toujours l'après-midi</option><option value="M">Toujours le matin</option></select></label>
    </div>
    <div class="actions"><button class="btn primary" data-act="addshl">Ajouter</button></div>
    <p class="hint" style="margin-top:14px"><b>Vacation imposée</b> : l'agent tient cette vacation tous les jours de la période (repos minimum non garanti : ajoute des R par les demandes verrouillées si besoin).</p>
    <ul class="list">${(state.forces || []).map((f, i) => `<li><span><b>${f.id}</b> · <span class="pill ${catClass(f.code)}">${esc(codeLabel(f.code))}</span> du ${dmy(f.from)} au ${dmy(f.to)}<br><small>par ${esc(f.by)}</small></span>
      <button class="btn small danger" data-act="delforce" data-i="${i}">Retirer</button></li>`).join('') || '<li><small>Aucune.</small></li>'}</ul>
    <div class="row" style="margin-top:8px">
      <label class="f">Agent<select id="fcId">${ids.map(id => `<option>${id}</option>`).join('')}</select></label>
      <label class="f">Vacation<select id="fcCode">${allCodes.map(c => `<option value="${c}">${c}${E.vacOf(state, c) ? ' · ' + esc(E.vacOf(state, c).label) : ''}</option>`).join('')}</select></label>
    </div>
    <div class="row">
      <label class="f">Du<input type="date" id="fcFrom" value="${ui.week}"></label>
      <label class="f">Au<input type="date" id="fcTo" value="${E.addDays(ui.week, 6)}"></label>
    </div>
    <div class="actions"><button class="btn primary" data-act="addforce">Imposer</button></div>
    <p class="hint">Régénère les semaines concernées après une modification.</p>`);

  // Repos fixes : jours de repos garantis chaque semaine, posés avant la génération
  const rfx = s.restFixed || {};
  h += fold('rf', 'Repos fixes', `<p class="hint">Jours de repos garantis chaque semaine (ex. A18 : mardi et jeudi), posés avant la génération. Valable pour les agents comme pour les gradés. Aussi réglable en touchant l'indicatif dans « Effectif et priorité ».</p>
    <ul class="list">${Object.keys(rfx).map(id => `<li><span><b>${id}</b> · ${rfx[id].map(d => E.DAYS[d]).join(', ')}</span><button class="btn small danger" data-act="delrf" data-id="${id}">Retirer</button></li>`).join('') || '<li><small>Aucun.</small></li>'}</ul>
    <div class="row" style="margin-top:8px"><label class="f">Fonctionnaire<select id="rfId">${E.allAgents(state).filter(id => !rfx[id]).map(id => `<option>${id}</option>`).join('')}</select></label></div>
    <div class="row">${E.DAYS.map((n, d) => `<label class="mini"><input type="checkbox" class="rfDay" value="${d}">${n}</label>`).join('')}</div>
    <div class="actions"><button class="btn primary" data-act="addrf">Ajouter</button></div>`, Object.keys(rfx).length);

  const fixed = s.fixed || {};
  const fdays = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  h += fold('hors', `Hors rotation (horaire fixe)`, `
    <p class="hint">Ces agents ne sont pas dans le tirage général : même horaire chaque semaine, repos les jours indiqués. Régénère la semaine après une modification.</p>
    <ul class="list">${Object.keys(fixed).map(id => { const f = fixed[id]; return `<li><span><b>${id}</b> · ${esc(f.code || 'CS')} ${f.start}–${f.end}
      <br><small>Repos : ${(f.off || []).map(d => fdays[d]).join(', ') || 'aucun'}</small></span>
      <button class="btn small danger" data-act="delfixed" data-id="${id}">Retirer</button></li>`; }).join('') || '<li><small>Aucun.</small></li>'}</ul>
    <div class="row" style="margin-top:8px">
      <label class="f">Agent<select id="fxId">${E.allAgents(state).filter(id => !fixed[id]).map(id => `<option>${id}</option>`).join('')}</select></label>
      <label class="f">Code<input id="fxCode" value="CS" autocapitalize="characters"></label>
    </div>
    <div class="row">
      <label class="f">Début<input type="time" id="fxStart" value="09:00"></label>
      <label class="f">Fin<input type="time" id="fxEnd" value="17:00"></label>
    </div>
    <div class="row">${fdays.map((n, d) => `<label class="mini"><input type="checkbox" class="fxOff" value="${d}" ${d === 2 || d === 3 ? 'checked' : ''}>${n}</label>`).join('')}<span class="hint">= jours de repos</span></div>
    <div class="actions"><button class="btn primary" data-act="addfixed">Ajouter</button></div>`);

  h += fold('cycle', `Cycle et règles`, `
    <div class="row">
      <label class="f">Lundi où le groupe A est du matin<input type="date" id="stCycle" value="${s.cycleStart}"></label>
      <label class="f">Repos minimum / semaine<input type="number" min="0" max="5" id="stRest" value="${s.restDays}"></label>
    </div>
    <p class="hint">Chaque jour et pour chaque créneau : 1 DISPO et 1 DISPO2. Tous les autres sont en repos (au moins le minimum ci-dessus, davantage si l'effectif le permet).</p>
    <div class="row">
      <label class="f">Poids de l'ancienneté<select id="stJitter">
        ${[[0, 'Stricte'], [0.08, 'Forte'], [0.15, 'Légère'], [0.35, 'Faible'], [1, 'Aucune (tirage)']].map(([v, l]) =>
          `<option value="${v}" ${+s.jitter === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="f">Bonus gradé (places)<input type="number" min="0" max="60" id="stBoost" value="${s.gradeBoost}"></label>
    </div>
    <div class="row">
      <label class="f">Filles minimum dans les PS (par créneau)<input type="number" min="0" max="4" id="stFem" value="${s.minFemPS != null ? s.minFemPS : 1}"></label>
      <label class="f">Jours travaillés par gradé / semaine<input type="number" min="1" max="6" step="0.5" id="stGDays" value="${s.gradeDays != null ? s.gradeDays : 4}"></label>
    </div>
    <p class="hint">Filles : au moins ce nombre dans les 4 PS du matin et dans les 4 PS de l'après-midi, chaque jour quand l'effectif le permet (jamais deux dans le même PS). Gradés : les jours en plus de CPM / CPAM, PS1 et PS4, ils tiennent un PS2 / PS3.</p>
    <div class="actions"><button class="btn primary" data-act="savesettings">Enregistrer</button></div>`);

  let pv = '';
  for (const [sh, titre] of [['M', 'matin'], ['A', 'après-midi']]) {
    const list = s.priority.filter(v => E.vacOf(state, v) && E.vacOf(state, v).shift === sh);
    pv += `<h3 class="sub">${titre === 'matin' ? 'Matin' : 'Après-midi'}</h3>
      <p class="hint">1 = la plus recherchée du ${titre === 'matin' ? 'matin' : "l'après-midi"}. Les plus anciens sont servis en premier. Les gradés prennent CPM / CPAM (s'ils sont habilités) puis un PS chacun dans cet ordre ; les agents complètent les équipages et le reste.</p>
      <ul class="list prio">${list.map((v, i) => `<li><span><span class="num">${i + 1}.</span><b class="${catClass(v)}" style="padding:1px 5px;border-radius:4px">${v}</b> <small>${esc(vacLabel(v))}</small></span>
        <span><button class="btn small" data-act="prio" data-v="${v}" data-dir="-1" ${i === 0 ? 'disabled' : ''}>↑</button>
        <button class="btn small" data-act="prio" data-v="${v}" data-dir="1" ${i === list.length - 1 ? 'disabled' : ''}>↓</button></span></li>`).join('')}</ul>`;
  }
  h += fold('prio', 'Priorité des vacations', pv);

  h += fold('partage', `Partage des données`, `
    <p class="hint">Les modifications sont enregistrées dans le dépôt GitHub (branche « data »), chiffrées avec le code service. Pour écrire, chaque appareil de gradé a besoin d'un jeton GitHub (accès au seul dépôt SERVICE2.0, droit « Contents : Read and write »). Le jeton reste sur cet appareil.</p>
    <label class="f">Jeton GitHub<input type="password" id="tkIn" value="${esc(Sync.token)}" autocomplete="off" placeholder="github_pat_…"></label>
    <div class="actions">${Sync.token ? '<button class="btn danger" data-act="tkdel">Retirer</button>' : ''}<button class="btn primary" data-act="tksave">Enregistrer et tester</button></div>
    ${isAdmin() ? `<h2 style="margin-top:14px">Jeton partagé</h2>
      <p class="hint">${state.cfg && state.cfg.tk ? '✅ Un jeton est partagé : tous les téléphones (gradés et agents) peuvent enregistrer, sans saisir de jeton. Nécessaire pour les demandes des agents.' : 'Aucun jeton partagé : seuls les téléphones avec un jeton peuvent enregistrer, et les agents ne peuvent pas envoyer de demandes.'}
      Le jeton est stocké chiffré avec le code service : toute personne qui connaît ce code peut techniquement le récupérer. À réserver à la phase de test.</p>
      <div class="actions">${state.cfg && state.cfg.tk ? '<button class="btn danger" data-act="tkunshare">Arrêter le partage</button>' : `<button class="btn primary" data-act="tkshare" ${Sync.token ? '' : 'disabled'}>Partager mon jeton avec tous</button>`}</div>` : ''}`);

  if (isAdmin()) {
    h += fold('admin', `Accès gradés`, `<ul class="list">${state.users.map((u, i) => `<li><span><b>${esc(u.login)}</b> — ${esc(u.name)}
        <br><small>${u.role === 'admin' ? 'Administrateur' : 'Gradé'} · ${u.hash ? 'code créé' : 'code à créer à la 1re connexion'}</small></span>
        <span><button class="btn small" data-act="resetcode" data-i="${i}">Réinit. code</button>
        ${u.login !== session ? `<button class="btn small danger" data-act="deluser" data-i="${i}">Suppr.</button>` : ''}</span></li>`).join('')}</ul>
      <div class="row" style="margin-top:8px">
        <label class="f">Nom d'accès<input id="nuLogin" autocapitalize="characters"></label>
        <label class="f">Nom affiché<input id="nuName"></label>
        <label class="f">Rôle<select id="nuRole"><option value="grade">Gradé</option><option value="admin">Administrateur</option></select></label>
      </div><div class="actions"><button class="btn primary" data-act="adduser">Ajouter</button></div>`);
  }

  h += fold('sauv', `Sauvegarde`, `
    <div class="row"><button class="btn" data-act="export">Exporter (.json)</button>
    <label class="btn">Importer…<input type="file" accept=".json,application/json" id="importFile" hidden></label>
    ${isAdmin() ? '<button class="btn danger" data-act="reset">Tout réinitialiser</button>' : ''}</div>`);
  return h;
}

function changelogHtml() {
  return (window.CHANGELOG || []).map(c => `<h4>v${esc(c.v)} <small style="color:#888;font-weight:400">— ${dmy(c.date)}</small></h4>
    <ul>${c.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`).join('');
}

function viewDev() {
  const json = JSON.stringify(state);
  const n = k => Object.keys(state[k]).length;
  return `<div class="card devbox"><h2>Mode dev</h2>
    <ul class="list">
      <li><small>Version</small><b>${esc(VERSION)}</b></li>
      <li><small>Données</small><b>${(json.length / 1024).toFixed(1)} Ko · ${n('weeks')} sem. · ${n('locks')} verrous · ${state.log.length} logs</b></li>
      <li><small>Dépôt</small><b>${REPO.owner}/${REPO.repo} @ ${REPO.branch}</b></li>
      <li><small>Synchro</small><b>${esc(Sync.status)} · jeton ${Sync.token ? 'local' : state.cfg && state.cfg.tk ? 'partagé' : 'non'} · sha ${esc((Sync.sha || '—').slice(0, 7))}</b></li>
      <li><small>Semaine / index</small><b>${ui.week} · ${E.weekIndex(state, ui.week)} · matin ${E.morningGroup(state, ui.week)}</b></li>
    </ul>
    <h3 class="sub">Code oublié : réinitialiser un accès</h3>
    <div class="row"><label class="f">Accès<select id="devUser">${state.users.map((u, i) => `<option value="${i}">${esc(u.login)}${u.hash ? '' : ' (pas encore de code)'}</option>`).join('')}</select></label></div>
    <div class="actions"><button class="btn" data-act="devreset">Réinitialiser le code</button></div>
    <div class="row" style="margin-top:8px">
      <button class="btn" data-act="devtest">Auto-test semaine</button>
      <button class="btn" data-act="devgen4">Générer 4 semaines</button>
      <button class="btn" data-act="devsync">Forcer la synchro</button>
      <button class="btn" data-act="devjson">Voir les données</button>
      <button class="btn danger" data-act="devclear">Vider le cache local</button>
      <button class="btn" data-act="devoff">Quitter le mode dev</button>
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

function viewAbout() {
  return `<div class="card"><h2>Application</h2><p style="margin:0">SERVICE 2.0 · <b>v${esc(VERSION)}</b></p>
    <button class="btn primary wide" data-act="checkupd">Rechercher une mise à jour</button></div>
    <div class="card cl"><h2>Changelog</h2>${changelogHtml()}</div>`;
}

function viewSvc() {
  return `<div class="card"><h2>Code service</h2>
    <p class="hint">Le planning partagé est chiffré (AES-256) avec ce code. Tout le monde le saisit une fois sur son téléphone, consultation comprise. Sans lui, le fichier sur GitHub est illisible.</p>
    <p>État sur ce téléphone : <b>${Crypt.code ? 'code enregistré' : 'aucun code'}</b></p>
    <label class="f">${Crypt.code ? 'Nouveau code service' : 'Code service'}<input type="password" id="svcNew" inputmode="numeric" pattern="[0-9]*" autocomplete="off"></label>
    <label class="f">Confirmer<input type="password" id="svcNew2" inputmode="numeric" pattern="[0-9]*" autocomplete="off"></label>
    <button class="btn primary wide" data-act="svcsave">${Crypt.code ? 'Changer le code et rechiffrer' : 'Définir le code'}</button>
    <p class="hint">Changer le code rechiffre les données : tous les autres téléphones devront saisir le nouveau code. 8 caractères minimum conseillés.</p></div>`;
}

// ---------- Demandes des agents et notifications ----------
const seenSet = () => { try { return new Set(JSON.parse(lsGet(SEEN_KEY) || '[]')); } catch (e) { return new Set(); } };
const myGroup = () => (session ? E.groupOf(normId(session), state) : '');
// demandes en attente visibles par le gradé connecté (son groupe, ou tout pour un admin)
const pendingForMe = () => (state.requests || []).filter(r => r.status === 'wait' &&
  (isAdmin() || E.groupOf(r.by, state) === myGroup() || (r.with && E.groupOf(r.with, state) === myGroup())));
// notifications de l'agent : réponses à ses demandes, échanges qui le concernent
const agentNotifs = () => (state.requests || []).filter(r => ui.me && ((r.by === ui.me && r.status !== 'wait') || (r.with === ui.me)));
function notifCount() {
  if (isGrade()) return pendingForMe().length;
  const seen = seenSet();
  return agentNotifs().filter(r => !seen.has(r.id + ':' + r.status)).length;
}
function markSeen() {
  if (isGrade()) return;
  const seen = seenSet(); agentNotifs().forEach(r => seen.add(r.id + ':' + r.status));
  lsSet(SEEN_KEY, JSON.stringify([...seen].slice(-500)));
  ui.bell = 0; $('#bellN').hidden = true;
}
const rqWhen = r => r.from === r.to ? `le ${E.DAYS[(E.parse(r.from).getUTCDay() + 6) % 7]} ${dmy(r.from)}` : `du ${dmy(r.from)} au ${dmy(r.to)}`;
const rqTitle = r => r.type === 'RC' ? `<b>${r.by}</b> · RC spécial ${rqWhen(r)}` : `<b>${r.by}</b> ⇄ <b>${r.with}</b> · échange ${rqWhen(r)}`;
const rqStatus = r => r.status === 'wait' ? '⏳ En attente de validation'
  : `${r.status === 'ok' ? '✅ Validée' : '❌ Refusée'} par ${esc(r.dec.by)} le ${fmtDT(r.dec.at)}${r.dec.note ? ' — ' + esc(r.dec.note) : ''}`;
// aperçu : ce que la validation va changer sur les semaines déjà publiées
function rqPreview(r) {
  return E.reqDates(r).map(date => {
    const W = E.mondayOf(date), wk = state.weeks[W], d = Math.round((E.parse(date) - E.parse(W)) / 864e5), j = `${E.DAYS[d]} ${dm(date)}`;
    if (!wk || !wk.cells[r.by] || (r.with && !wk.cells[r.with])) return `${j} : planning pas encore publié (appliqué à la génération)`;
    const ca = wk.cells[r.by][d];
    if (r.type === 'RC') return `${j} : ${r.by} ${ca} → RC${E.vacOf(state, ca) ? ` (${ca} à pourvoir)` : ''}`;
    const cb = wk.cells[r.with][d];
    wk.cells[r.by][d] = cb; wk.cells[r.with][d] = ca;
    const w = E.checkDay(state, W, d);
    wk.cells[r.by][d] = ca; wk.cells[r.with][d] = cb;
    return `${j} : ${r.by} ${ca} ⇄ ${r.with} ${cb}${w.length ? ' ⚠ ' + w.join(', ') : ''}`;
  });
}
function viewNotifs() {
  let h = '';
  const reqs = state.requests || [];
  if (isGrade()) {
    const p = pendingForMe();
    h += `<div class="card"><h2>🔔 À valider (${p.length})</h2><ul class="list">${p.map(r => `<li class="rq"><span>${rqTitle(r)}
        <br><small>Demandée le ${fmtDT(r.at)}${r.motif ? ' — ' + esc(r.motif) : ''}</small>
        <br><small>${rqPreview(r).map(esc).join('<br>')}</small></span>
        <span class="rqb"><button class="btn small primary" data-act="rqok" data-r="${r.id}">Valider</button>
        <button class="btn small danger" data-act="rqno" data-r="${r.id}">Refuser</button></span></li>`).join('') || '<li><small>Aucune demande en attente.</small></li>'}</ul>
      <p class="hint">Tu vois les demandes des agents de ton groupe (et celles qui le concernent par un échange). À la validation, le RC est verrouillé et l'échange est appliqué, puis l'agent est prévenu.</p></div>`;
    const done = reqs.filter(r => r.status !== 'wait' && (isAdmin() || [r.by, r.with].some(x => x && E.groupOf(x, state) === myGroup()))).slice(-20).reverse();
    h += `<div class="card"><h2>Dernières réponses</h2><ul class="list">${done.map(r => `<li><span>${rqTitle(r)}<br><small>${rqStatus(r)}</small></span></li>`).join('') || '<li><small>Rien pour l\'instant.</small></li>'}</ul></div>`;
    return h;
  }
  if (!ui.me) return '<div class="card empty">Choisis d\'abord ton indicatif.<br><button class="btn primary" data-act="idpick">Choisir mon indicatif</button></div>';
  const seen = seenSet();
  const items = agentNotifs().slice(-40).reverse();
  h += `<div class="card"><h2>🔔 Mes notifications</h2><ul class="list">${items.map(r => `<li><span>${rqTitle(r)}<br><small>${r.with === ui.me && r.by !== ui.me ? `Demande de ${r.by} · ` : ''}${rqStatus(r)}</small></span></li>`).join('') || '<li><small>Aucune notification.</small></li>'}</ul></div>`;
  h += `<button class="btn primary wide" data-act="go" data-p="newreq">＋ Faire une demande</button>`;
  return h;
}

function viewNewreq() {
  let h = '';
  const reqs = state.requests || [];
  const canSend = !!Sync.tk() && !!Crypt.code;
  if (!ui.me) return '<div class="card empty">Choisis d\'abord ton indicatif.<br><button class="btn primary" data-act="idpick">Choisir mon indicatif</button></div>';
  const others = E.allAgents(state).filter(id => id !== ui.me && !(state.info[id] || {}).grade && !(state.settings.fixed || {})[id]);
  const t = E.addDays(E.todayISO(), 1);
  h += `<div class="card"><h2>Nouvelle demande — ${esc(ui.me)}</h2>
    ${canSend ? '' : '<p class="hint" style="color:var(--danger)">Les demandes ne sont pas encore ouvertes sur ce téléphone (enregistrement partagé non activé par l\'administrateur).</p>'}
    <label class="f">Type<select id="rqType"><option value="RC">RC spécial</option><option value="ECH">Échange de vacation avec un collègue</option></select></label>
    <label class="f" id="rqWithL" hidden>Avec (prend ta place, tu prends la sienne)<select id="rqWith">${others.map(id => `<option>${id}</option>`).join('')}</select></label>
    <label class="f">Jour<input type="date" id="rqDate" value="${t}" min="${E.todayISO()}"></label>
    <div id="rqPrev" class="rqprev"></div>
    <label class="f">Motif (facultatif)<input id="rqMotif" maxlength="120"></label>
    <button class="btn primary wide" data-act="rqsend" ${canSend ? '' : 'disabled'}>Envoyer aux gradés</button></div>`;
  const mine = reqs.filter(r => r.by === ui.me || r.with === ui.me).slice(-30).reverse();
  h += `<div class="card"><h2>Mes demandes</h2><ul class="list">${mine.map(r => `<li><span>${rqTitle(r)}${r.motif ? `<br><small>${esc(r.motif)}</small>` : ''}<br><small>${r.with === ui.me ? `Demande de ${r.by} · ` : ''}${rqStatus(r)}</small></span>
      ${r.status === 'wait' && r.by === ui.me && canSend ? `<button class="btn small danger" data-act="rqcancel" data-r="${r.id}">Annuler</button>` : ''}</li>`).join('') || '<li><small>Aucune demande.</small></li>'}</ul>
    <p class="hint">La réponse s'affiche ici avec la 🔔 dès qu'un gradé a validé ou refusé (l'appli se met à jour toute seule quand elle est ouverte).</p></div>`;
  return h;
}

// Aperçu en direct dans le formulaire : ce que l'agent donne et ce qu'il reçoit
function rqLive() {
  const box = $('#rqPrev'); if (!box) return;
  const type = $('#rqType').value, date = $('#rqDate').value, w = $('#rqWith').value;
  if (!date || !ui.me) { box.innerHTML = ''; return; }
  const W = E.mondayOf(date), wk = state.weeks[W], d = Math.round((E.parse(date) - E.parse(W)) / 864e5);
  if (!wk || !wk.cells[ui.me]) { box.innerHTML = `<small>Le planning du ${dm(date)} n'est pas encore publié : la demande sera appliquée à sa génération.</small>`; return; }
  const pos = (id, c) => { const hr = E.hoursFor(state, id, W, c);
    return `<span class="pill ${catClass(c)}">${esc(codeLabel(c) || '—')}</span> <small>${hr ? `${hr.start}–${hr.end}` : esc(vacLabel(c) || '')}</small>`; };
  const mine = wk.cells[ui.me][d];
  if (type === 'RC') { box.innerHTML = `<div class="rqline"><span>Ce jour-là</span>${pos(ui.me, mine)}</div><div class="rqline"><span>Deviendrait</span>${pos(ui.me, 'RC')}</div>`; return; }
  if (!w || !wk.cells[w]) { box.innerHTML = ''; return; }
  const his = wk.cells[w][d];
  wk.cells[ui.me][d] = his; wk.cells[w][d] = mine;
  const warn = E.checkDay(state, W, d);
  wk.cells[ui.me][d] = mine; wk.cells[w][d] = his;
  box.innerHTML = `<div class="rqline"><span>Tu donnes</span>${pos(ui.me, mine)}</div>
    <div class="rqline"><span>Tu reçois (${esc(w)})</span>${pos(w, his)}</div>
    ${mine === his ? '<small>⚠ Vous avez la même position ce jour-là.</small>' : ''}${warn.length ? `<small>⚠ ${esc(warn.join(' · '))}</small>` : ''}`;
}

// ---------- Services d'urgence et CHPG (outil gradés) ----------
function viewUrgence() {
  const today = E.todayISO();
  const list = (state.urgents || []).map((u, i) => Object.assign({ i }, u));
  const staffed = u => { const out = [], end = E.uEnd(u); for (let d = u.from < today && !u.to ? today : u.from; d <= end && out.length < 7; d = E.addDays(d, 1)) {
    const W = E.mondayOf(d), wk = state.weeks[W]; const k = Math.round((E.parse(d) - E.parse(W)) / 864e5);
    const need = u.nA != null ? (+u.nA || 0) + (+u.nG || 0) : u.n;
    out.push(`${dm(d)} : ${wk ? E.whoAll(wk, u.code, k).length + '/' + need : 'non publié'}`); } return out.join(' · '); };
  let h = `<div class="card"><h2>Nouveau service</h2>
    <label class="f">Type<select id="ugType" data-act="urgtype">
      <option value="X">Mission express (match, événement…)</option>
      <option value="CHPG">CHPG — transfèrement hôpital (matin 05h–13h + après-midi 13h–20h)</option></select></label>
    <div id="ugCustom">
      <label class="f">Nom de la vacation<input id="ugCode" placeholder="ex. SOFootbal" maxlength="14"></label>
      <div class="row">
        <label class="f">Début<input type="time" id="ugStart" value="18:00"></label>
        <label class="f">Fin<input type="time" id="ugEnd" value="23:30"></label>
      </div>
      <div class="row">
        <label class="f">Agents<input type="number" id="ugNA" min="0" max="60" value="10"></label>
        <label class="f">Gradés<input type="number" id="ugNG" min="0" max="20" value="0"></label>
      </div>
      <label class="f">Pris parmi<select id="ugPool"><option value="*">Tous les fonctionnaires en repos</option><option value="M">Le groupe du matin</option><option value="A">Le groupe de l'après-midi</option></select></label>
    </div>
    <div id="ugChpg" hidden>
      <label class="f">Agents par créneau (matin et après-midi)<input type="number" id="ugN" min="1" max="10" value="1"></label>
    </div>
    <label class="f"><span id="ugFromL">Le</span><input type="date" id="ugFrom" value="${today}"></label>
    <button class="btn primary wide" data-act="addurg">Créer et affecter</button>
    <p class="hint">Sont affectés les fonctionnaires en repos ce jour-là, en commençant par ceux qui ont le plus de repos dans la semaine (verrous, horaires fixes et maladies respectés). CHPG : agents uniquement, chaque jour jusqu'à ce qu'un gradé le termine. Le service est réappliqué à chaque génération.</p></div>`;
  const cur = list.filter(u => E.uEnd(u) >= today), past = list.filter(u => E.uEnd(u) < today).slice(-10);
  const isChpg = u => !!E.OCC[u.code];
  const who = u => u.nA != null ? `${u.nA} agent(s)${+u.nG ? ' + ' + u.nG + ' gradé(s)' : ''}` : `${u.n}/jour`;
  const when = u => u.from === u.to ? 'le ' + dmy(u.from) : u.to ? `du ${dmy(u.from)} au ${dmy(u.to)}` : `depuis le ${dmy(u.from)} — <b>en cours</b>`;
  const li = u => `<li class="rq"><span><b>${esc(u.name || u.code)}</b> · ${u.start}–${u.end} · ${who(u)}<br><small>${when(u)} — par ${esc(u.by || '')}</small><br><small>${staffed(u)}</small>
    ${isChpg(u) && E.uEnd(u) >= today ? `<span class="row" style="margin:6px 0 0"><input type="date" id="ugEndD${u.i}" value="${u.to || today}" style="width:auto;padding:6px"><button class="btn small" data-act="endurg" data-i="${u.i}">Terminer</button></span>` : ''}</span>
    <span class="rqb"><button class="btn small" data-act="restaff" data-i="${u.i}">Compléter</button><button class="btn small danger" data-act="delurg" data-i="${u.i}">Suppr.</button></span></li>`;
  h += `<div class="card"><h2>En cours et à venir (${cur.length})</h2><ul class="list">${cur.map(li).join('') || '<li><small>Aucun.</small></li>'}</ul></div>`;
  if (past.length) h += `<div class="card"><h2>Passés</h2><ul class="list">${past.map(li).join('')}</ul></div>`;
  return h;
}

// ---------- Maladies (outil gradés) ----------
function viewMaladie() {
  const today = E.todayISO(), ids = E.allAgents(state);
  const list = (state.sick || []).map((x, i) => Object.assign({ i }, x)).filter(x => x.code !== 'CA');
  const cur = list.filter(x => !x.to || x.to >= today).sort((a, b) => a.from.localeCompare(b.from));
  const past = list.filter(x => x.to && x.to < today).sort((a, b) => b.to.localeCompare(a.to)).slice(0, 20);
  const span = x => `du ${dmy(x.from)} ${x.to ? 'au ' + dmy(x.to) : '— <b>fin indéterminée</b>'}`;
  let h = `<div class="card"><h2>Nouvel arrêt maladie</h2>
    <label class="f">Type<select id="skType"><option value="M">Maladie (M)</option><option value="AT">Accident du travail (AT)</option></select></label>
    <label class="f">Fonctionnaire<select id="skId">${ids.map(id => `<option>${id}</option>`).join('')}</select></label>
    <div class="row">
      <label class="f">Début<input type="date" id="skFrom" value="${today}"></label>
      <label class="f">Fin<input type="date" id="skTo" value="${today}"></label>
    </div>
    <label class="chk"><input type="checkbox" id="skOpen"> Indéterminé (en maladie toutes les semaines jusqu'à ce qu'une fin soit saisie)</label>
    <button class="btn primary wide" data-act="addsick">Enregistrer</button>
    <p class="hint">Les jours concernés passent en M dans les semaines déjà générées et dans toutes celles qui seront générées. Une vacation libérée s'affiche en ⚠ à pourvoir.</p></div>`;
  h += `<div class="card"><h2>En cours et à venir (${cur.length})</h2><ul class="list">${cur.map(x => `<li class="rq"><span><b>${x.id}</b> · <span class="pill v-${x.code || 'M'}">${x.code || 'M'}</span> ${span(x)}<br><small>Saisi par ${esc(x.by)} le ${fmtDT(x.at)}</small>
      <span class="row" style="margin:6px 0 0"><input type="date" id="skEnd${x.i}" value="${x.to || today}" style="width:auto;padding:6px"><button class="btn small" data-act="sickend" data-i="${x.i}">${x.to ? 'Changer la fin' : 'Fixer la fin'}</button></span></span>
      <button class="btn small danger" data-act="sickdel" data-i="${x.i}">Suppr.</button></li>`).join('') || '<li><small>Aucun arrêt en cours.</small></li>'}</ul></div>`;
  if (past.length) h += `<div class="card"><h2>Terminés</h2><ul class="list">${past.map(x => `<li><span><b>${x.id}</b> ${span(x)}</span><button class="btn small danger" data-act="sickdel" data-i="${x.i}">Suppr.</button></li>`).join('')}</ul></div>`;
  return h;
}

const VIEWS = { ops: viewOps, agents: viewAgents, moi: viewMoi };
// ---------- Congés annuels (outil gradés) ----------
function viewConges() {
  const today = E.todayISO(), ids = E.allAgents(state), y = today.slice(0, 4);
  const list = (state.sick || []).map((x, i) => Object.assign({ i }, x)).filter(x => x.code === 'CA');
  const cur = list.filter(x => x.to >= today).sort((a, b) => a.from.localeCompare(b.from));
  const past = list.filter(x => x.to < today).sort((a, b) => b.to.localeCompare(a.to)).slice(0, 20);
  const nDays = x => Math.round((E.parse(x.to) - E.parse(x.from)) / 864e5) + 1;
  const span = x => `du ${dmy(x.from)} au ${dmy(x.to)} · ${nDays(x)} j`;
  const rest = id => { const b = E.balance(state, id, y); return `<small${b.ca < 0 ? ' style="color:var(--danger)"' : ''}>${b.ca} CA restant(s) en ${y}</small>`; };
  let h = `<div class="card"><h2>Poser des congés</h2>
    <div id="caIds"><label class="f">Fonctionnaire<span class="carow"><select class="caSel">${ids.map(id => `<option>${id}</option>`).join('')}</select></span></label></div>
    <button class="tb blue caplus" data-act="caplus">＋ Autre fonctionnaire sur la même période</button>
    <div class="row">
      <label class="f">Du<input type="date" id="caFrom" value="${today}"></label>
      <label class="f">Au<input type="date" id="caTo" value="${today}"></label>
    </div>
    <label class="f">Motif (facultatif)<input id="caMotif" maxlength="80" placeholder="ex. vacances d'été"></label>
    <button class="btn primary wide" data-act="addca">Enregistrer</button>
    <p class="hint">Les jours passent en CA dans les semaines déjà générées et dans celles qui le seront (verrous respectés). Ils sont décomptés du droit annuel (colonne CA · RC de « Par agent »). Une vacation libérée s'affiche en ⚠ à pourvoir.</p>
    <p class="hint">Pour prolonger les congés, l'appli colle si possible le samedi + dimanche d'avant et le lundi + mardi d'après : en RC s'il reste du crédit RC, sinon en repos, et seulement si l'effectif du jour le permet (appliqué à la génération des semaines).</p></div>`;
  h += `<div class="card"><h2>En cours et à venir (${cur.length})</h2><ul class="list">${cur.map(x => `<li class="rq"><span><b>${x.id}</b> · <span class="pill v-CA">CA</span> ${span(x)}${x.motif ? `<br><small>${esc(x.motif)}</small>` : ''}<br>${rest(x.id)}<br><small>Saisi par ${esc(x.by)} le ${fmtDT(x.at)}</small>
      <span class="row" style="margin:6px 0 0"><input type="date" id="caEnd${x.i}" value="${x.to}" style="width:auto;padding:6px"><button class="btn small" data-act="caend" data-i="${x.i}">Changer la fin</button></span></span>
      <button class="btn small danger" data-act="cadel" data-i="${x.i}">Suppr.</button></li>`).join('') || '<li><small>Aucun congé posé.</small></li>'}</ul></div>`;
  if (past.length) h += `<div class="card"><h2>Passés</h2><ul class="list">${past.map(x => `<li><span><b>${x.id}</b> ${span(x)}</span><button class="btn small danger" data-act="cadel" data-i="${x.i}">Suppr.</button></li>`).join('')}</ul></div>`;
  return h;
}

const PAGES = { conges: viewConges, urgence: viewUrgence, newreq: viewNewreq, maladie: viewMaladie, notifs: viewNotifs, reglages: viewReglages, demandes: viewDemandes, histo: viewHisto, about: viewAbout, dev: viewDev, svc: viewSvc };

// ---------- Modales ----------
function openEdit(id, d) {
  const W = ui.week, wk = state.weeks[W], date = E.addDays(W, d), k = E.key(id, date);
  const cur = wk.cells[id][d], L = state.locks[k], ed = state.edits[k];
  if (!isGrade()) {
    const hr = E.hoursFor(state, id, W, cur);
    openModal(`<h3>${id} — ${dayLabel(W, d)}</h3><p><b>${cur}</b>${hr ? ` · ${hr.start}–${hr.end}` : ''}</p>
      ${L ? `<p class="hint">Demande verrouillée${L.motif ? ' : ' + esc(L.motif) : ''}</p>` : ''}
      <div class="actions"><button class="btn" data-act="close">Fermer</button></div>`);
    return;
  }
  const shift = E.shiftFor(state, id, W);
  const opt = v => { const no = !E.canHold(state, id, v);
    return `<option value="${v}" ${v === cur ? 'selected' : ''} ${no ? 'disabled' : ''}>${v} · ${esc(vacLabel(v))}${no ? (state.info[id].grade ? ' (gradé : PS / CP)' : ' (gradé habilité)') : ''}</option>`; };
  const own = E.slotsOn(state, shift, date), other = E.slotsOn(state, shift === 'M' ? 'A' : 'M', date);
  const hist = state.log.filter(l => l.detail.startsWith(`${id} ${date}`)).slice(-5).reverse();
  openModal(`<h3>${id} — ${dayLabel(W, d)}</h3>
    <label class="f">Position<select id="edCode">
      <optgroup label="Vacations ${shift === 'M' ? 'du matin' : "de l'après-midi"}">${own.map(opt).join('')}</optgroup>
      <optgroup label="Autres">${Object.keys(E.SPECIALS).map(opt).join('')}${Object.keys(E.OCC).map(opt).join('')}${(state.urgents || []).filter(u => u.from <= date && date <= E.uEnd(u)).map(u => opt(u.code)).join('')}</optgroup>
      <optgroup label="Autre créneau">${other.map(opt).join('')}</optgroup></select></label>
    <p class="hint">Si la vacation est déjà complète, tu échanges avec un collègue (gradé avec gradé quand c'est possible). Les règles des PS sont vérifiées après l'enregistrement.</p>
    <label class="chk"><input type="checkbox" id="edLock" ${L ? 'checked' : ''}> Verrouiller (demande exceptionnelle)</label>
    <label class="f">Motif<input id="edMotif" value="${esc(L ? L.motif : '')}"></label>
    ${ed ? `<p class="hint">Dernière modif : ${esc(ed.by)} le ${fmtDT(ed.at)} (${esc(ed.from || '—')} → ${esc(ed.to)})</p>` : ''}
    ${L ? `<p class="hint">Verrouillé par ${esc(L.by)} le ${fmtDT(L.at)}</p>` : ''}
    ${hist.length ? `<details><summary>Historique de la case</summary><ul class="list">${hist.map(l => `<li><small>${esc(l.action)} · ${esc(l.detail)} — ${esc(l.by)}, ${fmtDT(l.at)}</small></li>`).join('')}</ul></details>` : ''}
    <div class="actions"><button class="btn" data-act="close">Annuler</button>
    <button class="btn primary" data-act="saveedit" data-id="${id}" data-d="${d}">Enregistrer</button></div>`);
}

function saveEdit(id, d) {
  const W = ui.week, date = E.addDays(W, d);
  const code = $('#edCode').value, lock = $('#edLock').checked, motif = $('#edMotif').value.trim();
  const res = E.setCell(state, W, id, d, code, by());
  if (!res.ok) { toast(res.msg); return; }
  const L = state.locks[E.key(id, date)];
  if (lock && (!L || L.motif !== motif || L.code !== code)) E.setLock(state, id, date, code, motif, by());
  if (!lock && L) E.removeLock(state, id, date, by());
  commit(`${id} ${date} : ${code}`); closeModal(); render();
  if (res.warnings && res.warnings.length) toast('⚠ ' + res.warnings.join(' · '));
  else if (res.changes.length > 1) toast(`Échange avec ${res.changes[1][0]}`);
}

function openFill(v, d) {
  if (!isGrade()) return;
  const W = ui.week, wk = state.weeks[W], m = E.morningGroup(state, W);
  const sh = E.vacOf(state, v).shift, g = sh === 'M' ? m : (m === 'A' ? 'B' : 'A');
  const pool = E.allAgents(state).filter(id => wk.cells[id] && E.shiftFor(state, id, W) === sh);
  const ok = id => wk.cells[id] && E.canHold(state, id, v);
  const btn = id => `<button class="btn" data-act="assign" data-id="${id}" data-v="${v}" data-d="${d}">${id}${state.info[id].f ? ' F' : ''}</button>`;
  const dispo = pool.filter(id => ok(id) && E.DISPO_CODES.includes(wk.cells[id][d]));
  const repos = pool.filter(id => ok(id) && wk.cells[id][d] === 'R');
  openModal(`<h3>${v} — ${dayLabel(W, d)} non pourvu</h3>
    <p class="hint">Groupe ${g}, en dispo ce jour (ordre d'ancienneté) :</p>
    <div class="row">${dispo.map(btn).join('') || '<span class="hint">Personne.</span>'}</div>
    <details><summary>Rappeler quelqu'un en repos (${repos.length})</summary><div class="row">${repos.map(btn).join('')}</div></details>
    <div class="actions"><button class="btn" data-act="close">Fermer</button></div>`);
}

function openBal(id, year) {
  const b = E.balance(state, id, year);
  openModal(`<h3>${id} — compteurs ${year}</h3>
    <ul class="list"><li><span>CA posés</span><b>${b.caUsed}</b></li><li><span>CA restants</span><b>${b.ca}</b></li>
    <li><span>RC posés</span><b>${b.rcUsed}</b></li><li><span>RC restants</span><b>${b.rc}</b></li></ul>
    <div class="row" style="margin-top:10px">
      <label class="f">Droit CA de l'année<input type="number" id="balCa" min="0" max="99" value="${b.caRight}"></label>
      <label class="f">Crédit RC (jours)<input type="number" id="balRc" min="0" max="999" step="0.5" value="${b.rcCredit}"></label>
    </div>
    <p class="hint">Les CA et RC posés dans le planning (ou par une demande verrouillée) sont décomptés automatiquement. Le crédit RC se met à jour à la main en attendant la règle de cumul des heures supplémentaires.</p>
    <div class="actions"><button class="btn" data-act="close">Fermer</button><button class="btn primary" data-act="savebal" data-id="${id}">Enregistrer</button></div>`);
}

function openDay(d) {
  const W = ui.week, wk = state.weeks[W];
  const with_ = code => Object.keys(wk.cells).filter(id => wk.cells[id][d] === code);
  const line = (lbl, ids) => `<p><b>${lbl} (${ids.length})</b><br><small>${ids.join(', ') || '—'}</small></p>`;
  openModal(`<h3>${dayLabel(W, d)}</h3>${line('Dispo', with_('DISPO'))}${line('Dispo 2', with_('DISPO2'))}${line('Repos', with_('R'))}${line('Repos compensateur', with_('RC'))}
    ${line('Congé annuel', with_('CA'))}${line('Maladie', with_('M'))}${line('Accident du travail', with_('AT'))}<div class="actions"><button class="btn" data-act="close">Fermer</button></div>`);
}

function openLogin(step, login) {
  if (!step) {
    openModal(`<h3>Connexion gradés</h3>
      <label class="f">Nom d'accès<input id="lgLogin" autocapitalize="characters" autocomplete="username" placeholder="ex. A1"></label>
      <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn primary" data-act="lgnext">Continuer</button></div>`);
    setTimeout(() => $('#lgLogin') && $('#lgLogin').focus(), 50);
    return;
  }
  const u = state.users.find(x => normId(x.login) === normId(login));
  if (!u) { toast('Nom d\'accès inconnu'); return; }
  if (!u.hash) {
    openModal(`<h3>Bienvenue ${esc(u.name)}</h3><p class="hint">Crée ton code personnel (4 caractères minimum).</p>
      <label class="f">Code<input type="password" id="lgC1" inputmode="numeric" autocomplete="new-password"></label>
      <label class="f">Confirmer<input type="password" id="lgC2" inputmode="numeric" autocomplete="new-password"></label>
      <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn primary" data-act="lgcreate" data-l="${esc(u.login)}">Créer et se connecter</button></div>`);
  } else {
    openModal(`<h3>${esc(u.name)}</h3>
      <label class="f">Code personnel<input type="password" id="lgCode" inputmode="numeric" autocomplete="current-password"></label>
      <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn primary" data-act="lgok" data-l="${esc(u.login)}">Se connecter</button></div>`);
  }
  setTimeout(() => { const i = $('#lgC1') || $('#lgCode'); if (i) i.focus(); }, 50);
}

// ---------- Code personnel (à chaque ouverture ; pour un gradé, même code que le mode gradé) ----------
// Empreinte SHA-256 du code dans les données partagées chiffrées (state.pins, ou users[].hash pour un gradé),
// copie locale tant que l'enregistrement partagé n'est pas actif. Verrouillage après 10 min en arrière-plan.
const PIN_OK = 'planningOp.pinOk', PIN_LOC = 'planningOp.pinLocal', PIN_IDLE = 10 * 60 * 1000;
const pin = { mode: 'check', fails: 0, waitUntil: 0, hiddenAt: 0 };
const gradeUser = id => state.users.find(u => normId(u.login) === id);
const localPins = () => { try { return JSON.parse(lsGet(PIN_LOC) || '{}'); } catch (e) { return {}; } };
const pinLogin = id => { const u = gradeUser(id); return u ? u.login : id; };
function pinHash(id) { const u = gradeUser(id); return (u ? u.hash : (state.pins || {})[id]) || localPins()[id] || null; }
const pinOpen = () => !!ui.me && ssGet(PIN_OK) === ui.me;
async function savePin(id, code) {
  const h = await hashCode(pinLogin(id), code), u = gradeUser(id);
  if (u) u.hash = h; else state.pins = Object.assign({}, state.pins, { [id]: h });
  const l = localPins(); l[id] = h; lsSet(PIN_LOC, JSON.stringify(l));
  E.log(state, id, 'Accès', `Code personnel ${id} créé / modifié`);
  commit(`Code personnel ${id}`);
}
async function pinGate() {
  const g = $('#pin');
  if (!ui.me || pinOpen() || !$('#idpick').classList.contains('hidden') || !$('#lock').classList.contains('hidden')) { g.classList.add('hidden'); return; }
  if (!pinHash(ui.me)) { await Sync.refresh(true); if (pinOpen()) return; }      // le code a peut-être été créé sur un autre téléphone
  const gr = !!gradeUser(ui.me);
  pin.mode = pinHash(ui.me) ? 'check' : 'create';
  $('#pinWho').textContent = ui.me;
  $('#pinInfo').textContent = pin.mode === 'create'
    ? `Choisis ton code personnel (4 chiffres minimum). Il te sera demandé à chaque ouverture de l'appli.${gr ? ' C\'est aussi ton code du mode gradé.' : ''}`
    : `Saisis ton code personnel.${gr ? ' Il ouvre aussi le mode gradé.' : ''}`;
  $('#pinIn2').hidden = pin.mode !== 'create';
  $('#pinBtn').textContent = pin.mode === 'create' ? 'Créer mon code' : 'Valider';
  $('#pinErr').textContent = ''; $('#pinIn').value = ''; $('#pinIn2').value = '';
  g.classList.remove('hidden');
  setTimeout(() => $('#pinIn').focus(), 80);
}
function pinOpened() {
  ssSet(PIN_OK, ui.me); pin.fails = 0;
  const u = gradeUser(ui.me);
  if (u && u.hash) { session = u.login; ssSet(SS_KEY, session); }
  $('#pin').classList.add('hidden'); render();
  toast(u ? `Bonjour ${u.name || u.login} — mode gradé` : `Bonjour ${ui.me}`);
}
$('#pinForm').addEventListener('submit', async e => {
  e.preventDefault();
  const a = $('#pinIn').value.trim(), err = $('#pinErr');
  if (Date.now() < pin.waitUntil) { err.textContent = `Trop d'essais : réessaie dans ${Math.ceil((pin.waitUntil - Date.now()) / 1000)} s.`; return; }
  if (pin.mode === 'create') {
    if (!/^\d{4,}$/.test(a)) { err.textContent = '4 chiffres minimum.'; return; }
    if (a !== $('#pinIn2').value.trim()) { err.textContent = 'Les deux codes sont différents.'; return; }
    await savePin(ui.me, a);
    if (!Sync.tk()) toast('Code enregistré sur ce téléphone (enregistrement partagé non activé)');
    return pinOpened();
  }
  if (await hashCode(pinLogin(ui.me), a) === pinHash(ui.me)) return pinOpened();
  pin.fails++; $('#pinIn').value = '';
  if (pin.fails >= 5) { pin.waitUntil = Date.now() + 30000; pin.fails = 0; err.textContent = 'Code incorrect. Trop d\'essais : patiente 30 s.'; }
  else err.textContent = 'Code incorrect.';
});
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

// ---------- Actions ----------
const ACTIONS = {
  async gen(el, guarded) {
    const W = ui.week;
    if (state.weeks[W] && !guarded && !confirm('Régénérer la semaine ? Les modifications manuelles non verrouillées seront perdues.')) return;
    await Sync.refresh(true);
    E.generateWeek(state, W, by()); commit(`Génération semaine du ${W}`); render(); toast('Planning généré');
  },
  async gen4(el, guarded) {
    const Ws = [0, 1, 2, 3].map(w => E.addDays(ui.week, 7 * w)), ex = Ws.filter(W => state.weeks[W]);
    if (ex.length && !guarded && !confirm(`Générer 4 semaines à partir du ${dmy(ui.week)} ? ${ex.length} semaine(s) déjà générée(s) seront régénérées (modifications manuelles non verrouillées perdues).`)) return;
    await Sync.refresh(true);
    Ws.forEach(W => E.generateWeek(state, W, by()));
    commit(`Génération de 4 semaines à partir du ${ui.week}`); render(); toast(`4 semaines générées (du ${dm(Ws[0])} au ${dm(E.addDays(Ws[3], 6))})`);
  },
  async fillgaps() {
    await Sync.refresh(true);
    const r = E.fillGaps(state, ui.week, by());
    if (r.filled.length) commit(`Compléter semaine du ${ui.week}`);
    render();
    toast(r.filled.length ? `${r.filled.length} poste(s) complété(s)${r.left.length ? ` — encore vide : ${r.left.slice(0, 4).join(', ')}${r.left.length > 4 ? '…' : ''}` : ''}` : r.left.length ? `Personne de disponible pour : ${r.left.slice(0, 4).join(', ')}` : 'Rien à compléter');
  },
  group(el) { ui.group = el.dataset.g; render(); },
  guard(el) {
    const step = +el.dataset.step;
    document.querySelectorAll('.guard').forEach(b => { if (b !== el) { b.dataset.step = '0'; b.querySelector('span').textContent = b.dataset.label; } });
    clearTimeout(guardT);
    if (step < 2) {
      el.dataset.step = step + 1;
      if (step === 1) el.querySelector('span').textContent = 'Confirmer ?';
      guardT = setTimeout(guardReset, 4000);           // se referme tout seul après 4 s
      return;
    }
    guardReset();
    ACTIONS[el.dataset.do](el, true);
  },
  tedit(el) { openTile(el.dataset.id); },
  pinreset(el) {
    const id = el.dataset.id;
    if (!confirm(`Réinitialiser le code personnel de ${id} ? Il en choisira un nouveau à sa prochaine ouverture.`)) return;
    const u = gradeUser(id); if (u) u.hash = null;
    if (state.pins) delete state.pins[id];
    const l = localPins(); delete l[id]; lsSet(PIN_LOC, JSON.stringify(l));
    E.log(state, by(), 'Accès', `Code personnel réinitialisé : ${id}`); commit(`Code ${id} réinitialisé`); closeModal(); render(); toast(`Code de ${id} réinitialisé`);
  },
  theme() { Theme.next(); renderDrawer(); toast(Theme.hint()); },
  mypin() {
    closeMenu();
    openModal(`<h3>Mon code personnel — ${esc(ui.me)}</h3>
      <label class="f">Code actuel<input type="password" id="mpOld" inputmode="numeric" autocomplete="current-password"></label>
      <label class="f">Nouveau code (4 chiffres minimum)<input type="password" id="mpNew" inputmode="numeric" autocomplete="new-password"></label>
      <label class="f">Confirmer<input type="password" id="mpNew2" inputmode="numeric" autocomplete="new-password"></label>
      ${gradeUser(ui.me) ? '<p class="hint">C\'est aussi ton code du mode gradé.</p>' : ''}
      <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn primary" data-act="mypinsave">Enregistrer</button></div>`);
  },
  async mypinsave() {
    const h = pinHash(ui.me), a = $('#mpNew').value.trim();
    if (h && await hashCode(pinLogin(ui.me), $('#mpOld').value.trim()) !== h) return toast('Code actuel incorrect');
    if (!/^\d{4,}$/.test(a)) return toast('4 chiffres minimum');
    if (a !== $('#mpNew2').value.trim()) return toast('Les deux codes sont différents');
    await savePin(ui.me, a); closeModal(); render(); toast('Code personnel modifié');
  },
  addrf() {
    const id = $('#rfId').value, days = [...document.querySelectorAll('.rfDay:checked')].map(c => +c.value);
    if (!id) return; if (!days.length) return toast('Coche au moins un jour');
    state.settings.restFixed = Object.assign({}, state.settings.restFixed, { [id]: days });
    E.log(state, by(), 'Repos fixes', `${id} : ${days.map(d => E.DAYS[d]).join(', ')}`);
    commit(`Repos fixes ${id}`); render(); toast(`${id} : repos ${days.map(d => E.DAYS[d]).join(' + ')} — régénère les semaines à venir`);
  },
  delrf(el) {
    const id = el.dataset.id; state.settings.restFixed = Object.assign({}, state.settings.restFixed); delete state.settings.restFixed[id];
    E.log(state, by(), 'Repos fixes', `${id} : retirés`); commit(`Repos fixes ${id} retirés`); render();
  },
  devreset() {
    const u = state.users[+$('#devUser').value]; if (!u) return;
    if (!confirm(`Réinitialiser le code de ${u.login} ? Il en recréera un à sa prochaine connexion.`)) return;
    u.hash = null; E.log(state, by(), 'Accès', `Code réinitialisé (mode dev) : ${u.login}`); commit(`Accès ${u.login}`); render(); toast(`Code de ${u.login} réinitialisé`);
  },
  tadd(el) {
    const g = el.dataset.g, inp = $('#nw' + g), id = normId(inp.value);
    if (!id) { inp.focus(); return toast('Saisis l\'indicatif à créer'); }
    const r = E.addAgent(state, id, { group: g }, by());
    if (!r.ok) return toast(r.msg);
    commit(`Création ${r.id}`); render(); toast(`${r.id} créé dans le groupe ${g} — touche-le pour ses cases (★, CP, F…)`);
  },
  tdel(el) {
    const id = el.dataset.id;
    if (session && normId(session) === id) return toast('Tu ne peux pas supprimer ton propre indicatif');
    clearTimeout(delT);
    if (delArm !== id) {
      document.querySelectorAll('.tile.arm').forEach(t => { t.classList.remove('arm'); t.querySelector('.tx').textContent = '✕'; });
      delArm = id; el.closest('.tile').classList.add('arm'); el.textContent = 'Supprimer ?';
      delT = setTimeout(() => { delArm = null; render(); }, 3500);
      return;
    }
    delArm = null;
    const r = E.delAgent(state, id, by());
    if (!r.ok) return toast(r.msg);
    commit(`Suppression ${id}`); render(); toast(r.freed.length ? `${id} supprimé — ${r.freed.length} poste(s) à pourvoir` : `${id} supprimé`);
  },
  tsave(el) {
    let id = el.dataset.id;
    const nid = normId($('#teId').value), g = $('#teG').value, msgs = [];
    if (!nid) return toast('Indicatif vide');
    if (nid !== id) {
      const swap = E.allAgents(state).includes(nid);
      const r = E.swapIds(state, id, nid, by());
      if (!r.ok) return toast(r.msg);
      if (state.pins) { const pa = state.pins[id], pb = state.pins[nid]; delete state.pins[id]; delete state.pins[nid]; if (pa) state.pins[nid] = pa; if (pb) state.pins[id] = pb; }   // le code suit la personne
      if (session && [id, nid].includes(normId(session))) { session = normId(session) === id ? nid : id; ssSet(SS_KEY, session); }
      msgs.push(swap ? `${id} ⇄ ${nid}` : `${id} → ${nid}`); id = nid;
    }
    const inf = state.info[id];
    document.querySelectorAll('.teF').forEach(c => { inf[c.value] = c.checked; });
    if (!inf.grade) inf.chef = false;
    if (/^JR/.test(id)) inf.jr = true;
    const fx = state.settings.fixed = Object.assign({}, state.settings.fixed), wasCS = (fx[id] || {}).code === 'CS', isCS = $('#teCS').checked;
    if (isCS !== wasCS) {
      const off = [...document.querySelectorAll('.teR:checked')].map(c => +c.value);
      if (isCS) fx[id] = { code: 'CS', start: '09:00', end: '17:00', off: off.length ? off : [2, 3] }; else delete fx[id];
      E.log(state, by(), 'Chef de section', `${id} : ${isCS ? 'nommé chef de section' : 'remis dans la rotation'}`); msgs.push(isCS ? `${id} chef de section — régénère les semaines à venir` : `${id} remis dans la rotation`);
    }
    const rf = [...document.querySelectorAll('.teR:checked')].map(c => +c.value), sR = state.settings;
    const oldRf = ((sR.restFixed || {})[id] || []).join(',');
    sR.restFixed = Object.assign({}, sR.restFixed);
    if (rf.length) sR.restFixed[id] = rf; else delete sR.restFixed[id];
    if (rf.join(',') !== oldRf) { E.log(state, by(), 'Repos fixes', `${id} : ${rf.map(d => E.DAYS[d]).join(', ') || 'aucun'}`); msgs.push(`repos fixes ${rf.map(d => E.DAYS[d]).join('-') || 'retirés'} — régénère les semaines à venir`); }
    const rk = Math.max(1, Math.round(+$('#teRk').value || 1)) - 1;
    if (g !== E.groupOf(id, state)) { E.moveAgentTo(state, id, g, Math.min(rk, state.order[g].length), by()); msgs.push(`groupe ${g} (rang ${Math.min(rk, state.order[g].length) + 1}) — régénère les semaines à venir`); }
    else if (rk !== state.order[g].indexOf(id)) { E.moveAgentTo(state, id, g, rk, by()); msgs.push(`rang ${Math.min(rk + 1, state.order[g].length)}`); }
    E.ensureAgents(state);
    E.log(state, by(), 'Effectif', `${id} : ${FLAGS.filter(([k]) => inf[k]).map(([, t]) => t).join(' ') || 'agent'}`);
    commit(`Fonctionnaire ${id}`); closeModal(); render(); toast(msgs.length ? msgs.join(' · ') : `${id} enregistré`);
  },
  delweek() {
    const W = ui.week, end = E.addDays(W, 6);
    if (!state.weeks[W]) return;
    delete state.weeks[W];
    Object.keys(state.edits).forEach(k => { const d = k.split('|')[1]; if (d >= W && d <= end) delete state.edits[k]; });
    E.log(state, by(), 'Suppression', `Semaine du ${W} supprimée (les demandes verrouillées sont conservées)`);
    commit(`Suppression semaine du ${W}`); render(); toast('Semaine supprimée');
  },
  gapgo() {
    const g = gapsAhead()[0]; if (!g) return;
    closeMenu(); ui.page = null; ui.view = 'ops'; ui.week = g.W; render(); setTimeout(ACTIONS.gapshow, 60);
  },
  gapshow() {
    // fait défiler le tableau jusqu'au premier poste vide et le fait clignoter
    const tw = document.querySelector('#view .tablewrap'), el = tw && tw.querySelector('.cell.unfilled, .mate.unfilled');
    if (!el) return;
    const tr = tw.getBoundingClientRect(), er = el.getBoundingClientRect(), th = tw.querySelector('thead');
    tw.scrollTop += er.top - tr.top - (th ? th.offsetHeight : 0) - 40;
    tw.scrollLeft += er.left - tr.left - 90;
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  },
  idpick() { showIdPick(); },
  // logo / titre de l'en-tête : retour à l'accueil (Opérationnel, semaine en cours), comme CIF 2.0
  home() { closeMenu(); closeModal(); ui.page = null; ui.view = 'ops'; ui.week = E.mondayOf(E.todayISO()); render(); },
  // cadenas : verrouille tout de suite (code personnel redemandé, mode gradé refermé)
  lockme() { closeMenu(); closeModal(); ssSet(PIN_OK, null); if (session) { session = null; ssSet(SS_KEY, null); } ui.page = null; render(); pinGate(); },
  menu() { openMenu(); },
  menuClose() { closeMenu(); },
  go(el) { closeMenu(); ui.page = el.dataset.p; render(); },
  pageBack() { ui.page = null; render(); },
  user() { closeMenu(); if (isGrade()) { ui.page = 'reglages'; render(); } else openLogin(); },
  logout() { closeMenu(); session = null; ssSet(SS_KEY, null); ui.page = null; render(); Sync.setStatus(Sync.status); toast('Déconnecté'); },
  async checkupd() { closeMenu(); const v = await checkUpdate(); toast(v === null ? 'Vérification impossible (hors ligne ?)' : v === VERSION ? `Tu as la dernière version (v${VERSION})` : `Nouvelle version v${v} disponible`); },
  async svcsave() {
    const a = $('#svcNew').value, b = $('#svcNew2').value;
    if (a.length < 4) return toast('4 caractères minimum');
    if (a !== b) return toast('Les deux codes diffèrent');
    if (Crypt.code && !confirm('Changer le code service ? Tous les téléphones devront saisir le nouveau code.')) return;
    await Crypt.set(a);
    E.log(state, by(), 'Code service', 'Code service défini / modifié');
    commit('Code service modifié — données rechiffrées'); render(); toast('Code service enregistré');
  },
  devon() {
    closeMenu();
    openModal(`<h3>Mode dev</h3><label class="f">Code<input type="password" id="devCode" inputmode="numeric"></label>
      <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn primary" data-act="devok">Valider</button></div>`);
    setTimeout(() => $('#devCode') && $('#devCode').focus(), 50);
  },
  async devok() {
    if (await hashCode('dev', $('#devCode').value) !== DEV_HASH) return toast('Code incorrect');
    devMode = true; ssSet(DEV_KEY, '1'); closeModal(); if (isGrade()) ui.page = 'dev'; render(); toast('Mode dev activé' + (isGrade() ? '' : ' — connecte-toi pour ouvrir le panneau'));
  },
  devoff() { devMode = false; ssSet(DEV_KEY, null); ui.page = null; render(); },
  devtest() {
    const r = selfTest(ui.week);
    openModal(`<h3>Auto-test — semaine du ${dmy(ui.week)}</h3>${r.length ? `<ul class="list">${r.slice(0, 80).map(x => `<li><small>${esc(x)}</small></li>`).join('')}</ul>` : '<p>✅ Tout est conforme : vacations et équipages complets, règles des PS, 1 DISPO + 1 DISPO2 par créneau, repos.</p>'}
      <div class="actions"><button class="btn primary" data-act="close">Fermer</button></div>`);
  },
  async devgen4() {
    if (!confirm('Générer (ou régénérer) les 4 semaines à partir de la semaine affichée ?')) return;
    await Sync.refresh(true);
    for (let w = 0; w < 4; w++) E.generateWeek(state, E.addDays(ui.week, 7 * w), by());
    commit(`Génération de 4 semaines à partir du ${ui.week}`); render(); toast('4 semaines générées');
  },
  async devsync() { await Sync.refresh(); toast('Synchro : ' + Sync.status); render(); },
  devjson() {
    openModal(`<h3>Données brutes</h3><pre class="json">${esc(JSON.stringify(Object.assign({}, state, { cfg: undefined }), null, 1).slice(0, 200000))}</pre>
      <div class="actions"><button class="btn primary" data-act="close">Fermer</button></div>`);
  },
  devclear() {
    if (!confirm('Vider les données locales de cet appareil ? (les données partagées sont conservées)')) return;
    lsSet(LS_KEY, null); location.reload();
  },
  cell(el) { openEdit(el.dataset.id, +el.dataset.d); },
  fill(el) { openFill(el.dataset.v, +el.dataset.d); },
  day(el) { openDay(+el.dataset.d); },
  bal(el) { if (isGrade()) openBal(el.dataset.id, el.dataset.y); },
  savebal(el) {
    const ca = Math.max(0, +$('#balCa').value || 0), rc = Math.max(0, +$('#balRc').value || 0);
    E.setBalance(state, el.dataset.id, ca, rc, by()); commit(`Compteurs ${el.dataset.id}`); closeModal(); render(); toast('Compteurs enregistrés');
  },
  close() { closeModal(); },
  saveedit(el) { saveEdit(el.dataset.id, +el.dataset.d); },
  assign(el) {
    const r = E.setCell(state, ui.week, el.dataset.id, +el.dataset.d, el.dataset.v, by());
    if (!r.ok) return toast(r.msg);
    commit(`${el.dataset.v} → ${el.dataset.id}`); closeModal(); render();
    if (r.warnings && r.warnings.length) toast('⚠ ' + r.warnings.join(' · '));
  },
  ics() {
    const { text, n } = buildICS(ui.me, ui.icsAbs);
    if (!n) return toast('Aucune semaine publiée à exporter');
    download(`planning-${ui.me}.ics`, text, 'text/calendar');
  },
  addlock() {
    const id = $('#dqId').value, code = $('#dqCode').value, motif = $('#dqMotif').value.trim();
    let from = $('#dqFrom').value, to = $('#dqTo').value;
    if (!from || !to) return toast('Dates manquantes');
    if (to < from) [from, to] = [to, from];
    let n = 0; const errs = [];
    for (let date = from; date <= to && n < 62; date = E.addDays(date, 1)) {
      E.setLock(state, id, date, code, motif, by()); n++;
      const W = E.mondayOf(date);
      if (state.weeks[W]) {
        const r = E.setCell(state, W, id, (E.parse(date) - E.parse(W)) / 864e5, code, by());
        if (!r.ok) errs.push(r.msg);
      }
    }
    commit(`Demande ${id} ${code} du ${from} au ${to}`); render();
    toast(errs.length ? `${n} jour(s) verrouillé(s) — attention : ${errs[0]}` : `${n} jour(s) verrouillé(s) pour ${id}`);
  },
  unlock(el) { const [id, date] = el.dataset.k.split('|'); E.removeLock(state, id, date, by()); commit(`Demande retirée ${id} ${date}`); render(); },
  prio(el) {
    // échange avec la vacation voisine du même créneau (matin / après-midi)
    const p = state.settings.priority, v = el.dataset.v, sh = E.vacOf(state, v).shift;
    const same = p.filter(x => E.vacOf(state, x) && E.vacOf(state, x).shift === sh);
    const k = same.indexOf(v), other = same[k + +el.dataset.dir];
    if (!other) return;
    const i = p.indexOf(v), j = p.indexOf(other);
    [p[i], p[j]] = [p[j], p[i]];
    E.log(state, by(), 'Priorité vacations', `${v} → rang ${k + +el.dataset.dir + 1} (${sh === 'M' ? 'matin' : 'après-midi'})`);
    commit('Priorité des vacations'); const y = window.scrollY; render(); window.scrollTo(0, y);
  },
  addextra() {
    const id = $('#xvId').value.trim().toUpperCase(), shift = $('#xvShift').value;
    const start = $('#xvStart').value, end = $('#xvEnd').value;
    let from = $('#xvFrom').value, to = $('#xvTo').value;
    if (!/^[A-Z0-9]{2,10}$/.test(id)) return toast('Code : 2 à 10 lettres ou chiffres');
    if (E.VACS[id] || E.SPECIALS[id] || state.extraVacs.some(x => x.id === id)) return toast('Ce code existe déjà');
    if (!start || !end || !from || !to) return toast('Horaires ou dates manquants');
    if (to < from) [from, to] = [to, from];
    E.addExtraVac(state, { id, shift, start, end, from, to, cp: $('#xvCp').checked, by: by(), at: new Date().toISOString() }, by());
    commit(`Vacation provisoire ${id}`); render(); toast(`${id} créée — régénère les semaines concernées`);
  },
  addfixed() {
    const id = $('#fxId').value, code = ($('#fxCode').value || 'CS').trim().toUpperCase();
    if (!id) return;
    if (!/^[A-Z0-9]{1,6}$/.test(code) || E.VACS[code] || (E.SPECIALS[code] && code !== 'CS')) return toast('Code invalide ou déjà utilisé');
    const off = [...document.querySelectorAll('.fxOff:checked')].map(x => +x.value);
    state.settings.fixed = state.settings.fixed || {};
    state.settings.fixed[id] = { code, start: $('#fxStart').value || '09:00', end: $('#fxEnd').value || '17:00', off };
    if (!E.SPECIALS[code]) E.SPECIALS[code] = { label: 'Horaire fixe', work: true };
    E.log(state, by(), 'Hors rotation', `${id} : ${code} ${state.settings.fixed[id].start}–${state.settings.fixed[id].end}`);
    commit(`Hors rotation ${id}`); render(); toast(`${id} hors rotation — régénère la semaine`);
  },
  addshl() {
    const id = $('#slId').value, sh = $('#slSh').value; if (!id) return;
    state.settings.shiftLock = Object.assign({}, state.settings.shiftLock, { [id]: sh });
    E.log(state, by(), 'Droits particuliers', `${id} : toujours ${sh === 'A' ? "l'après-midi" : 'le matin'}`);
    commit(`Créneau imposé ${id}`); render(); toast(`${id} : toujours ${sh === 'A' ? "l'après-midi" : 'le matin'} — régénère les semaines`);
  },
  delshl(el) {
    delete state.settings.shiftLock[el.dataset.id];
    E.log(state, by(), 'Droits particuliers', `${el.dataset.id} : créneau imposé retiré`);
    commit(`Créneau imposé retiré ${el.dataset.id}`); render();
  },
  addforce() {
    const id = $('#fcId').value, code = $('#fcCode').value;
    let from = $('#fcFrom').value, to = $('#fcTo').value;
    if (!id || !code || !from || !to) return toast('Champs manquants');
    if (to < from) [from, to] = [to, from];
    state.forces = state.forces || [];
    state.forces.push({ id, code, from, to, by: by(), at: new Date().toISOString() });
    E.log(state, by(), 'Droits particuliers', `${id} : ${code} imposé du ${from} au ${to}`);
    commit(`Vacation imposée ${id}`); render(); toast(`${code} imposé à ${id} — régénère les semaines concernées`);
  },
  delforce(el) {
    const f = state.forces[+el.dataset.i]; if (!f) return;
    state.forces.splice(+el.dataset.i, 1);
    E.log(state, by(), 'Droits particuliers', `${f.id} : ${f.code} imposé retiré`);
    commit(`Vacation imposée retirée ${f.id}`); render();
  },
  delfixed(el) {
    if (!confirm(`Remettre ${el.dataset.id} dans la rotation générale ?`)) return;
    delete state.settings.fixed[el.dataset.id];
    E.log(state, by(), 'Hors rotation', `${el.dataset.id} remis dans la rotation`);
    commit(`Rotation ${el.dataset.id}`); render();
  },
  delextra(el) {
    if (!confirm(`Supprimer la vacation ${el.dataset.v} ?`)) return;
    E.removeExtraVac(state, el.dataset.v, by()); commit(`Vacation provisoire ${el.dataset.v} supprimée`); render();
  },
  savesettings() {
    const s = state.settings;
    const cyc = $('#stCycle').value;
    if (cyc) s.cycleStart = E.mondayOf(cyc);
    s.restDays = Math.max(0, Math.min(5, +$('#stRest').value || 0));
    s.jitter = +$('#stJitter').value;
    s.gradeBoost = Math.max(0, +$('#stBoost').value || 0);
    s.minFemPS = Math.max(0, Math.min(4, Math.round(+$('#stFem').value || 0)));
    s.gradeDays = Math.max(1, Math.min(6, +$('#stGDays').value || 4));
    E.ensureAgents(state);
    E.log(state, by(), 'Réglages', `Cycle ${s.cycleStart}, repos min ${s.restDays}, filles PS ${s.minFemPS}, jours gradé ${s.gradeDays}, A=${s.grades.A}+${s.sizes.A} B=${s.grades.B}+${s.sizes.B}`);
    commit('Réglages'); render(); toast('Réglages enregistrés');
  },
  chgcode() {
    openModal(`<h3>Changer mon code</h3>
      <label class="f">Nouveau code<input type="password" id="lgC1" inputmode="numeric" autocomplete="new-password"></label>
      <label class="f">Confirmer<input type="password" id="lgC2" inputmode="numeric" autocomplete="new-password"></label>
      <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn primary" data-act="lgcreate" data-l="${esc(session)}">Enregistrer</button></div>`);
  },
  async tksave() {
    Sync.token = $('#tkIn').value.trim(); lsSet(TK_KEY, Sync.token || null); Sync.branchOk = false;
    if (!Sync.token) return render();
    try {
      const r = await Sync.api('');
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const perm = (await r.json()).permissions || {};
      if (!perm.push) { toast('Jeton valide mais sans droit d\'écriture'); return; }
      const rem = await Sync.pull();
      if (rem) { state = E.migrate(rem.state); Sync.sha = rem.sha; save(); }
      else if (!Crypt.code) { Sync.setStatus('err', 'code service à définir'); render(); return toast('Jeton OK. Définis maintenant le code service (menu ☰ → Code service).'); }
      else { Sync.queue('Initialisation des données partagées'); }
      Sync.setStatus('ok'); render(); toast('Jeton enregistré : partage actif');
    } catch (e) { Sync.setStatus('err', e.message); toast('Jeton refusé (' + e.message + ')'); }
  },
  tkshare() {
    if (!Sync.token) return toast('Enregistre d\'abord ton jeton');
    if (!Crypt.code) return toast('Définis d\'abord le code service');
    if (!confirm('Partager ce jeton (chiffré) avec tous les téléphones qui ont le code service ?')) return;
    state.cfg = Object.assign({}, state.cfg, { tk: Sync.token });
    E.log(state, by(), 'Partage', 'Jeton partagé avec tous les appareils');
    commit('Jeton partagé'); render(); toast('Jeton partagé : les agents peuvent envoyer des demandes');
  },
  tkunshare() {
    if (!confirm('Arrêter le partage du jeton ? Les agents ne pourront plus envoyer de demandes.')) return;
    state.cfg = Object.assign({}, state.cfg); delete state.cfg.tk;
    E.log(state, by(), 'Partage', 'Partage du jeton arrêté');
    commit('Partage du jeton arrêté'); render();
  },
  rqsend() {
    const type = $('#rqType').value, w = type === 'ECH' ? $('#rqWith').value : null;
    const from = $('#rqDate').value, to = from;
    if (!from) return toast('Choisis le jour');
    if (from < E.todayISO()) return toast('Date passée');
    if (type === 'ECH' && !w) return toast('Choisis le collègue');
    const r = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), type, by: ui.me, with: w, from, to,
      motif: $('#rqMotif').value.trim(), at: new Date().toISOString(), status: 'wait' };
    E.addRequest(state, r);
    commit(`Demande ${ui.me} : ${type === 'RC' ? 'RC spécial' : 'échange avec ' + w}`); render(); toast('Demande envoyée aux gradés');
  },
  rqcancel(el) {
    if (!confirm('Annuler cette demande ?')) return;
    state.requests = state.requests.filter(r => !(r.id === el.dataset.r && r.status === 'wait' && r.by === ui.me));
    E.log(state, ui.me, 'Demande agent', 'Demande annulée'); commit(`Demande annulée — ${ui.me}`); render();
  },
  async rqok(el) {
    await Sync.refresh(true);
    const res = E.decideRequest(state, el.dataset.r, true, by());
    if (!res.ok) { render(); return toast(res.msg); }
    commit('Demande validée'); render();
    toast(res.warnings.length ? '✅ Validée — ⚠ ' + res.warnings.join(' · ') : '✅ Demande validée, l\'agent est prévenu');
  },
  async rqno(el) {
    const note = prompt('Motif du refus (facultatif)');
    if (note === null) return;
    await Sync.refresh(true);
    const res = E.decideRequest(state, el.dataset.r, false, by(), note.trim());
    if (!res.ok) { render(); return toast(res.msg); }
    commit('Demande refusée'); render(); toast('Demande refusée, l\'agent est prévenu');
  },
  bell() { closeMenu(); ui.page = 'notifs'; render(); },
  plus() { closeMenu(); ui.page = 'newreq'; render(); },
  urgtype() {},
  addurg() {
    const t = $('#ugType').value, from = $('#ugFrom').value;
    if (!from) return toast('Date manquante');
    if (t === 'CHPG') {
      // agents uniquement : un le matin (CHPG M) et un l'après-midi (CHPG AM), chaque jour jusqu'à ce qu'un gradé le termine
      const n = Math.max(1, Math.min(10, +$('#ugN').value || 1));
      const grp = Date.now().toString(36), at = new Date().toISOString(), short = [];
      ['CHPGM', 'CHPGAM'].forEach(c => { const o = E.OCC[c];
        short.push(...E.addUrgent(state, { code: c, name: o.name, from, to: null, start: o.start, end: o.end, n, nA: n, nG: 0, shift: o.shift, grp, by: by(), at }, by()).map(x => `${o.name} ${x}`)); });
      commit('CHPG'); render();
      return toast(short.length ? `CHPG créé — ⚠ ${short.slice(0, 3).join(' · ')}` : `CHPG créé : ${n} agent le matin et ${n} l'après-midi, chaque jour`);
    }
    const nA = Math.max(0, Math.min(60, +$('#ugNA').value || 0)), nG = Math.max(0, Math.min(20, +$('#ugNG').value || 0));
    if (!nA && !nG) return toast('Indique au moins un agent ou un gradé');
    const code = ($('#ugCode').value || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9]{2,12}$/.test(code)) return toast('Nom : 2 à 12 lettres ou chiffres (ex. SOFOOT)');
    if (E.VACS[code] || E.SPECIALS[code] || E.OCC[code] || state.extraVacs.some(x => x.id === code) || (state.urgents || []).some(x => x.code === code && x.from <= from && from <= E.uEnd(x))) return toast('Ce nom est déjà utilisé ce jour-là');
    const start = $('#ugStart').value, end = $('#ugEnd').value;
    if (!start || !end) return toast('Horaires manquants');
    const u = { code, name: $('#ugCode').value.trim(), from, to: from, start, end, n: nA + nG, nA, nG, shift: $('#ugPool').value, by: by(), at: new Date().toISOString() };
    const short = E.addUrgent(state, u, by());
    commit(`Service d'urgence ${u.name}`); render();
    toast(short.length ? `${u.name} créé — ⚠ ${short.join(' · ')}` : `${u.name} créé : ${nA} agent(s)${nG ? ' et ' + nG + ' gradé(s)' : ''}`);
  },
  endurg(el) {
    const u = state.urgents[+el.dataset.i]; if (!u) return;
    const end = $('#ugEndD' + el.dataset.i).value; if (!end) return toast('Date de fin manquante');
    if (!confirm(`Terminer ${u.grp ? 'le CHPG' : u.name} le ${dmy(end)} ?`)) return;
    state.urgents.forEach((x, i) => { if (i === +el.dataset.i || (u.grp && x.grp === u.grp)) E.endUrgent(state, i, end, by()); });
    commit('Fin de service'); render(); toast('Fin enregistrée');
  },
  restaff(el) {
    const u = state.urgents[+el.dataset.i]; if (!u) return;
    const short = E.staffUrgent(state, u, by());
    commit(`Réaffectation ${u.name}`); render(); toast(short.length ? '⚠ ' + short.join(' · ') : 'Effectif complet');
  },
  delurg(el) {
    if (!confirm('Supprimer ce service ? Les fonctionnaires affectés repassent en repos.')) return;
    const u = state.urgents[+el.dataset.i]; if (!u) return;
    // un CHPG supprime ses deux créneaux (matin et après-midi)
    const idx = u.grp ? state.urgents.map((x, i) => (x.grp === u.grp ? i : -1)).filter(i => i >= 0) : [+el.dataset.i];
    idx.sort((a, b) => b - a).forEach(i => E.delUrgent(state, i, by())); commit('Service d\'urgence supprimé'); render();
  },
  addrem() {
    const code = $('#rmCode').value; let from = $('#rmFrom').value, to = $('#rmTo').value;
    if (!code || !from || !to) return toast('Champs manquants');
    if (to < from) [from, to] = [to, from];
    state.removed = state.removed || [];
    state.removed.push({ code, from, to, by: by(), at: new Date().toISOString() });
    E.log(state, by(), 'Retrait de vacation', `${code} du ${from} au ${to}`);
    commit(`Retrait ${code}`); render(); toast(`${code} retirée — régénère les semaines concernées`);
  },
  delrem(el) {
    const x = state.removed[+el.dataset.i]; if (!x) return;
    state.removed.splice(+el.dataset.i, 1);
    E.log(state, by(), 'Retrait de vacation', `${x.code} rétablie (${x.from} au ${x.to})`);
    commit(`Rétablissement ${x.code}`); render();
  },
  savedrop() {
    const list = [...document.querySelectorAll('.dropCk:checked')].map(x => x.value);
    state.settings.droppable = list;
    E.log(state, by(), 'Réglages', `Vacations retirées en premier si manque d'effectif : ${list.join(', ') || 'aucune'}`);
    commit('Vacations retirables'); render(); toast('Enregistré');
  },
  addsick() {
    const id = $('#skId').value, from = $('#skFrom').value, open = $('#skOpen').checked, to = open ? null : $('#skTo').value;
    if (!id || !from) return toast('Fonctionnaire ou date manquant');
    if (to && to < from) return toast('La fin est avant le début');
    const code = $('#skType').value;
    const freed = E.addSick(state, { id, from, to, code, by: by(), at: new Date().toISOString() }, by());
    commit(`Maladie ${id}`); render();
    toast(freed.length ? `${id} en ${code === 'AT' ? 'accident du travail' : 'maladie'} — à pourvoir : ${freed.slice(0, 3).join(', ')}${freed.length > 3 ? '…' : ''}` : `${id} en ${code === 'AT' ? 'accident du travail' : 'maladie'}`);
  },
  caplus() {
    // ajoute une ligne « Fonctionnaire » (même période) ; ✕ pour la retirer
    const first = document.querySelector('#caIds .caSel'); if (!first) return;
    const lab = document.createElement('label'); lab.className = 'f';
    lab.innerHTML = `Fonctionnaire<span class="carow"><select class="caSel">${first.innerHTML}</select><button class="btn small danger" data-act="caminus" aria-label="Retirer">✕</button></span>`;
    const taken = [...document.querySelectorAll('#caIds .caSel')].map(x => x.value), sel = lab.querySelector('select');
    sel.value = [...first.options].map(o => o.value).find(v => !taken.includes(v)) || first.value;
    $('#caIds').appendChild(lab); sel.focus();
  },
  caminus(el) { el.closest('label').remove(); },
  addca() {
    const ids = [...new Set([...document.querySelectorAll('#caIds .caSel')].map(x => x.value).filter(Boolean))];
    let from = $('#caFrom').value, to = $('#caTo').value;
    if (!ids.length || !from || !to) return toast('Fonctionnaire ou dates manquants');
    if (to < from) [from, to] = [to, from];
    const dup = ids.filter(id => (state.sick || []).some(x => x.id === id && x.code === 'CA' && x.from <= to && from <= x.to));
    if (dup.length) return toast(`${dup.join(', ')} : déjà des congés sur cette période`);
    const motif = $('#caMotif').value.trim(), at = new Date().toISOString(), freed = [], rcs = [];
    ids.forEach(id => {
      freed.push(...E.addSick(state, { id, from, to, code: 'CA', motif, by: by(), at }, by()));
      const rc = E.applyBridge(state, id, by()); if (rc.length) rcs.push(`${id} ${rc.map(dm).join(', ')}`);
    });
    commit(`Congés ${ids.join(', ')}`); render();
    const y = from.slice(0, 4), bal = ids.map(id => `${id} ${E.balance(state, id, y).ca} CA`).join(' · ');
    toast(`${ids.length > 1 ? ids.length + ' fonctionnaires' : ids[0]} en congés du ${dm(from)} au ${dm(to)} — restants : ${bal}${rcs.length ? ` · RC collés : ${rcs.join(' ; ')}` : ''}${freed.length ? ` · à pourvoir : ${freed.slice(0, 3).join(', ')}${freed.length > 3 ? '…' : ''}` : ''}`);
  },
  caend(el) {
    const x = state.sick[+el.dataset.i], end = $('#caEnd' + el.dataset.i).value; if (!x || !end) return toast('Date de fin manquante');
    const old = x.to;
    E.endSick(state, +el.dataset.i, end, by());
    // prolongation : les nouveaux jours passent en CA
    if (end > old) E.addSick(state, state.sick.splice(+el.dataset.i, 1)[0], by());
    commit(`Congés ${x.id}`); render(); toast('Fin des congés enregistrée');
  },
  cadel(el) {
    if (!confirm('Supprimer ces congés ? Les jours repassent en repos (à réaffecter si besoin).')) return;
    E.delSick(state, +el.dataset.i, by()); commit('Congés supprimés'); render();
  },
  sickend(el) {
    const end = $('#skEnd' + el.dataset.i).value; if (!end) return toast('Date de fin manquante');
    E.endSick(state, +el.dataset.i, end, by()); commit('Fin de maladie'); render(); toast('Fin de maladie enregistrée');
  },
  sickdel(el) {
    if (!confirm('Supprimer cet arrêt maladie ?')) return;
    E.delSick(state, +el.dataset.i, by()); commit('Arrêt maladie supprimé'); render();
  },
  tkdel() { Sync.token = ''; Sync.sha = null; lsSet(TK_KEY, null); Sync.refresh(true); render(); },
  resetcode(el) {
    const u = state.users[+el.dataset.i];
    if (!confirm(`Réinitialiser le code de ${u.login} ?`)) return;
    u.hash = null; E.log(state, by(), 'Accès', `Code réinitialisé : ${u.login}`); commit(`Accès ${u.login}`); render();
  },
  deluser(el) {
    const u = state.users[+el.dataset.i];
    if (!confirm(`Supprimer l'accès ${u.login} ?`)) return;
    state.users.splice(+el.dataset.i, 1); E.log(state, by(), 'Accès', `Supprimé : ${u.login}`); commit(`Accès ${u.login} supprimé`); render();
  },
  adduser() {
    const login = normId($('#nuLogin').value), name = $('#nuName').value.trim() || login, role = $('#nuRole').value;
    if (!login) return toast('Nom d\'accès manquant');
    if (state.users.some(u => normId(u.login) === login)) return toast('Ce nom existe déjà');
    state.users.push({ login, name, role, hash: null });
    E.log(state, by(), 'Accès', `Ajouté : ${login} (${role})`); commit(`Accès ${login} ajouté`); render();
  },
  export() { download(`planning-op-${E.todayISO()}.json`, JSON.stringify(Object.assign({}, state, { cfg: undefined }), null, 1), 'application/json'); },
  reset() {
    if (!confirm('Effacer TOUTES les données (pour tout le monde si le partage est actif) ?')) return;
    const me = session;
    state = E.defaultState(); E.log(state, me || '?', 'Réinitialisation', 'Toutes les données');
    commit('Réinitialisation complète'); render();
  },
  lgnext() { const l = $('#lgLogin').value.trim(); if (l) openLogin(2, l); },
  async lgcreate(el) {
    const a = $('#lgC1').value, b = $('#lgC2').value;
    if (a.length < 4) return toast('4 caractères minimum');
    if (a !== b) return toast('Les deux codes diffèrent');
    const u = state.users.find(x => x.login === el.dataset.l);
    u.hash = await hashCode(u.login, a);
    session = u.login; ssSet(SS_KEY, session);
    E.log(state, u.name, 'Accès', 'Code personnel modifié'); commit(`Code de ${u.login}`); closeModal(); render(); toast('Code enregistré');
  },
  async lgok(el) {
    const u = state.users.find(x => x.login === el.dataset.l);
    if (await hashCode(u.login, $('#lgCode').value) !== u.hash) return toast('Code incorrect');
    session = u.login; ssSet(SS_KEY, session); closeModal(); render(); Sync.setStatus(Sync.status); toast(`Connecté : ${u.login}`);
  },
};

// ---------- Événements ----------
document.addEventListener('click', e => {
  const nav = e.target.closest('[data-nav]');
  if (nav) {
    const n = +nav.dataset.nav;
    ui.week = n === 0 ? E.mondayOf(E.todayISO()) : E.addDays(ui.week, 7 * n);
    return render();
  }
  const tab = e.target.closest('[data-view]');
  if (tab) { ui.view = tab.dataset.view; window.scrollTo(0, 0); return render(); }
  if (e.target.id === 'modal') return closeModal();
  const el = e.target.closest('[data-act]');
  if (el && !el.disabled && el.tagName !== 'SELECT' && el.tagName !== 'INPUT' && ACTIONS[el.dataset.act]) ACTIONS[el.dataset.act](el);
});

document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'ugType') { const x = el.value === 'X'; $('#ugCustom').hidden = !x; $('#ugChpg').hidden = x; $('#ugFromL').textContent = x ? 'Le' : 'À partir du'; return; }
  if (el.id === 'skOpen') { $('#skTo').disabled = el.checked; return; }
  if (el.id === 'rqType') { $('#rqWithL').hidden = el.value !== 'ECH'; rqLive(); return; }
  if (el.id === 'rqWith' || el.id === 'rqDate') { rqLive(); return; }
  if (el.dataset.act === 'me') { ui.me = el.value; lsSet(ME_KEY, ui.me); lsSet(MEAT_KEY, new Date().toISOString()); render(); }
  else if (el.dataset.act === 'icsabs') { ui.icsAbs = el.checked; }
  else if (el.id === 'importFile' && el.files[0]) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const s = E.migrate(JSON.parse(r.result));
        if (!confirm('Remplacer les données par ce fichier ?')) return;
        state = s; commit('Import d\'une sauvegarde'); render(); toast('Données importées');
      } catch (err) { toast('Fichier invalide'); }
    };
    r.readAsText(el.files[0]);
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeModal(); closeMenu(); return; }
  if (e.key !== 'Enter') return;
  if (e.target.id === 'lgLogin') ACTIONS.lgnext();
  else if (e.target.id === 'lgCode') ACTIONS.lgok($('[data-act=lgok]'));
  else if (e.target.id === 'lgC2') ACTIONS.lgcreate($('[data-act=lgcreate]'));
  else if (e.target.id === 'devCode') ACTIONS.devok();
});

// ---------- Mise à jour disponible ----------
async function checkUpdate() {
  try {
    const r = await fetch(`version.js?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return null;
    const m = /APP_VERSION\s*=\s*'([^']+)'/.exec(await r.text());
    if (!m) return null;
    if (m[1] !== VERSION) {
      const b = $('#updBanner');
      b.textContent = `Nouvelle version v${m[1]} disponible — toucher pour mettre à jour`;
      b.classList.remove('hidden');
    }
    return m[1];
  } catch (e) { return null; }
}
ACTIONS.update = async () => {
  try { const regs = await navigator.serviceWorker.getRegistrations(); await Promise.all(regs.map(r => r.update())); } catch (e) {}
  location.replace(location.pathname + '?maj=' + Date.now());
};

// ---------- Démarrage ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
if (!ui.me) showIdPick();
pinGate();
checkUpdate();
setInterval(() => { if (document.visibilityState === 'visible') checkUpdate(); }, 300000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
Sync.setStatus('local');
Sync.refresh(true);
setInterval(() => { if (document.visibilityState === 'visible') Sync.refresh(); }, 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') Sync.refresh(); });
