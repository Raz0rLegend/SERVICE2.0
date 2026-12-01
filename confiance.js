/* SERVICE 2.0 — Réglages → « Agents de confiance » : légère priorité en PS à la génération
   (pour valoriser des fonctionnaires loin dans le tableau mais motivés). Liste vide = aucun effet.
   Données : state.settings.trusted (liste d'indicatifs). Module chargé après app.js. */
'use strict';
(() => {
  const list = () => (state.settings.trusted || []).filter(id => E.allAgents(state).includes(id));
  function card() {
    const t = list(), rank = id => { const g = E.groupOf(id, state), o = state.order[g].filter(x => !(state.info[x] || {}).grade); return `${g} · ${o.indexOf(id) + 1}e`; };
    const free = E.allAgents(state).filter(id => !(state.info[id] || {}).grade && !t.includes(id));
    return fold('trust', 'Agents de confiance', `<p class="hint">Légère priorité en PS à la génération, pour valoriser un fonctionnaire loin dans le tableau mais intéressé (environ comme s'il remontait d'un tiers du classement). Liste vide : aucun effet. Régénère les semaines à venir après une modification.</p>
    <ul class="list">${t.map(id => `<li><span><b>${esc(id)}</b> · <small>groupe ${rank(id)}</small></span><button class="btn small danger" data-act="deltrust" data-id="${esc(id)}">Retirer</button></li>`).join('') || '<li><small>Aucun.</small></li>'}</ul>
    <div class="row" style="margin-top:8px"><label class="f">Fonctionnaire<select id="trustId">${free.map(id => `<option>${id}</option>`).join('')}</select></label></div>
    <div class="actions"><button class="btn primary" data-act="addtrust">Ajouter</button></div>`, t.length);
  }
  const view0 = PAGES.reglages;
  PAGES.reglages = () => {
    const h = view0(), at = h.indexOf('<details class="card fold" data-fold="hors"');
    return at < 0 ? h + card() : h.slice(0, at) + card() + h.slice(at);
  };
  Object.assign(ACTIONS, {
    addtrust() {
      const id = $('#trustId') && $('#trustId').value; if (!id) return;
      state.settings.trusted = list().concat(id);
      E.log(state, by(), 'Agents de confiance', `${id} ajouté`); commit(`Agent de confiance ${id}`); render(); toast(`${id} : légère priorité en PS — régénère les semaines à venir`);
    },
    deltrust(el) {
      const id = el.dataset.id; state.settings.trusted = list().filter(x => x !== id);
      E.log(state, by(), 'Agents de confiance', `${id} retiré`); commit(`Agent de confiance ${id} retiré`); render();
    },
  });
})();
