/* SERVICE 2.0 — mode dev accessible sans être connecté en gradé (le code dev suffit),
   et réinitialisation du code personnel de n'importe quel fonctionnaire (agents compris).
   Module chargé après app.js. */
'use strict';
(() => {
  // le panneau dev n'est plus réservé aux gradés : seul le code dev le protège
  const i = GRADE_PAGES.indexOf('dev'); if (i >= 0) GRADE_PAGES.splice(i, 1);

  const view0 = PAGES.dev;
  function view() {
    // liste de tous les fonctionnaires (groupe A, groupe B, puis accès gradés hors effectif)
    const roster = E.allAgents(state);
    const extra = state.users.map(u => normId(u.login)).filter(id => !roster.includes(id));
    const opt = id => `<option value="${esc(id)}">${esc(id)}${pinHash(id) ? '' : ' (pas encore de code)'}</option>`;
    const grp = (lbl, ids) => ids.length ? `<optgroup label="${lbl}">${ids.map(opt).join('')}</optgroup>` : '';
    const sel = grp('Groupe A', state.order.A || []) + grp('Groupe B', state.order.B || []) + grp('Autres accès', extra);
    const box = `<h3 class="sub">Code oublié : réinitialiser un code personnel</h3>
    <p class="hint">Pour tous les fonctionnaires, agents compris. Il en choisira un nouveau à sa prochaine ouverture de l'appli (pour un gradé, c'est aussi son code du mode gradé).</p>
    <div class="row"><label class="f">Fonctionnaire<select id="devPin">${sel}</select></label></div>
    <div class="actions"><button class="btn danger" data-act="devpinreset">Réinitialiser le code</button></div>`;
    // on remplace l'ancien bloc (réservé aux accès gradés) par le nouveau
    return view0().replace(/<h3 class="sub">Code oublié[\s\S]*?data-act="devreset">Réinitialiser le code<\/button><\/div>/, box);
  }
  PAGES.dev = view;

  Object.assign(ACTIONS, {
    devpinreset() { const id = $('#devPin') && $('#devPin').value; if (id) ACTIONS.pinreset({ dataset: { id } }); },
    async devok() {
      if (await hashCode('dev', $('#devCode').value) !== DEV_HASH) return toast('Code incorrect');
      devMode = true; ssSet(DEV_KEY, '1'); closeModal(); ui.page = 'dev'; render(); toast('Mode dev activé');
    },
  });
})();
