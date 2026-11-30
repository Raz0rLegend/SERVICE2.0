/* SERVICE 2.0 — code personnel à l'ouverture de l'appli.
   Chacun choisit son code (4 chiffres minimum) à la première ouverture, puis le saisit à chaque lancement
   et après 10 minutes en arrière-plan. Pour un gradé, c'est le même code que celui du mode gradé :
   le saisir ouvre directement le mode gradé. Code oublié : un gradé le réinitialise depuis la tuile du fonctionnaire.
   Les codes ne sont jamais stockés en clair (empreinte SHA-256), dans les données partagées chiffrées. */
'use strict';
(() => {
  const OK_KEY = 'planningOp.pinOk', LOC_KEY = 'planningOp.pinLocal', IDLE = 10 * 60 * 1000;
  let mode = 'check', fails = 0, waitUntil = 0, hiddenAt = 0;
  const gradeUser = id => state.users.find(u => normId(u.login) === id);
  const localPins = () => { try { return JSON.parse(lsGet(LOC_KEY) || '{}'); } catch (e) { return {}; } };
  const hashOf = id => { const u = gradeUser(id); return (u ? u.hash : (state.pins || {})[id]) || localPins()[id] || null; };
  const loginOf = id => { const u = gradeUser(id); return u ? u.login : id; };
  async function savePin(id, code) {
    const h = await hashCode(loginOf(id), code), u = gradeUser(id);
    if (u) u.hash = h; else state.pins = Object.assign({}, state.pins, { [id]: h });
    const l = localPins(); l[id] = h; lsSet(LOC_KEY, JSON.stringify(l));
    E.log(state, id, 'Accès', `Code personnel ${id} créé / modifié`);
    commit(`Code personnel ${id}`);
  }
  const unlocked = () => !!ui.me && ssGet(OK_KEY) === ui.me;

  // écran du code : création (deux saisies) ou vérification
  async function gate() {
    const g = $('#pin');
    if (!ui.me || unlocked() || !$('#idpick').classList.contains('hidden')) { g.classList.add('hidden'); return; }
    if (!$('#lock').classList.contains('hidden')) { g.classList.add('hidden'); return; }   // code service d'abord
    if (!hashOf(ui.me)) { try { await Sync.refresh(true); } catch (e) {} if (unlocked()) return; }
    mode = hashOf(ui.me) ? 'check' : 'create';
    $('#pinWho').textContent = ui.me;
    $('#pinInfo').textContent = mode === 'create'
      ? 'Choisis ton code personnel (4 chiffres minimum). Il te sera demandé à chaque ouverture de l\'appli.' + (gradeUser(ui.me) ? ' C\'est aussi ton code du mode gradé.' : '')
      : 'Saisis ton code personnel.' + (gradeUser(ui.me) ? ' Il ouvre aussi le mode gradé.' : '');
    $('#pinIn2').hidden = mode !== 'create';
    $('#pinBtn').textContent = mode === 'create' ? 'Créer mon code' : 'Valider';
    $('#pinErr').textContent = ''; $('#pinIn').value = ''; $('#pinIn2').value = '';
    g.classList.remove('hidden');
    setTimeout(() => $('#pinIn').focus(), 80);
  }
  function opened() {
    ssSet(OK_KEY, ui.me); fails = 0;
    const u = gradeUser(ui.me);
    if (u && u.hash) { session = u.login; ssSet(SS_KEY, session); }
    $('#pin').classList.add('hidden'); render();
    toast(u ? `Bonjour ${u.name || u.login} — mode gradé` : `Bonjour ${ui.me}`);
  }
  $('#pinForm').addEventListener('submit', async e => {
    e.preventDefault();
    const a = $('#pinIn').value.trim(), err = $('#pinErr');
    if (Date.now() < waitUntil) { err.textContent = `Trop d'essais : réessaie dans ${Math.ceil((waitUntil - Date.now()) / 1000)} s.`; return; }
    if (mode === 'create') {
      if (!/^\d{4,}$/.test(a)) { err.textContent = '4 chiffres minimum.'; return; }
      if (a !== $('#pinIn2').value.trim()) { err.textContent = 'Les deux codes sont différents.'; return; }
      await savePin(ui.me, a);
      if (!Sync.tk()) toast('Code enregistré sur ce téléphone (enregistrement partagé non activé)');
      return opened();
    }
    if (await hashCode(loginOf(ui.me), a) === hashOf(ui.me)) return opened();
    fails++; $('#pinIn').value = '';
    if (fails >= 5) { waitUntil = Date.now() + 30000; fails = 0; err.textContent = 'Code incorrect. Trop d\'essais : patiente 30 s.'; }
    else err.textContent = 'Code incorrect.';
  });
  $('#pinHelp').addEventListener('click', () => {
    $('#pinErr').textContent = 'Code oublié : demande à un gradé de le réinitialiser (Réglages → Effectif → touche ton indicatif). Tu en choisiras un nouveau.';
  });
  // après le choix de l'indicatif, on enchaîne sur le code
  $('#idForm').addEventListener('submit', () => setTimeout(gate, 50));
  $('#lockForm').addEventListener('submit', () => setTimeout(function again(n) { if ($('#lock').classList.contains('hidden')) gate(); else if (n < 20) setTimeout(() => again(n + 1), 500); }, 300, 0));
  // verrouillage après 10 minutes en arrière-plan (le mode gradé se referme aussi)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt && Date.now() - hiddenAt > IDLE && unlocked()) {
      ssSet(OK_KEY, null); if (session) { session = null; ssSet(SS_KEY, null); }
      render(); gate();
    }
    hiddenAt = 0;
  });

  // les codes suivent la personne quand un gradé change un indicatif
  const swap0 = E.swapIds;
  E.swapIds = function (s, a, b, byWho) {
    const r = swap0.apply(this, arguments);
    if (r && r.ok && s.pins) { const pa = s.pins[a], pb = s.pins[b]; delete s.pins[a]; delete s.pins[b]; if (pa) s.pins[b] = pa; if (pb) s.pins[a] = pb; }
    return r;
  };
  // tuile d'un fonctionnaire : réinitialiser son code personnel
  const openTile0 = openTile;
  openTile = function (id) {
    openTile0(id);
    const has = !!hashOf(id);
    $('#sheet .actions').insertAdjacentHTML('beforebegin', `<h3 class="sub">Code personnel</h3><p class="hint">${has ? 'Code créé.' : 'Pas encore de code (il le choisira à sa prochaine ouverture).'}</p>
      ${has ? `<div class="actions" style="justify-content:flex-start;margin-top:0"><button class="btn small danger" data-act="pinreset" data-id="${esc(id)}">Réinitialiser son code</button></div>` : ''}`);
  };
  ACTIONS.pinreset = el => {
    const id = el.dataset.id;
    if (!confirm(`Réinitialiser le code personnel de ${id} ? Il en choisira un nouveau à sa prochaine ouverture.`)) return;
    const u = gradeUser(id); if (u) u.hash = null;
    if (state.pins) delete state.pins[id];
    const l = localPins(); delete l[id]; lsSet(LOC_KEY, JSON.stringify(l));
    E.log(state, by(), 'Accès', `Code personnel réinitialisé : ${id}`); commit(`Code ${id} réinitialisé`); closeModal(); render();
    toast(`Code de ${id} réinitialisé`);
  };
  // menu : affichage jour / nuit, changer mon code
  const drawer0 = renderDrawer;
  renderDrawer = function () {
    drawer0();
    const it = (act, icon, label, tag) => `<button class="ditem" data-act="${act}">${ico(icon)}<span>${label}</span>${tag ? `<span class="tagv">${tag}</span>` : ''}</button>`;
    const sect = [...document.querySelectorAll('#drawerBody .dsect')].pop();
    sect.insertAdjacentHTML('afterend', it('theme', 'sun', 'Affichage jour / nuit', window.Theme ? Theme.label() : '') + (ui.me ? it('mypin', 'key', 'Changer mon code personnel') : ''));
  };
  ACTIONS.theme = () => { Theme.next(); renderDrawer(); toast(Theme.hint()); };
  ACTIONS.mypin = () => {
    closeMenu();
    openModal(`<h3>Mon code personnel — ${esc(ui.me)}</h3>
      <label class="f">Code actuel<input type="password" id="mpOld" inputmode="numeric" autocomplete="current-password"></label>
      <label class="f">Nouveau code (4 chiffres minimum)<input type="password" id="mpNew" inputmode="numeric" autocomplete="new-password"></label>
      <label class="f">Confirmer<input type="password" id="mpNew2" inputmode="numeric" autocomplete="new-password"></label>
      ${gradeUser(ui.me) ? '<p class="hint">C\'est aussi ton code du mode gradé.</p>' : ''}
      <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn primary" data-act="mypinsave">Enregistrer</button></div>`);
  };
  ACTIONS.mypinsave = async () => {
    const h = hashOf(ui.me), a = $('#mpNew').value.trim();
    if (h && await hashCode(loginOf(ui.me), $('#mpOld').value.trim()) !== h) return toast('Code actuel incorrect');
    if (!/^\d{4,}$/.test(a)) return toast('4 chiffres minimum');
    if (a !== $('#mpNew2').value.trim()) return toast('Les deux codes sont différents');
    await savePin(ui.me, a); closeModal(); render(); toast('Code personnel modifié');
  };

  window.Acces = { gate, hashOf };
  gate();
})();
