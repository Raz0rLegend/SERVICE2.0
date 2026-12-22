/* SERVICE 2.0 — v2.5.0 : côté gradé plus simple (validé sur maquette le 16/12/2026).
   • Onglet « Gestion » (gradés) : « À traiter » (demandes des agents, postes non pourvus, femme de service, brouillon),
     l'état des semaines avec les boutons de génération, puis les absences et services.
   • Réglages : les rubriques sont rangées sous 4 thèmes, avec une ligne qui dit ce qu'on y trouve.
   Aucune donnée nouvelle : tout est lu dans le planning existant, les boutons appellent les actions habituelles. */
'use strict';
(() => {
  const SVG = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const CHECK = '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>';

  addCss(`
.gx-lbl{font-size:11.5px;letter-spacing:.09em;text-transform:uppercase;color:var(--muted);font-weight:700;margin:14px 2px 8px}
.gx-lbl:first-child{margin-top:4px}
.gx-todo{display:flex;align-items:center;gap:12px;width:100%;padding:11px 12px;margin:0 0 8px;border-radius:13px;background:var(--card);border:1px solid var(--line);font:inherit;color:inherit;text-align:left}
.gx-todo b{flex:1;min-width:0;font-weight:600;font-size:14.5px}
.gx-todo small{display:block;font-weight:400;color:var(--muted);font-size:12px;margin-top:1px}
.gx-todo .n{min-width:28px;height:28px;padding:0 6px;border-radius:14px;display:grid;place-items:center;font-weight:800;font-size:14px;flex:none}
.gx-todo .go{color:var(--muted);font-size:18px}
.gx-todo.hot{border-color:#e2483d;background:rgba(226,72,61,.08)}
.gx-todo.hot .n{background:#e2483d;color:#fff}
.gx-todo.warm{border-color:#c9732a}
.gx-todo.warm .n{background:#e8963a;color:#111}
.gx-todo.ok .n{background:rgba(60,170,90,.18);color:#3fbf6a}
.gx-card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:6px 12px 12px}
.gx-wk{display:flex;align-items:center;gap:10px;width:100%;padding:9px 8px;margin:0 -8px;border-radius:10px;background:none;border:0;font:inherit;color:inherit;text-align:left;box-sizing:content-box}
.gx-wk div{flex:1;min-width:0}
.gx-wk b{display:block;font-size:15px}
.gx-wk small{color:var(--muted);font-size:12.5px}
.gx-wk.sel{background:rgba(127,127,127,.14);box-shadow:inset 3px 0 0 var(--red)}
.gx-pill{font-size:12px;font-weight:700;padding:3px 9px;border-radius:9px;white-space:nowrap}
.gx-ok{background:#173a22;color:#7be29a}.gx-to{background:#3a2a14;color:#ffcf8a}.gx-bad{background:#3d1717;color:#ff9a90}
html.jour .gx-ok{background:#ddf5e4;color:#11662f}html.jour .gx-to{background:#fff1d6;color:#7a4b00}html.jour .gx-bad{background:#fde2e0;color:#a3201a}
.gx-act{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;padding-top:10px;border-top:1px solid var(--line)}
.gx-act .btn,.gx-act .tb{width:100%;min-height:44px;justify-content:center;margin:0}
.gx-act .full{grid-column:1/-1}
.gx-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.gx-tile{border-radius:13px;background:var(--card);border:1px solid var(--line);padding:11px;display:flex;flex-direction:column;align-items:flex-start;gap:5px;font:inherit;font-size:14px;font-weight:600;color:inherit;text-align:left;min-height:70px}
.gx-tile svg{width:21px;height:21px}
.gx-tile small{font-weight:400;color:var(--muted);font-size:12px}
/* Réglages rangés */
.rg-th{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#e8b931;font-weight:700;margin:18px 4px 6px}
html.jour .rg-th{color:#9a6b00}
.rg-th:first-child{margin-top:4px}
details.fold > summary .rg-d{display:block;font-size:12.5px;font-weight:400;color:var(--muted);margin-top:3px;text-transform:none;letter-spacing:0;line-height:1.3}
`);

  /* ----- l'onglet, en dernier (gradés) ----- */
  const tabs = $('#tabs'), tb = document.createElement('button');
  tb.dataset.view = 'gest'; tb.hidden = true;
  tb.innerHTML = SVG(CHECK) + '<span>Gestion</span><span id="gestN" class="badge tabbadge" hidden></span>';
  tabs.appendChild(tb);

  const femDays = () => {
    if (state.settings.femCover === false) return [];
    const today = E.todayISO(), W = E.mondayOf(today), out = [];
    [W, E.addDays(W, 7)].forEach(w => { if (!state.weeks[w]) return;
      for (let d = 0; d < 7; d++) { const date = E.addDays(w, d); if (date < today) continue;
        const g = E.femGaps(state, w, d); if (g.length) out.push({ W: w, d, g }); } });
    return out;
  };
  const hasDraft = () => typeof draft !== 'undefined' && !!draft;
  const toDo = () => {
    const gaps = gapsAhead();
    return notifCount() + gaps.reduce((a, g) => a + g.n, 0) + (hasDraft() ? 1 : 0) + (window.TKEXP && TKEXP.warn() ? 1 : 0) + (window.CODES ? CODES.todo().length : 0);
  };

  function viewGest() {
    const today = E.todayISO(), tW = E.mondayOf(today);
    const todo = (cls, n, title, sub, attrs) => `<button class="gx-todo ${cls}" ${attrs || ''}><span class="n">${n}</span><b>${title}<small>${sub}</small></b>${attrs ? '<span class="go">›</span>' : ''}</button>`;
    let h = '<div class="gx-lbl">À traiter</div>';
    if (window.CODES) CODES.todo().slice(0, 5).forEach(x => { const [t, s] = CODES.label(x); h += todo(x.ok ? 'warm' : 'hot', '!', esc(t), esc(s), `data-act="codeopen" data-id="${esc(x.id)}"`); });
    { const t = window.TKEXP && TKEXP.todo(); if (t) h += todo(t[0], t[1], t[2], esc(t[3]), 'data-act="tkgo"'); }
    if (hasDraft()) h += todo('hot', '1', 'Brouillon à publier', esc(draft.label || ''), 'data-act="go" data-p="brouillon"');
    const pend = pendingForMe(), nN = notifCount();
    const rq = pend.slice(0, 2).map(r => r.type === 'RC' ? `RC de ${r.by}` : `échange ${r.by} ⇄ ${r.with}`).join(' · ') + (pend.length > 2 ? ' …' : '');
    h += nN ? todo('hot', nN, 'Demandes des agents', esc(rq || 'à valider ou refuser'), 'data-act="go" data-p="notifs"')
      : todo('ok', '✓', 'Demandes des agents', 'rien en attente', 'data-act="go" data-p="notifs"');
    const gaps = gapsAhead(), nG = gaps.reduce((a, g) => a + g.n, 0);
    if (nG) {
      const g0 = gaps[0], x = g0.days[0];
      h += todo('hot', nG, `Poste${nG > 1 ? 's' : ''} non pourvu${nG > 1 ? 's' : ''}`, esc(`${dayLabel(g0.W, x.d)} · ${[...new Set(x.list)].map(codeLabel).join(', ')}${nG > x.list.length ? ' …' : ''}`), 'data-act="gapgo"');
    } else h += todo('ok', '✓', 'Postes', 'tous pourvus dans les semaines publiées');
    if (state.settings.femCover !== false) {
      const fd = femDays();
      h += fd.length ? todo('warm', fd.length, 'Femme de service manquante', esc(fd.slice(0, 2).map(f => `${dayLabel(f.W, f.d)} ${f.g.map(x => `${hm(x.from)}–${hm(x.to)}`).join(', ')}`).join(' · ') + (fd.length > 2 ? ' …' : '')), `data-act="gxfem" data-w="${fd[0].W}"`)
        : todo('ok', '✓', 'Femme de service', 'chaque heure couverte');
    }

    /* ----- les semaines ----- */
    if (ui.week < tW || ui.week > E.addDays(tW, 28)) ui.week = tW;
    const W = ui.week, wk = state.weeks[W];
    h += '<div class="gx-lbl">Planning</div><div class="gx-card">';
    for (let i = 0; i < 5; i++) {
      const w = E.addDays(tW, 7 * i), k = state.weeks[w], g = gaps.find(x => x.W === w);
      const pill = !k ? '<span class="gx-pill gx-to">à générer</span>' : g ? `<span class="gx-pill gx-bad">${g.n} à pourvoir</span>` : '<span class="gx-pill gx-ok">publiée</span>';
      const sub = k ? `générée${k.generatedAt ? ' le ' + dm(k.generatedAt.slice(0, 10)) : ''}${k.by ? ' par ' + esc(k.by) : ''}` : 'pas encore générée';
      h += `<button class="gx-wk${w === W ? ' sel' : ''}" data-act="gxw" data-w="${w}"><div><b>${i ? 'Semaine du ' + dm(w) : 'Cette semaine'}</b><small>${i ? '' : 'du ' + dm(w) + ' · '}${sub}</small></div>${pill}</button>`;
    }
    h += '<div class="gx-act">';
    if (wk) {
      const nU = (gaps.find(x => x.W === W) || {}).n || 0;
      h += `<button class="btn primary${nU ? '' : ' full'}" data-act="gxv">Voir le tableau</button>`;
      if (nU) h += '<button class="btn" data-act="fillgaps">Compléter les trous</button>';
      h += guardBtn('gen', 'Régénérer') + guardBtn('delweek', 'Supprimer') + `<span class="full">${guardBtn('gen4', 'Générer 4 semaines à partir de celle-ci')}</span>`;
    } else h += '<button class="btn primary" data-act="gen">Générer la semaine</button><button class="btn" data-act="gen4">4 semaines</button>';
    h += '</div></div>';

    /* ----- absences et services ----- */
    const sick = (state.sick || []).filter(x => x.code !== 'CA' && (!x.to || x.to >= today)).length;
    const ca = (state.sick || []).filter(x => x.code === 'CA' && x.to >= today).length;
    const urg = (state.urgents || []).filter(u => E.uEnd(u) >= today).length;
    const tile = (p, icon, title, sub) => `<button class="gx-tile" data-act="go" data-p="${p}">${ico(icon)}${title}<small>${sub}</small></button>`;
    h += '<div class="gx-lbl">Absences et services</div><div class="gx-grid">';
    h += tile('maladie', 'sick', 'Maladie / AT', sick ? `${sick} en cours` : 'aucune en cours');
    h += tile('conges', 'sun', 'Congés (CA)', ca ? `${ca} à venir` : 'aucun à venir');
    h += tile('urgence', 'alert', 'Urgences / CHPG', urg ? `${urg} en cours ou à venir` : 'aucun');
    if (PAGES.campagnes) h += tile('campagnes', ICON.flag ? 'flag' : 'list', 'Campagnes', 'verbalisations, objectifs');
    // v2.8.3 : ce qui se règle souvent quitte les Réglages pour l'onglet Gestion
    const nV = (state.extraVacs || []).filter(x => x.to >= today).length, nL = Object.keys(state.locks || {}).length;
    h += tile('vacprov', 'plus', 'Vacations de renfort', nV ? `${nV} en cours ou à venir` : 'PS15, renforts ponctuels');
    h += tile('demandes', 'lock', 'Demandes verrouillées', nL ? `${nL} case${nL > 1 ? 's' : ''} verrouillée${nL > 1 ? 's' : ''}` : 'aucune');
    h += '</div><div class="gx-lbl">Effectif</div><div class="gx-grid">';
    h += tile('gdroits', 'duo', 'Droits particuliers', 'créneau ou vacation imposés');
    h += tile('gtrust', 'key', 'Agents de confiance', 'habilités chef de poste');
    h += tile('grf', 'sun', 'Repos fixes', 'jours de repos imposés');
    h += '</div><div style="height:16px"></div>';
    return h;
  }
  VIEWS.gest = viewGest;
  /* pages tirées des Réglages : la rubrique seule, ouverte */
  const SUB = { gdroits: ['droits', 'Droits particuliers'], gtrust: ['trust', 'Agents de confiance'], grf: ['rf', 'Repos fixes'] };
  const MOVED = new Set(Object.values(SUB).map(x => x[0]));
  Object.entries(SUB).forEach(([p, [k, t]]) => {
    PAGE_TITLES[p] = t; GRADE_PAGES.push(p);
    PAGES[p] = () => { const tmp = document.createElement('div'); tmp.innerHTML = PAGES.reglages();
      const d = tmp.querySelector(`details[data-fold="${k}"]`); if (!d) return '<div class="card empty">Rubrique introuvable.</div>';
      d.setAttribute('open', ''); d.querySelector('summary')?.remove();
      return `<div class="card">${d.innerHTML}</div><p class="hint" style="margin:6px 4px">Aussi dans menu ☰ › Administration › Réglages.</p>`; };
  });

  Object.assign(ACTIONS, {
    gxw(el) { ui.week = el.dataset.w; render(); },
    gxv() { ui.view = 'ops'; lsSet('planningOp.opsMode', 'semaine'); window.scrollTo(0, 0); render(); },
    gxfem(el) { ui.week = el.dataset.w; ACTIONS.gxv(); },
  });

  /* le rendu habituel, puis l'onglet (visible pour les gradés) et son compteur */
  const baseRender = render;
  render = function () {
    if (ui.view === 'gest' && !isGrade()) ui.view = 'ops';
    baseRender();
    tb.hidden = !isGrade();
    tb.classList.toggle('active', ui.view === 'gest');
    const n = isGrade() ? toDo() : 0, b = $('#gestN');
    b.textContent = n > 99 ? '99+' : n; b.hidden = !n;
    if (ui.view === 'gest') $('#gapAlert').hidden = true;
  };

  /* ----- Réglages : 4 thèmes, une ligne d'explication par rubrique ----- */
  const THEMES = [
    ['Effectif', ['eff', 'hors']],
    ['Règles du planning', ['cycle', 'regles', 'prio', 'ret']],
    ['Accès et sécurité', ['admin', 'partage', 'sections']],
    ['Données', ['sauv']],
  ];
  const DESC = {
    eff: 'indicatifs, noms, groupes, ordre de priorité',
    trust: 'agents habilités chef de poste',
    droits: 'créneau ou vacation imposés à un agent',
    hors: 'agents à horaire fixe, hors du cycle',
    rf: 'jours de repos imposés',
    cycle: 'alternance matin / après-midi, repos minimum',
    regles: 'ce que la génération respecte, en clair',
    prio: 'ordre de remplissage des vacations',
    ret: 'vacations laissées en dernier quand l\'effectif manque',
    admin: 'comptes gradés et activation des téléphones',
    partage: 'jeton GitHub, dépôt des données',
    sections: 'adresses mail et texte, pour l\'envoi depuis CIF 2.0',
    sauv: 'export, restauration',
  };
  HOOKS.afterPage.push(p => {
    if (p !== 'reglages') return;
    const body = $('#pageBody'), all = {};
    body.querySelectorAll(':scope > details.card.fold[data-fold]').forEach(d => { all[d.dataset.fold] = d; });
    Object.keys(DESC).forEach(k => { const s = all[k] && all[k].querySelector('summary h2'); if (s && !s.querySelector('.rg-d')) s.insertAdjacentHTML('beforeend', `<span class="rg-d">${DESC[k]}</span>`); });
    const used = new Set(), frag = document.createDocumentFragment();
    THEMES.forEach(([t, keys]) => {
      const list = keys.map(k => all[k]).filter(Boolean); if (!list.length) return;
      const hd = document.createElement('div'); hd.className = 'rg-th'; hd.textContent = t; frag.appendChild(hd);
      list.forEach(d => { frag.appendChild(d); used.add(d.dataset.fold); });
    });
    Object.keys(all).forEach(k => { if (MOVED.has(k)) { all[k].remove(); delete all[k]; } });   // v2.8.3 : dans l'onglet Gestion
    const rest = Object.keys(all).filter(k => !used.has(k));
    if (rest.length) { const hd = document.createElement('div'); hd.className = 'rg-th'; hd.textContent = 'Autres'; frag.appendChild(hd); rest.forEach(k => frag.appendChild(all[k])); }
    body.appendChild(frag);
  });
})();
