/* SERVICE 2.0 — génération des semaines, en brouillon : on regarde le résultat (tableau + ce qui change pour chacun)
   avant de le publier. Compléter, supprimer une semaine et l'alerte « postes non pourvus » sont aussi ici. */
'use strict';
let draft = null;   // { st: état généré (copie), weeks: [lundis], label, at, view: lundi affiché }

PAGE_TITLES.brouillon = 'Brouillon de génération';
GRADE_PAGES.push('brouillon');

// génère sur une copie des données : rien n'est publié tant qu'on n'a pas appuyé sur « Publier »
// DISPO2 : demandée à chaque génération (avec ou sans) ; le choix est rappelé dans le brouillon et peut y être changé
let genAsk = null;   // { weeks, label } en attente du choix
async function makeDraft(weeks, label, dispo2) {
  if (dispo2 == null) {
    genAsk = { weeks, label };
    openModal(`<h3>${esc(label)}</h3><p>Prévoir une DISPO2 le matin et l'après-midi ?</p>
      <p class="hint">Sans DISPO2 : une seule DISPO par créneau et par jour, les autres gagnent du repos. La DISPO2 saute de toute façon s'il manque du monde pour donner à chacun ses jours de repos.</p>
      <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn" data-act="gend2" data-on="0">Sans DISPO2</button><button class="btn primary" data-act="gend2" data-on="1">Avec DISPO2</button></div>`);
    return;
  }
  await Sync.refresh(true);
  const st = JSON.parse(JSON.stringify(state));
  weeks.forEach(W => E.generateWeek(st, W, by(), null, { dispo2 }));
  draft = { st, weeks, label, dispo2, at: new Date().toISOString(), view: weeks[0] };
  closeMenu(); closeModal(); ui.page = 'brouillon'; render();
}

// chiffres d'un agent sur une semaine
const WE_DAYS = [5, 6];
function weekStats(st, W, id) {
  const row = st.weeks[W] && st.weeks[W].cells[id]; if (!row) return null;
  const work = c => !!c && !E.ABSENT.has(c);
  return {
    ps: row.filter(c => E.isPS(st, c || '')).length,
    repos: row.filter(c => E.REST_CODES.has(c)).length,
    we: WE_DAYS.filter(d => work(row[d])).length,
    row,
  };
}

function viewBrouillon() {
  if (!draft) return '<div class="card empty">Aucun brouillon en cours.</div>';
  const { st, weeks } = draft, W = draft.view;
  const unf = weeks.map(x => E.coverage(st, x).reduce((t, c) => t + c.unfilled.length, 0));
  const anom = weeks.map(x => [0, 1, 2, 3, 4, 5, 6].reduce((t, d) => t + E.checkDay(st, x, d).length, 0));
  let h = `<div class="card draftbar"><h2>${esc(draft.label)}</h2>
    <p class="hint">Rien n'est encore publié : les agents voient toujours l'ancien planning. Vérifie le résultat, puis publie — ou relance un nouveau tirage.</p>
    <div class="dsum">${weeks.map((x, i) => `<button class="dwk ${x === W ? 'on' : ''}" data-act="draftweek" data-w="${x}"><b>Sem. ${dm(x)}</b>
      <small class="${unf[i] ? 'bad' : 'ok'}">${unf[i] ? `⚠ ${unf[i]} non pourvu${unf[i] > 1 ? 's' : ''}` : '✓ tout pourvu'}</small>
      <small class="${anom[i] ? 'bad' : 'ok'}">${anom[i] ? `⚠ ${anom[i]} anomalie${anom[i] > 1 ? 's' : ''}` : '✓ règles OK'}</small></button>`).join('')}</div>
    <p class="hint">${draft.dispo2 ? 'Avec DISPO2' : 'Sans DISPO2 (une seule DISPO matin et après-midi)'} · <button class="link" data-act="draftd2">${draft.dispo2 ? 'refaire sans DISPO2' : 'refaire avec DISPO2'}</button></p>
    <div class="actions"><button class="btn danger" data-act="draftdrop">Abandonner</button><button class="btn" data-act="draftredo">Nouveau tirage</button><button class="btn primary" data-act="draftpub">Publier</button></div></div>`;

  // ce qui change pour chacun (par rapport au planning publié)
  const old = state.weeks[W];
  if (old) {
    const rows = [];
    let cells = 0;
    E.allAgents(st).forEach(id => {
      const a = weekStats(state, W, id), b = weekStats(st, W, id); if (!a || !b) return;
      const n = b.row.filter((c, d) => c !== a.row[d]).length; cells += n;
      if (a.ps !== b.ps || a.repos !== b.repos || a.we !== b.we) rows.push({ id, a, b, n });
    });
    const delta = (x, y) => x === y ? `<span class="muted">${y}</span>` : `<b>${x} → ${y}</b>`;
    h += fold('dchg', `Ce qui change (semaine du ${dm(W)})`, `<p class="hint">${cells} case${cells > 1 ? 's' : ''} modifiée${cells > 1 ? 's' : ''} au total. Ci-dessous, ceux dont le nombre de PS, de repos ou de jours de week-end travaillés change.</p>
      ${rows.length ? `<div class="cptable"><table class="grid eq"><thead><tr><th class="sticky">Agent</th><th>PS</th><th>Repos</th><th>Week-end</th><th>Cases</th></tr></thead><tbody>
      ${rows.map(r => `<tr><th class="sticky">${r.id}</th><td>${delta(r.a.ps, r.b.ps)}</td><td>${delta(r.a.repos, r.b.repos)}</td><td>${delta(r.a.we, r.b.we)}</td><td>${r.n}</td></tr>`).join('')}</tbody></table></div>` : '<p class="hint">Aucun changement de PS, de repos ni de week-end.</p>'}`, rows.length);
  } else {
    // nouvelle semaine : répartition des repos, agents par créneau puis gradés (absents et hors rotation à part)
    const m = E.morningGroup(st, W), cats = { M: {}, A: {}, G: {} };
    E.allAgents(st).forEach(id => { const b = weekStats(st, W, id);
      if (!b || b.row.some(c => ['CA', 'M', 'AT'].includes(c)) || (st.settings.fixed || {})[id]) return;
      const k = (st.info[id] || {}).grade ? 'G' : E.shiftFor(st, id, W); cats[k][b.repos] = (cats[k][b.repos] || 0) + 1; });
    const line = (lbl, r) => Object.keys(r).length ? `<li><span>${lbl}</span><small>${Object.keys(r).sort().map(k => `<b>${r[k]}</b> à ${k}`).join(' · ')}</small></li>` : '';
    h += `<div class="card"><h2>Nouvelle semaine du ${dm(W)}</h2><p class="hint">Répartition des repos (hors congés, maladies et horaires fixes) :</p><ul class="list">
      ${line(`Agents du matin (groupe ${m})`, cats.M)}${line(`Agents de l'après-midi (groupe ${m === 'A' ? 'B' : 'A'})`, cats.A)}${line('Gradés', cats.G)}</ul>
      <p class="hint">Personne à 4 repos tant qu'un agent n'en a que 2 : celui qui a 4 repos vient prendre une vacation, au besoin dans l'autre créneau. S'il reste des agents à 2, c'est que l'effectif ne permet pas mieux.</p></div>`;
  }
  // souhaits de repos de la semaine affichée
  const ws = E.wishStats(st, W);
  if (ws.asked) h += `<div class="card"><h2>Souhaits de repos</h2><p class="hint"><b>${ws.kept}</b> tenu${ws.kept > 1 ? 's' : ''} sur ${ws.asked}${ws.missed.length ? ' — pas tenus : ' + ws.missed.map(x => `${esc(x.who)} ${E.DAYS[(E.parse(x.date).getUTCDay() + 6) % 7].toLowerCase()}. (${esc(x.code)})`).join(' · ') : ''}</p></div>`;
  const an = [0, 1, 2, 3, 4, 5, 6].flatMap(d => E.checkDay(st, W, d).map(m => `${E.DAYS[d]} : ${m}`));
  if (an.length) h += `<div class="card"><h2>⚠ À vérifier</h2><ul class="list">${an.slice(0, 30).map(x => `<li><small>${esc(x)}</small></li>`).join('')}</ul></div>`;

  // le tableau du brouillon (lecture seule)
  const real = state, w0 = ui.week; let grid = '';
  try { state = st; ui.week = W; grid = viewOps(); } finally { state = real; ui.week = w0; }
  grid = grid.replace(/<div class="toolbar">[\s\S]*?<\/div>(?=<div class="tablewrap">)/, '').replace(/<div class="gapcard">[\s\S]*?<\/div><\/div>/, '')
    .replace(/data-act="(cell|fill|day|gapshow)"/g, '');
  return h + `<div class="draftgrid">${grid}</div>`;
}
PAGES.brouillon = viewBrouillon;

addCss(`.draftbar .dsum { display: flex; gap: 8px; flex-wrap: wrap; margin: 6px 0 2px; }
  .dwk { flex: 1; min-width: 110px; display: flex; flex-direction: column; gap: 2px; padding: 8px 10px; border-radius: 12px; border: 1px solid var(--line, #444); background: var(--card2); color: inherit; text-align: left; }
  .dwk.on { outline: 2px solid var(--chrome); } .dwk small.ok { color: var(--ok); } .dwk small.bad { color: var(--warn); }
  .grid.eq td { text-align: center; } .grid.eq .muted { opacity: .55; }
  .draftgrid .tablewrap { max-height: 70vh; } .draftgrid .meta { display: none; }
  /* grand écran : les cartes du brouillon en bandeau, le tableau sur toute la largeur avec ses 7 jours */
  @media (min-width: 1200px) and (hover: hover) {
    #page[data-p=brouillon] .body { column-width: auto; columns: auto; display: flex; flex-wrap: wrap; gap: 16px; align-items: stretch; align-content: flex-start; }
    #page[data-p=brouillon] .body > * { margin: 0; min-width: 0; flex: 1 1 380px; }
    #page[data-p=brouillon] .body > .draftgrid { flex-basis: 100%; }
    #page[data-p=brouillon] .draftbar { display: flex; flex-direction: column; }
    #page[data-p=brouillon] .draftbar .actions { margin-top: auto; padding-top: 10px; }
    .draftgrid .legend { margin-bottom: 8px; }
    .draftgrid .tablewrap { max-height: calc(100vh - 150px); }
    .draftgrid table.grid { table-layout: fixed; }
    .draftgrid .grid .sticky { width: 150px; }
  }`);

// rappel discret dans le menu tant qu'un brouillon attend
HOOKS.drawerGestion.push(go => draft ? go('brouillon', 'list', 'Brouillon à publier', '1') : '');

Object.assign(ACTIONS, {
  async gen(el, guarded) {
    const W = ui.week;
    if (state.weeks[W] && !guarded && !confirm('Régénérer la semaine ? (un brouillon est préparé, rien n\'est publié avant ta validation)')) return;
    await makeDraft([W], state.weeks[W] ? `Régénération de la semaine du ${dmy(W)}` : `Génération de la semaine du ${dmy(W)}`);
  },
  async gen4(el, guarded) {
    const Ws = [0, 1, 2, 3].map(w => E.addDays(ui.week, 7 * w));
    await makeDraft(Ws, `Génération de 4 semaines (du ${dm(Ws[0])} au ${dm(E.addDays(Ws[3], 6))})`);
  },
  async devgen4() { return ACTIONS.gen4(); },
  draftweek(el) { if (draft) { draft.view = el.dataset.w; render(); } },
  async draftredo() { if (draft) await makeDraft(draft.weeks, draft.label, draft.dispo2); },
  async draftd2() { if (draft) await makeDraft(draft.weeks, draft.label, !draft.dispo2); },
  async gend2(el) { const g = genAsk; genAsk = null; closeModal(); if (g) await makeDraft(g.weeks, g.label, el.dataset.on === '1'); },
  draftdrop() { draft = null; ui.page = null; render(); toast('Brouillon abandonné : rien n\'a été publié'); },
  draftpub() {
    if (!draft) return;
    const { st, weeks, label } = draft;
    // on reprend la version la plus récente pour tout ce qui n'est pas ces semaines (si quelqu'un a modifié entre-temps)
    weeks.forEach(W => { state.weeks[W] = st.weeks[W]; });
    const known = new Set((state.log || []).map(x => `${x.at}|${x.detail}`));
    (st.log || []).forEach(x => { if (!known.has(`${x.at}|${x.detail}`)) state.log.push(x); });
    weeks.forEach(W => { for (let d = 0; d < 7; d++) { const date = E.addDays(W, d); Object.keys(state.edits).forEach(k => { if (k.endsWith('|' + date) && !state.locks[k]) delete state.edits[k]; }); } });
    draft = null; ui.page = null; ui.week = weeks[0];
    commit(label); render(); toast(`Publié : ${label.charAt(0).toLowerCase() + label.slice(1)}`);
  },
  async fillgaps() {
    await Sync.refresh(true);
    const r = E.fillGaps(state, ui.week, by());
    if (r.filled.length) commit(`Compléter semaine du ${ui.week}`);
    render();
    toast(r.filled.length ? `${r.filled.length} poste(s) complété(s)${r.left.length ? ` — encore vide : ${r.left.slice(0, 4).join(', ')}${r.left.length > 4 ? '…' : ''}` : ''}` : r.left.length ? `Personne de disponible pour : ${r.left.slice(0, 4).join(', ')}` : 'Rien à compléter');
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
});
