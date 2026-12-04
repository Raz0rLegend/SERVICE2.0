/* SERVICE 2.0 — simulation (mode dev) : génère 12 semaines sur une COPIE des vraies données (rien n'est publié ni
   enregistré) et fait le bilan des règles, pour vérifier le moteur sur l'effectif réel. */
'use strict';
let simLast = null;

function simulate(nWeeks) {
  const st = JSON.parse(JSON.stringify(state));
  const cur = E.mondayOf(E.todayISO());
  const pub = Object.keys(st.weeks).filter(W => W >= cur).sort();
  const start = pub.length ? E.addDays(pub[pub.length - 1], 7) : cur;   // à la suite du planning publié
  const weeks = [], rows = [], t0 = Date.now();
  const fixed = st.settings.fixed || {}, minF = st.settings.minFemPS != null ? +st.settings.minFemPS : 1;
  for (let w = 0; w < nWeeks; w++) {
    const W = E.addDays(start, 7 * w); E.generateWeek(st, W, 'simulation'); weeks.push(W);
    const wk = st.weeks[W], cov = E.coverage(st, W), r = { W, unf: 0, cp: 0, anom: 0, saut: 0, dispo: 0, fem: 0, rep: {}, both: false, wish: E.wishStats(st, W) };
    cov.forEach(c => { r.unf += c.unfilled.length; r.cp += c.unfilled.filter(v => v === 'CPM' || v === 'CPAM').length; });
    for (let d = 0; d < 7; d++) {
      const an = E.checkDay(st, W, d); r.anom += an.length; r.saut += an.filter(x => /petit saut/.test(x)).length;
      for (const sh of ['M', 'A']) {
        const ids = Object.keys(wk.cells).filter(id => E.shiftFor(st, id, W) === sh);
        E.DISPO_CODES.forEach(c => { if (ids.filter(id => wk.cells[id][d] === c).length !== 1) r.dispo++; });
        // fille qui travaille ce jour-là (hors PS possible) mais aucune fille dans les PS du créneau
        const fWork = ids.some(id => (st.info[id] || {}).f && !(st.info[id] || {}).grade && !E.ABSENT.has(wk.cells[id][d]) && !fixed[id]);
        const fPS = Object.keys(wk.cells).filter(id => (st.info[id] || {}).f && E.isPS(st, wk.cells[id][d] || '') && (E.vacOf(st, wk.cells[id][d]) || {}).shift === sh).length;
        if (minF && fWork && fPS < minF) r.fem++;
      }
    }
    const ag = E.allAgents(st).filter(id => wk.cells[id] && !(st.info[id] || {}).grade && !fixed[id] && !wk.cells[id].some(c => ['CA', 'M', 'AT'].includes(c)));
    ag.forEach(id => { const n = wk.cells[id].filter(c => E.REST_CODES.has(c)).length; r.rep[n] = (r.rep[n] || 0) + 1; });
    r.both = ag.some(id => wk.cells[id].filter(c => E.REST_CODES.has(c)).length <= 2) && ag.some(id => wk.cells[id].filter(c => E.REST_CODES.has(c)).length >= 4);
    rows.push(r);
  }
  // sur toute la période : PS et week-ends par agent (tiers du tableau = ancienneté)
  const per = [];
  E.GROUPS.forEach(g => {
    const ag = (st.order[g] || []).filter(id => !(st.info[id] || {}).grade && !fixed[id]);
    ag.forEach((id, i) => {
      let ps = 0, we = 0, abs = 0;
      weeks.forEach(W => { const row = st.weeks[W].cells[id]; if (!row) return;
        row.forEach((c, d) => { if (['CA', 'M', 'AT'].includes(c)) abs++; else { if (E.isPS(st, c || '')) ps++; if (d >= 5 && !E.ABSENT.has(c)) we++; } }); });
      if (abs < 7 * weeks.length / 2) per.push({ id, g, third: Math.min(2, Math.floor(3 * i / Math.max(1, ag.length))), ps, we, jr: !!(st.info[id] || {}).jr });
    });
  });
  return { start, weeks, rows, per, ms: Date.now() - t0 };
}

function simReport(S) {
  const sum = k => S.rows.reduce((t, r) => t + r[k], 0);
  const avg = a => a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : '—';
  const thirds = [0, 1, 2].map(t => S.per.filter(p => p.third === t && !p.jr));
  const wes = S.per.map(p => p.we), pss = S.per.filter(p => !p.jr).map(p => p.ps);
  const wish = S.rows.reduce((t, r) => ({ a: t.a + r.wish.asked, k: t.k + r.wish.kept }), { a: 0, k: 0 });
  const ok = v => v ? `<b class="sim-bad">${v}</b>` : '<span class="sim-ok">0</span>';
  const lines = [
    ['Postes non pourvus', sum('unf')], ['dont CPM / CPAM vacantes', sum('cp')], ['Anomalies de règles', sum('anom')], ['dont petits sauts', sum('saut')],
    ['Créneaux sans fille en PS (alors qu\'une fille travaille)', sum('fem')], ['DISPO / DISPO2 manquantes ou en double', sum('dispo')],
    ['Semaines avec un agent à 2 repos et un autre à 4', S.rows.filter(r => r.both).length],
  ];
  const txt = [`Simulation SERVICE 2.0 v${VERSION} — ${S.weeks.length} semaines à partir du ${S.start} (${S.ms} ms)`]
    .concat(lines.map(([l, v]) => `${l} : ${v}`))
    .concat([`PS par agent titulaire (moyenne) : premier tiers ${avg(thirds[0].map(p => p.ps))} · milieu ${avg(thirds[1].map(p => p.ps))} · dernier tiers ${avg(thirds[2].map(p => p.ps))} (min ${Math.min(...pss)}, max ${Math.max(...pss)})`,
      `Jours de week-end travaillés par agent : min ${Math.min(...wes)} · moyenne ${avg(wes)} · max ${Math.max(...wes)}`,
      `Souhaits de repos tenus : ${wish.k} / ${wish.a}`])
    .concat(S.rows.map(r => `${r.W} : non pourvus ${r.unf}, anomalies ${r.anom}, filles ${r.fem}, repos ${Object.keys(r.rep).sort().map(k => r.rep[k] + '×' + k).join(' ')}${r.both ? ' ⚠ 2 et 4' : ''}`)).join('\n');
  return { txt, html: `<h3>Simulation — ${S.weeks.length} semaines</h3>
    <p class="hint">Sur une copie de tes données, à partir du ${dmy(S.start)} (à la suite du planning publié). Rien n'est publié ni enregistré.</p>
    <ul class="list">${lines.map(([l, v]) => `<li><span>${l}</span>${ok(v)}</li>`).join('')}
      <li><span>PS par titulaire, du plus ancien au moins ancien (tiers du tableau)<br><small>min ${Math.min(...pss)} · max ${Math.max(...pss)}</small></span><b>${avg(thirds[0].map(p => p.ps))} · ${avg(thirds[1].map(p => p.ps))} · ${avg(thirds[2].map(p => p.ps))}</b></li>
      <li><span>Jours de week-end travaillés par agent<br><small>min · moyenne · max</small></span><b>${Math.min(...wes)} · ${avg(wes)} · ${Math.max(...wes)}</b></li>
      <li><span>Souhaits de repos tenus</span><b>${wish.k} / ${wish.a}</b></li></ul>
    <details><summary>Détail par semaine</summary><div class="cptable"><table class="grid eq"><thead><tr><th class="sticky">Semaine</th><th>Non pourvus</th><th>Anomalies</th><th>Filles</th><th>Repos (2·3·4)</th></tr></thead><tbody>
      ${S.rows.map(r => `<tr><th class="sticky">${dm(r.W)}</th><td>${r.unf}</td><td>${r.anom}</td><td>${r.fem}</td><td class="${r.both ? 'hi' : ''}">${r.rep[2] || 0} · ${r.rep[3] || 0} · ${r.rep[4] || 0}${r.rep[5] ? ' · ' + r.rep[5] + '×5' : ''}</td></tr>`).join('')}</tbody></table></div></details>
    <div class="actions"><button class="btn" data-act="simcopy">Copier le rapport</button><button class="btn primary" data-act="close">Fermer</button></div>` };
}
addCss(`.sim-ok { color: var(--ok); font-weight: 700; } .sim-bad { color: var(--danger); }`);

Object.assign(ACTIONS, {
  devsim() {
    toast('Simulation en cours…');
    setTimeout(() => {
      try { simLast = simReport(simulate(12)); openModal(simLast.html); }
      catch (e) { toast('Simulation impossible : ' + e.message); }
    }, 50);
  },
  async simcopy() {
    if (!simLast) return;
    try { await navigator.clipboard.writeText(simLast.txt); toast('Rapport copié : colle-le dans la conversation'); } catch (e) { toast('Copie impossible'); }
  },
});
