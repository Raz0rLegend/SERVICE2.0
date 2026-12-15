/* SERVICE 2.0 — accès : connexion des gradés, codes personnels, mode dev, code service. */
'use strict';
// liste de tous les fonctionnaires (groupe A, groupe B, puis accès gradés hors effectif)
function devPinOptions() {
  const roster = E.allAgents(state), extra = state.users.map(u => normId(u.login)).filter(id => !roster.includes(id));
  const opt = id => `<option value="${esc(id)}">${esc(id)}${pinHash(id) ? '' : ' (pas encore de code)'}</option>`;
  const grp = (lbl, ids) => ids.length ? `<optgroup label="${lbl}">${ids.map(opt).join('')}</optgroup>` : '';
  return grp('Groupe A', state.order.A || []) + grp('Groupe B', state.order.B || []) + grp('Autres accès', extra);
}
function viewDev() {
  const json = JSON.stringify(state);
  const n = k => Object.keys(state[k]).length;
  return `<div class="card devbox"><h2>Mode développeur</h2>
    <ul class="list">
      <li><small>Version</small><b>${esc(VERSION)}</b></li>
      <li><small>Données</small><b>${(json.length / 1024).toFixed(1)} Ko · ${n('weeks')} sem. · ${n('locks')} verrous · ${state.log.length} logs</b></li>
      <li><small>Dépôt</small><b>${REPO.owner}/${REPO.repo} @ ${REPO.branch}</b></li>
      <li><small>Synchro</small><b>${esc(Sync.status)} · jeton ${Sync.token ? 'local' : state.cfg && state.cfg.tk ? 'partagé' : 'non'} · sha ${esc((Sync.sha || '—').slice(0, 7))}</b></li>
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
  return `<div class="card"><h2>Code service</h2>
    <p class="hint">Le planning partagé est chiffré (AES-256) avec ce code. Tout le monde le saisit une fois sur son téléphone, consultation comprise. Sans lui, le fichier sur GitHub est illisible.</p>
    <p>État sur ce téléphone : <b>${Crypt.code ? 'code enregistré' : 'aucun code'}</b></p>
    <label class="f">${Crypt.code ? 'Nouveau code service' : 'Code service'}<input type="password" id="svcNew" inputmode="numeric" pattern="[0-9]*" autocomplete="off"></label>
    <label class="f">Confirmer<input type="password" id="svcNew2" inputmode="numeric" pattern="[0-9]*" autocomplete="off"></label>
    <button class="btn primary wide" data-act="svcsave">${Crypt.code ? 'Changer le code et rechiffrer' : 'Définir le code'}</button>
    <p class="hint">Changer le code rechiffre les données : tous les autres téléphones devront saisir le nouveau code. 8 caractères minimum conseillés.</p></div>`;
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
  if (pin.mode !== 'create' && Guard.wait('pin')) { err.textContent = Guard.blocked('pin'); return; }
  if (pin.mode === 'create') {
    if (!/^\d{4,}$/.test(a)) { err.textContent = '4 chiffres minimum.'; return; }
    if (a !== $('#pinIn2').value.trim()) { err.textContent = 'Les deux codes sont différents.'; return; }
    await savePin(ui.me, a);
    if (!Sync.tk()) toast('Code enregistré sur ce téléphone (enregistrement partagé non activé)');
    return pinOpened();
  }
  if (await hashCode(pinLogin(ui.me), a) === pinHash(ui.me)) { Guard.ok('pin'); return pinOpened(); }
  $('#pinIn').value = ''; err.textContent = Guard.fail('pin');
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
Object.assign(PAGES, { dev: viewDev, svc: viewSvc });
Object.assign(ACTIONS, {
  pinreset(el) {
    const id = el.dataset.id;
    if (!confirm(`Réinitialiser le code personnel de ${id} ? Il en choisira un nouveau à sa prochaine ouverture.`)) return;
    const u = gradeUser(id); if (u) u.hash = null;
    if (state.pins) delete state.pins[id];
    const l = localPins(); delete l[id]; lsSet(PIN_LOC, JSON.stringify(l));
    E.log(state, by(), 'Accès', `Code personnel réinitialisé : ${id}`); commit(`Code ${id} réinitialisé`); closeModal(); render(); toast(`Code de ${id} réinitialisé`);
  },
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
    if (h && Guard.wait('pin')) return toast(Guard.blocked('pin'));
    if (h && await hashCode(pinLogin(ui.me), $('#mpOld').value.trim()) !== h) return toast(Guard.fail('pin', 'Code actuel incorrect'));
    if (h) Guard.ok('pin');
    if (!/^\d{4,}$/.test(a)) return toast('4 chiffres minimum');
    if (a !== $('#mpNew2').value.trim()) return toast('Les deux codes sont différents');
    await savePin(ui.me, a); closeModal(); render(); toast('Code personnel modifié');
  },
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
    openModal(`<h3>Mode développeur</h3><label class="f">Code<input type="password" id="devCode" inputmode="numeric"></label>
      <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn primary" data-act="devok">Valider</button></div>`);
    setTimeout(() => $('#devCode') && $('#devCode').focus(), 50);
  },
  async devok() {
    if (Guard.wait('dev')) return toast(Guard.blocked('dev'));
    if (await hashCode('dev', $('#devCode').value) !== DEV_HASH) return toast(Guard.fail('dev'));
    Guard.ok('dev');
    devMode = true; ssSet(DEV_KEY, '1'); closeModal(); ui.page = 'dev'; render(); toast('Mode développeur activé');
  },
  devpinreset() { const id = $('#devPin') && $('#devPin').value; if (id) ACTIONS.pinreset({ dataset: { id } }); },
  devoff() { devMode = false; ssSet(DEV_KEY, null); ui.page = null; render(); },
  devtest() {
    const r = selfTest(ui.week);
    openModal(`<h3>Auto-test — semaine du ${dmy(ui.week)}</h3>${r.length ? `<ul class="list">${r.slice(0, 80).map(x => `<li><small>${esc(x)}</small></li>`).join('')}</ul>` : '<p>✅ Tout est conforme : vacations et équipages complets, règles des PS, 1 DISPO + 1 DISPO2 par créneau, repos.</p>'}
      <div class="actions"><button class="btn primary" data-act="close">Fermer</button></div>`);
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
  chgcode() {
    openModal(`<h3>Changer mon code</h3>
      <label class="f">Nouveau code<input type="password" id="lgC1" inputmode="numeric" autocomplete="new-password"></label>
      <label class="f">Confirmer<input type="password" id="lgC2" inputmode="numeric" autocomplete="new-password"></label>
      <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn primary" data-act="lgcreate" data-l="${esc(session)}">Enregistrer</button></div>`);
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
    if (Guard.wait('grade')) return toast(Guard.blocked('grade'));
    if (await hashCode(u.login, $('#lgCode').value) !== u.hash) return toast(Guard.fail('grade'));
    Guard.ok('grade');
    session = u.login; ssSet(SS_KEY, session); closeModal(); render(); Sync.setStatus(Sync.status); toast(`Connecté : ${u.login}`);
  },
});
