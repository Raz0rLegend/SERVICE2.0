/* SERVICE 2.0 — tableau d'équité (gradés) : pour chaque agent, sur les dernières semaines publiées, combien de PS,
   de jours de week-end travaillés, de repos, d'ACPM, de SBM / MV, de DISPO, de soirées et d'échanges validés. Les écarts sont surlignés. */
'use strict';
PAGE_TITLES.equite = 'Équité';
GRADE_PAGES.push('equite');
const eq = { group: 'A', n: 8, sort: 'rank', dir: 1, grades: false };

const EQ_COLS = [
  ['jours', 'Jours', 'jours travaillés'],
  ['ps', 'PS', 'patrouilles (PS1 à PS14 et PS ajoutés)'],
  ['we', 'WE', 'jours de week-end travaillés (sam. + dim.)'],
  ['repos', 'Repos', 'R + RC'],
  ['acp', 'ACP', 'ACPM / ACPAM'],
  ['sbmmv', 'SBM·MV', 'SBM et MV'],
  ['dispo', 'Dispo', 'DISPO et DISPO2'],
  ['soir', 'Soirs', 'vacations finissant à 21h passées'],
  ['ech', 'Éch.', 'échanges validés sur la période (demandes et bourse)'],
];

function eqData() {
  const cur = E.mondayOf(E.todayISO());
  const weeks = Object.keys(state.weeks).filter(W => W <= cur).sort().slice(-eq.n);
  const first = weeks[0] || '9999', last = weeks.length ? E.addDays(weeks[weeks.length - 1], 6) : '0000';
  const ids = state.order[eq.group].filter(id => !(state.settings.fixed || {})[id] && !!(state.info[id] || {}).grade === eq.grades);
  const rows = ids.map((id, rank) => {
    const r = { id, rank: rank + 1, jours: 0, ps: 0, we: 0, repos: 0, acp: 0, sbmmv: 0, dispo: 0, soir: 0, ech: 0, abs: 0, wk: 0 };
    weeks.forEach(W => {
      const row = state.weeks[W].cells[id]; if (!row) return;
      r.wk++;
      row.forEach((c, d) => {
        if (!c) return;
        if (['CA', 'M', 'AT'].includes(c)) { r.abs++; return; }
        if (E.REST_CODES.has(c)) { r.repos++; return; }
        r.jours++;
        if (d >= 5) r.we++;
        if (E.isPS(state, c)) r.ps++;
        if (/^ACP/.test(c)) r.acp++;
        if (/^(SBM|MV)\d/.test(c)) r.sbmmv++;
        if (E.DISPO_CODES.includes(c)) r.dispo++;
        const h = E.hoursFor(state, id, W, c); if (h && (h.end >= '21:00' || h.end < h.start)) r.soir++;
      });
    });
    // échanges validés dont un jour tombe dans la période (qu'il les ait demandés ou acceptés)
    r.ech = (state.requests || []).filter(q => q.type === 'ECH' && q.status === 'ok' && (q.by === id || q.with === id) && q.from <= last && q.to >= first).length;
    return r;
  }).filter(r => r.wk);
  // moyenne et écart pour signaler ce qui sort du lot (rapporté aux jours de présence)
  const stats = {};
  EQ_COLS.forEach(([k]) => {
    const v = rows.map(r => r[k] / Math.max(1, 7 * r.wk - r.abs) * 7 * weeks.length);
    const m = v.reduce((a, b) => a + b, 0) / Math.max(1, v.length), sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, v.length));
    stats[k] = { m, sd, norm: r => r[k] / Math.max(1, 7 * r.wk - r.abs) * 7 * weeks.length };
  });
  return { weeks, rows, stats };
}

function viewEquite() {
  const { weeks, rows, stats } = eqData();
  const sorted = rows.slice().sort((a, b) => (eq.sort === 'rank' ? a.rank - b.rank : (a[eq.sort] - b[eq.sort]) || a.rank - b.rank) * eq.dir);
  const flag = (k, r) => { const s = stats[k]; if (!s.sd) return ''; const z = (s.norm(r) - s.m) / s.sd; return z >= 1.5 ? 'hi' : z <= -1.5 ? 'lo' : ''; };
  const head = (k, lbl, tip) => `<th data-act="eqsort" data-k="${k}" title="${esc(tip)}" class="${eq.sort === k ? 'on' : ''}">${lbl}${eq.sort === k ? (eq.dir > 0 ? ' ↑' : ' ↓') : ''}<small class="eqd">${esc(tip)}</small></th>`;
  let h = `<div class="card"><div class="row">
      ${E.GROUPS.map(g => `<button class="btn ${eq.group === g ? 'on' : ''}" data-act="eqgrp" data-g="${g}">Groupe ${g}</button>`).join('')}
      <button class="btn ${eq.grades ? 'on' : ''}" data-act="eqgr">${eq.grades ? 'Gradés' : 'Agents'}</button>
      <label class="f" style="min-width:140px">Période<select id="eqN">${[4, 8, 12, 26].map(n => `<option value="${n}" ${eq.n === n ? 'selected' : ''}>${n} dernières semaines</option>`).join('')}</select></label></div>
    <p class="hint">${weeks.length ? `${weeks.length} semaine(s) publiée(s), du ${dm(weeks[0])} au ${dm(E.addDays(weeks[weeks.length - 1], 6))}.` : 'Aucune semaine publiée sur la période.'}
      Les cases <span class="eqhi">orange</span> sont nettement au-dessus de la moyenne du groupe, les <span class="eqlo">bleues</span> nettement en dessous (compte tenu des jours d'absence). Touche un titre de colonne pour trier.</p></div>`;
  if (!rows.length) return h;
  const avg = k => (rows.reduce((t, r) => t + r[k], 0) / rows.length).toFixed(1);
  h += `<div class="cptable eqwrap"><table class="grid eq"><thead><tr>${head('rank', 'Agent', 'rang dans le tableau')}${EQ_COLS.map(([k, l, t]) => head(k, l, t)).join('')}<th title="CA, maladie, AT">Abs.</th></tr></thead><tbody>
    ${sorted.map(r => `<tr><th class="sticky">${r.id}<small> ${r.rank}e</small></th>${EQ_COLS.map(([k]) => `<td class="${flag(k, r)}">${r[k]}</td>`).join('')}<td class="muted">${r.abs || ''}</td></tr>`).join('')}
    <tr class="avg"><th class="sticky">Moyenne</th>${EQ_COLS.map(([k]) => `<td>${avg(k)}</td>`).join('')}<td></td></tr></tbody></table></div>
    <div class="actions"><button class="btn" data-act="eqcsv">Exporter (.csv)</button></div>`;
  return h;
}
PAGES.equite = viewEquite;

addCss(`.eqwrap { max-height: 72vh; overflow: auto; } .grid.eq th[data-act] { cursor: pointer; white-space: nowrap; } .grid.eq th.on { color: var(--chrome); }
  .grid.eq td.hi, .eqhi { background: rgba(245,150,40,.28); } .grid.eq td.lo, .eqlo { background: rgba(80,150,255,.25); }
  .eqhi, .eqlo { padding: 0 5px; border-radius: 4px; } .grid.eq th small { opacity: .55; font-weight: 400; } .grid.eq thead small.eqd { display: none; } .grid.eq tr.avg td, .grid.eq tr.avg th { font-weight: 700; border-top: 2px solid var(--line, #555); }
  /* grand écran : réglages en bandeau, tableau sur toute la largeur (plus de colonne étroite avec défilement sur le côté) */
  @media (min-width: 1200px) and (hover: hover) {
    #page[data-p=equite] .body { column-width: auto; columns: auto; display: flex; flex-wrap: wrap; gap: 16px; align-items: center; align-content: flex-start; }
    #page[data-p=equite] .body > .card { margin: 0; flex: 1 1 600px; }
    #page[data-p=equite] .body > .card .row { align-items: flex-end; } #page[data-p=equite] .body > .card .row label.f { flex: 0 0 240px; }
    #page[data-p=equite] .body > .actions { margin: 0; flex: 0 0 auto; }
    #page[data-p=equite] .body > .eqwrap { order: 3; flex: 1 1 100%; max-height: calc(100vh - 230px); }
    .grid.eq { table-layout: fixed; }
    .grid.eq th, .grid.eq td { min-width: 0; padding: 9px 6px; }
    .grid.eq thead small.eqd { display: block; font-size: 11px; font-weight: 400; opacity: .6; white-space: normal; line-height: 1.2; margin-top: 2px; }
    .grid.eq .sticky { width: 130px; text-align: left; padding-left: 14px; }
    .grid.eq tbody tr:nth-child(even) td, .grid.eq tbody tr:nth-child(even) th { background-color: rgba(255,255,255,.035); }
    .grid.eq tbody tr:hover td, .grid.eq tbody tr:hover th { background-color: rgba(255,255,255,.09); }
    .grid.eq tbody tr:hover td.hi { background: rgba(245,150,40,.4); } .grid.eq tbody tr:hover td.lo { background: rgba(80,150,255,.37); }
  }`);

HOOKS.drawerGestion.push(go => go('equite', 'scale', 'Équité (PS, week-ends, repos)'));

document.addEventListener('change', e => { if (e.target.id === 'eqN') { eq.n = +e.target.value; render(); } });
Object.assign(ACTIONS, {
  eqgrp(el) { eq.group = el.dataset.g; render(); },
  eqgr() { eq.grades = !eq.grades; render(); },
  eqsort(el) { const k = el.dataset.k; eq.dir = eq.sort === k ? -eq.dir : (k === 'rank' ? 1 : -1); eq.sort = k; render(); },
  eqcsv() {
    const { weeks, rows } = eqData(); if (!rows.length) return toast('Rien à exporter');
    const q = s => `"${String(s).replace(/"/g, '""')}"`;
    const lines = [['Agent', 'Rang', ...EQ_COLS.map(c => c[1]), 'Absences'].map(q).join(';')];
    rows.forEach(r => lines.push([r.id, r.rank, ...EQ_COLS.map(([k]) => r[k]), r.abs].map(q).join(';')));
    download(`equite-groupe-${eq.group}-${weeks[0] || ''}.csv`, '﻿' + lines.join('\r\n'), 'text/csv');
  },
});
