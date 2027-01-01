/* SERVICE 2.0 — interface : rendu, menu, tableaux de la semaine, fenêtres, évènements. */
'use strict';
// ---------- Rendu principal ----------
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
  if (!ui.me && !$('#idpick').classList.contains('hidden')) idPickList();
  else if (!ui.me && $('#idpick').classList.contains('hidden') && E.allAgents(state).length && ui.idAuto !== false) { ui.idAuto = false; showIdPick(); }
  if (!isGrade() && GRADE_PAGES.includes(ui.page)) ui.page = null;
  if (ui.page === 'dev' && !devMode) ui.page = null;
  if (ui.view === 'agents' && !isGrade()) ui.view = 'ops';
  if (ui.view === 'moi' && !ui.me && !isGrade()) ui.view = 'ops';   // consultation sans indicatif : rien à montrer dans « Mon planning »
  document.querySelector('#tabs [data-view=agents]').hidden = !isGrade();
  $('#who').textContent = isGrade() ? `${by()} · gradé${isAdminRole() ? ' (admin)' : ''}` : (ui.me || 'Consultation');
  $('#btnUser').classList.toggle('on', isGrade());
  const nb = notifCount();
  $('#btnBell').hidden = !isGrade() && !ui.me;
  $('#btnPlus').hidden = isGrade() || !ui.me;
  $('#bellN').textContent = nb > 9 ? '9+' : nb; $('#bellN').hidden = !nb;
  if (ui.bell != null && nb > ui.bell) toast('Nouvelle notification');
  ui.bell = nb;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.view === ui.view));
  const gaps = isGrade() ? gapsAhead() : [], nGap = gaps.reduce((a, g) => a + g.n, 0), ga = $('#gapAlert');
  ga.hidden = !nGap;
  if (nGap) { const g0 = gaps[0], x = g0.days[0];
    ga.innerHTML = `<b>${nGap} poste${nGap > 1 ? 's' : ''} non pourvu${nGap > 1 ? 's' : ''} · ${dayLabel(g0.W, x.d)} ${esc([...new Set(x.list)].map(codeLabel).join(', '))}${nGap > x.list.length ? ' …' : ''}</b><i>Voir ›</i>`; }
  $('#opsN').hidden = true;   // v2.5.0 : le compteur est sur l'onglet Gestion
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
    HOOKS.afterPage.forEach(f => f(ui.page));
    if (same) $('#pageBody').scrollTop = y;
    pg.dataset.p = ui.page; pg.classList.remove('hidden');
  } else { pg.classList.add('hidden'); pg.dataset.p = ''; }
  if (!$('#drawer').classList.contains('hidden')) renderDrawer();
  fitTable();
}

const ICON = {
  home: '<path d="M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10"/>',
  login: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/>',
  logout: '<path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3M16 17l5-5-5-5M21 12H9"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2"/><circle cx="4.5" cy="12" r="1.2"/><circle cx="4.5" cy="18" r="1.2"/>',
  // v2.8.8 : une icône par entrée du menu
  sheet: '<path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/><path d="M6 14h12v7H6z"/>',
  scale: '<path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3.2 3.2 0 0 0 6 0L5 7zM19 7l-3 7a3.2 3.2 0 0 0 6 0l-3-7z"/>',
  swap: '<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z"/>',
  edit: '<path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17l-1 3zM14 8l3 3"/>',
  down: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  code: '<path d="m8 8-5 4 5 4M16 8l5 4-5 4M14 5l-4 14"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
  sick: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/>',
  plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  alert: '<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17v.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  duo: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2 20a6 6 0 0 1 12 0M10 20a6 6 0 0 1 12 0"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3M21 14v.5M17 21h4v-4M14 21v-3"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
};
ICON.help = '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.5"/>';
const ico = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;
function renderDrawer() {
  const it = (act, icon, label, extra, cls) => `<button class="ditem ${cls || ''}" data-act="${act}"${extra || ''}>${ico(icon)}<span>${label}</span></button>`;
  const go = (p, icon, label, tag) => `<button class="ditem" data-act="go" data-p="${p}">${ico(icon)}<span>${label}</span>${tag ? `<span class="tagv">${tag}</span>` : ''}</button>`;
  let h = `<div class="dhead"><img src="assets/logo.svg" alt=""><div><b>SERVICE 2.0</b><small>${isGrade() ? esc(by()) + ' · gradé' + (isAdminRole() ? ' (admin)' : '') : 'Consultation'}</small></div></div>`;
  h += `<div style="padding-top:10px">${it('guide', 'help', 'Mode d\'emploi')}</div>`;   // v3.0.0 : toujours visible, en premier
  if (!isGrade()) h += it('user', 'login', 'Connexion gradés');
  /* v2.5.0 : côté gradé, ce qui se traite (demandes, maladies, congés, urgences, campagnes, brouillon) est dans l'onglet
     Gestion ; le menu garde le QR code, les outils, l'administration (repliée) et le compte. */
  const TAB = ['notifs', 'maladie', 'conges', 'urgence', 'campagnes', 'brouillon', 'vacprov', 'demandes'], ADM = ['reglages', 'svc', 'import', 'vacprov', 'demandes'];
  const tools = [], adm = {}, gk = (p, icon, label, tag) => { if (TAB.includes(p)) return ''; const x = go(p, icon, label, tag); if (ADM.includes(p)) adm[p] = x; else tools.push([p, x]); return ''; };
  if (isGrade()) {
    gk('histo', 'clock', 'Historique des modifications');
    gk('reglages', 'gear', 'Réglages');
    gk('demandes', 'lock', 'Demandes verrouillées', Object.keys(state.locks).length || '');
    HOOKS.drawerGestion.forEach(f => f(gk));
    HOOKS.drawerAll.forEach(f => f(gk));
    if (isAdmin()) gk('svc', 'key', 'Code maître', Crypt.code ? 'défini' : 'à définir');
    const ORD = ['feuille', 'diffusions', 'equite', 'histo', 'bourse', 'archives'];
    tools.sort((x, y) => (ORD.indexOf(x[0]) + 1 || 99) - (ORD.indexOf(y[0]) + 1 || 99));
    h += '<div class="dsect">Outils</div>' + tools.map(x => x[1]).join('');
    h += drawerFold('Administration', ['reglages', 'svc', 'vacprov', 'demandes', 'import'].map(p => adm[p] || '').join(''));
  } else {
    if (ui.me) { h += go('newreq', 'plus', 'Faire une demande (RC, échange)'); h += go('notifs', 'bell', 'Notifications', notifCount() || ''); }
    HOOKS.drawerAll.forEach(f => { h += f(go) || ''; });
  }
  /* v2.3.6 : mêmes repères que CIF 2.0 — « Mon compte » toujours visible, « Application » repliable (fermée par défaut) */
  let mine = '';
  mine += `<button class="ditem" data-act="starttog">${ico('home')}<span>Page d'accueil</span><span class="tagv">${START_LBL[startView()]}</span></button>`;
  if (ui.me || isGrade()) mine += `<button class="ditem" data-act="matetog">${ico('duo')}<span>Mon planning : binôme en PS</span><span class="tagv">${showMate() ? 'affiché' : 'masqué'}</span></button>`;
  if (ui.me) mine += it('mypin', 'key', 'Mon code et Face ID');
  if (ui.me && window.PUSH && PUSH.on()) mine += `<button class="ditem" data-act="pushtog">${ico('bell')}<span>Notifications sur ce téléphone</span><span class="tagv">${PUSH.active() ? 'activées' : 'désactivées'}</span></button>`;
  if (isGrade()) mine += it('logout', 'logout', 'Déconnexion');
  if (mine) h += '<div class="dsect">Mon compte</div>' + mine;
  let app = it('checkupd', 'refresh', 'Rechercher une mise à jour') + go('about', 'info', 'Nouveautés', 'v' + esc(VERSION)) + it('apropos', 'info', 'À propos, mentions légales');
  app += devMode ? go('dev', 'code', 'Mode développeur', 'actif') : it('devon', 'code', 'Mode développeur', '', 'dev');
  h += drawerFold('Application', app);
  // v2.6.4 : QR code d'accès des agents, bouton rouge tout en bas du menu des gradés (même présentation que dans CIF 2.0)
  if (isGrade()) h += `<button class="ditem dqr" data-act="tkqr"${Sync.token && Crypt.code ? '' : ' disabled'}>${ico('qr')}<span>QR code d'accès<small>à faire scanner par un agent</small></span></button>`;
  h += '<button type="button" data-act="apropos" style="display:block;width:100%;min-height:44px;margin:14px 0 4px;border:0;background:none;box-shadow:none;text-align:center;font:inherit;font-size:12.5px;color:var(--muted)">© 2025-2027 Kevin F.</button>';
  $('#drawerBody').innerHTML = h;
}
const FOLD_KEY = 'planningOp.menuFold';
const foldAll = () => { try { return JSON.parse(lsGet(FOLD_KEY) || '{}') || {}; } catch (e) { return {}; } };
function drawerFold(title, inner) {
  const open = !!foldAll()[title];
  return `<button class="dsect dfold${open ? ' open' : ''}" data-fold="${esc(title)}" aria-expanded="${open}"><span>${esc(title)}</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></button><div class="dfbody"${open ? '' : ' hidden'}>${inner}</div>`;
}
document.addEventListener('click', e => {
  const f = e.target.closest('[data-fold]'); if (!f || !f.closest('#drawer')) return;
  const b = f.nextElementSibling, open = b.hidden; b.hidden = !open; f.classList.toggle('open', open); f.setAttribute('aria-expanded', open);
  const a = foldAll(); a[f.dataset.fold] = open; lsSet(FOLD_KEY, JSON.stringify(a));
  if (open) setTimeout(() => b.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 30);
});
function openMenu() { renderDrawer(); $('#drawer').classList.remove('hidden'); }
function closeMenu() { $('#drawer').classList.add('hidden'); }

// Premier lancement : choix de l'indicatif (définitif pour un agent, modifiable par un gradé)
// La liste suit toujours l'effectif à jour (Réglages → Effectif) : elle est reconstruite à chaque
// synchronisation tant que l'écran est ouvert (nouveaux arrivants, juniors renommés A/B, suppressions).
function idPickList() {
  const sel = $('#idSel'), keep = sel.value;
  const key = JSON.stringify([state.order, Object.keys(state.info || {}).map(k => k + (state.info[k].nom || ''))]);
  if (sel.dataset.k === key) return;
  sel.dataset.k = key;
  sel.innerHTML = '<option value="">— Choisir —</option>' + E.GROUPS.map(g =>
    `<optgroup label="Groupe ${g}">${(state.order[g] || []).slice().sort((a, b) => a.localeCompare(b, 'fr', { numeric: true })).map(id => `<option value="${esc(id)}"${id === keep ? ' selected' : ''}>${id}${(state.info[id] || {}).nom ? ' - ' + esc(state.info[id].nom) : ''}</option>`).join('')}</optgroup>`).join('');
}
function showIdPick() {
  const ids = E.allAgents(state);
  $('#idSel').dataset.k = '';
  idPickList();
  $('#idErr').textContent = '';
  $('#idpick').classList.toggle('hidden', !ids.length);
}
$('#idForm').addEventListener('submit', e => {
  e.preventDefault();
  const id = $('#idSel').value;
  if (!id) { $('#idErr').textContent = 'Choisis ton indicatif.'; return; }
  if (!E.allAgents(state).includes(id)) { idPickList(); $('#idErr').textContent = 'Cet indicatif n\'existe plus (liste mise à jour) : choisis à nouveau.'; return; }
  if (!confirm(`Confirmer l'indicatif ${id} ? Il ne pourra plus être changé sur ce téléphone.`)) return;
  ui.me = id; lsSet(ME_KEY, id); lsSet(MEAT_KEY, new Date().toISOString()); $('#idpick').classList.add('hidden');
  ui.view = 'moi'; render(); toast(`Indicatif ${id} enregistré`);
  pinGate();
});

// Écran d'accès : 1. code maître (données chiffrées), 2. jeton d'accès au dépôt privé, remis par QR code (v2.2.0)
function lockStep() {
  const tk = !!Crypt.code;                                   // code maître déjà saisi → il reste le jeton
  $('#lockCode').hidden = tk; $('#lockTk').hidden = !tk;
  setTimeout(() => { const i = tk ? null : $('#svcIn'); if (i) i.focus(); }, 80);
}
function showLock(why) {
  $('#lockErr').textContent = why === 'BADKEY' ? 'Code maître incorrect ou modifié : saisis le code en vigueur.'
    : why === 'NOTOKEN' && Sync.token ? 'Accès refusé ou expiré : scanne le nouveau QR code d\'accès.' : '';
  if (why === 'BADKEY') Crypt.set('');
  $('#lock').classList.remove('hidden'); lockStep();
}
async function lockFinish() {
  const rem = await Sync.pull();
  if (rem) Sync.adopt(rem);
  await saveToken(Sync.token);                               // jeton rangé chiffré avec la clé du code maître
  $('#lock').classList.add('hidden'); $('#svcIn').value = ''; $('#lockErr').textContent = '';
  Sync.setStatus('ok'); render(); toast('Accès aux données activé sur ce téléphone');
  pinGate();
}
async function lockTry() {
  try { await lockFinish(); }
  catch (err) {
    if (err.code === 'BADKEY') { await Crypt.set(''); lockStep(); $('#lockErr').textContent = Guard.fail('svc', 'Code maître incorrect'); return; }
    if (err.code === 'NOTOKEN') { $('#lockErr').textContent = 'Jeton d\'accès refusé : demande un QR code à jour.'; await saveToken(''); return; }
    $('#lockErr').textContent = 'Connexion impossible : ' + err.message;
  }
}
$('#lockForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!$('#lockCode').hidden) {
    const code = $('#svcIn').value.trim();
    if (!code) return;
    if (Guard.wait('svc')) { $('#lockErr').textContent = Guard.blocked('svc'); return; }
    $('#lockErr').textContent = 'Vérification…';
    await Crypt.set(code); $('#lockErr').textContent = '';
    if (!Sync.token) return lockStep();                       // étape suivante : le QR code d'accès
    return lockTry();
  }
});
$('#tkScan').addEventListener('click', async () => {
  const txt = await QR.scan('Vise le QR code d\'accès affiché par le gradé'); if (!txt) return;
  if (Guard.wait('svc')) { $('#lockErr').textContent = Guard.blocked('svc'); return; }
  try { await saveToken(await QR.unpack(txt)); Guard.ok('svc'); }
  catch (er) {
    if (er.code === 'BADKEY') { await Crypt.set(''); lockStep(); $('#lockErr').textContent = Guard.fail('svc', 'Code maître incorrect (le QR ne s\'ouvre pas avec ce code)'); return; }
    $('#lockErr').textContent = er.message; return;
  }
  $('#lockErr').textContent = 'Connexion…'; lockTry();
});
// v2.2.8 : PC sans caméra — capture d'écran (ou photo) du QR montré par le gradé
$('#tkImg').addEventListener('click', () => $('#tkFile').click());
$('#tkFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  $('#lockErr').textContent = 'Lecture de l\'image…';
  let txt = null; try { txt = await QR.fromImage(f); } catch (er) { $('#lockErr').textContent = er.message; return; }
  if (!txt) { $('#lockErr').textContent = 'Aucun QR code lisible dans cette image.'; return; }
  if (Guard.wait('svc')) { $('#lockErr').textContent = Guard.blocked('svc'); return; }
  try { await saveToken(await QR.unpack(txt)); Guard.ok('svc'); }
  catch (er) {
    if (er.code === 'BADKEY') { await Crypt.set(''); lockStep(); $('#lockErr').textContent = Guard.fail('svc', 'Code maître incorrect (le QR ne s\'ouvre pas avec ce code)'); return; }
    $('#lockErr').textContent = er.message; return;
  }
  $('#lockErr').textContent = 'Connexion…'; lockTry();
});
$('#tkManOk').addEventListener('click', async () => {
  const t = $('#tkMan').value.trim(); if (!t) return;
  await saveToken(t); $('#tkMan').value = ''; $('#lockErr').textContent = 'Connexion…'; lockTry();
});
$('#tkBack').addEventListener('click', async () => { await Crypt.set(''); $('#lockErr').textContent = ''; lockStep(); });

function notGenerated() {
  return `<div class="card empty">Cette semaine n'est pas encore générée.${isGrade()
    ? '<br><button class="btn primary" data-act="gen">Générer la semaine</button> <button class="btn" data-act="gen4">Générer 4 semaines</button>' : ''}</div>`;
}

function legend() {
  const fams = [['PS', 'PS'], ['CP', 'CPM · ACPM'], ['MV', 'MV'], ['SBM', 'SBM'], ['SR', 'SR'], ['JE', 'JE'], ['WURT', 'WURT'], ['DI', 'Dispo'],
    ['U', 'Urgence'], ['H', 'CHPG'], ['X', 'Ajoutée'], ['CS', 'Chef de section'], ['R', 'Repos'], ['RC', 'RC'], ['CA', 'CA'], ['M', 'Maladie'], ['AT', 'Accident du travail']];
  return `<details class="legend"><summary>Légende des couleurs</summary><div>${fams.map(([k, l]) => `<span class="v-${k}">${l}</span>`).join('')}
    <span class="locked">Verrouillé</span><span class="lg-dot">modifié</span></div></details>`;
}

// le tableau occupe la hauteur restante de l'écran : il défile seul, la page n'a plus besoin de défiler
const isTyping = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
function fitTable() {
  const tw = document.querySelector('#view .tablewrap');
  if (!tw || isTyping()) return;               // clavier ouvert : on ne touche pas à la hauteur
  const top = tw.getBoundingClientRect().top + window.scrollY;
  const tabs = $('#tabs').offsetHeight || 0, head = (document.querySelector('header') || {}).offsetHeight || 0;
  // v2.1.9 : avec des alertes longues au-dessus (femme de service, postes vides), le tableau n'est plus écrasé à 240 px :
  // il prend toute la hauteur de l'écran sous l'en-tête, et la page défile jusqu'à lui.
  const avail = Math.floor(window.innerHeight - head - tabs - 16);
  let h = Math.floor(window.innerHeight - top - tabs - 10);
  if (h < avail * 0.6) { tw.style.height = Math.max(240, avail) + 'px'; return; }
  h = Math.max(240, h);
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
const lockTip = (L, ed) => [L ? `${L.motif ? L.motif : 'Verrouillé (sans motif)'}\npar ${L.by}${L.at ? ' le ' + fmtDT(L.at) : ''}` : '', ed ? `Modifié par ${ed.by} le ${fmtDT(ed.at)}` : ''].filter(Boolean).join('\n');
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
  const fem = (state.info[id] || {}).f && String(content).split(' ')[0] === id ? '<sup>F</sup>' : '';   // fille : « F » à côté de l'indicatif, comme dans les PS
  return `<td class="cell ${extra || ''} ${L ? 'locked' : ''}" data-act="cell" data-id="${esc(id)}" data-d="${d}"${tip ? ` data-tip="${esc(tip)}"` : ''}>${esc(content)}${fem}${ed ? '<i class="dot"></i>' : ''}</td>`;
}

function crewSpan(id, W, d, cls) {
  const k = E.key(id, E.addDays(W, d)), L = state.locks[k], ed = state.edits[k], inf = state.info[id] || {};
  const tip = lockTip(L, ed);
  return `<span class="mate ${cls || ''} ${L ? 'locked' : ''}" data-act="cell" data-id="${esc(id)}" data-d="${d}"${tip ? ` data-tip="${esc(tip)}"` : ''}>${esc(idNom(id))}${inf.f ? '<sup>F</sup>' : ''}${ed ? '<i class="dot"></i>' : ''}</span>`;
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
  // heures sans femme de service (règle : une fille à chaque heure, pour palper une femme auteur d'infraction)
  const fg = [0, 1, 2, 3, 4, 5, 6].map(d => (state.settings.femCover === false ? [] : E.femGaps(state, W, d)));
  const fgTxt = g => g.map(x => `${hm(x.from)} – ${hm(x.to)}`).join(', ');
  const noFem = (v, d) => { const x = E.vacOf(state, v); return !!x && x.start && fg[d].some(g => x.start < g.to && (x.end < x.start ? '24:00' : x.end) > g.from); };
  /* v2.5.0 : les cartes « postes non pourvus », « femme de service », la ligne « Généré par » et les boutons
     Compléter / Régénérer / 4 semaines / Supprimer sont passés dans l'onglet Gestion : le tableau prend toute la place.
     Il reste une seule ligne d'alerte (#gapAlert) au-dessus de la semaine. */
  h += legend();
  h += '<div class="tablewrap"><table class="grid"><thead><tr><th class="sticky">Vacation</th>';
  for (let d = 0; d < 7; d++) {
    const c = cov[d];
    h += `<th>${dayLabel(W, d)}<div class="cov ${c.unfilled.length ? 'bad' : 'ok'}">${c.filled}/${c.total}</div>${fg[d].length ? `<div class="fgap" title="Pas de femme de service">♀︎ ${fgTxt(fg[d])}</div>` : ''}</th>`;
  }
  h += '</tr></thead><tbody>';
  const vacRow = (v, cls, activeOn) => {
    cls = catClass(v);
    let r = `<tr><th class="sticky ${cls}">${esc(codeLabel(v))}${E.isRestricted(state, v) ? ' <span class="tag">CP</span>' : ''}</th>`;
    for (let d = 0; d < 7; d++) {
      if (activeOn && !activeOn(E.addDays(W, d))) { r += '<td class="cell off">·</td>'; continue; }
      const crew = E.whoAll(wk, v, d), cap = E.capOf(state, v);
      if (!crew.length && (E.removedOn(state, v, E.addDays(W, d)) || E.droppable(state).includes(v))) { r += '<td class="cell off" title="Vacation retirée">retirée</td>'; continue; }
      const nf = noFem(v, d) ? ' nofem' : '';
      if (!crew.length) { r += `<td class="cell unfilled${nf}" data-act="fill" data-v="${v}" data-d="${d}">!</td>`; continue; }
      // JE1 tenu en horaire week-end (JE1WE, 07h45 – 15h15) : « WE » à côté de l'indicatif
      if (cap === 1 && crew.length === 1) { r += cellTd(crew[0], W, d, wk.cells[crew[0]][d] !== v ? `${idNom(crew[0])} · WE` : idNom(crew[0]), cls + nf); continue; }
      // beaucoup de monde sur une même vacation (service d'ordre, mission express) : repliée en « 14 ▸ », dépliée en grille de 2 colonnes
      if (crew.length > 4) { r += `<td class="cell crew many${nf}"><details><summary>${crew.length} <small>fonct.</small></summary><div class="mgrid">${crew.map(id => crewSpan(id, W, d, cls)).join('')}</div></details></td>`; continue; }
      r += `<td class="cell crew ${crew.length < cap ? 'partial' : ''}${nf}">${crew.map(id => crewSpan(id, W, d, cls)).join('')}${crew.length < cap ? `<span class="mate unfilled" data-act="fill" data-v="${v}" data-d="${d}">!</span>` : ''}</td>`;
    }
    return r + '</tr>';
  };
  const db = dispBlocks(W, E.addDays(W, 6));
  for (const b of db.blocks) {
    const g = b.shift === 'M' ? morning : b.shift === 'A' ? aft : '';
    h += `<tr class="blockrow"><td colspan="8" class="c-${b.id}"><span class="bl">${b.label}${g ? ` — groupe ${g}` : ''}</span></td></tr>`;
    b.vacs.forEach(v => { const x = db.ext[v];
      h += vacRow(v, 'c-' + b.id, !x ? null : x.occ ? date => E.whoAll(wk, v, E.dayIdx(W, date)).length > 0 : date => x.from <= date && date <= x.to); });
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
      h += `<tr><th class="sticky v-CS">${esc(idNom(id))}</th>`;
      for (let d = 0; d < 7; d++) { const c = wk.cells[id][d]; h += cellTd(id, W, d, codeLabel(c), catClass(c)); }
      h += '</tr>';
    });
  }
  h += '<tr class="blockrow"><td colspan="8"><span class="bl">Effectifs du jour</span></td></tr>';
  // v2.8.1 : les DISPO sont nommées (DISPO d'abord, puis DISPO2), plus seulement comptées
  const dRank = c => (c === 'DISPO' ? 0 : 1);
  for (const [label, sh] of [['Dispo matin', 'M'], ['Dispo aprèm', 'A']]) {
    h += `<tr><th class="sticky v-DI">${label}</th>`;
    for (let d = 0; d < 7; d++) {
      const ids = Object.keys(wk.cells).filter(id => E.DISPO_CODES.includes(wk.cells[id][d]) && E.shiftFor(state, id, W) === sh)
        .sort((a, b) => dRank(wk.cells[a][d]) - dRank(wk.cells[b][d]) || a.localeCompare(b, 'fr', { numeric: true }));
      const warn = ids.length < E.dispoNeed(wk) ? ' warn' : '';
      h += ids.length ? `<td class="cell crew${warn}">${ids.map(id => crewSpan(id, W, d, 'v-DI')).join('')}</td>`
        : `<td class="cell${warn}" data-act="day" data-d="${d}">—</td>`;
    }
    h += '</tr>';
  }
  if (state.settings.femCover !== false) {
    h += '<tr><th class="sticky">Femme de service</th>';
    for (let d = 0; d < 7; d++) { const n = femOn(wk, d).length;
      h += fg[d].length ? `<td class="cell fembad" data-act="femday" data-d="${d}">${fgTxt(fg[d]).replace(/ – /g, '–')}</td>` : `<td class="cell femok" data-act="femday" data-d="${d}">✓ ${n} ♀︎</td>`; }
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
    h += `<tr><th class="sticky">${esc(idNom(id))}${inf.grade ? '<span class="mk">★</span>' : ''}${inf.cp ? '<span class="mk">CP</span>' : ''}${inf.f ? '<span class="mk">F</span>' : ''}${inf.chef ? '<span class="mk">CG</span>' : ''}${inf.jr ? '<span class="mk">Jr</span>' : ''}</th>`;
    const b = E.balance(state, id, year), neg = v => v < 0 ? ' style="color:var(--danger)"' : '';
    h += `<td class="cell bal" data-act="bal" data-id="${esc(id)}" data-y="${year}"><span${neg(b.ca)}>${b.ca}</span><i>·</i><span${neg(b.rc)}>${b.rc}</span></td>`;
    for (let d = 0; d < 7; d++) h += cellTd(id, W, d, codeLabel(row[d]), catClass(row[d]));
    h += '</tr>';
  }
  return h + '</tbody></table></div>';
}

// ---------- Mon planning (consultation) ----------
// Réglage de l'appareil (menu ☰ → Application) : afficher le binôme sous chaque PS. Activé par défaut.
const START_LBL = { moi: 'Mon planning', ops: 'Opérationnel', agents: 'Par agent', gest: 'Gestion' };
const MATE_KEY = 'planningOp.mate';
const showMate = () => lsGet(MATE_KEY) !== '0';
function viewMoi() {
  const ids = E.allAgents(state);
  let h;
  if (isOwnerDev()) {
    if (!ids.includes(ui.me)) ui.me = ids[0] || '';
    h = `<div class="card"><h2>Mon planning</h2>
      <label class="f">Indicatif affiché<select data-act="me">${ids.map(id => `<option ${id === ui.me ? 'selected' : ''}>${id}</option>`).join('')}</select></label>
      <p class="hint">Développeur : tu peux afficher n'importe quel indicatif. Le choix est mémorisé comme indicatif de ce téléphone.</p></div>`;
  } else {
    if (!ids.includes(ui.me)) return `<div class="card empty">Aucun indicatif choisi sur ce téléphone.<br><button class="btn primary" data-act="idpick">Choisir mon indicatif</button></div>`;
    h = `<div class="card"><h2>Mon planning</h2><div class="meid">${esc(ui.me)}</div>
      <p class="hint">Indicatif de ce téléphone, choisi à la première connexion.</p></div>`;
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
      const mate = showMate() && E.isPS(state, c || '') ? E.whoAll(wk, c, d).filter(x => x !== ui.me) : [];   // binôme du PS (réglage de l'appareil)
      h += `<li><span>${dayLabel(W, d)}<br><small>${esc(vacLabel(c))}${hr && !E.vacOf(state, c) ? ` · ${hr.start}–${hr.end}` : ''}</small>${mate.length ? `<small class="mate-me">avec ${mate.map(x => `${esc(idNom(x))}${(state.info[x] || {}).grade ? ' ★' : ''}`).join(' + ')}</small>` : ''}</span>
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

// ---------- Historique ----------
function viewHisto() {
  const items = state.log.slice(-400).reverse();
  return `<div class="card"><h2>Historique des modifications</h2><ul class="list">${items.map(l =>
    `<li><span><b>${esc(l.action)}</b> — ${esc(l.detail)}<br><small>${esc(l.by)} · ${fmtDT(l.at)}</small></span></li>`).join('')
    || '<li><small>Rien pour l\'instant.</small></li>'}</ul></div>`;
}

// le changelog (gros fichier) n'est chargé qu'à l'ouverture de « Application », pas à chaque démarrage
function changelogHtml() {
  if (!window.CHANGELOG) {
    if (!window._clLoading) { window._clLoading = 1; const sc = document.createElement('script'); sc.src = `changelog.js?v=${VERSION}`;
      sc.onload = () => render(); sc.onerror = () => { window._clLoading = 0; }; document.head.appendChild(sc); }
    return '<p class="hint">Chargement…</p>';
  }
  return window.CHANGELOG.map(c => `<h4>v${esc(c.v)} <small style="color:#888;font-weight:400">— ${dmy(c.date)}</small></h4>
    <ul>${c.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`).join('');
}

function viewAbout() {
  return `<div class="card"><h2>Application</h2><p style="margin:0">SERVICE 2.0 · <b>v${esc(VERSION)}</b></p>
    <button class="btn primary wide" data-act="checkupd">Rechercher une mise à jour</button></div>
    <div class="card cl"><h2>Changelog</h2>${changelogHtml()}</div>`;
}

const VIEWS = { ops: viewOps, agents: viewAgents, moi: viewMoi };
Object.assign(PAGES, { histo: viewHisto, about: viewAbout });

// ---------- Modales ----------
function openEdit(id, d) {
  const W = ui.week, wk = state.weeks[W], date = E.addDays(W, d), k = E.key(id, date);
  const cur = wk.cells[id][d], L = state.locks[k], ed = state.edits[k];
  if (!isGrade()) {
    /* v2.4.0 : toucher un indicatif montre toute sa semaine (le jour touché en gras) */
    const row = wk.cells[id] || [];
    openModal(`<h3>${esc(idNom(id))} — semaine du ${dm(W)}</h3><ul class="list daylist">${row.map((c, i) => { const hr = E.hoursFor(state, id, W, c);
      return `<li${i === d ? ' style="font-weight:700"' : ''}><span>${dayLabel(W, i)}<br><small>${esc(vacLabel(c))}${hr && !E.vacOf(state, c) ? ` · ${hr.start}–${hr.end}` : ''}</small></span><span class="code ${catClass(c)}">${esc(codeLabel(c))}</span></li>`; }).join('')}</ul>
      ${L ? `<p class="hint">${dayLabel(W, d)} : demande verrouillée${L.motif ? ' — ' + esc(L.motif) : ''}</p>` : ''}
      <div class="actions"><button class="btn" data-act="close">Fermer</button></div>`);
    return;
  }
  const shift = E.shiftFor(state, id, W);
  const opt = v => { const no = !E.canHold(state, id, v);
    return `<option value="${v}" ${v === cur ? 'selected' : ''} ${no ? 'disabled' : ''}>${v} · ${esc(vacLabel(v))}${no ? (state.info[id].grade ? ' (gradé : PS / CP)' : ' (gradé habilité)') : ''}</option>`; };
  const own = E.slotsOn(state, shift, date), other = E.slotsOn(state, shift === 'M' ? 'A' : 'M', date);
  const hist = state.log.filter(l => l.detail.startsWith(`${id} ${date}`)).slice(-5).reverse();
  openModal(`<h3>${esc(idNom(id))} — ${dayLabel(W, d)}</h3>
    <label class="f">Position<select id="edCode">
      <optgroup label="Vacations ${shift === 'M' ? 'du matin' : "de l'après-midi"}">${own.map(opt).join('')}</optgroup>
      <optgroup label="Autres">${Object.keys(E.SPECIALS).map(opt).join('')}${Object.keys(E.OCC).map(opt).join('')}${Object.keys(E.VACS).filter(v => !E.ALL_VACS.includes(v)).map(opt).join('')}${(state.urgents || []).filter(u => u.from <= date && date <= E.uEnd(u)).map(u => opt(u.code)).join('')}</optgroup>
      <optgroup label="Autre créneau">${other.map(opt).join('')}</optgroup></select></label>
    <p class="hint">Si la vacation est déjà complète, tu échanges avec un collègue (gradé avec gradé quand c'est possible). Les règles des PS sont vérifiées après l'enregistrement.</p>
    <label class="chk"><input type="checkbox" id="edLock" ${L ? 'checked' : ''}> Verrouiller (demande exceptionnelle)</label>
    <label class="f">Motif<input id="edMotif" value="${esc(L ? L.motif : '')}"></label>
    ${ed ? `<p class="hint">Dernière modif : ${esc(ed.by)} le ${fmtDT(ed.at)} (${esc(ed.from || '—')} → ${esc(ed.to)})</p>` : ''}
    ${L ? `<p class="hint">Verrouillé par ${esc(L.by)} le ${fmtDT(L.at)}</p>` : ''}
    ${hist.length ? `<details><summary>Historique de la case</summary><ul class="list">${hist.map(l => `<li><small>${esc(l.action)} · ${esc(l.detail)} — ${esc(l.by)}, ${fmtDT(l.at)}</small></li>`).join('')}</ul></details>` : ''}
    <div class="actions"><button class="btn" data-act="close">Annuler</button>
    <button class="btn primary" data-act="saveedit" data-id="${esc(id)}" data-d="${d}">Enregistrer</button></div>`);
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
  if (res.warnings && res.warnings.length) toast('' + res.warnings.join(' · '));
  else if (res.changes.length > 1) toast(`Échange avec ${res.changes[1][0]}`);
}

function openFill(v, d) {
  if (!isGrade()) return;
  const W = ui.week, wk = state.weeks[W], m = E.morningGroup(state, W);
  const sh = E.vacOf(state, v).shift, g = sh === 'M' ? m : (m === 'A' ? 'B' : 'A');
  const both = !!E.vacOf(state, v).ps && E.vacOf(state, v).temp;   // PS ajoutée (ex. PS15) : les deux groupes
  const pool = E.allAgents(state).filter(id => wk.cells[id] && (both || E.shiftFor(state, id, W) === sh));
  const ok = id => wk.cells[id] && E.canHold(state, id, v);
  const btn = id => `<button class="btn" data-act="assign" data-id="${esc(id)}" data-v="${v}" data-d="${d}">${esc(idNom(id))}${state.info[id].f ? ' F' : ''}</button>`;
  const dispo = pool.filter(id => ok(id) && E.DISPO_CODES.includes(wk.cells[id][d]));
  const repos = pool.filter(id => ok(id) && wk.cells[id][d] === 'R');
  openModal(`<h3>${v} — ${dayLabel(W, d)} non pourvu</h3>
    <p class="hint">${both ? 'Groupes A et B' : 'Groupe ' + g}, en dispo ce jour (ordre d'ancienneté) :</p>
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
    <div class="actions"><button class="btn" data-act="close">Fermer</button><button class="btn primary" data-act="savebal" data-id="${esc(id)}">Enregistrer</button></div>`);
}

// filles de service un jour donné (sur une vacation ; une fille en DISPO ne compte pas), avec leurs horaires, triées par heure de prise de service
function femOn(wk, d) {
  return Object.keys(wk.cells).filter(id => (state.info[id] || {}).f).map(id => { const c = wk.cells[id][d], h = E.hoursFor(state, id, ui.week, c);
    return h && !E.ABSENT.has(c) && !E.DISPO_CODES.includes(c) ? { id, c, h } : null; }).filter(Boolean).sort((a, b) => a.h.start.localeCompare(b.h.start) || a.h.end.localeCompare(b.h.end));
}
function openFemDay(d) {
  const W = ui.week, wk = state.weeks[W], list = femOn(wk, d), g = E.femGaps(state, W, d);
  openModal(`<h3>♀︎ Femmes de service — ${dayLabel(W, d)}</h3>
    ${g.length ? `<p class="fembox">Pas de femme de ${g.map(x => `${hm(x.from)} à ${hm(x.to)}`).join(', de ')}</p>` : '<p class="hint">Une femme est de service à chaque heure de la journée.</p>'}
    <ul class="list">${list.map(x => `<li><span><b>${esc(x.id)}</b> · <span class="pill ${catClass(x.c)}">${esc(codeLabel(x.c))}</span></span><span>${hm(x.h.start)} – ${hm(x.h.end)}</span></li>`).join('') || '<li><small>Aucune fille de service ce jour-là.</small></li>'}</ul>
    <p class="hint">Une fille en DISPO ne compte pas comme femme de service. Les filles se cochent « F » dans Réglages → Effectif.</p>
    <div class="actions"><button class="btn" data-act="close">Fermer</button></div>`);
}
function openDay(d) {
  const W = ui.week, wk = state.weeks[W];
  const with_ = code => Object.keys(wk.cells).filter(id => wk.cells[id][d] === code);
  const line = (lbl, ids) => `<p><b>${lbl} (${ids.length})</b><br><small>${ids.join(', ') || '—'}</small></p>`;
  openModal(`<h3>${dayLabel(W, d)}</h3>${line('Dispo', with_('DISPO'))}${line('Dispo 2', with_('DISPO2'))}${line('Repos', with_('R'))}${line('Repos compensateur', with_('RC'))}
    ${line('Congé annuel', with_('CA'))}${line('Maladie', with_('M'))}${line('Accident du travail', with_('AT'))}<div class="actions"><button class="btn" data-act="close">Fermer</button></div>`);
}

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
  if (e.target.id === 'modal') return $('#sheet .force') ? null : closeModal();   // v2.6.3 : fenêtre obligatoire (changement du code développeur)
  const el = e.target.closest('[data-act]');
  if (el && !el.disabled && el.tagName !== 'SELECT' && el.tagName !== 'INPUT' && ACTIONS[el.dataset.act]) ACTIONS[el.dataset.act](el);
});

document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'ugType') { const x = el.value === 'X'; $('#ugCustom').hidden = !x; $('#ugChpg').hidden = x; $('#ugFromL').textContent = x ? 'Le' : 'À partir du'; return; }
  if (el.id === 'skOpen') { $('#skTo').disabled = el.checked; return; }
  if (el.id === 'rqType') { $('#rqWithL').hidden = el.value !== 'ECH'; rqLive(); return; }
  if (el.id === 'rqWith' || el.id === 'rqDate') { rqLive(); return; }
  if (el.dataset.act === 'me' && isOwnerDev()) { ui.me = el.value; lsSet(ME_KEY, ui.me); lsSet(MEAT_KEY, new Date().toISOString()); render(); }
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
// v2.3.2 : mise à jour fiable. Les fichiers de l'appli sont appelés avec le numéro de version (index.html « ?v=x.y.z ») :
// une nouvelle version a donc des adresses neuves, jamais servies périmées par le cache de GitHub. La page est rechargée avec
// une adresse unique (« ?maj=… ») pour avoir le bon index.html tout de suite.
ACTIONS.update = async () => {
  const b = $('#updBanner'); if (b.disabled) return;
  b.disabled = true; b.textContent = 'Mise à jour en cours…';
  let want = null;
  try { const r = await fetch(`version.js?t=${Date.now()}`, { cache: 'no-store' }); const m = /APP_VERSION\s*=\s*'([^']+)'/.exec(await r.text()); if (m) want = m[1]; } catch (e) {}
  try { const regs = await navigator.serviceWorker.getRegistrations(); await Promise.all(regs.map(r => r.update())); } catch (e) {}
  try { if (want) sessionStorage.setItem('svc.updTry', JSON.stringify({ v: want, at: Date.now() })); } catch (e) {}
  location.replace(location.pathname + '?maj=' + Date.now());
};
// au redémarrage : la version voulue n'est pas encore là (GitHub publie encore) → on le dit au lieu de reboucler
(() => { try { const t = JSON.parse(sessionStorage.getItem('svc.updTry') || 'null'); if (!t) return; sessionStorage.removeItem('svc.updTry');
  if (t.v !== VERSION && Date.now() - t.at < 120000) setTimeout(() => toast(`La version ${t.v} est encore en cours de publication : réessaie dans une minute`), 800);
  if (location.search.includes('maj=')) history.replaceState(null, '', location.pathname); } catch (e) {} })();
Object.assign(ACTIONS, {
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
  theme() { Theme.next(); renderDrawer(); toast(Theme.hint()); },
  starttog() {
    const L = ['moi', 'ops'].concat(isGrade() ? ['agents', 'gest'] : []), i = L.indexOf(startView()), v = L[(i + 1) % L.length];
    lsSet(START_KEY, v); renderDrawer(); toast(`À l'ouverture : ${START_LBL[v]}`);
  },
  matetog() { lsSet(MATE_KEY, showMate() ? '0' : '1'); renderDrawer(); render(); toast(showMate() ? 'Mon planning : ton binôme s\'affiche sous tes PS' : 'Mon planning : binôme masqué'); },
  idpick() { showIdPick(); },
  // logo / titre de l'en-tête : retour à l'accueil (Opérationnel, semaine en cours), comme CIF 2.0
  home() { closeMenu(); closeModal(); ui.page = null; ui.view = startView(); ui.week = E.mondayOf(E.todayISO()); render(); },
  // cadenas : verrouille tout de suite (code personnel redemandé, mode gradé refermé)
  lockme() { closeMenu(); closeModal(); ssSet(PIN_OK, null); if (session) { session = null; ssSet(SS_KEY, null); } ui.page = null; render(); pinGate(); },
  menu() { openMenu(); },
  menuClose() { closeMenu(); },
  go(el) { closeMenu(); ui.page = el.dataset.p; render(); },
  pageBack() { ui.page = null; render(); },
  user() { closeMenu(); if (isGrade()) { ui.page = 'reglages'; render(); } else openLogin(); },
  logout() { closeMenu(); session = null; ssSet(SS_KEY, null); ui.page = null; render(); Sync.setStatus(Sync.status); toast('Déconnecté'); },
  async checkupd() { closeMenu(); const v = await checkUpdate(); toast(v === null ? 'Vérification impossible (hors ligne ?)' : v === VERSION ? `Tu as la dernière version (v${VERSION})` : `Nouvelle version v${v} disponible`); },
  cell(el) { openEdit(el.dataset.id, +el.dataset.d); },
  fill(el) { openFill(el.dataset.v, +el.dataset.d); },
  day(el) { openDay(+el.dataset.d); },
  femday(el) { openFemDay(+el.dataset.d); },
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
    if (r.warnings && r.warnings.length) toast('' + r.warnings.join(' · '));
  },
  ics() {
    const { text, n } = buildICS(ui.me, ui.icsAbs);
    if (!n) return toast('Aucune semaine publiée à exporter');
    download(`planning-${ui.me}.ics`, text, 'text/calendar');
  },
  bell() { closeMenu(); ui.page = 'notifs'; render(); },
  plus() { closeMenu(); ui.page = 'newreq'; render(); },
});
// cellule à beaucoup de monde (services d'ordre…) : repliée, elle ne prend que la largeur de « 14 fonct. »
addCss(`.cell.crew.many { white-space: normal; vertical-align: top; }
.cell.crew.many summary { cursor: pointer; list-style: none; font-weight: 600; padding: 2px 4px; }
.cell.crew.many summary::-webkit-details-marker { display: none; }
.cell.crew.many summary::before { content: '▸ '; font-size: .8em; opacity: .7; }
.cell.crew.many details[open] summary::before { content: '▾ '; }
.cell.crew.many summary small { opacity: .7; font-weight: 400; }
.cell.crew.many .mgrid { display: grid; grid-template-columns: repeat(2, auto); justify-content: center; }`);
addCss(`.grid th .fgap { margin-top: 3px; font-size: 10.5px; font-weight: 800; color: #fff; background: #c2185b; border-radius: 5px; padding: 1px 4px; white-space: nowrap; }
  .grid td.nofem { box-shadow: inset 0 0 0 2px #ec4899; }
  .grid td.femok { cursor: pointer; font-size: 11px; } .daylist .mate-me { display: block; margin-top: 2px; font-size: 12px; font-weight: 600; opacity: .55; } .fembox { padding: 6px 8px; border: 2px solid #ec4899; border-radius: 6px; font-weight: 700; color: #c2185b; }
  .grid td.fembad { color: #fff; background: rgba(194,24,91,.75); font-weight: 700; font-size: 11px; white-space: nowrap; } .grid td.femok { color: var(--muted); }
  .femcard { background: rgba(236,72,153,.12); border-color: rgba(236,72,153,.6); border-left-color: #ec4899; } .femcard .gh { color: #f9a8d4; }
  html.jour .femcard .gh { color: #9d174d; }`);
/* v2.6.5 : après une mise à jour, petit bandeau « Mise à jour installée » avec un bouton « Nouveautés »
   (même présentation dans SERVICE 2.0 et CIF 2.0). Il s'affiche une fois, appli ouverte, et se ferme seul au bout de 20 s. */
(() => {
  const K = 'planningOp.lastVer', cur = VERSION;
  let prev = null; try { prev = localStorage.getItem(K); if (!prev) localStorage.setItem(K, cur); } catch (e) { return; }
  if (!prev || prev === cur) return;
  const st = document.createElement('style');
  st.textContent = `#newsBar{position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 10px);z-index:900;display:flex;align-items:center;gap:10px;padding:10px 10px 10px 14px;border-radius:14px;background:#14532d;color:#fff;box-shadow:0 6px 20px rgba(0,0,0,.35);font-size:14.5px;line-height:1.3;max-width:520px;margin:0 auto;animation:nbIn .25s ease-out}
#newsBar svg{width:22px;height:22px;flex:none;color:#86efac}
#newsBar .nb-t{flex:1;min-width:0}#newsBar .nb-t small{display:block;opacity:.8;font-size:12px}
#newsBar .nb-go{border:0;border-radius:999px;padding:8px 14px;font-weight:700;font-size:14px;color:#111;background:linear-gradient(180deg,#fbfbfc 0%,#e3e5e9 45%,#b9bdc4 100%);flex:none}
#newsBar .nb-x{border:0;background:none;color:#fff;opacity:.7;font-size:20px;line-height:1;padding:4px 6px;flex:none}
@keyframes nbIn{from{transform:translateY(-12px);opacity:0}to{transform:none;opacity:1}}`;
  document.head.appendChild(st);
  const ready = () => ![...document.querySelectorAll('.gate')].some(g => !g.classList.contains('hidden'));
  let tries = 0;
  const show = () => {
    if (!ready()) { if (++tries < 600) setTimeout(show, 1000); return; }
    try { localStorage.setItem(K, cur); } catch (e) {}
    const b = document.createElement('div'); b.id = 'newsBar'; b.setAttribute('role', 'status');
    b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg><div class="nb-t">Mise à jour installée<small>Version ${cur}</small></div><button class="nb-go" type="button">Nouveautés</button><button class="nb-x" type="button" aria-label="Fermer">×</button>`;
    document.body.appendChild(b);
    const close = () => { clearTimeout(t); b.remove(); }, t = setTimeout(close, 20000);
    b.querySelector('.nb-x').onclick = close;
    b.querySelector('.nb-go').onclick = () => { close(); closeMenu(); ui.page = 'about'; render(); };
  };
  setTimeout(show, 1200);
})();
