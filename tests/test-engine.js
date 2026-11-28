const E = require('../engine.js');
const s = E.defaultState();
s.settings.cycleStart = '2026-11-30';
let errors = 0;
const fail = m => { errors++; console.log('ERREUR', m); };

// filles (exemple) et demandes
['A13', 'A17', 'A22', 'A30', 'A2', 'A5', 'B14', 'B3'].forEach(id => { s.info[id].f = true; });
E.setLock(s, 'A45', '2026-12-05', 'R', 'Week-end demandé', 'test');
E.setLock(s, 'A45', '2026-12-06', 'R', 'Week-end demandé', 'test');
E.setLock(s, 'B20', '2026-12-02', 'CA', '', 'test');
E.addExtraVac(s, { id: 'RENF1', start: '09:00', end: '17:00', shift: 'M', from: '2026-12-03', to: '2026-12-04', cp: false }, 'test');

for (const W of ['2026-11-30', '2026-12-07', '2026-12-14']) {
  E.generateWeek(s, W, 'test');
  const wk = s.weeks[W];
  const cov = E.coverage(s, W);
  cov.forEach((c, d) => { if (c.unfilled.length) fail(`${W} j${d} non pourvu ${c.unfilled}`); });
  for (let d = 0; d < 7; d++) {
    E.checkDay(s, W, d).forEach(m => fail(`${W} j${d} ${m}`));
    for (const g of ['A', 'B']) {
      for (const code of E.DISPO_CODES) {
        const n = s.order[g].filter(id => wk.cells[id][d] === code).length;
        if (n !== 1) fail(`${W} j${d} groupe ${g} : ${n} ${code}`);
      }
    }
    // PS : 1 gradé quand il y en a assez
    ['PS1', 'PS4'].forEach(v => { const crew = E.whoAll(wk, v, d); if (crew.length && !crew.some(id => s.info[id].grade)) fail(`${W} j${d} ${v} sans gradé`); });
  }
  const restCount = {};
  for (const id in wk.cells) {
    const r = wk.cells[id].filter(c => c === 'R' || c === 'RC').length;
    restCount[r] = (restCount[r] || 0) + 1;
    if (r < 2 && !wk.cells[id].includes('CA')) fail(`${W} ${id} repos=${r}`);
    wk.cells[id].forEach(c => { if (E.VACS[c] && E.VACS[c].shift !== E.shiftOf(s, id[0], W)) fail(`${id} mauvais créneau ${c}`); });
  }
  console.log(W, 'matin', wk.morning, '· repos/agent :', JSON.stringify(restCount));
}
const W = '2026-11-30', wk = s.weeks[W];
for (const v of ['CPM', 'PS1', 'PS4', 'PS2', 'PS3', 'ACPM', 'MV1', 'DISPO', 'DISPO2']) console.log(v.padEnd(6), [0, 1, 2, 3, 4, 5, 6].map(d => E.whoAll(wk, v, d).filter(id => id[0] === 'A').join('+')).join(' | '));
console.log('A2  ', wk.cells['A2'].join(' '));
console.log('A45', wk.cells['A45'].join(' '));
console.log('B20', wk.cells['B20'].join(' '));

// échange sur un PS complet : le gradé remplace le gradé
const crew = E.whoAll(wk, 'PS2', 0), g = crew.find(id => s.info[id].grade);
const other = s.order.A.find(id => s.info[id].grade && wk.cells[id][0] === 'R');
if (other) { const r = E.setCell(s, W, other, 0, 'PS2', 'test'); console.log('échange PS2', r.changes, 'alertes', r.warnings); }
// chef de groupe sur CPM / CPAM chaque jour travaillé
for (const id of ['A2', 'B1']) wk.cells[id].forEach((c, d) => { if (!['R', 'RC', 'CA', 'M'].includes(c) && !['CPM', 'CPAM'].includes(c)) fail(`${id} ${E.DAYS[d]} : ${c} au lieu de CP`); });
// migration des anciens identifiants
const old = { v: 3, settings: { grades: { A: 10, B: 10 }, sizes: { A: 60, B: 60 } }, order: { A: ['A01', 'A-1'], B: [] }, info: { 'A-1': { f: true } }, locks: { 'A-25|2026-12-05': { code: 'R' } }, weeks: {}, edits: {} };
const m = E.migrate(old);
if (!m.info.A11.f || !m.locks['A35|2026-12-05'] || m.order.A[0] !== 'A1' || m.order.A.indexOf('A11') !== 10) fail('migration');
console.log('migration :', m.order.A.slice(0, 4).join(' '), Object.keys(m.locks).join(' '), 'admins', m.users.filter(u => u.role === 'admin').map(u => u.login).join(' '));
console.log(errors ? `${errors} erreurs` : 'OK');
