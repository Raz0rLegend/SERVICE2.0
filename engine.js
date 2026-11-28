/* Planning opérationnel — moteur (génération, règles, modifications)
 * Fonctionne dans le navigateur (window.Engine) et sous Node (module.exports) pour les tests.
 */
(function () {
  'use strict';

  // ---------- Vacations ----------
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

  // ---------- État ----------
  function defaultState() {
    const s = {
      v: 1,
      settings: {
        cycleStart: mondayOf(todayISO()),   // lundi d'une semaine où le groupe A est du matin
        sizes: { A: 60, B: 60 },
        restDays: 2,                        // minimum obligatoire
        maxRest: 3,                         // accordé si l'effectif le permet
        dispoTarget: 1,                     // dispo à garder par jour et par créneau
        jitter: 0.15,                       // "légère" priorité à l'ancienneté
        gradeBoost: 5,                      // places gagnées dans le classement par un gradé
        priority: ALL_VACS.slice(),          // ordre des "meilleures" vacations
      },
      order: { A: [], B: [] },
      info: {},
      users: [{ login: 'admin', name: 'Administrateur', role: 'admin', hash: null }],
      weeks: {}, locks: {}, edits: {}, log: [],
    };
    ensureAgents(s);
    // Par défaut, les 5 premiers de chaque groupe sont gradés et habilités CP (à ajuster dans les réglages)
    GROUPS.forEach(g => s.order[g].slice(0, 5).forEach(id => { s.info[id] = { grade: true, cp: true }; }));
    return s;
  }

  function migrate(s) {
    const d = defaultState();
    s.settings = Object.assign({}, d.settings, s.settings || {});
    s.settings.sizes = Object.assign({}, d.settings.sizes, s.settings.sizes || {});
    ['order', 'info', 'weeks', 'locks', 'edits'].forEach(k => { if (!s[k]) s[k] = d[k]; });
    if (!Array.isArray(s.log)) s.log = [];
    if (!Array.isArray(s.users) || !s.users.length) s.users = d.users;
    // priorité : garder l'ordre saisi, compléter les vacations manquantes
    const p = (s.settings.priority || []).filter(v => VACS[v]);
    ALL_VACS.forEach(v => { if (!p.includes(v)) p.push(v); });
    s.settings.priority = p;
    ensureAgents(s);
    return s;
  }

  function ensureAgents(s) {
    GROUPS.forEach(g => {
      const n = Math.max(0, Math.min(200, parseInt(s.settings.sizes[g], 10) || 0));
      const valid = new Set(Array.from({ length: n }, (_, i) => `${g}-${i + 1}`));
      const order = (s.order[g] || []).filter(id => valid.has(id));
      valid.forEach(id => { if (!order.includes(id)) order.push(id); });
      s.order[g] = order;
      order.forEach(id => { if (!s.info[id]) s.info[id] = { grade: false, cp: false }; });
    });
  }

  function allAgents(s) { return GROUPS.flatMap(g => s.order[g]); }

  function log(s, by, action, detail) {
    s.log.push({ at: new Date().toISOString(), by, action, detail });
    if (s.log.length > 3000) s.log.splice(0, s.log.length - 3000);
  }

  // ---------- Rotation matin / après-midi ----------
  const weekIndex = (s, W) => Math.round((parse(W) - parse(mondayOf(s.settings.cycleStart))) / (7 * 864e5));
  const morningGroup = (s, W) => (mod(weekIndex(s, W), 2) === 0 ? 'A' : 'B');
  const shiftOf = (s, g, W) => (g === morningGroup(s, W) ? 'M' : 'A');
  const slotsFor = shift => ALL_VACS.filter(v => VACS[v].shift === shift);
  const prioritySorted = (s, ids) => {
    const p = s.settings.priority;
    return ids.slice().sort((a, b) => p.indexOf(a) - p.indexOf(b));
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
      const slotIds = slotsFor(shift);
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

      // 2. Jours de repos : 2 jours consécutifs si possible, répartis pour équilibrer les effectifs,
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
      //     on garde toutes les vacations pourvues + la réserve de dispo + un habilité CP
      const maxRest = Math.max(st.restDays, +st.maxRest || 0);
      if (maxRest > st.restDays) {
        const needDay = slotIds.length + (+st.dispoTarget || 0);
        const restrictedN = slotIds.filter(v => RESTRICTED.has(v)).length;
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
              const margin = (n - absent[d]) - needDay;
              if (margin <= 0) continue;
              if (isCp && cpPresent(d) <= restrictedN) continue;
              // préfère un jour collé à un repos existant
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
        order.forEach(id => { const c = grid[id][d]; if (c && VACS[c]) taken.add(c); });
        const open = prioritySorted(s, slotIds.filter(v => !taken.has(v)));
        const present = order.filter(id => grid[id][d] === null);
        const eff = {};
        present.forEach(id => {
          eff[id] = rankOf[id] - (s.info[id] && s.info[id].grade ? st.gradeBoost : 0) + rng() * st.jitter * n;
        });
        present.sort((a, b) => eff[a] - eff[b]);
        const used = new Set();
        for (const v of open) {
          if (!RESTRICTED.has(v)) continue;
          const c = present.find(id => !used.has(id) && s.info[id] && s.info[id].cp);
          if (c) { grid[c][d] = v; used.add(c); }
        }
        for (const v of open) {
          if (RESTRICTED.has(v)) continue;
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

  function cellOf(s, id, date) {
    const W = mondayOf(date);
    const wk = s.weeks[W];
    if (!wk || !wk.cells[id]) return null;
    return wk.cells[id][(parse(date) - parse(W)) / 864e5];
  }

  function coverage(s, W) {
    const wk = s.weeks[W];
    const out = [];
    const morning = morningGroup(s, W);
    for (let d = 0; d < 7; d++) {
      const r = { total: ALL_VACS.length, filled: 0, unfilled: [], dispo: { M: 0, A: 0 } };
      if (wk) {
        const held = new Set();
        for (const id in wk.cells) {
          const c = wk.cells[id][d];
          if (VACS[c]) held.add(c);
          if (c === 'DISPO') r.dispo[groupOf(id) === morning ? 'M' : 'A']++;
        }
        ALL_VACS.forEach(v => { if (held.has(v)) r.filled++; else r.unfilled.push(v); });
      }
      out.push(r);
    }
    return out;
  }

  function hoursFor(s, id, W, code) {
    if (VACS[code]) return { start: VACS[code].start, end: VACS[code].end };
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
    if (VACS[code]) {
      const other = whoHas(wk, code, d);
      if (other && other !== id) {
        if (s.locks[key(other, date)]) return { ok: false, msg: `${code} est verrouillé pour ${other} ce jour-là` };
        const repl = old && (VACS[old] || old === 'DISPO') ? old : 'DISPO';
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
    parse, fmt, addDays, mondayOf, todayISO, key, groupOf,
    defaultState, migrate, ensureAgents, allAgents, log,
    weekIndex, morningGroup, shiftOf, slotsFor,
    generateWeek, whoHas, cellOf, coverage, hoursFor, setCell, setLock, removeLock,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
  else window.Engine = Engine;
})();
