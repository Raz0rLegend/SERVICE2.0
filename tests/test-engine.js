const E = require('../engine.js');
const s = E.defaultState();
s.settings.cycleStart = '2026-11-30';
let errors = 0;
const fail = m => { errors++; console.log('ERREUR', m); };

// verrou : A-35 demande son week-end
E.setLock(s, 'A-35', '2026-12-05', 'R', 'Week-end demandé', 'test');
E.setLock(s, 'A-35', '2026-12-06', 'R', 'Week-end demandé', 'test');
E.setLock(s, 'B-10', '2026-12-02', 'CA', '', 'test');

for (const W of ['2026-11-30', '2026-12-07', '2026-12-14']) {
  E.generateWeek(s, W, 'test');
  const wk = s.weeks[W];
  const cov = E.coverage(s, W);
  cov.forEach((c, d) => { if (c.unfilled.length) fail(`${W} j${d} non pourvu ${c.unfilled}`); });
  for (const id in wk.cells) {
    const row = wk.cells[id];
    const r = row.filter(c => c === 'R' || c === 'RC').length;
    if (r < 2 || r > 3) fail(`${W} ${id} repos=${r} ${row}`);
    row.forEach(c => { if (E.VACS[c] && E.VACS[c].shift !== E.shiftOf(s, id[0], W)) fail(`${id} mauvais créneau ${c}`); });
    row.forEach(c => { if (E.RESTRICTED.has(c) && !s.info[id].cp) fail(`${id} non habilité sur ${c}`); });
  }
  for (let d = 0; d < 7; d++) {
    const seen = {};
    for (const id in wk.cells) { const c = wk.cells[id][d]; if (E.VACS[c]) { if (seen[c]) fail(`doublon ${c}`); seen[c] = 1; } }
  }
  console.log(W, 'matin', wk.morning, 'dispo/jour', cov.map(c => `${c.dispo.M}/${c.dispo.A}`).join(' '));
}
const wk = s.weeks['2026-11-30'];
console.log('A-35', wk.cells['A-35'].join(' '));
console.log('B-10', wk.cells['B-10'].join(' '));
console.log('A-1 ', wk.cells['A-1'].join(' '));
console.log('A-60', wk.cells['A-60'].join(' '));

// échange
const r = E.setCell(s, '2026-11-30', 'A-60', 0, 'CPM', 'test');
console.log('swap CPM', r);
console.log(errors ? `${errors} erreurs` : 'OK');
