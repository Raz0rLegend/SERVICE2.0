/* Planning opérationnel — moteur (génération, règles, modifications)
 * Fonctionne dans le navigateur (window.Engine) et sous Node (module.exports) pour les tests.
 */
(function () {
  'use strict';

  // ---------- Vacations permanentes ----------
  const BLOCKS = [
    { id: 'M5',  label: '05h00 – 13h00', start: '05:00', end: '13:00', shift: 'M',
      vacs: ['PS1', 'PS2', 'PS3', 'PS4', 'MV1', 'MV2', 'MV3', 'SBM1', 'SBM2', 'SBM3', 'CPM', 'ACPM'] },
    { id: 'M7a', label: '07h15 – 14h45', start: '07:15', end: '14:45', shift: 'M', vacs: ['JE1'] },
    { id: 'M7b', label: '07h45 – 15h15', start: '07:45', end: '15:15', shift: 'M',
      vacs: ['SR1', 'SR2', 'WURT1', 'WURT2', 'JE2'] },
    { id: 'A13', label: '13h00 – 20h00', start: '13:00', end: '20:00', shift: 'A',
      vacs: ['PS11', 'PS12', 'PS13', 'PS14', 'SBM11', 'SBM12', 'SBM13', 'MV11', 'MV12', 'MV13',
             'CPAM', 'ACPAM', 'SR3', 'JE3', 'WURT3'] },
    { id: 'A14', label: '14h15 – 21h45', start: '14:15', end: '21:45', shift: 'A',
      vacs: ['SR4', 'SR5', 'WURT4', 'WURT5', 'JE4', 'JE5'] },
  ];
  const VACS = {};
  BLOCKS.forEach(b => b.vacs.forEach(v => {
    VACS[v] = { id: v, block: b.id, shift: b.shift, start: b.start, end: b.end, label: b.label };
  }));
  const ALL_VACS = BLOCKS.flatMap(b => b.vacs);
  const RESTRICTED = new Set(['CPM', 'CPAM']);   // réservées aux gradés habilités

  const SPECIALS = {
    R:     { label: 'Repos', work: false },
    RC:    { label: 'Repos compensateur', work: false },
    DISPO: { label: 'Disponibilité', work: true },
    CA:    { label: 'Congé annuel', work: false },
    M:     { label: 'Maladie', work: false },
  };
  const REST_CODES = new Set(['R', 'RC']);           // comptent comme jours de repos
  const ABSENT = new Set(['R', 'RC', 'CA', 'M']);    // pas en service
  const SHIFT_HOURS = { M: { start: '05:00', end: '13:00' }, A: { start: '13:00', end: '20:00' } };
  const DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  const GROUPS = ['A', 'B'];

  // Accès gradés de la phase de test : A01 à A10 et B01 à B10, code 0000
  const TEST_USERS = {
    A01: 'f2ebdd4e49fb89350b3ca298afaf45225daf322741ff3b8701b1cd39a222df7d',
    A02: 'b1ffcb27dd986f1870c68d0430a94aa8b36e30af4edd240aef3a5ef4db344d62',
    A03: '3fee037d9fef6fe50fe262a4f950705dc82b7f98e66c664033a7f1dcc952c8e1',
    A04: 'b117db73aadeb262409593a87b12fef45dc376dcc236157c0b5c92439fb522db',
    A05: '62050c4f5e40997b252792d38d72597e9ba1b2f12db663546ac97b7f2d0be83a',
    A06: '42649c275fdac977328a240ac0cb3746f10c39398cb403d56d4a2ae08050889f',
    A07: '80a18706b5fe34a3827eed81d0438a9da6dcb120343eb60c3011fba7b9e11c67',
    A08: '6539a032f2982d1cc4ed21e48e037f01fcf7267d59c8adee926b59db950d1dd2',
    A09: '9240e7cfd23bb689f88a30c8bfa0c69d476d4b62f831d3099498d795c97c6af6',
    A10: '2183eea42497d4e1ed7a8e10254956732a1c7956db386884d85e68cfab1dd78d',
    B01: '46ff3c60b620b5a3c935a028572c62412dc97af0e9468c1c547bbbb057cd9dd1',
    B02: 'b841ac9ee763b857e36f5df29f3667086cff868b246e0294cdeb464877a58270',
    B03: 'a909c4775e0f1fc87c3988e32c85506b3a83c0cad7304ca89d34217e0ae7ffb1',
    B04: '6725d1622ee635fdbc0e5e0015d81380ba9d0502c6bdc12ae6d0d0c3eb67d217',
    B05: '0faebd4eff727f9fde24d4a7f54c868e38dc1883ac8cb560b7b1b79b8d1215ac',
    B06: 'be7d4fc698240a2d173127099e2af8d1069a506eb1a9cbc24db583e309147feb',
    B07: '74a00711512dfe61a1c8ee949dec1ea5b5539646bc6b4ff2333317a5a43421c8',
    B08: 'faf476f6552478edab53a74915a69bafe48bf081bb03ce349128a81a36820df9',
    B09: '513cb087c7bca7986fb5111826b94ce518e4bfd4f4c220c92eda434d220bcc1e',
    B10: '50adcd658422e73635288b2f766ef8f4522d81a6680ddd71dca30c028b192b21',
  };

  // ---------- Dates (UTC pour éviter les soucis d'heure d'été) ----------
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const fmt = dt => dt.toISOString().slice(0, 10);
  const addDays = (s, n) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return fmt(d); };
  const mondayOf = s => { const d = parse(s); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return fmt(d); };
  const todayISO = () => {
    const t = new Date();
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  };
  const mod = (a, n) => ((a % n) + n) % n;
  const key = (id, date) => `${id}|${date}`;
  const groupOf = id => id.charAt(0);
  const isGradeId = id => /^[AB]\d{2}$/.test(id);
  const gradeId = (g, i) => `${g}${String(i).padStart(2, '0')}`;

  // ---------- État ----------
  function defaultState() {
    const s = {
      v: 2,
      settings: {
        cycleStart: mondayOf(todayISO()),   // lundi d'une semaine où le groupe A est du matin
        sizes: { A: 60, B: 60 },            // agents A-1…A-60
        grades: { A: 10, B: 10 },           // gradés A01…A10 (numérotés par ancienneté)
        restDays: 2,                        // minimum obligatoire
        maxRest: 3,                         // accordé si l'effectif le permet
        dispoTarget: 1,                     // dispo à garder par jour et par créneau
        jitter: 0.15,                       // "légère" priorité à l'ancienneté
        gradeBoost: 5,                      // places gagnées dans le classement par un gradé
        priority: ALL_VACS.slice(),         // ordre des "meilleures" vacations
      },
      order: { A: [], B: [] },
      info: {},
      users: Object.keys(TEST_USERS).map(l => ({ login: l, name: l, role: l === 'A01' || l === 'B01' ? 'admin' : 'grade', hash: TEST_USERS[l] })),
      extraVacs: [],
      weeks: {}, locks: {}, edits: {}, log: [],
    };
    ensureAgents(s);
    return s;
  }

  function migrate(s) {
    const d = defaultState();
    s.settings = Object.assign({}, d.settings, s.settings || {});
    s.settings.sizes = Object.assign({}, d.settings.sizes, s.settings.sizes || {});
    s.settings.grades = Object.assign({}, d.settings.grades, s.settings.grades || {});
    ['order', 'info', 'weeks', 'locks', 'edits'].forEach(k => { if (!s[k]) s[k] = d[k]; });
    if (!Array.isArray(s.log)) s.log = [];
    if (!Array.isArray(s.extraVacs)) s.extraVacs = [];
    if (!Array.isArray(s.users) || !s.users.length || (s.v || 1) < 2) s.users = d.users;
    const p = (s.settings.priority || []).filter(v => VACS[v] || s.extraVacs.some(x => x.id === v));
    ALL_VACS.forEach(v => { if (!p.includes(v)) p.push(v); });
    s.settings.priority = p;
    s.v = 2;
    ensureAgents(s);
    return s;
  }

  function ensureAgents(s) {
    GROUPS.forEach(g => {
      const nA = Math.max(0, Math.min(200, parseInt(s.settings.sizes[g], 10) || 0));
      const nG = Math.max(0, Math.min(99, parseInt(s.settings.grades[g], 10) || 0));
      const grades = Array.from({ length: nG }, (_, i) => gradeId(g, i + 1));
      const agents = Array.from({ length: nA }, (_, i) => `${g}-${i + 1}`);
      const valid = new Set(grades.concat(agents));
      const order = (s.order[g] || []).filter(id => valid.has(id));
      // gradés manquants : insérés après le dernier gradé (ou en tête), agents manquants : en fin de liste
      const missG = grades.filter(id => !order.includes(id));
      if (missG.length) {
        let pos = 0;
        order.forEach((id, i) => { if (isGradeId(id)) pos = i + 1; });
        order.splice(pos, 0, ...missG);
      }
      agents.forEach(id => { if (!order.includes(id)) order.push(id); });
      s.order[g] = order;
      order.forEach(id => {
        if (!s.info[id]) s.info[id] = isGradeId(id) ? { grade: true, cp: true } : { grade: false, cp: false };
      });
    });
  }

  function allAgents(s) { return GROUPS.flatMap(g => s.order[g]); }

  function log(s, by, action, detail) {
    s.log.push({ at: new Date().toISOString(), by, action, detail });
    if (s.log.length > 2000) s.log.splice(0, s.log.length - 2000);
  }

  // ---------- Vacations (permanentes + provisoires) ----------
  function vacOf(s, code) {
    if (VACS[code]) return VACS[code];
    const x = (s.extraVacs || []).find(v => v.id === code);
    return x ? { id: x.id, block: 'X', shift: x.shift, start: x.start, end: x.end, temp: true, from: x.from, to: x.to,
      label: `${x.start.replace(':', 'h')} – ${x.end.replace(':', 'h')} (provisoire)` } : null;
  }
  const isRestricted = (s, code) => RESTRICTED.has(code) || !!(s.extraVacs || []).find(v => v.id === code && v.cp);
  const extrasOn = (s, date) => (s.extraVacs || []).filter(x => x.from <= date && date <= x.to);
  const slotsFor = shift => ALL_VACS.filter(v => VACS[v].shift === shift);
  const slotsOn = (s, shift, date) => slotsFor(shift).concat(extrasOn(s, date).filter(x => x.shift === shift).map(x => x.id));

  function addExtraVac(s, x, by) {
    s.extraVacs.push(x);
    if (!s.settings.priority.includes(x.id)) s.settings.priority.push(x.id);
    log(s, by, 'Vacation provisoire', `${x.id} ${x.start}–${x.end} du ${x.from} au ${x.to}`);
  }
  function removeExtraVac(s, id, by) {
    s.extraVacs = s.extraVacs.filter(x => x.id !== id);
    s.settings.priority = s.settings.priority.filter(v => v !== id);
    log(s, by, 'Vacation provisoire', `${id} supprimée`);
  }

  // ---------- Rotation matin / après-midi ----------
  const weekIndex = (s, W) => Math.round((parse(W) - parse(mondayOf(s.settings.cycleStart))) / (7 * 864e5));
  const morningGroup = (s, W) => (mod(weekIndex(s, W), 2) === 0 ? 'A' : 'B');
  const shiftOf = (s, g, W) => (g === morningGroup(s, W) ? 'M' : 'A');
  const prioritySorted = (s, ids) => {
    const p = s.settings.priority;
    const rank = v => { const i = p.indexOf(v); return i < 0 ? 1e6 : i; };
    return ids.slice().sort((a, b) => rank(a) - rank(b));
  };

  // ---------- Génération ----------
  function generateWeek(s, W, by, rng) {
    rng = rng || Math.random;
    ensureAgents(s);
    const st = s.settings;
    const wi = weekIndex(s, W);
    const morning = morningGroup(s, W);
    const cells = {};

    for (const g of GROUPS) {
      const order = s.order[g];
      const n = order.length;
      if (!n) continue;
      const shift = g === morning ? 'M' : 'A';
      const daySlots = Array.from({ length: 7 }, (_, d) => slotsOn(s, shift, addDays(W, d)));
      const grid = {};

      // 1. Demandes verrouillées
      order.forEach(id => {
        grid[id] = [];
        for (let d = 0; d < 7; d++) {
          const L = s.locks[key(id, addDays(W, d))];
          grid[id][d] = L ? L.code : null;
        }
      });
      const absent = Array(7).fill(0);
      order.forEach(id => grid[id].forEach((c, d) => { if (c && ABSENT.has(c)) absent[d]++; }));

      // 2. Repos minimum : 2 jours consécutifs si possible, répartis pour équilibrer les effectifs,
      //    avec un ordre de passage qui tourne chaque semaine (équité des week-ends)
      const start = mod(wi * 7, n);
      for (let k = 0; k < n; k++) {
        const id = order[(start + k) % n];
        const row = grid[id];
        let need = st.restDays - row.filter(c => REST_CODES.has(c)).length;
        if (need <= 0) continue;
        const pref = mod(k + wi, 6);
        if (need >= 2) {
          let best = null, bs = Infinity;
          for (let j = 0; j < 6; j++) {
            const a = (pref + j) % 6, b = a + 1;
            if (row[a] === null && row[b] === null && absent[a] + absent[b] < bs) { bs = absent[a] + absent[b]; best = [a, b]; }
          }
          if (best) { best.forEach(d => { row[d] = 'R'; absent[d]++; }); need -= 2; }
        }
        while (need > 0) {
          let best = -1, bs = Infinity;
          for (let j = 0; j < 7; j++) {
            const d = (pref + j) % 7;
            if (row[d] === null && absent[d] < bs) { bs = absent[d]; best = d; }
          }
          if (best < 0) break;
          row[best] = 'R'; absent[best]++; need--;
        }
      }

      // 2b. Repos supplémentaires (jusqu'à maxRest) si l'effectif du jour le permet :
      //     toutes les vacations restent pourvues + réserve de dispo + habilités CP
      const maxRest = Math.max(st.restDays, +st.maxRest || 0);
      if (maxRest > st.restDays) {
        const cpPresent = d => order.filter(id => grid[id][d] === null && s.info[id] && s.info[id].cp).length;
        for (let extra = st.restDays; extra < maxRest; extra++) {
          for (let k = 0; k < n; k++) {
            const id = order[(start + n - 1 - k) % n];   // les derniers servis au tour précédent passent d'abord
            const row = grid[id];
            if (row.filter(c => REST_CODES.has(c)).length > extra) continue;
            const isCp = s.info[id] && s.info[id].cp;
            let best = -1, bs = -Infinity;
            for (let d = 0; d < 7; d++) {
              if (row[d] !== null) continue;
              const margin = (n - absent[d]) - (daySlots[d].length + (+st.dispoTarget || 0));
              if (margin <= 0) continue;
              if (isCp && cpPresent(d) <= daySlots[d].filter(v => isRestricted(s, v)).length) continue;
              const adj = (d > 0 && REST_CODES.has(row[d - 1])) || (d < 6 && REST_CODES.has(row[d + 1])) ? 1000 : 0;
              if (margin + adj > bs) { bs = margin + adj; best = d; }
            }
            if (best >= 0) { row[best] = 'R'; absent[best]++; }
          }
        }
      }

      // 3. Attribution journalière : ancienneté (+ bonus gradé) avec une part d'aléatoire
      const rankOf = {};
      order.forEach((id, i) => { rankOf[id] = i; });
      for (let d = 0; d < 7; d++) {
        const taken = new Set();
        order.forEach(id => { const c = grid[id][d]; if (c && vacOf(s, c)) taken.add(c); });
        const open = prioritySorted(s, daySlots[d].filter(v => !taken.has(v)));
        const present = order.filter(id => grid[id][d] === null);
        const eff = {};
        present.forEach(id => {
          eff[id] = rankOf[id] - (s.info[id] && s.info[id].grade ? st.gradeBoost : 0) + rng() * st.jitter * n;
        });
        present.sort((a, b) => eff[a] - eff[b]);
        const used = new Set();
        for (const v of open) {
          if (!isRestricted(s, v)) continue;
          const c = present.find(id => !used.has(id) && s.info[id] && s.info[id].cp);
          if (c) { grid[c][d] = v; used.add(c); }
        }
        for (const v of open) {
          if (isRestricted(s, v)) continue;
          const c = present.find(id => !used.has(id));
          if (c) { grid[c][d] = v; used.add(c); }
        }
        present.forEach(id => { if (!used.has(id)) grid[id][d] = 'DISPO'; });
      }
      Object.assign(cells, grid);
    }

    // Les modifications manuelles non verrouillées de la semaine sont écrasées
    for (let d = 0; d < 7; d++) {
      const date = addDays(W, d);
      Object.keys(cells).forEach(id => { const k = key(id, date); if (!s.locks[k]) delete s.edits[k]; });
    }
    const regen = !!s.weeks[W];
    s.weeks[W] = { generatedAt: new Date().toISOString(), by, morning, cells };
    log(s, by, regen ? 'Régénération' : 'Génération', `Semaine du ${W} (matin : groupe ${morning})`);
    return s.weeks[W];
  }

  // ---------- Lecture ----------
  function whoHas(wk, code, d) {
    for (const id in wk.cells) if (wk.cells[id][d] === code) return id;
    return null;
  }

  function coverage(s, W) {
    const wk = s.weeks[W];
    const out = [];
    const morning = morningGroup(s, W);
    for (let d = 0; d < 7; d++) {
      const date = addDays(W, d);
      const slots = slotsOn(s, 'M', date).concat(slotsOn(s, 'A', date));
      const r = { total: slots.length, filled: 0, unfilled: [], dispo: { M: 0, A: 0 } };
      if (wk) {
        const held = new Set();
        for (const id in wk.cells) {
          const c = wk.cells[id][d];
          if (vacOf(s, c)) held.add(c);
          if (c === 'DISPO') r.dispo[groupOf(id) === morning ? 'M' : 'A']++;
        }
        slots.forEach(v => { if (held.has(v)) r.filled++; else r.unfilled.push(v); });
      }
      out.push(r);
    }
    return out;
  }

  function hoursFor(s, id, W, code) {
    const v = vacOf(s, code);
    if (v) return { start: v.start, end: v.end };
    if (code === 'DISPO') return SHIFT_HOURS[shiftOf(s, groupOf(id), W)];
    return null;
  }

  // ---------- Modifications ----------
  function setCell(s, W, id, d, code, by) {
    const wk = s.weeks[W];
    if (!wk || !wk.cells[id]) return { ok: false, msg: 'Semaine non générée' };
    const date = addDays(W, d);
    const old = wk.cells[id][d];
    if (old === code) return { ok: true, changes: [] };
    const changes = [[id, old, code]];
    if (vacOf(s, code)) {
      const other = whoHas(wk, code, d);
      if (other && other !== id) {
        if (s.locks[key(other, date)]) return { ok: false, msg: `${code} est verrouillé pour ${other} ce jour-là` };
        const repl = old && (vacOf(s, old) || old === 'DISPO') ? old : 'DISPO';
        wk.cells[other][d] = repl;
        changes.push([other, code, repl]);
      }
    }
    wk.cells[id][d] = code;
    const at = new Date().toISOString();
    changes.forEach(([a, f, t]) => {
      s.edits[key(a, date)] = { by, at, from: f, to: t };
      log(s, by, 'Modification', `${a} ${date} : ${f || '—'} → ${t}`);
    });
    const L = s.locks[key(id, date)];
    if (L) L.code = code;
    return { ok: true, changes };
  }

  function setLock(s, id, date, code, motif, by) {
    s.locks[key(id, date)] = { code, motif: motif || '', by, at: new Date().toISOString() };
    log(s, by, 'Verrou', `${id} ${date} : ${code}${motif ? ' (' + motif + ')' : ''}`);
  }

  function removeLock(s, id, date, by) {
    const k = key(id, date);
    if (!s.locks[k]) return;
    delete s.locks[k];
    log(s, by, 'Déverrouillage', `${id} ${date}`);
  }

  const Engine = {
    BLOCKS, VACS, ALL_VACS, RESTRICTED, SPECIALS, REST_CODES, ABSENT, DAYS, GROUPS,
    parse, fmt, addDays, mondayOf, todayISO, key, groupOf, isGradeId,
    defaultState, migrate, ensureAgents, allAgents, log,
    vacOf, isRestricted, extrasOn, slotsFor, slotsOn, addExtraVac, removeExtraVac,
    weekIndex, morningGroup, shiftOf,
    generateWeek, whoHas, coverage, hoursFor, setCell, setLock, removeLock,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
  else window.Engine = Engine;
})();
