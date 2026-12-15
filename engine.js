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
  // vacations ponctuelles connues (jamais générées d'office, posées à la main ou par l'import du service réel)
  //   JE1WE : le JE1 en horaire décalé (week-end, jours fériés, vacances scolaires) ; PS5 : renfort 5h-13h (1er de l'an)
  VACS.JE1WE = { id: 'JE1WE', block: 'M7b', shift: 'M', start: '07:45', end: '15:15', label: '07h45 – 15h15 (JE1 week-end / férié / vacances)', of: 'JE1' };
  VACS.PS5 = { id: 'PS5', block: 'M5', shift: 'M', start: '05:00', end: '13:00', label: '05h00 – 13h00 (renfort)' };
  // vacations ponctuelles (jamais générées d'office) : transfèrement / garde hôpital
  const OCC = {
    CHPGM:  { id: 'CHPGM', name: 'CHPG M', block: 'H', shift: 'M', start: '05:00', end: '13:00', label: '05h00 – 13h00 (CHPG)' },
    CHPGAM: { id: 'CHPGAM', name: 'CHPG AM', block: 'H', shift: 'A', start: '13:00', end: '20:00', label: '13h00 – 20h00 (CHPG)' },
  };
  const DROPPABLE = ['SR3', 'JE3'];   // retirées en premier quand l'effectif ne suffit pas
  const RESTRICTED = new Set(['CPM', 'CPAM']);   // réservées aux gradés habilités CP
  const PS = new Set(['PS1', 'PS2', 'PS3', 'PS4', 'PS5', 'PS11', 'PS12', 'PS13', 'PS14']);   // équipages de 2
  const CHEFS = ['A2', 'B1'];   // chefs de groupe : CPM / CPAM en priorité
  const GRADE_PS = ['PS1', 'PS4', 'PS11', 'PS14'];   // PS tenus par un gradé (les autres : deux agents)
  const HEAVY = /^(SBM|MV)\d/;   // SBM et MV : éviter deux jours d'affilée
  const DEFAULT_PRIORITY = ['CPM', 'PS1', 'PS4', 'PS2', 'PS3', 'CPAM', 'PS11', 'PS14', 'PS12', 'PS13']
    .concat(['ACPM', 'ACPAM']).concat(BLOCKS.flatMap(b => b.vacs).filter(v => !['CPM', 'PS1', 'PS4', 'PS2', 'PS3', 'CPAM', 'PS11', 'PS14', 'PS12', 'PS13', 'ACPM', 'ACPAM'].includes(v)));

  const SPECIALS = {
    R:     { label: 'Repos', work: false },
    RC:    { label: 'Repos compensateur', work: false },
    DISPO: { label: 'Disponibilité', work: true },
    DISPO2: { label: 'Disponibilité 2', work: true },
    CS:    { label: 'Chef de section', work: true },
    HB:    { label: 'Horaire de bureau', work: true },
    CA:    { label: 'Congé annuel', work: false },
    M:     { label: 'Maladie', work: false },
    AT:    { label: 'Accident du travail', work: false },
  };
  const REST_CODES = new Set(['R', 'RC']);           // comptent comme jours de repos
  const ABSENT = new Set(['R', 'RC', 'CA', 'M', 'AT']);    // pas en service
  const SHIFT_HOURS = { M: { start: '05:00', end: '13:00' }, A: { start: '13:00', end: '20:00' } };
  const DISPO_CODES = ['DISPO', 'DISPO2'];         // 1 de chaque par créneau et par jour
  const DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  const GROUPS = ['A', 'B'];

  // Accès gradés de la phase de test : A1 à A10 et B1 à B10, code 0000
  const TEST_USERS = {
    A1: 'f83b37a875f3f81c4462292566006d13cac252524be08bcdbf70ce4af7fdfa15',
    A2: '2feb5df999f58ffb12d37f2ccad1d419763bfd8d015a64f08d51b44211f9ad90',
    A3: '8364cdd8781c6fd104e18563d60d7c4138a271f0750e7a584e112e85899090c8',
    A4: '260ebdbd4860421a903ec48c6ebf1be5fe92b198db66c9815b1e6eb22082e6af',
    A5: '2804afec8c64eabbd8a19cfd735ffdefa766b057a005064b008cadb56c9edd6a',
    A6: 'f9fd58f4f89a9bed8e873446beb479ea4aed007c3861618dd0d3e24e2eb6d14d',
    A7: '2c973a53850fc6cfb4a958a6695058124ce49c4367c723931cfc4b57ee5f7e42',
    A8: '3e62b4fad0df45e0cb2f778f55dd6c2eb3a1f0e011d3622a70c2e61134e9c1e6',
    A9: 'eb4f1be0885b212d3f04fa58d05221df57f4e9c5af255ed1a06711a9725795c7',
    A10: '2183eea42497d4e1ed7a8e10254956732a1c7956db386884d85e68cfab1dd78d',
    B1: 'c93921241c6d8f03c64e9b02cf28341af2b4483b1ca62c7d866d82dcb09895af',
    B2: 'a712dcc1edbe4fc4276f26c9f8ae38aa653709543428c6d13a59348072476578',
    B3: '4d95e3b64d46f592df7d02f1b03a8e3352145ee0ec32bc8399456e42381343b6',
    B4: '7094e5f1dd6ec49e26a05ae2344556ab02ad04a27f5c6b5ed1856e969b87e55d',
    B5: 'c124d3afb104da2ca692bd334a894cdcda7b715d37fa09db129472a50a26f37d',
    B6: '96395c48271372933964660ff75b52d065f0285e5fd2be74f13f7505d5ee7505',
    B7: 'd5c43232f7871f659ec929ef8a8ad48eef7555ff08c9b4af824c7fff2df46f87',
    B8: '76bd62061e4abfbd4646b69324dc86e226d97e01ea75f25f7e9c57fdc7318345',
    B9: 'f0fa0799ba7d7f169017ca0a076dfdf020041d256e53e3f6f2e4c40e9feb5708',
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
  // groupe d'un fonctionnaire : celui dont il fait partie (liste de priorité), sinon la lettre de son indicatif
  const groupOf = (id, s) => {
    if (s && s.order) for (const g of GROUPS) if ((s.order[g] || []).includes(id)) return g;
    return id.charAt(0) === 'B' ? 'B' : 'A';
  };
  // Indicatifs : majuscules, sans espace ni tiret, sans zéro inutile (A01 -> A1, B-12 -> B12)
  const normId = t => String(t).trim().toUpperCase().replace(/[\s-]+/g, '').replace(/^([A-Z]+)0+(\d)/, '$1$2');

  // ---------- État ----------
  function defaultState() {
    const s = {
      v: 5,
      settings: {
        cycleStart: mondayOf(todayISO()),   // lundi d'une semaine où le groupe A est du matin
        sizes: { A: 45, B: 45 },            // agents A11…A55
        grades: { A: 10, B: 10 },           // gradés A1…A10 (numérotés par ancienneté)
        restDays: 2,                        // minimum obligatoire (tous les agents non employés sont en repos)
        jitter: 0.15,                       // "légère" priorité à l'ancienneté
        gradeBoost: 5,                      // places gagnées dans le classement par un gradé
        priority: DEFAULT_PRIORITY.slice(), // ordre des "meilleures" vacations
        // hors rotation : horaire fixe toute l'année (off = jours de repos, 0 = lundi)
        fixed: { A1: { code: 'CS', start: '09:00', end: '17:00', off: [2, 3] } },
        gradePS: GRADE_PS.slice(),          // PS tenus par un gradé
        minFemPS: 1,                        // filles au minimum dans les 4 PS de chaque créneau (si possible)
        minRestH: 9,                        // repos minimum entre deux vacations (h) : interdit le « petit saut » 21h45 → 5h00
        acpMax: 2,                          // ACPM / ACPAM au maximum par semaine et par agent
        jrPsMax: 3,                         // PS au maximum par junior sur 2 semaines (visé : 1)
        gradeDays: 4,                       // jours travaillés visés par semaine pour un gradé (le surplus va en PS2 / PS3)
        caPerYear: 27,                      // droit annuel de congés (remis à zéro au 1er janvier)
        femPSEvery: 2,                      // fille dans les PS : 1 = tous les jours, 2 = un jour sur deux
        femCover: true,                     // au moins une fille de service à chaque heure (05h00 → 21h45) : règle absolue
        heavyCap: 1,                        // SBM / MV au maximum sur 4 semaines glissantes pour le haut du classement
        heavyTopN: 10,                      // haut du classement : les N premiers agents de chaque groupe
      },
      order: { A: [], B: [] },
      info: {},
      users: Object.keys(TEST_USERS).map(l => ({ login: l, name: l, role: ['A1', 'A2', 'B1'].includes(l) ? 'admin' : 'grade', hash: TEST_USERS[l] })),
      extraVacs: [],
      weeks: {}, locks: {}, edits: {}, log: [],
      requests: [],   // demandes des agents (RC spécial, échange)
      sick: [],       // maladies : { id, from, to (null = indéterminé) }
      forces: [],     // vacations imposées : { id, code, from, to }
      urgents: [],    // services d'urgence / CHPG : { code, name, from, to, start, end, n, shift }
      removed: [],    // vacations retirées : { code, from, to }
      wishes: [],     // souhaits de repos des agents : { id, who, date, at } (2 par semaine au plus)
      balances: {},   // compteurs par fonctionnaire : { id: { ca: droit de l'année, rc: crédit RC } }
    };
    ensureAgents(s);
    CHEFS.forEach(id => { if (s.info[id]) s.info[id].chef = true; });
    return s;
  }

  // v1.0.1 / v1.0.2 : A-1… (agents) et A01… (gradés) -> A1… (gradés) puis A11… (agents)
  function renameIds(s) {
    const nG = { A: +((s.settings && s.settings.grades && s.settings.grades.A) || 10), B: +((s.settings && s.settings.grades && s.settings.grades.B) || 10) };
    const ren = id => {
      let m = /^([AB])-(\d+)$/.exec(id); if (m) return m[1] + (+m[2] + nG[m[1]]);
      m = /^([AB])0(\d)$/.exec(id); if (m) return m[1] + m[2];
      return id;
    };
    const rk = obj => { const o = {}; Object.keys(obj || {}).forEach(k => { const [id, date] = k.split('|'); o[date ? `${ren(id)}|${date}` : ren(id)] = obj[k]; }); return o; };
    if (s.order) GROUPS.forEach(g => { s.order[g] = (s.order[g] || []).map(ren); });
    s.info = rk(s.info); s.locks = rk(s.locks); s.edits = rk(s.edits);
    Object.values(s.weeks || {}).forEach(wk => { wk.cells = rk(wk.cells); });
    s.users = null;
  }

  function migrate(s) {
    const fresh = (s.v || 1) < 4;
    if (fresh) renameIds(s);
    const d = defaultState(), hadRoster = !!(s.settings && s.settings.roster);
    s.settings = Object.assign({}, d.settings, s.settings || {});
    s.settings.roster = hadRoster;
    s.settings.sizes = Object.assign({}, d.settings.sizes, s.settings.sizes || {});
    s.settings.grades = Object.assign({}, d.settings.grades, s.settings.grades || {});
    ['order', 'info', 'weeks', 'locks', 'edits'].forEach(k => { if (!s[k]) s[k] = d[k]; });
    if (!Array.isArray(s.log)) s.log = [];
    if (!Array.isArray(s.extraVacs)) s.extraVacs = [];
    if (!Array.isArray(s.requests)) s.requests = [];
    if (!Array.isArray(s.sick)) s.sick = [];
    if (!Array.isArray(s.forces)) s.forces = [];
    if (!Array.isArray(s.urgents)) s.urgents = [];
    if (!Array.isArray(s.removed)) s.removed = [];
    if (!Array.isArray(s.wishes)) s.wishes = [];
    if (!s.balances || typeof s.balances !== 'object') s.balances = {};
    const v5 = (s.v || 1) < 5;
    if (v5) GROUPS.forEach(g => { if (+s.settings.sizes[g] === 60) s.settings.sizes[g] = 45; });
    if (!Array.isArray(s.users) || !s.users.length) s.users = d.users;
    if ((s.v || 1) < 3) s.settings.priority = DEFAULT_PRIORITY.slice();
    const p = (s.settings.priority || []).filter(v => VACS[v] || s.extraVacs.some(x => x.id === v));
    ALL_VACS.forEach(v => { if (!p.includes(v)) p.push(v); });
    s.settings.priority = p;
    s.v = 5;
    ensureAgents(s);
    if (v5) { const ok = new Set(allAgents(s)); Object.values(s.weeks).forEach(wk => Object.keys(wk.cells).forEach(id => { if (!ok.has(id)) delete wk.cells[id]; })); }
    if (fresh) CHEFS.forEach(id => { if (s.info[id]) { s.info[id].chef = true; s.info[id].cp = true; } });
    return s;
  }

  // Effectif : au tout début, il est créé à partir des nombres (gradés A1…A10, agents A11…A55) ;
  // ensuite la liste est libre (roster) : les gradés créent et suppriment les fonctionnaires un par un.
  function ensureAgents(s) {
    if (s.settings.roster) {
      GROUPS.forEach(g => {
        s.order[g] = (s.order[g] || []).filter((id, i, a) => a.indexOf(id) === i);
        s.order[g].forEach(id => { if (!s.info[id]) s.info[id] = { grade: false, cp: false, f: false }; });
        s.settings.grades[g] = s.order[g].filter(id => s.info[id].grade).length;
        s.settings.sizes[g] = s.order[g].length - s.settings.grades[g];
      });
      return;
    }
    GROUPS.forEach(g => {
      const nA = Math.max(0, Math.min(200, parseInt(s.settings.sizes[g], 10) || 0));
      const nG = Math.max(0, Math.min(99, parseInt(s.settings.grades[g], 10) || 0));
      const grades = Array.from({ length: nG }, (_, i) => `${g}${i + 1}`);
      const agents = Array.from({ length: nA }, (_, i) => `${g}${nG + i + 1}`);
      const isG = new Set(grades);
      const valid = new Set(grades.concat(agents));
      const order = (s.order[g] || []).filter(id => valid.has(id));
      // gradés manquants : insérés après le dernier gradé (ou en tête), agents manquants : en fin de liste
      const missG = grades.filter(id => !order.includes(id));
      if (missG.length) {
        let pos = 0;
        order.forEach((id, i) => { if (isG.has(id)) pos = i + 1; });
        order.splice(pos, 0, ...missG);
      }
      agents.forEach(id => { if (!order.includes(id)) order.push(id); });
      s.order[g] = order;
      order.forEach(id => {
        if (!s.info[id]) s.info[id] = isG.has(id) ? { grade: true, cp: true, f: false } : { grade: false, cp: false, f: false };
      });
    });
    s.settings.roster = true;
  }

  // ---------- Création / suppression d'un fonctionnaire ----------
  const ID_RE = /^[A-Z0-9]{1,8}$/;
  function addAgent(s, id, opt, by) {
    id = normId(id);
    if (!ID_RE.test(id)) return { ok: false, msg: 'Indicatif invalide : lettres et chiffres uniquement (ex. A56, B12, J3)' };
    if (allAgents(s).includes(id)) return { ok: false, msg: `${id} existe déjà` };
    const g = GROUPS.includes(opt.group) ? opt.group : groupOf(id), grade = !!opt.grade;
    const order = s.order[g];
    if (grade) { let pos = 0; order.forEach((x, i) => { if ((s.info[x] || {}).grade) pos = i + 1; }); order.splice(pos, 0, id); }
    else order.push(id);
    s.info[id] = { grade, cp: !!opt.cp, f: !!opt.f, jr: !!opt.jr || /^JR/.test(id) };
    if (grade && !(s.users || []).some(u => normId(u.login) === id)) s.users.push({ login: id, name: id, role: 'grade', hash: null });
    // semaines déjà publiées (à partir de cette semaine) : le nouveau est en repos en attendant une génération
    const from = mondayOf(todayISO());
    Object.keys(s.weeks).forEach(W => { if (W >= from && !s.weeks[W].cells[id]) s.weeks[W].cells[id] = Array(7).fill('R'); });
    ensureAgents(s);
    log(s, by, 'Effectif', `${id} créé dans le groupe ${g} (${grade ? 'gradé' : s.info[id].jr ? 'junior' : 'agent'}${opt.cp ? ', CP' : ''}${opt.f ? ', F' : ''})`);
    return { ok: true, id, g };
  }
  // déplace un fonctionnaire dans la liste de priorité, éventuellement vers l'autre groupe
  function moveAgentTo(s, id, g, idx, by) {
    const from = groupOf(id, s);
    if (!GROUPS.includes(g) || !(s.order[from] || []).includes(id)) return { ok: false, msg: 'Indicatif inconnu' };
    s.order[from] = s.order[from].filter(x => x !== id);
    const o = s.order[g]; idx = Math.max(0, Math.min(o.length, idx | 0));
    o.splice(idx, 0, id);
    ensureAgents(s);
    log(s, by, from !== g ? 'Changement de groupe' : 'Priorité agents', from !== g ? `${id} passe du groupe ${from} au groupe ${g} (rang ${idx + 1})` : `${id} → rang ${idx + 1} (groupe ${g})`);
    return { ok: true, moved: from !== g };
  }
  function delAgent(s, id, by) {
    const g = groupOf(id, s);
    if (!s.order[g] || !s.order[g].includes(id)) return { ok: false, msg: 'Indicatif inconnu' };
    const today = todayISO(), from = mondayOf(today), freed = [];
    s.order[g] = s.order[g].filter(x => x !== id);
    delete s.info[id];
    // semaines à venir : sa ligne disparaît, ses vacations deviennent des postes à pourvoir ; le passé est gardé pour l'historique
    Object.keys(s.weeks).forEach(W => {
      const wk = s.weeks[W]; if (W < from || !wk.cells[id]) return;
      wk.cells[id].forEach((c, d) => { if (vacOf(s, c) && addDays(W, d) >= today) freed.push(`${c} du ${addDays(W, d)}`); });
      delete wk.cells[id]; if (wk.moved) delete wk.moved[id];
    });
    Object.keys(s.locks).forEach(k => { const [x, d] = k.split('|'); if (x === id && d >= today) delete s.locks[k]; });
    s.sick = (s.sick || []).filter(x => x.id !== id);
    s.forces = (s.forces || []).filter(x => x.id !== id);
    s.wishes = (s.wishes || []).filter(x => x.who !== id);
    s.requests = (s.requests || []).filter(r => !(r.status === 'wait' && (r.by === id || r.with === id)));
    if (s.settings.shiftLock) delete s.settings.shiftLock[id];
    if (s.settings.fixed) delete s.settings.fixed[id];
    if (s.settings.restFixed) delete s.settings.restFixed[id];
    delete s.balances[id];
    s.users = (s.users || []).filter(u => normId(u.login) !== id);
    ensureAgents(s);
    log(s, by, 'Effectif', `${id} supprimé${freed.length ? ' — à pourvoir : ' + freed.slice(0, 6).join(', ') : ''}`);
    return { ok: true, freed };
  }
  // premier indicatif libre d'un groupe (pour pré-remplir le formulaire)
  function nextFreeId(s, g, grade) {
    const used = new Set(allAgents(s));
    for (let n = grade ? 1 : 11; n < 999; n++) if (!used.has(g + n)) return g + n;
    return '';
  }

  function allAgents(s) { return GROUPS.flatMap(g => s.order[g]); }

  function log(s, by, action, detail) {
    s.log.push({ at: new Date().toISOString(), by, action, detail });
    if (s.log.length > 2000) s.log.splice(0, s.log.length - 2000);
  }

  // ---------- Vacations (permanentes + provisoires) ----------
  function vacOf(s, code) {
    if (VACS[code]) return VACS[code];
    if (OCC[code]) return OCC[code];
    const u = (s.urgents || []).find(x => x.code === code);
    if (u) return { id: u.code, block: 'U', shift: u.shift === 'M' || u.shift === 'A' ? u.shift : 'U', start: u.start, end: u.end, urgent: true,
      label: `${u.start.replace(':', 'h')} – ${u.end.replace(':', 'h')} (service d'urgence)` };
    const x = (s.extraVacs || []).find(v => v.id === code);
    return x ? { id: x.id, block: 'X', shift: x.shift, start: x.start, end: x.end, temp: true, from: x.from, to: x.to,
      ps: !!x.ps,
      label: `${x.start.replace(':', 'h')} – ${x.end.replace(':', 'h')} (${x.ps ? 'PS à 2' : 'ajoutée'})` } : null;
  }
  const isRestricted = (s, code) => RESTRICTED.has(code) || !!(s.extraVacs || []).find(v => v.id === code && v.cp);
  const extrasOn = (s, date) => (s.extraVacs || []).filter(x => x.from <= date && date <= x.to);
  const slotsFor = shift => ALL_VACS.filter(v => VACS[v].shift === shift);
  // vacations retirées à la main (service trop chargé) pour une période
  const removedOn = (s, code, date) => (s.removed || []).some(x => x.code === code && x.from <= date && date <= x.to);
  const slotsOn = (s, shift, date) => slotsFor(shift).concat(extrasOn(s, date).filter(x => x.shift === shift).map(x => x.id)).filter(v => !removedOn(s, v, date));
  const droppable = s => (s.settings.droppable || DROPPABLE);

  // PS : équipages de 2 (PS1…PS14, et les vacations ajoutées comme PS par l'état-major, ex. PS15)
  const isPS = (s, code) => PS.has(code) || !!(s && (s.extraVacs || []).some(x => x.id === code && x.ps));
  const capOf = (s, code) => {
    if (isPS(s, code)) return 2;
    const u = (s.urgents || []).find(x => x.code === code);
    if (u) return u.n;
    if (OCC[code]) return 99;
    return vacOf(s, code) ? 1 : 0;
  };
  const isGrade = (s, id) => !!(s.info[id] && s.info[id].grade);
  const isF = (s, id) => !!(s.info[id] && s.info[id].f);
  const isCp = (s, id) => !!(s.info[id] && s.info[id].cp);
  const isJr = (s, id) => !!(s.info[id] && s.info[id].jr);
  const isWork = c => !!c && !ABSENT.has(c);
  // ce qu'une personne a le droit de tenir (un gradé : PS, CPM / CPAM, ACPM / ACPAM)
  function canHold(s, id, code) {
    const v = vacOf(s, code);
    if (!v || v.block === 'H' || v.block === 'U') return true;
    if (isRestricted(s, code)) return isGrade(s, id);   // habilité CP en priorité, un autre gradé en dépannage
    if (isGrade(s, id)) return isPS(s, code) || /^ACP/.test(code);   // gradé : PS, et ACPM / ACPAM
    return true;
  }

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
  // créneau réel d'un agent une semaine donnée (tient compte d'un créneau imposé)
  const shiftFor = (s, id, W) => { const wk = s.weeks[W]; return (wk && wk.moved && wk.moved[id]) || ((s.settings.shiftLock || {})[id]) || shiftOf(s, groupOf(id, s), W); };
  // vacation imposée (droits particuliers) pour un jour donné
  const forcedOn = (s, id, date) => { const f = (s.forces || []).find(x => x.id === id && x.from <= date && date <= x.to); return f ? f.code : null; };
  // souhait de repos (préférence souple, jamais garantie)
  // v2.3.0 : haut du classement — les N premiers agents (hors gradés) du groupe ; leur SBM / MV est étalé sur les 4 semaines :
  // chacun a « sa » semaine du cycle (rang 1 la 1re, rang 2 la 2e…), ainsi seuls 2 ou 3 d'entre eux en prennent un la même semaine.
  const topPos = (s, id, n) => { const i = (s.order[groupOf(id, s)] || []).filter(x => !isGrade(s, x)).indexOf(id); return i >= 0 && i < n ? i : -1; };
  const topTurn = (s, id, W, n, cap) => { const i = topPos(s, id, n); if (i < 0) return true; const per = Math.max(1, Math.round(4 / Math.max(1, cap || 1))); return mod(weekIndex(s, W) + i, per) === 0; };
  const wishOn = (s, who, date) => (s.wishes || []).some(x => x.who === who && x.date === date);
  // bilan des souhaits d'une semaine : tenus (repos ce jour-là) ou non
  function wishStats(s, W) {
    const wk = s.weeks[W], end = addDays(W, 6), out = { asked: 0, kept: 0, missed: [] };
    if (!wk) return out;
    (s.wishes || []).filter(x => x.date >= W && x.date <= end && wk.cells[x.who]).forEach(x => {
      const c = wk.cells[x.who][dayIdx(W, x.date)]; out.asked++;
      if (ABSENT.has(c)) out.kept++; else out.missed.push({ who: x.who, date: x.date, code: c });
    });
    return out;
  }
  // hors rotation (ex. chef de section) : position fixe d'un jour de la semaine (0 = lundi). f.days = semaine type
  // (ex. R, HB, CS, HB, HB, R, CPM), sinon repos les jours f.off et f.code les autres jours
  const fixedDay = (s, id, d) => {
    const f = (s.settings.fixed || {})[id]; if (!f) return null;
    if (Array.isArray(f.days) && f.days[d]) return f.days[d];
    return (f.off || []).includes(d) ? 'R' : (f.code || 'CS');
  };
  const prioritySorted = (s, ids) => {
    const p = s.settings.priority;
    const rank = v => { const i = p.indexOf(v); return i < 0 ? 1e6 : i; };
    return ids.slice().sort((a, b) => rank(a) - rank(b));
  };

  // ---------- Génération ----------
  // opts.dispo2 === false : pas de DISPO2 cette fois (choix du gradé à la génération) ; une seule DISPO matin et après-midi
  function generateWeek(s, W, by, rng, opts) {
    rng = rng || Math.random;
    const DC = opts && opts.dispo2 === false ? ['DISPO'] : DISPO_CODES;
    ensureAgents(s);
    const st = s.settings;
    const wi = weekIndex(s, W);
    const morning = morningGroup(s, W);
    const cells = {};
    // fille dans les PS un jour sur N (réglage), en tournant d'une semaine à l'autre
    const femEvery = Math.max(1, +st.femPSEvery || 1);
    const minFemOn = d => (mod(wi * 7 + d, femEvery) === 0 ? Math.max(0, st.minFemPS != null ? +st.minFemPS : 1) : 0);

    // Créneau imposé (droits particuliers) : l'agent rejoint le créneau voulu quelle que soit la semaine
    const lockShift = st.shiftLock || {};
    const moved = {}, pools = { M: [], A: [] };
    GROUPS.forEach(g => (s.order[g] || []).forEach((id, i) => {
      const own = g === morning ? 'M' : 'A', sh = lockShift[id] || own;
      if (sh !== own) moved[id] = sh;
      pools[sh].push({ id, r: i });
    }));
    // Vacation imposée : l'agent garde quand même son repos minimum (2 jours) dans la semaine. Ses jours de repos fixes
    // passent d'abord, sinon deux jours qui se suivent et qui tournent d'une semaine à l'autre (sam.-dim., lun.-mar.,
    // mer.-jeu., jeu.-ven.) ; un collègue tient la vacation ces jours-là.
    const forceRest = {};
    {
      const PAIRS = [[5, 6], [0, 1], [2, 3], [3, 4]], need = Math.max(0, +st.restDays || 0);
      GROUPS.forEach(g => (s.order[g] || []).forEach(id => {
        const date = d => addDays(W, d);
        const isF = d => !s.locks[key(id, date(d))] && !sickOn(s, id, date(d)) && !!forcedOn(s, id, date(d));
        if (![0, 1, 2, 3, 4, 5, 6].some(isF)) return;
        const set = new Set();
        // repos déjà acquis (verrous R / RC) et jours libres de la semaine (hors imposée), où la génération posera ses repos
        const L_ = d => s.locks[key(id, date(d))];
        let miss = need - [0, 1, 2, 3, 4, 5, 6].filter(d => (L_(d) && REST_CODES.has(L_(d).code)) || (!L_(d) && !sickOn(s, id, date(d)) && !forcedOn(s, id, date(d)))).length;
        const put = d => { if (miss > 0 && isF(d) && !set.has(d)) { set.add(d); miss--; } };
        ((st.restFixed || {})[id] || []).forEach(put);
        for (let k = 0; k < PAIRS.length && miss > 0; k++) {
          const p = PAIRS[(((wi + k) % PAIRS.length) + PAIRS.length) % PAIRS.length];
          if (miss >= 2 ? p.every(isF) : p.some(isF)) p.forEach(put);
        }
        for (let d = 6; d >= 0 && miss > 0; d--) put(d);
        if (set.size) forceRest[id] = set;
      }));
    }
    const forcedAt = (id, d) => (forceRest[id] && forceRest[id].has(d) ? 'R' : forcedOn(s, id, addDays(W, d)));
    // vacations tenues d'office (verrou / imposée) par quelqu'un de l'autre créneau
    const fixedCode = (id, date) => { const L = s.locks[key(id, date)]; return L ? L.code : (forcedAt(id, dayIdx(W, date)) || (sickOn(s, id, date) ? null : fixedDay(s, id, dayIdx(W, date)))); };
    const ext = { M: [{}, {}, {}, {}, {}, {}, {}], A: [{}, {}, {}, {}, {}, {}, {}] };
    ['M', 'A'].forEach(sh => pools[sh].forEach(({ id }) => {
      for (let d = 0; d < 7; d++) { const v = vacOf(s, fixedCode(id, addDays(W, d))); if (v && ext[v.shift] && v.shift !== sh) ext[v.shift][d][v.id] = (ext[v.shift][d][v.id] || 0) + 1; }
    }));

    // services d'ordre prévus au planning (ex. SOMAT) : comptés dans les jours de travail de la semaine, pas pris sur les repos.
    // « Pris parmi » un créneau : tout pour ce créneau ; sinon partagé entre matin et après-midi (le matin prend l'arrondi).
    const planOn = (d, sh) => {
      const date = addDays(W, d), out = [];
      (s.urgents || []).filter(u => u.plan && u.from <= date && date <= uEnd(u)).forEach(u => {
        const nA = u.nA != null ? +u.nA || 0 : +u.n || 0, nG = u.nA != null ? +u.nG || 0 : 0;
        const part = n => (u.shift === 'M' || u.shift === 'A' ? (u.shift === sh ? n : 0) : sh === 'M' ? Math.ceil(n / 2) : Math.floor(n / 2));
        const x = { code: u.code, a: part(nA), g: part(nG) };
        if (x.a || x.g) out.push(x);
      });
      return out;
    };
    for (const shift of ['M', 'A']) {
      const order = pools[shift].sort((a, b) => a.r - b.r).map(x => x.id);
      const n = order.length;
      if (!n) continue;
      const daySlots = Array.from({ length: 7 }, (_, d) => slotsOn(s, shift, addDays(W, d)));
      const grid = {};

      // 1. Demandes verrouillées
      order.forEach(id => {
        grid[id] = [];
        for (let d = 0; d < 7; d++) {
          const date = addDays(W, d), L = s.locks[key(id, date)];
          grid[id][d] = L ? L.code : sickOn(s, id, date) ? sickCode(s, id, date) : (forcedAt(id, d) || null);
        }
      });
      // 1a. Petit saut : celui qui a fini tard le dimanche (semaine précédente) est au repos lundi si sa semaine
      //     reprend trop tôt pour lui laisser le repos minimum
      order.forEach(id => {
        if (grid[id][0] !== null) return;
        if (tooShort(s, hoursAt(s, id, addDays(W, -1)), SHIFT_HOURS[shift])) grid[id][0] = 'R';
      });
      // 1b. Hors rotation (ex. chef de section) : horaire fixe, jamais dans le tirage général
      const fixed = st.fixed || {};
      order.forEach(id => {
        const f = fixed[id]; if (!f) return;
        for (let d = 0; d < 7; d++) if (grid[id][d] === null) grid[id][d] = fixedDay(s, id, d);
      });
      // 1c. Repos fixes (ex. toujours samedi + dimanche) : posés avant le tirage, ils comptent dans le repos minimum
      const rf = st.restFixed || {};
      order.forEach(id => (rf[id] || []).forEach(d => { if (grid[id][d] === null) grid[id][d] = 'R'; }));
      // 1d. Congés : on colle si possible le samedi + dimanche d'avant et le lundi + mardi d'après (en RC s'il reste du crédit,
      //     sinon en repos), seulement si l'effectif du jour le permet (pas une règle absolue)
      {
        const avail = (d, gr) => order.filter(id => !fixed[id] && isGrade(s, id) === gr && grid[id][d] === null).length;
        const needG = d => daySlots[d].filter(v => isRestricted(s, v)).length + daySlots[d].filter(v => isPS(s, v) && (st.gradePS || GRADE_PS).includes(v)).length;
        const needA = d => { const sl = daySlots[d]; return sl.filter(v => isPS(s, v)).length * 2 - sl.filter(v => isPS(s, v) && (st.gradePS || GRADE_PS).includes(v)).length + sl.filter(v => !isPS(s, v) && !isRestricted(s, v)).length + DC.length; };
        const rcUsed = {};
        order.forEach(id => {
          if (fixed[id]) return;
          bridgeDays(s, id).forEach(date => {
            const d = dayIdx(W, date); if (d < 0 || d > 6 || grid[id][d] !== null) return;
            const g = isGrade(s, id);
            if (avail(d, g) - 1 < (g ? needG(d) : needA(d)) + 1) return;   // effectif trop juste ce jour-là : on laisse
            const left = balance(s, id, date.slice(0, 4)).rc - (rcUsed[id] || 0);
            grid[id][d] = left > 0 ? 'RC' : 'R';
            if (left > 0) rcUsed[id] = (rcUsed[id] || 0) + 1;
          });
        });
      }

      // 2. Qui travaille quel jour : gradés puis agents, au plus juste du besoin.
      //    Repos minimum respecté, tous les autres jours en repos, blocs de jours consécutifs,
      //    ordre de passage qui tourne chaque semaine (équité des week-ends).
      const restricted = d => daySlots[d].filter(v => isRestricted(s, v));
      const psSlots = d => daySlots[d].filter(v => isPS(s, v));
      const gPS = st.gradePS || GRADE_PS;
      const gpsSlots = d => psSlots(d).filter(v => gPS.includes(v));
      const others = d => daySlots[d].filter(v => !isPS(s, v) && !isRestricted(s, v));
      const inPool = id => !fixed[id];
      const grades = order.filter(id => inPool(id) && isGrade(s, id)), agents = order.filter(id => inPool(id) && !isGrade(s, id));
      const idx = {}; order.forEach((id, i) => { idx[id] = i; });
      const pick = (pool, needOf, cpNeedOf, fNeedOf) => {
        const added = {}, maxAdd = {};
        pool.forEach(id => {
          const row = grid[id];
          const free = row.filter(c => c === null).length;
          const needRest = Math.max(0, st.restDays - row.filter(c => REST_CODES.has(c)).length);
          added[id] = 0; maxAdd[id] = Math.max(0, free - needRest);
        });
        // besoin de chaque jour ; si l'effectif ne suffit pas, le manque est réparti sur toute la semaine
        // (jamais un week-end entier sans gradé parce que la semaine a tout absorbé)
        const alreadyOn = d => pool.filter(id => { const c = grid[id][d], v = vacOf(s, c); return isWork(c) && c !== 'W' && !(v && v.shift !== shift); }).length;
        const raw = [0, 1, 2, 3, 4, 5, 6].map(d => Math.max(0, needOf(d) - alreadyOn(d)));
        const cap = pool.reduce((t, id) => t + maxAdd[id], 0);
        let lvl = raw.slice();
        if (raw.reduce((a, b) => a + b, 0) > cap) {
          lvl = raw.map(() => 0); let left = cap, moved = true;
          while (left > 0 && moved) { moved = false; for (let k = 0; k < 7 && left > 0; k++) { const d = mod(k + wi * 3, 7); if (lvl[d] < raw[d]) { lvl[d]++; left--; moved = true; } } }
        }
        const total = lvl.reduce((a, b) => a + b, 0);
        const rot = id => mod(idx[id] + wi * 13, n);
        // week-ends tournants : jours de week-end travaillés sur les 8 semaines précédentes (publiées ou en cours de génération)
        const weH = {};
        pool.forEach(id => { let t = 0; for (let k = 1; k <= 8; k++) { const pw = s.weeks[addDays(W, -7 * k)], r = pw && pw.cells[id]; if (r) t += [5, 6].filter(x => isWork(r[x])).length; } weH[id] = t; });
        // quota de jours équitable : chacun reçoit la même part (± 1 jour). Agents : le jour en plus va aux moins anciens
        // (les plus anciens gardent le repos en plus) ; gradés : il tourne chaque semaine.
        const quota = {};
        const byRot = pool === agents ? pool.slice().sort((x, y) => idx[y] - idx[x]) : pool.slice().sort((x, y) => rot(x) - rot(y));
        const base = pool.length ? Math.floor(total / pool.length) : 0;
        let extra = total - base * pool.length;
        byRot.forEach(id => { quota[id] = Math.min(maxAdd[id], base + (extra > 0 ? 1 : 0)); if (extra > 0) extra--; });
        const short = [];
        for (let d = 0; d < 7; d++) {
          let need = lvl[d];
          const cands = pool.filter(id => grid[id][d] === null && added[id] < maxAdd[id]);
          // le plus en retard sur son quota passe d'abord (jours restants comptés), puis blocs de jours consécutifs
          const urg = id => { let free = 0; for (let k = d; k < 7; k++) if (grid[id][k] === null) free++; return (quota[id] - added[id]) / Math.max(1, free); };
          // à urgence égale : le week-end, ceux qui en ont le moins travaillé ; en semaine, ceux qui en ont le plus (ils finissent leur part avant)
          const wish = id => wishOn(s, id, addDays(W, d)) && urg(id) < 1 ? 1 : 0;   // souhait de repos : passe en dernier s'il peut encore faire sa part
          const key = id => [wish(id), -urg(id), d >= 5 ? weH[id] : 0, d > 0 && grid[id][d - 1] === 'W' ? 0 : 1, d < 5 ? -weH[id] : 0, rot(id)];
          cands.sort((x, y) => { const a = key(x), b = key(y); for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; });
          const take = id => { grid[id][d] = 'W'; added[id]++; need--; };
          // CPM / CPAM : indispensables, un gradé habilité est pris d'abord, même si le gradé de PS1 / PS4 doit sauter ce jour-là
          if (cpNeedOf) {
            let cpNeed = cpNeedOf(d) - pool.filter(id => isWork(grid[id][d]) && isCp(s, id)).length;
            for (const id of cands) { if (cpNeed <= 0) break; if (isCp(s, id) && grid[id][d] === null) { take(id); cpNeed--; } }
            // pas assez de gradés habilités CP ce jour-là : un autre gradé viendra tenir le poste (dépannage)
            cpNeed = cpNeedOf(d) - pool.filter(id => isWork(grid[id][d])).length;
            for (const id of cands) { if (cpNeed <= 0) break; if (grid[id][d] === null) { take(id); cpNeed--; } }
          }
          // filles : au moins le minimum demandé au travail ce jour-là (pour pouvoir en mettre dans les PS)
          if (fNeedOf) {
            let fNeed = fNeedOf(d) - pool.filter(id => isF(s, id) && grid[id][d] === 'W').length;   // une gradée part souvent en CPM : on compte les filles agents
            for (const id of cands) { if (fNeed <= 0 || need <= 0) break; if (isF(s, id) && grid[id][d] === null) { take(id); fNeed--; } }
          }
          // d'abord ceux qui n'ont pas encore leur part, puis seulement s'il le faut quelqu'un au-delà (le moins ancien d'abord)
          for (const id of cands) { if (need <= 0) break; if (grid[id][d] === null && added[id] < quota[id]) take(id); }
          const over = cands.filter(id => grid[id][d] === null).sort((x, y) => (added[x] - quota[x]) - (added[y] - quota[y]) || idx[y] - idx[x]);
          for (const id of over) { if (need <= 0) break; take(id); }
          short[d] = Math.max(0, raw[d] - lvl[d] + need);
        }
        return short;
      };
      // gradés : CPM / CPAM + les PS réservés aux gradés (PS1, PS4…) ; les autres PS sont tenus par deux agents
      //          un gradé travaille ses jours habituels (gradeDays) : les jours en plus, il tient un PS2 / PS3 à la place d'un agent
      const planA = d => planOn(d, shift).reduce((t, x) => t + x.a, 0), planG = d => planOn(d, shift).reduce((t, x) => t + x.g, 0);
      const gNeed = d => restricted(d).length + gpsSlots(d).length + planG(d);
      const gDays = Math.max(0, +(st.gradeDays != null ? st.gradeDays : 4));
      // jours que chaque gradé peut encore faire cette semaine (maladie, congés, verrous et repos minimum déduits)
      const want = grades.reduce((t, id) => t + Math.min(gDays, Math.max(0, grid[id].filter(c => c === null).length - Math.max(0, st.restDays - grid[id].filter(c => REST_CODES.has(c)).length))), 0);
      const gExtra = [0, 0, 0, 0, 0, 0, 0];
      let ex = Math.max(0, want - [0, 1, 2, 3, 4, 5, 6].reduce((t, d) => t + gNeed(d), 0)), more = true;
      while (ex > 0 && more) { more = false; for (let k = 0; k < 7 && ex > 0; k++) { const d = mod(k + wi * 5, 7); if (gExtra[d] < psSlots(d).length - gpsSlots(d).length) { gExtra[d]++; ex--; more = true; } } }
      const gShort = pick(grades, d => gNeed(d) + gExtra[d], d => restricted(d).length);
      const gOnPS = d => Math.max(0, gNeed(d) + gExtra[d] - gShort[d] - restricted(d).length - planG(d));
      pick(agents, d => 2 * psSlots(d).length - Math.min(gOnPS(d), psSlots(d).length) + others(d).length + DC.length + planA(d), null, d => Math.max(psSlots(d).length ? minFemOn(d) : 0, st.femCover ? (shift === 'A' ? 2 : 1) : 0));
      order.forEach(id => grid[id].forEach((c, d) => { if (c === null) grid[id][d] = 'R'; }));

      // 3. Attribution journalière : ancienneté (+ bonus gradé) avec une part d'aléatoire
      const rankOf = {};
      const prevWk = s.weeks[addDays(W, -7)];
      order.forEach((id, i) => { rankOf[id] = i; });
      for (let d = 0; d < 7; d++) {
        const holders = {};
        Object.keys(ext[shift][d]).forEach(v => { holders[v] = Array(ext[shift][d][v]).fill('?'); });
        order.forEach(id => { const c = grid[id][d]; if (c && vacOf(s, c)) (holders[c] = holders[c] || []).push(id); });
        const free = v => capOf(s, v) - (holders[v] || []).length;
        const put = (id, v) => { grid[id][d] = v; (holders[v] = holders[v] || []).push(id); };
        const eff = {};
        const working = order.filter(id => grid[id][d] === 'W');
        working.forEach(id => { eff[id] = rankOf[id] - (isGrade(s, id) ? st.gradeBoost : 0) + rng() * st.jitter * n; });
        working.sort((a, b) => eff[a] - eff[b]);
        const gW = working.filter(id => isGrade(s, id)), aW = working.filter(id => !isGrade(s, id));
        const slotsByPrio = prioritySorted(s, daySlots[d]);
        // a) CPM / CPAM : gradé habilité le plus prioritaire
        //    (le chef de groupe en premier : il tient CPM / CPAM dès qu'il travaille)
        const cpOrder = gW.filter(id => s.info[id] && s.info[id].chef).concat(gW.filter(id => !(s.info[id] && s.info[id].chef)));
        for (const v of slotsByPrio.filter(v => isRestricted(s, v))) {
          while (free(v) > 0) { const c = cpOrder.find(id => grid[id][d] === 'W' && isCp(s, id)); if (!c) break; put(c, v); }
        }
        // dépannage : aucun gradé CP de service, un autre gradé tient CPM / CPAM (le gradé de PS1 / PS4 n'est pas obligatoire)
        for (const v of slotsByPrio.filter(v => isRestricted(s, v))) {
          while (free(v) > 0) { const c = cpOrder.find(id => grid[id][d] === 'W'); if (!c) break; put(c, v); }
        }
        // a') CPM / CPAM tenu par le chef de section (semaine type, ex. le dimanche) : le gradé prévu pour ce poste tient l'ACPM / ACPAM
        for (const v of slotsByPrio.filter(v => isRestricted(s, v))) {
          const acp = 'A' + v, date = addDays(W, d);
          if (!daySlots[d].includes(acp) || free(acp) <= 0) continue;
          if (!Object.keys(fixed).some(id => fixedDay(s, id, d) === v && !s.locks[key(id, date)] && !sickOn(s, id, date))) continue;
          const c = cpOrder.find(id => grid[id][d] === 'W'); if (c) put(c, acp);
        }
        // b) un gradé par PS réservé (PS1, PS4…) dans l'ordre de priorité ; un gradé en trop va dans un autre PS
        const gPSd = slotsByPrio.filter(v => isPS(s, v) && gPS.includes(v)).concat(slotsByPrio.filter(v => isPS(s, v) && !gPS.includes(v)));
        for (const v of gPSd) {
          if ((holders[v] || []).some(id => isGrade(s, id))) continue;
          const c = gW.find(id => grid[id][d] === 'W' && (!isF(s, id) || !(holders[v] || []).some(x => isF(s, x))));
          if (c && free(v) > 0) put(c, v);
        }
        // b') services d'ordre prévus : les gradés demandés (après CPM / CPAM et PS), puis les agents, les moins prioritaires
        //     de la journée d'abord (les plus anciens gardent les vacations habituelles) ; jamais de petit saut
        const plan = planOn(d, shift);
        const soOk = (id, code) => { const h = hoursFor(s, id, W, code);
          return !tooShort(s, d > 0 ? hoursFor(s, id, W, grid[id][d - 1] || '') : hoursAt(s, id, addDays(W, -1)), h)
            && !(d < 6 && grid[id][d + 1] && grid[id][d + 1] !== 'W' && tooShort(s, h, hoursFor(s, id, W, grid[id][d + 1]))); };
        for (const x of plan) {
          let ng = x.g - order.filter(id => grid[id][d] === x.code && isGrade(s, id)).length;
          for (const id of gW.slice().reverse()) { if (ng <= 0) break; if (grid[id][d] === 'W' && soOk(id, x.code)) { grid[id][d] = x.code; ng--; } }
        }
        gW.forEach(id => { if (grid[id][d] === 'W') grid[id][d] = 'R'; });   // jamais de gradé en DISPO
        for (const x of plan) {
          let na = x.a - order.filter(id => grid[id][d] === x.code && !isGrade(s, id)).length;
          for (const id of aW.slice().reverse()) { if (na <= 0) break; if (grid[id][d] === 'W' && soOk(id, x.code)) { grid[id][d] = x.code; na--; } }
        }
        // c) agents : places restantes par priorité (2e équipier des PS : jamais 2 filles, jamais 2 gradés)
        //    SBM / MV : si possible, pas deux jours d'affilée pour le même agent
        const prevCode = id => d > 0 ? grid[id][d - 1] : (prevWk && prevWk.cells[id] ? prevWk.cells[id][6] : null);
        const drop = droppable(s);
        const agentSlots = slotsByPrio.filter(v => !isRestricted(s, v) && !drop.includes(v)).concat(slotsByPrio.filter(v => drop.includes(v)));
        // secteurs (SBM, MV, WURT d'un même horaire) : pas que des filles, pas que des juniors
        const sector = v => { const m = /^(SBM|MV|WURT)\d/.exec(v); return m ? m[1] + '|' + (vacOf(s, v) || {}).block : null; };
        const psOfShift = daySlots[d].filter(x => isPS(s, x));
        // ACPM / ACPAM : tout le monde y tourne, 2 au maximum par semaine et par agent
        const ACP = /^ACP/;
        // WURT3 / JE3 / SR3 : titulaires de préférence (voir le pré-passage plus bas)
        const TIT3 = /^(WURT3|JE3|SR3)$/;
        // juniors en PS : 1 PS toutes les 2 semaines, au maximum 3 sur 2 semaines (cette semaine + la précédente)
        const isPSc = c => isPS(s, c || '');
        const jrPsPen = (id, v) => {
          if (!isPS(s, v) || !isJr(s, id)) return 0;
          const n = grid[id].filter(isPSc).length + (prevWk && prevWk.cells[id] ? prevWk.cells[id].filter(isPSc).length : 0);
          if (n >= (st.jrPsMax != null ? +st.jrPsMax : 3)) return 20;
          return n === 0 ? 0 : 3 + n * 2;
        };
        // PS : les plus anciens passent d'abord, mais chaque PS déjà fait cette semaine (la moitié pour la semaine passée)
        // fait passer devant un collègue moins ancien : rotation qui reste à l'avantage de l'ancienneté.
        // Agents de confiance (réglages) : légère priorité, comme s'ils étaient mieux placés dans le tableau.
        const trusted = new Set(st.trusted || []);
        const aRank = {}; order.filter(id => !isGrade(s, id)).forEach((id, i, a) => { aRank[id] = i / Math.max(1, a.length - 1); });
        const psPen = (id, v) => {
          if (!isPS(s, v)) return 0;
          const done = grid[id].filter(isPSc).length + 0.5 * (prevWk && prevWk.cells[id] ? prevWk.cells[id].filter(isPSc).length : 0);
          return 1.5 * (aRank[id] || 0) + done - (trusted.has(id) ? 0.6 : 0);
        };
        const best = (list, v, extra) => { let c = null, b = Infinity; for (const id of list) { const p = psPen(id, v) + jrPsPen(id, v) + (extra ? extra(id) : 0); if (p < b) { b = p; c = id; } } return c; };
        const acpPen = (id, v) => {
          if (!ACP.test(v)) return 0;
          const wkN = grid[id].filter(c => ACP.test(c || '')).length;
          if (wkN >= (st.acpMax != null ? +st.acpMax : 2)) return 20;
          let past = 0; for (let k = 1; k <= 3; k++) { const pw = s.weeks[addDays(W, -7 * k)]; if (pw && pw.cells[id]) past += pw.cells[id].filter(c => ACP.test(c || '')).length; }
          return wkN * 2 + past * 0.5;
        };
        // vacations finissant tard (4 et 5, 21h45) : le haut du classement en fait le moins possible ;
        // chaque soirée déjà faite dans la semaine pèse en plus, pour les répartir chez les moins anciens
        const isLate = c => { const x = vacOf(s, c || ''); return !!x && x.end >= '21:00'; };
        const latePen = (id, v) => (isLate(v) ? 2.5 * (1 - (aRank[id] || 0)) + 0.4 * grid[id].filter(isLate).length : 0);
        // SBM / MV : le haut du classement en fait moins, chacun en fait peu par semaine, et jamais la veille ou le lendemain d'un autre SBM / MV
        // haut du classement (les N premiers agents du groupe) : au plus heavyCap SBM / MV sur 4 semaines glissantes
        const topN = Math.max(0, st.heavyTopN != null ? +st.heavyTopN : 10), hCap = st.heavyCap != null && st.heavyCap !== '' ? +st.heavyCap : null;
        const isTop = id => (s.order[groupOf(id, s)] || []).filter(x => !isGrade(s, x)).indexOf(id) < topN;
        const hv4 = id => { let t = grid[id].filter(c => HEAVY.test(c || '')).length; for (let k = 1; k <= 3; k++) { const pw = s.weeks[addDays(W, -7 * k)]; if (pw && pw.cells[id]) t += pw.cells[id].filter(c => HEAVY.test(c || '')).length; } return t; };
        // v2.3.0 : hors de sa semaine (ou plafond atteint, ou déjà un cette semaine), un agent du haut du classement n'en prend pas
        const capPen = id => (hCap != null && isTop(id) && (hv4(id) >= hCap || !topTurn(s, id, W, topN, hCap) || grid[id].some(c => HEAVY.test(c || ''))) ? 40 : 0);
        // v2.3.0 : pas non plus deux SBM / MV séparés d'un seul jour (MV, repos, MV)
        const near2 = id => (d >= 2 && HEAVY.test(grid[id][d - 2] || '')) || (d <= 4 && HEAVY.test(grid[id][d + 2] || '')) || (d === 1 && HEAVY.test((prevWk && prevWk.cells[id] || [])[6] || ''));
        const heavyPen = (id, v) => (HEAVY.test(v) ? capPen(id) + 0.8 * (1 - (aRank[id] || 0)) + 1.2 * grid[id].filter(c => HEAVY.test(c || '')).length
          + (HEAVY.test(prevCode(id) || '') || (d < 6 && HEAVY.test(grid[id][d + 1] || '')) ? 6 : 0) + (near2(id) ? 3 : 0) : 0);
        // un titulaire par secteur d'abord (le moins ancien des titulaires dispo, pour ne pas priver les plus anciens des meilleures vacations)
        const seenSec = new Set();
        for (const v of agentSlots) {
          const sec = sector(v); if (!sec || seenSec.has(sec)) continue; seenSec.add(sec);
          const slots = agentSlots.filter(x => sector(x) === sec);
          if (slots.some(x => (holders[x] || []).some(y => y !== '?' && !isJr(s, y)))) continue;
          const t = aW.slice().reverse().find(id => grid[id][d] === 'W' && !isJr(s, id) && !(HEAVY.test(v) && HEAVY.test(prevCode(id) || '')))
            || aW.slice().reverse().find(id => grid[id][d] === 'W' && !isJr(s, id));
          const slot = slots.find(x => free(x) > 0);
          if (t && slot && aW.some(id => grid[id][d] === 'W' && isJr(s, id))) put(t, slot);
        }
        // filles dans les PS du créneau : le minimum demandé passe avant tout le reste (si une fille travaille ce jour-là)
        const fInPS = () => psOfShift.reduce((t, x) => t + (holders[x] || []).filter(y => y !== '?' && isF(s, y)).length, 0);
        const minFd = minFemOn(d);
        while (fInPS() < minFd) {
          const ps = agentSlots.filter(x => isPS(s, x) && free(x) > 0 && !(holders[x] || []).some(y => y !== '?' && isF(s, y)));
          const crewOf = x => (holders[x] || []).filter(y => y !== '?');
          let pickF = null;
          for (const id of aW) {
            if (grid[id][d] !== 'W' || !isF(s, id)) continue;
            // de préférence un PS où elle n'est pas avec un autre junior
            const v = ps.find(x => !(isJr(s, id) && crewOf(x).some(y => isJr(s, y)))) || (isJr(s, id) ? null : ps[0]);
            if (v && (!pickF || psPen(id, v) + jrPsPen(id, v) < psPen(pickF[0], pickF[1]) + jrPsPen(pickF[0], pickF[1]))) pickF = [id, v];
          }
          if (!pickF) break;
          put(pickF[0], pickF[1]);
        }
        // PS tenu par deux agents : un titulaire d'abord (jamais deux juniors)
        for (const v of agentSlots.filter(x => isPS(s, x))) {
          const crew = (holders[v] || []).filter(x => x !== '?');
          if (free(v) <= 0 || crew.some(x => isGrade(s, x) || !isJr(s, x)) || !aW.some(id => grid[id][d] === 'W' && isJr(s, id))) continue;
          const t = best(aW.filter(id => grid[id][d] === 'W' && !isJr(s, id) && !(isF(s, id) && crew.some(x => isF(s, x)))), v);
          if (t) put(t, v);
        }
        // WURT3 / JE3 / SR3 : légère priorité aux titulaires (le moins ancien des titulaires libres, environ 2 fois sur 3 :
        // les juniors y passent encore de temps en temps), seulement si l'effectif du jour suffit à tout pourvoir
        const left = () => agentSlots.reduce((t, x) => t + Math.max(0, free(x)), 0) + DC.length;
        for (const v of agentSlots.filter(x => TIT3.test(x))) {
          if (free(v) <= 0 || rng() > (st.tit3 != null ? +st.tit3 : 0.67) || aW.filter(id => grid[id][d] === 'W').length < left()) continue;
          const t = aW.slice().reverse().find(id => grid[id][d] === 'W' && !isJr(s, id) && !(HEAVY.test(v) && HEAVY.test(prevCode(id) || '')));
          if (t) put(t, v);
        }
        for (const v of agentSlots) {
          while (free(v) > 0) {
            const crew = (holders[v] || []).filter(x => x !== '?');
            const okId = id => grid[id][d] === 'W' && (!isPS(s, v) || !isF(s, id) || !crew.some(x => isF(s, x)));
            const cands = aW.filter(okId);
            if (!cands.length) break;
            const sec = sector(v), peers = sec ? daySlots[d].filter(x => x !== v && sector(x) === sec) : [];
            const peerIds = peers.flatMap(x => (holders[x] || []).filter(y => y !== '?'));
            const lastOfSec = sec && peers.every(x => free(x) <= 0) && free(v) === 1 && peerIds.length > 0;
            const nF = psOfShift.reduce((t, x) => t + (holders[x] || []).filter(y => y !== '?' && isF(s, y)).length, 0);
            const needF = isPS(s, v) && nF < minFemOn(d);
            const pen = id => heavyPen(id, v) + acpPen(id, v) + jrPsPen(id, v) + psPen(id, v) + latePen(id, v)
              + (TIT3.test(v) && isJr(s, id) && cands.some(x => !isJr(s, x)) ? 0.5 : 0)
              + (isPS(s, v) && isJr(s, id) && crew.some(x => isJr(s, x)) ? 4 : 0)
              + (lastOfSec && isF(s, id) && peerIds.every(x => isF(s, x)) ? 3 : 0)
              + (sec && isJr(s, id) && !peerIds.some(x => !isJr(s, x)) && cands.some(x => !isJr(s, x)) ? 3 : 0)
              + (needF && !isF(s, id) && cands.some(x => isF(s, x)) ? 8 : 0);
            // PS entre deux agents : plus d'écart d'ancienneté imposé, c'est la rotation des PS qui décide
            let c = cands[0], bp = pen(c);
            for (const id of cands) { const p = pen(id); if (p < bp) { bp = p; c = id; } }
            put(c, v);
          }
        }
        // d) une DISPO et une DISPO2 (DISPO d'abord : s'il manque du monde, c'est la DISPO2 qui saute), les autres en repos.
        //    Les DISPO tournent entre tous les agents : celui qui en a eu le moins (cette semaine et les 4 précédentes)
        //    la prend, et celui qui restait libre reprend sa vacation à la place (même vacation, règles respectées).
        const dispoN = id => { let t = grid[id].filter(c => DISPO_CODES.includes(c)).length;
          for (let k = 1; k <= 4; k++) { const pw = s.weeks[addDays(W, -7 * k)]; if (pw && pw.cells[id]) t += pw.cells[id].filter(c => DISPO_CODES.includes(c)).length; } return t; };
        const canTake = (l, x) => {   // l (resté libre) peut-il reprendre la vacation de x ?
          const v = grid[x][d];
          if (!vacOf(s, v) || isPS(s, v) || isRestricted(s, v) || !canHold(s, l, v)) return false;
          if (s.locks[key(x, addDays(W, d))] || forcedOn(s, x, addDays(W, d))) return false;
          if (acpPen(l, v) >= 20) return false;
          const sec = sector(v);
          if (sec) {
            const peers = order.filter(y => y !== x && sector(grid[y][d] || '') === sec);
            if (isJr(s, l) && !isJr(s, x) && !peers.some(y => !isJr(s, y))) return false;   // un titulaire par secteur
            if (isF(s, l) && !isF(s, x) && peers.length && peers.every(y => isF(s, y))) return false;   // pas que des filles
          }
          return true;
        };
        for (const code of DC) {
          if (order.some(id => grid[id][d] === code)) continue;
          const l = aW.find(id => grid[id][d] === 'W'); if (!l) break;
          let x = null, bx = dispoN(l) - 1;
          for (const id of aW) { if (id === l || grid[id][d] === 'W') continue; const n = dispoN(id); if (n < bx && canTake(l, id)) { bx = n; x = id; } }
          if (x) { grid[l][d] = grid[x][d]; grid[x][d] = code; } else grid[l][d] = code;
        }
        aW.forEach(id => { if (grid[id][d] === 'W') grid[id][d] = 'R'; });
      }
      // 4. Équilibrage des repos : personne à 4 repos (ou plus) tant qu'un collègue n'en a que 2.
      //    Le plus chargé cède une de ses vacations au moins reposé, un jour où ce dernier est en repos (verrous, repos fixes,
      //    règles des PS — filles, juniors, gradés — respectés). Les plus anciens gardent leur 4e repos en dernier.
      {
        const restN = id => grid[id].filter(c => REST_CODES.has(c)).length;
        const sautG = (id, d, code) => {   // petit saut avec le planning en cours de génération
          const h = c => c ? hoursFor(s, id, W, c) : null;
          const prev = d > 0 ? h(grid[id][d - 1]) : hoursAt(s, id, addDays(W, -1));
          const next = d < 6 ? h(grid[id][d + 1]) : hoursAt(s, id, addDays(W, 7));
          return tooShort(s, prev, h(code)) || tooShort(s, h(code), next);
        };
        const free_ = (id, d) => grid[id][d] === 'R' && !s.locks[key(id, addDays(W, d))] && !(rf[id] || []).includes(d) && !wishOn(s, id, addDays(W, d));
        const movable = (id, d) => { const c = grid[id][d]; return (vacOf(s, c) || DC.includes(c)) && !s.locks[key(id, addDays(W, d))] && !forcedOn(s, id, addDays(W, d)); };
        const okSwap = (hi, lo, d) => {
          const c = grid[lo][d];
          if (!canHold(s, hi, c) || sautG(hi, d, c)) return false;
          if (isPS(s, c)) {
            const crew = order.filter(x => x !== lo && grid[x][d] === c);
            if (isF(s, hi) && crew.some(x => isF(s, x))) return false;
            if (isJr(s, hi) && crew.some(x => isJr(s, x))) return false;
            if (isF(s, lo) && !isF(s, hi)) {   // ne pas retirer la seule fille des PS du créneau
              const nF = order.filter(x => x !== lo && isPS(s, grid[x][d] || '') && isF(s, x)).length;
              if (nF < minFemOn(d)) return false;
            }
          }
          return true;
        };
        const pool = agents.filter(id => !grid[id].some(c => c === 'CA' || c === 'M' || c === 'AT'));
        for (let guard = 0; guard < 200; guard++) {
          const his = pool.filter(id => restN(id) >= 4).sort((x, y) => restN(y) - restN(x) || idx[y] - idx[x]);   // le moins ancien cède d'abord son 4e repos
          const los = pool.filter(id => restN(id) <= 2).sort((x, y) => restN(x) - restN(y) || idx[y] - idx[x]);
          if (!his.length || !los.length) break;
          let done = false;
          for (const lo of los) {
            for (const hi of his) {
              for (let d = 0; d < 7 && !done; d++) if (free_(hi, d) && movable(lo, d) && okSwap(hi, lo, d)) { grid[hi][d] = grid[lo][d]; grid[lo][d] = 'R'; done = true; }
              if (done) break;
            }
            if (done) break;
          }
          if (!done) break;
        }
        // dimanche fini tard alors que la semaine suivante (déjà publiée) reprend à l'aube : on échange avec un collègue
        for (const id of order) {
          const c = grid[id][6];
          if (!(vacOf(s, c) || DC.includes(c)) || !sautG(id, 6, c) || s.locks[key(id, addDays(W, 6))]) continue;
          const x = order.find(x => { const cx = grid[x][6];
            return x !== id && (vacOf(s, cx) || DC.includes(cx)) && !s.locks[key(x, addDays(W, 6))] && isGrade(s, x) === isGrade(s, id)
              && canHold(s, x, c) && canHold(s, id, cx) && !sautG(id, 6, cx) && !sautG(x, 6, c) && !isPS(s, c) && !isPS(s, cx); });
          if (x) { grid[id][6] = grid[x][6]; grid[x][6] = c; }   // sinon : signalé par le contrôle des règles
        }
      }
      Object.assign(cells, grid);
    }

    // 5. Équilibrage entre les deux créneaux : personne à 4 repos (ou plus) tant que quelqu'un n'en a que 2, même dans
    //    l'autre groupe. Celui qui a le plus de repos vient tenir, un de ses jours de repos, une vacation de celui qui
    //    n'en a que 2 (au besoin dans l'autre créneau). Repos minimum entre vacations, verrous, repos fixes et règles des
    //    PS respectés ; agents entre eux, gradés entre eux ; les plus anciens gardent leur 4e repos en dernier.
    {
      const fixed = st.fixed || {}, rf = st.restFixed || {};
      const all = Object.keys(cells);
      const ids = all.filter(id => !fixed[id] && !cells[id].some(c => c === 'CA' || c === 'M' || c === 'AT'));
      const restN = id => cells[id].filter(c => REST_CODES.has(c)).length;
      const rank = id => { const o = s.order[groupOf(id, s)] || []; return o.indexOf(id) / Math.max(1, o.length - 1); };
      const shOf = id => moved[id] || (groupOf(id, s) === morning ? 'M' : 'A');
      const hAt = (id, d) => d < 0 ? hoursAt(s, id, addDays(W, -1)) : d > 6 ? hoursAt(s, id, addDays(W, 7))
        : cells[id][d] ? hoursFor(s, id, W, cells[id][d]) : null;
      const saut = (id, d, code) => { const h = hoursFor(s, id, W, code); return tooShort(s, hAt(id, d - 1), h) || tooShort(s, h, hAt(id, d + 1)); };
      const free_ = (id, d) => cells[id][d] === 'R' && !s.locks[key(id, addDays(W, d))] && !(rf[id] || []).includes(d) && !wishOn(s, id, addDays(W, d));
      const movable = (id, d, cross) => { const c = cells[id][d];
        return (vacOf(s, c) || (!cross && DC.includes(c))) && !s.locks[key(id, addDays(W, d))] && !forcedOn(s, id, addDays(W, d)); };
      const okSwap = (hi, lo, d) => {
        const c = cells[lo][d];
        if (!canHold(s, hi, c) || saut(hi, d, c)) return false;
        if (isPS(s, c)) {
          const crew = all.filter(x => x !== lo && cells[x][d] === c);
          if (isF(s, hi) && crew.some(x => isF(s, x))) return false;
          if (isJr(s, hi) && crew.some(x => isJr(s, x))) return false;
          if (isGrade(s, hi) && crew.some(x => isGrade(s, x))) return false;
          if (isF(s, lo) && !isF(s, hi)) {   // ne pas retirer la seule fille des PS du créneau
            const sh = vacOf(s, c).shift;
            const nF = all.filter(x => x !== lo && isPS(s, cells[x][d] || '') && vacOf(s, cells[x][d]).shift === sh && isF(s, x)).length;
            if (nF < minFemOn(d)) return false;
          }
        }
        return true;
      };
      for (const gr of [false, true]) {
        const pool = ids.filter(id => isGrade(s, id) === gr);
        for (let guard = 0; guard < 400; guard++) {
          const his = pool.filter(id => restN(id) >= 4).sort((x, y) => restN(y) - restN(x) || rank(y) - rank(x));
          const los = pool.filter(id => restN(id) <= 2).sort((x, y) => restN(x) - restN(y) || rank(y) - rank(x));
          if (!his.length || !los.length) break;
          let done = false;
          for (const lo of los) {
            for (const hi of his) {
              const cross = shOf(hi) !== shOf(lo);
              for (let d = 0; d < 7 && !done; d++) {
                if (!free_(hi, d)) continue;
                if (movable(lo, d, cross) && okSwap(hi, lo, d)) { cells[hi][d] = cells[lo][d]; cells[lo][d] = 'R'; done = true; break; }
                // l'autre créneau ne peut pas tenir sa DISPO : un collègue de son créneau la reprend et cède sa vacation
                if (!cross || !DC.includes(cells[lo][d]) || !movable(lo, d, false)) continue;
                const x = pool.find(x => x !== lo && x !== hi && shOf(x) === shOf(lo) && movable(x, d, true) && okSwap(hi, x, d));
                if (x) { cells[hi][d] = cells[x][d]; cells[x][d] = cells[lo][d]; cells[lo][d] = 'R'; done = true; }
              }
              if (done) break;
            }
            if (done) break;
          }
          if (!done) break;
        }
      }
      // 6. Postes encore vides (effectif d'un créneau trop court, ex. beaucoup de maladies) : on rappelle, un de ses jours
      //    de repos, quelqu'un qui en a plus que le minimum — de l'un ou l'autre créneau, le plus reposé d'abord (les moins
      //    anciens avant les plus anciens). Repos minimum entre vacations, verrous, repos fixes, souhaits et règles des PS respectés.
      const drop = droppable(s);
      for (let d = 0; d < 7; d++) {
        const date = addDays(W, d), held = {};
        all.forEach(id => { const c = cells[id][d]; if (vacOf(s, c)) held[c] = (held[c] || 0) + 1; });
        const holes = prioritySorted(s, slotsOn(s, 'M', date).concat(slotsOn(s, 'A', date))).filter(v => !drop.includes(v));
        for (const v of holes) {
          while ((held[v] || 0) < capOf(s, v)) {
            const crew = all.filter(x => cells[x][d] === v);
            const ok = id => free_(id, d) && restN(id) > st.restDays && canHold(s, id, v) && !saut(id, d, v)
              && (!isPS(s, v) || !((isF(s, id) && crew.some(x => isF(s, x))) || (isJr(s, id) && crew.some(x => isJr(s, x))) || (isGrade(s, id) && crew.some(x => isGrade(s, x)))));
            const c = ids.filter(ok).sort((x, y) => restN(y) - restN(x) || rank(y) - rank(x))[0];
            if (!c) break;
            cells[c][d] = v; held[v] = (held[v] || 0) + 1;
          }
        }
        // puis DISPO (et ensuite DISPO2) manquantes : un agent du créneau qui a plus que son repos minimum
        for (const sh of ['M', 'A']) for (const code of DC) {
          if (all.some(id => cells[id][d] === code && shOf(id) === sh)) continue;
          const c = ids.filter(id => shOf(id) === sh && !isGrade(s, id) && free_(id, d) && restN(id) > st.restDays && !saut(id, d, code))
            .sort((x, y) => restN(y) - restN(x) || rank(y) - rank(x))[0];
          if (c) cells[c][d] = code;
        }
      }
      // 7. SBM / MV jamais deux jours d'affilée (SBM puis SBM, MV puis MV, SBM puis MV, MV puis SBM) quand c'est évitable :
      //    les passes précédentes (DISPO, équilibrage des repos, rappels) peuvent en recréer. L'agent échange alors sa vacation
      //    du jour avec un collègue qui tient une autre vacation du même créneau (hors PS, ACP, postes réservés), sans créer
      //    d'autre enchaînement ni de petit saut ; secteurs (un titulaire, pas que des filles), verrous et vacations imposées respectés.
      {
        const prevW = s.weeks[addDays(W, -7)], nextW = s.weeks[addDays(W, 7)];
        const at = (id, d) => (d < 0 ? (prevW && prevW.cells[id] ? prevW.cells[id][6] : null) : d > 6 ? (nextW && nextW.cells[id] ? nextW.cells[id][0] : null) : cells[id][d]);
        const hv = c => HEAVY.test(c || '');
        const glued = (id, d) => hv(at(id, d - 1)) || hv(at(id, d + 1));
        const secOf = v => { const m = /^(SBM|MV|WURT)\d/.exec(v || ''); return m ? m[1] + '|' + (vacOf(s, v) || {}).block : null; };
        const secOk = (d, v, out, inn) => {
          const sec = secOf(v); if (!sec) return true;
          const peers = all.filter(y => y !== out && secOf(cells[y][d]) === sec);
          if (isJr(s, inn) && !isJr(s, out) && !peers.some(y => !isJr(s, y))) return false;
          if (isF(s, inn) && !isF(s, out) && peers.length && peers.every(y => isF(s, y))) return false;
          return true;
        };
        const mov = (id, d) => !s.locks[key(id, addDays(W, d))] && !forcedOn(s, id, addDays(W, d));
        const nHv = id => cells[id].filter(hv).length;
        // plafond SBM / MV du haut du classement (4 semaines glissantes)
        const hCap = st.heavyCap != null && st.heavyCap !== '' ? +st.heavyCap : null, topN = Math.max(0, st.heavyTopN != null ? +st.heavyTopN : 10);
        const capOver = id => { if (hCap == null || (s.order[groupOf(id, s)] || []).filter(x => !isGrade(s, x)).indexOf(id) >= topN) return 0;
          let t = nHv(id); for (let k = 1; k <= 3; k++) { const pw = s.weeks[addDays(W, -7 * k)]; if (pw && pw.cells[id]) t += pw.cells[id].filter(hv).length; } return t >= hCap || !topTurn(s, id, W, topN, hCap) ? 1 : 0; };
        // v2.3.0 : SBM / MV en trop pour le haut du classement → échangés avec un collègue hors du haut du classement
        const allow = id => { if (hCap == null || topPos(s, id, topN) < 0) return 7;
          let prev = 0; for (let k = 1; k <= 3; k++) { const pw = s.weeks[addDays(W, -7 * k)]; if (pw && pw.cells[id]) prev += pw.cells[id].filter(hv).length; }
          return topTurn(s, id, W, topN, hCap) && prev < hCap ? 1 : 0; };
        const near = (id, d) => hv(at(id, d - 2)) || hv(at(id, d + 2));
        for (const id of all) {
          let extra = nHv(id) - allow(id);
          for (let d = 0; d < 7 && extra > 0; d++) {
            const c = cells[id][d], vc = vacOf(s, c);
            if (!hv(c) || !vc || !mov(id, d)) continue;
            let pick = null, ps = Infinity;
            for (const x of all) {
              if (x === id || !mov(x, d) || topPos(s, x, topN) >= 0 && nHv(x) >= allow(x)) continue;
              const cx = cells[x][d], vx = vacOf(s, cx);
              if (!vx || hv(cx) || isPS(s, cx) || /^ACP/.test(cx) || isRestricted(s, cx) || vx.block === 'U' || vx.block === 'H' || vx.shift !== vc.shift) continue;
              if (!canHold(s, x, c) || !canHold(s, id, cx)) continue;
              cells[id][d] = cx; cells[x][d] = c;
              const ok = !saut(x, d, c) && !saut(id, d, cx) && !glued(x, d);
              cells[id][d] = c; cells[x][d] = cx;
              if (!ok || !secOk(d, c, id, x) || !secOk(d, cx, x, id)) continue;
              const sc = nHv(x) * 2 + (1 - rank(x)) * 1.5 + (near(x, d) ? 2 : 0);
              if (sc < ps) { ps = sc; pick = x; }
            }
            if (pick) { cells[id][d] = cells[pick][d]; cells[pick][d] = c; extra--; }
          }
        }
        for (let pass = 0; pass < 2; pass++) for (const id of all) for (let d = 0; d < 7; d++) {
          const c = cells[id][d], vc = vacOf(s, c);
          if (!hv(c) || !vc || !glued(id, d) || !mov(id, d)) continue;
          let pick = null, ps = Infinity;
          for (const x of all) {
            if (x === id || !mov(x, d)) continue;
            const cx = cells[x][d], vx = vacOf(s, cx);
            if (!vx || hv(cx) || isPS(s, cx) || /^ACP/.test(cx) || isRestricted(s, cx) || vx.block === 'U' || vx.block === 'H' || vx.shift !== vc.shift) continue;
            if (!canHold(s, x, c) || !canHold(s, id, cx) || glued(x, d)) continue;
            cells[id][d] = cx; cells[x][d] = c;
            const ok = !saut(x, d, c) && !saut(id, d, cx);
            cells[id][d] = c; cells[x][d] = cx;
            if (!ok || !secOk(d, c, id, x) || !secOk(d, cx, x, id)) continue;
            const sc = nHv(x) * 2 + (1 - rank(x)) * 1.5 + capOver(x) * 10;   // de préférence un moins ancien qui en a peu fait, hors plafond du haut du classement
            if (sc < ps) { ps = sc; pick = x; }
          }
          if (pick) { cells[id][d] = cells[pick][d]; cells[pick][d] = c; }
        }
      }
      // 8. Une fille de service à chaque heure de la journée (de la première prise de service à la dernière fin, en général
      //    05h00 → 21h45) : en cas d'urgence, une femme peut palper une femme auteur d'infraction. Une fille en DISPO ne compte pas
      //    (elle n'est pas sur le terrain). Règle absolue : si une heure n'est pas couverte, une fille échange sa vacation (ou sa DISPO) avec un collègue du même créneau dont la vacation
      //    couvre ce trou ; verrous, vacations imposées, repos minimum, règles des PS et des secteurs respectés.
      if (st.femCover) {
        const toM = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
        const span = (id, d) => { const c = cells[id][d], h = c && isWork(c) ? hoursFor(s, id, W, c) : null; return h ? [toM(h.start), toM(h.end) < toM(h.start) ? toM(h.end) + 1440 : toM(h.end)] : null; };
        const secOf = v => { const m = /^(SBM|MV|WURT)\d/.exec(v || ''); return m ? m[1] + '|' + (vacOf(s, v) || {}).block : null; };
        const mov = (id, d) => !s.locks[key(id, addDays(W, d))] && !forcedOn(s, id, addDays(W, d));
        const holes = d => {   // minutes non couvertes par une fille, dans l'amplitude des vacations tenues ce jour-là
          const all_ = all.map(id => { const v = vacOf(s, cells[id][d]); return v && v.block !== 'U' && v.block !== 'H' ? span(id, d) : null; }).filter(Boolean);   // amplitude : vacations habituelles (pas les services d'urgence)
          if (!all_.length) return [];
          const lo = Math.min(...all_.map(x => x[0])), hi = Math.max(...all_.map(x => x[1]));
          const fs = all.filter(id => isF(s, id) && !DISPO_CODES.includes(cells[id][d])).map(id => span(id, d)).filter(Boolean).sort((a, b) => a[0] - b[0]);
          const out = []; let t = lo;
          for (const [a, b] of fs) { if (a > t) out.push([t, Math.min(a, hi)]); t = Math.max(t, b); if (t >= hi) break; }
          if (t < hi) out.push([t, hi]);
          return out.filter(([a, b]) => b > a);
        };
        const gapLen = d => holes(d).reduce((t, [a, b]) => t + b - a, 0);
        const hvAt = (id, d) => HEAVY.test((d < 0 ? (s.weeks[addDays(W, -7)] && (s.weeks[addDays(W, -7)].cells[id] || [])[6]) : d > 6 ? null : cells[id][d]) || '');
        const glue = (id, d, c) => HEAVY.test(c || '') && (hvAt(id, d - 1) || hvAt(id, d + 1));   // pas de SBM / MV collés
        const psOk = (inn, out, d, v) => {
          if (!isPS(s, v)) return true;
          const crew = all.filter(y => y !== out && cells[y][d] === v);
          return !((isF(s, inn) && crew.some(y => isF(s, y))) || (isJr(s, inn) && crew.some(y => isJr(s, y))) || (isGrade(s, inn) && crew.some(y => isGrade(s, y))));
        };
        const secOk = (inn, out, d, v) => {
          const sec = secOf(v); if (!sec) return true;
          const peers = all.filter(y => y !== out && secOf(cells[y][d]) === sec);
          return !(isJr(s, inn) && !isJr(s, out) && !peers.some(y => !isJr(s, y)));
        };
        for (let d = 0; d < 7; d++) {
          for (let guard = 0; guard < 6 && gapLen(d) > 0; guard++) {
            const g0 = gapLen(d); let best = null, bg = g0;
            for (const f of all) {
              const cf = cells[f][d]; if (!isF(s, f) || !mov(f, d) || !(vacOf(s, cf) || DC.includes(cf))) continue;
              const shF = vacOf(s, cf) ? vacOf(s, cf).shift : null;
              for (const x of all) {
                const cx = cells[x][d], vx = vacOf(s, cx);
                if (x === f || isF(s, x) || !vx || !mov(x, d) || isRestricted(s, cx) || vx.block === 'U' || vx.block === 'H') continue;
                if (shF ? vx.shift !== shF : shOf(f) !== vx.shift || shOf(x) !== vx.shift) continue;
                if (!canHold(s, f, cx) || !canHold(s, x, cf)) continue;
                if (!psOk(f, x, d, cx) || !psOk(x, f, d, cf) || !secOk(f, x, d, cx) || !secOk(x, f, d, cf)) continue;
                if (glue(f, d, cx) || glue(x, d, cf)) continue;
                cells[f][d] = cx; cells[x][d] = cf;
                const ok = !saut(f, d, cx) && !saut(x, d, cf), g = ok ? gapLen(d) : Infinity;
                cells[f][d] = cf; cells[x][d] = cx;
                if (g < bg) { bg = g; best = [f, x]; }
              }
            }
            // sinon : une fille au repos qui a plus que son repos minimum vient tenir la vacation d'un collègue, qui passe au repos
            if (!best) for (const f of ids) {
              if (!isF(s, f) || !free_(f, d) || restN(f) <= st.restDays) continue;
              for (const x of all) {
                const cx = cells[x][d], vx = vacOf(s, cx);
                if (isF(s, x) || !vx || !mov(x, d) || isRestricted(s, cx) || vx.block === 'U' || vx.block === 'H' || vx.shift !== shOf(f) || fixed[x]) continue;
                if (!canHold(s, f, cx) || !psOk(f, x, d, cx) || !secOk(f, x, d, cx) || glue(f, d, cx) || saut(f, d, cx)) continue;
                cells[f][d] = cx; cells[x][d] = 'R';
                const g = gapLen(d);
                cells[f][d] = 'R'; cells[x][d] = cx;
                if (g < bg) { bg = g; best = [f, x, true]; }
              }
            }
            if (!best) break;
            const [f, x, recall] = best;
            if (recall) { cells[f][d] = cells[x][d]; cells[x][d] = 'R'; }
            else { const cf = cells[f][d]; cells[f][d] = cells[x][d]; cells[x][d] = cf; }
          }
        }
      }
    }

    // Les modifications manuelles non verrouillées de la semaine sont écrasées
    for (let d = 0; d < 7; d++) {
      const date = addDays(W, d);
      Object.keys(cells).forEach(id => { const k = key(id, date); if (!s.locks[k]) delete s.edits[k]; });
    }
    const regen = !!s.weeks[W];
    s.weeks[W] = { generatedAt: new Date().toISOString(), by, morning, cells, moved };
    if (DC.length < DISPO_CODES.length) s.weeks[W].dispo2 = false;
    applySwaps(s, W);   // les échanges validés sont conservés à chaque génération
    (s.urgents || []).forEach(u => staffUrgent(s, u, null, W));   // services d'urgence / CHPG
    log(s, by, regen ? 'Régénération' : 'Génération', `Semaine du ${W} (matin : groupe ${morning})`);
    return s.weeks[W];
  }

  // ---------- Lecture ----------
  function whoHas(wk, code, d) {
    for (const id in wk.cells) if (wk.cells[id][d] === code) return id;
    return null;
  }

  function whoAll(wk, code, d) {
    const out = [];
    for (const id in wk.cells) if (wk.cells[id][d] === code) out.push(id);
    return out;
  }

  // Contrôle des règles d'un jour : renvoie la liste des anomalies
  function checkDay(s, W, d) {
    const wk = s.weeks[W]; if (!wk) return [];
    const out = [], by = {};
    for (const id in wk.cells) {
      const c = wk.cells[id][d];
      if (vacOf(s, c)) { (by[c] = by[c] || []).push(id); if (!canHold(s, id, c)) out.push(`${id} ne peut pas tenir ${c}`); }
    }
    const date = addDays(W, d);
    for (const id in wk.cells) if (sautBefore(s, id, date)) out.push(sautMsg(s, id, date));
    for (const v in by) {
      const crew = by[v];
      if (crew.length > capOf(s, v)) out.push(`${v} : ${crew.length} personnes pour ${capOf(s, v)} place(s)`);
      if (isPS(s, v) && crew.filter(id => isGrade(s, id)).length > 1) out.push(`${v} : deux gradés (${crew.join(' + ')})`);
      if (isPS(s, v) && crew.filter(id => isF(s, id)).length > 1) out.push(`${v} : deux filles (${crew.join(' + ')})`);
      if (isPS(s, v) && crew.filter(id => isJr(s, id)).length > 1) out.push(`${v} : deux juniors (${crew.join(' + ')})`);
    }
    return out;
  }

  // Heures sans femme de service un jour donné (dans l'amplitude des vacations tenues, en général 05h00 → 21h45) :
  // [{ from: '13:00', to: '14:15' }, …] — vide si une fille est de service à chaque heure (une fille en DISPO ne compte pas)
  function femGaps(s, W, d) {
    const wk = s.weeks[W]; if (!wk) return [];
    const toM = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
    const hm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const span = (id, c) => { const h = c && isWork(c) ? hoursFor(s, id, W, c) : null; if (!h) return null; const a = toM(h.start); let b = toM(h.end); if (b < a) b += 1440; return [a, b]; };
    const ids = Object.keys(wk.cells);
    const all = ids.map(id => { const v = vacOf(s, wk.cells[id][d]); return v && v.block !== 'U' && v.block !== 'H' ? span(id, wk.cells[id][d]) : null; }).filter(Boolean);   // amplitude : vacations habituelles
    if (!all.length) return [];
    const lo = Math.min(...all.map(x => x[0])), hi = Math.max(...all.map(x => x[1]));
    const fs = ids.filter(id => isF(s, id) && !DISPO_CODES.includes(wk.cells[id][d])).map(id => span(id, wk.cells[id][d])).filter(Boolean).sort((a, b) => a[0] - b[0]);
    const out = []; let t = lo;
    for (const [a, b] of fs) { if (a > t) out.push([t, Math.min(a, hi)]); t = Math.max(t, b); if (t >= hi) break; }
    if (t < hi) out.push([t, hi]);
    return out.filter(([a, b]) => b > a).map(([a, b]) => ({ from: hm(a), to: hm(b) }));
  }

  // DISPO attendues par créneau et par jour : 2 (DISPO + DISPO2), 1 si la semaine est un service réel importé ou générée sans DISPO2
  const dispoNeed = wk => (!wk || wk.imported || wk.dispo2 === false ? 1 : DISPO_CODES.length);

  function coverage(s, W) {
    const wk = s.weeks[W];
    const out = [];
    const morning = morningGroup(s, W);
    for (let d = 0; d < 7; d++) {
      const date = addDays(W, d);
      const slots = slotsOn(s, 'M', date).concat(slotsOn(s, 'A', date));
      const r = { total: 0, filled: 0, unfilled: [], dropped: [], dispo: { M: 0, A: 0 } };
      const held = {};
      if (wk) {
        for (const id in wk.cells) {
          const c = wk.cells[id][d];
          if (vacOf(s, c)) { const k = (VACS[c] && VACS[c].of) || c; held[k] = (held[k] || 0) + 1; }   // JE1WE tient le poste JE1
          if (DISPO_CODES.includes(c)) r.dispo[shiftFor(s, id, W)]++;
        }
      }
      const drop = droppable(s);
      slots.forEach(v => {
        const cap = capOf(s, v), h = Math.min(cap, held[v] || 0);
        // SR3 / JE3 non tenues = retirées (service chargé), pas un trou
        if (!h && drop.includes(v)) { r.dropped.push(v); return; }
        r.total += cap; r.filled += h;
        for (let i = h; i < cap; i++) r.unfilled.push(v);
      });
      (s.urgents || []).filter(u => u.from <= date && date <= uEnd(u)).forEach(u => {
        const h = Math.min(u.n, held[u.code] || 0);
        r.total += u.n; r.filled += h;
        for (let i = h; i < u.n; i++) r.unfilled.push(u.code);
      });
      out.push(r);
    }
    return out;
  }

  function hoursFor(s, id, W, code) {
    const f = (s.settings.fixed || {})[id];
    if (f && code === (f.code || 'CS')) return { start: f.start, end: f.end };
    if (code === 'HB') return f && f.hb ? f.hb : { start: '09:00', end: '17:00' };   // horaire de bureau
    const v = vacOf(s, code);
    if (v) return { start: v.start, end: v.end };
    if (DISPO_CODES.includes(code)) return SHIFT_HOURS[shiftFor(s, id, W)];
    return null;
  }

  // ---------- Repos minimum entre deux vacations (réglable, 9 h par défaut) — le « petit saut » 21h45 → 5h00 est interdit ----------
  const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const minRest = s => 60 * (s && s.settings && s.settings.minRestH != null ? +s.settings.minRestH : 9);
  // repos (en minutes) entre une vacation et celle du lendemain ; null si l'une des deux n'est pas une vacation horaire
  const gapMin = (h1, h2) => {
    if (!h1 || !h2) return null;
    let end = toMin(h1.end); if (end < toMin(h1.start)) end += 1440;   // fin après minuit
    return 1440 - end + toMin(h2.start);
  };
  const tooShort = (s, h1, h2) => { const g = gapMin(h1, h2); return g != null && g < minRest(s); };
  const cellAt = (s, id, date) => { const W = mondayOf(date), wk = s.weeks[W]; return wk && wk.cells[id] ? wk.cells[id][dayIdx(W, date)] : null; };
  const hoursAt = (s, id, date, code) => { const c = code !== undefined ? code : cellAt(s, id, date); return c ? hoursFor(s, id, mondayOf(date), c) : null; };
  // petit saut entre la veille et ce jour (code : vacation envisagée ce jour-là, sinon celle du planning)
  const sautBefore = (s, id, date, code) => tooShort(s, hoursAt(s, id, addDays(date, -1)), hoursAt(s, id, date, code));
  const sautAfter = (s, id, date, code) => tooShort(s, hoursAt(s, id, date, code), hoursAt(s, id, addDays(date, 1)));
  const sautWith = (s, id, date, code) => sautBefore(s, id, date, code) || sautAfter(s, id, date, code);
  const sautMsg = (s, id, date) => {
    const a = hoursAt(s, id, addDays(date, -1)), b = hoursAt(s, id, date), g = gapMin(a, b);
    return `${id} : petit saut, ${Math.floor(g / 60)}h${String(g % 60).padStart(2, '0')} de repos seulement (fin ${a.end.replace(':', 'h')} le ${DAYS[(parse(addDays(date, -1)).getUTCDay() + 6) % 7]}, reprise ${b.start.replace(':', 'h')} le ${DAYS[(parse(date).getUTCDay() + 6) % 7]} ; minimum ${minRest(s) / 60} h)`;
  };
  // échange : renvoie le motif d'interdiction (petit saut) ou null
  function swapSaut(s, a, b, date) {
    const ca = cellAt(s, a, date), cb = cellAt(s, b, date);
    if (ca == null || cb == null) return null;
    for (const [id, code] of [[a, cb], [b, ca]]) if (sautWith(s, id, date, code)) return `${id} ferait un petit saut (moins de ${minRest(s) / 60} h de repos entre deux vacations)`;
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
      const crew = whoAll(wk, code, d).filter(x => x !== id);
      const other = crew.length < capOf(s, code) ? null
        : (crew.find(x => isGrade(s, x) === isGrade(s, id) && !s.locks[key(x, date)]) || crew.find(x => !s.locks[key(x, date)]) || crew[0]);
      if (other) {
        if (s.locks[key(other, date)]) return { ok: false, msg: `${code} est verrouillé pour ${other} ce jour-là` };
        const repl = old && (vacOf(s, old) || DISPO_CODES.includes(old)) ? old : 'DISPO';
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
    const warnings = checkDay(s, W, d);
    changes.forEach(([a]) => { if (sautAfter(s, a, date)) warnings.push(sautMsg(s, a, addDays(date, 1))); });
    return { ok: true, changes, warnings };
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

  // ---------- Services d'urgence (missions express) et CHPG ----------
  // fin d'un service (CHPG ouvert : jusqu'à ce qu'un gradé le termine)
  const uEnd = u => u.to || '9999-12-31';
  // affecte les fonctionnaires en repos ce jour-là (ceux qui ont le plus de repos dans la semaine d'abord)
  // u.nA / u.nG : nombre d'agents / de gradés voulus (sinon u.n, tout le monde confondu)
  function staffUrgent(s, u, by, onlyW) {
    const short = [], fixed = s.settings.fixed || {}, end = uEnd(u);
    const parts = u.nA != null ? [['agent', id => !isGrade(s, id), +u.nA || 0], ['gradé', id => isGrade(s, id), +u.nG || 0]] : [['', () => true, u.n]];
    const weeks = onlyW ? [onlyW] : Object.keys(s.weeks).sort();
    weeks.forEach(W => {
      const wk = s.weeks[W]; if (!wk) return;
      for (let d = 0; d < 7; d++) {
        const date = addDays(W, d); if (date < u.from || date > end) continue;
        const rests = id => wk.cells[id].filter(c => REST_CODES.has(c)).length;
        const works = id => wk.cells[id].filter(c => isWork(c)).length;
        parts.forEach(([lbl, pred, n]) => {
          let need = n - Object.keys(wk.cells).filter(id => wk.cells[id][d] === u.code && pred(id)).length;
          if (need <= 0) return;
          const cands = Object.keys(wk.cells).filter(id => pred(id) && wk.cells[id][d] === 'R' && !s.locks[key(id, date)] && !fixed[id] && !sautWith(s, id, date, u.code)
            && (u.shift !== 'M' && u.shift !== 'A' || shiftFor(s, id, W) === u.shift))
            .sort((a, b) => rests(b) - rests(a) || works(a) - works(b));
          for (const id of cands) {
            if (need <= 0) break;
            wk.cells[id][d] = u.code; need--;
            if (by) { s.edits[key(id, date)] = { by, at: new Date().toISOString(), from: 'R', to: u.code }; }
          }
          if (need > 0) short.push(`${date} : il manque ${need}${lbl ? ' ' + lbl + (need > 1 ? 's' : '') : ''}`);
        });
      }
    });
    return short;
  }
  // termine un service ouvert (ou avance sa fin) : les jours suivants repassent en repos
  function endUrgent(s, i, end, by) {
    const u = (s.urgents || [])[i]; if (!u) return;
    u.to = end < u.from ? u.from : end;
    Object.keys(s.weeks).forEach(W => { const wk = s.weeks[W];
      Object.keys(wk.cells).forEach(id => wk.cells[id].forEach((c, d) => { const date = addDays(W, d);
        if (c === u.code && date > u.to && !(s.urgents || []).some(x => x !== u && x.code === u.code && x.from <= date && date <= uEnd(x)) && !s.locks[key(id, date)]) wk.cells[id][d] = 'R'; })); });
    log(s, by, 'Service d\'urgence', `${u.name || u.code} : fin le ${u.to}`);
  }
  function addUrgent(s, u, by) {
    s.urgents = s.urgents || [];
    s.urgents.push(u);
    log(s, by, 'Service d\'urgence', `${u.name || u.code} ${u.start}–${u.end}, ${u.nA != null ? `${u.nA} agent(s) + ${u.nG || 0} gradé(s)` : u.n + ' fonctionnaire(s)'}, ${u.to === u.from ? 'le ' + u.from : 'du ' + u.from + (u.to ? ' au ' + u.to : ' (jusqu\'à nouvel ordre)')}`);
    return staffUrgent(s, u, by);
  }
  function delUrgent(s, i, by) {
    const u = (s.urgents || [])[i]; if (!u) return;
    s.urgents.splice(i, 1);
    if (!(s.urgents || []).some(x => x.code === u.code)) Object.keys(s.weeks).forEach(W => {
      const wk = s.weeks[W];
      Object.keys(wk.cells).forEach(id => wk.cells[id].forEach((c, d) => { if (c === u.code && !s.locks[key(id, addDays(W, d))]) wk.cells[id][d] = 'R'; }));
    });
    log(s, by, 'Service d\'urgence', `${u.name || u.code} du ${u.from} supprimé`);
  }

  // ---------- Maladies ----------
  const sickOn = (s, id, date) => (s.sick || []).some(x => x.id === id && x.from <= date && (!x.to || date <= x.to));
  // code de l'arrêt : M (maladie) ou AT (accident du travail)
  const sickCode = (s, id, date) => { const x = (s.sick || []).find(x => x.id === id && x.from <= date && (!x.to || date <= x.to)); return x ? (x.code || 'M') : null; };
  const SICK = ['M', 'AT', 'CA'];   // absences saisies sur une période : maladie, accident du travail, congés annuels
  const absLabel = c => (c === 'AT' ? 'Accident du travail' : c === 'CA' ? 'Congés annuels' : 'Maladie');
  // passe en M les jours concernés des semaines déjà générées (les verrous sont respectés)
  function applySick(s, x, by) {
    const freed = [];
    Object.keys(s.weeks).forEach(W => {
      const row = s.weeks[W].cells[x.id]; if (!row) return;
      for (let d = 0; d < 7; d++) {
        const date = addDays(W, d);
        const code = x.code || 'M';
        if (date < x.from || (x.to && date > x.to) || s.locks[key(x.id, date)] || row[d] === code) continue;
        const old = row[d]; setCell(s, W, x.id, d, code, by);
        if (vacOf(s, old)) freed.push(`${old} du ${date}`);
      }
    });
    return freed;
  }
  function addSick(s, x, by) {
    s.sick.push(x);
    log(s, by, absLabel(x.code), `${x.id} du ${x.from} ${x.to ? 'au ' + x.to : '(fin indéterminée)'}`);
    return applySick(s, x, by);
  }
  // fin de maladie : les jours en M après la fin repassent en repos (à réaffecter si besoin)
  function endSick(s, i, end, by) {
    const x = s.sick[i]; if (!x) return;
    x.to = end < x.from ? x.from : end;
    Object.keys(s.weeks).forEach(W => {
      const row = s.weeks[W].cells[x.id]; if (!row) return;
      for (let d = 0; d < 7; d++) { const date = addDays(W, d); if (date > x.to && row[d] === (x.code || 'M') && !sickOn(s, x.id, date) && !s.locks[key(x.id, date)]) setCell(s, W, x.id, d, 'R', by); }
    });
    log(s, by, absLabel(x.code), `${x.id} : fin le ${x.to}`);
  }
  function delSick(s, i, by) {
    const x = s.sick[i]; if (!x) return;
    s.sick.splice(i, 1);
    Object.keys(s.weeks).forEach(W => {
      const row = s.weeks[W].cells[x.id]; if (!row) return;
      for (let d = 0; d < 7; d++) { const date = addDays(W, d); if (row[d] === (x.code || 'M') && date >= x.from && (!x.to || date <= x.to) && !sickOn(s, x.id, date) && !s.locks[key(x.id, date)]) setCell(s, W, x.id, d, 'R', by); }
    });
    log(s, by, absLabel(x.code), `${x.id} : période du ${x.from} supprimée`);
  }

  // jours à coller aux congés : samedi + dimanche avant la semaine du début, lundi + mardi après la semaine de fin
  function bridgeDays(s, id) {
    const out = [];
    (s.sick || []).filter(x => x.id === id && x.code === 'CA' && x.to).forEach(x => {
      const m0 = mondayOf(x.from), m1 = addDays(mondayOf(x.to), 7);
      [addDays(m0, -2), addDays(m0, -1), m1, addDays(m1, 1)].forEach(d => { if ((d < x.from || d > x.to) && !sickOn(s, id, d) && !out.includes(d)) out.push(d); });
    });
    return out;
  }
  // semaines déjà générées : un repos (R) sur un de ces jours devient RC s'il reste du crédit (sans toucher aux postes)
  function applyBridge(s, id, by) {
    const done = [];
    bridgeDays(s, id).forEach(date => {
      const W = mondayOf(date), wk = s.weeks[W]; if (!wk || !wk.cells[id] || s.locks[key(id, date)]) return;
      const d = dayIdx(W, date);
      if (wk.cells[id][d] === 'R' && balance(s, id, date.slice(0, 4)).rc > 0) { setCell(s, W, id, d, 'RC', by); done.push(date); }
    });
    return done;
  }

  // ---------- Demandes des agents ----------
  const dayIdx = (W, date) => Math.round((parse(date) - parse(W)) / 864e5);
  function reqDates(r) { const out = []; for (let d = r.from; d <= r.to && out.length < 62; d = addDays(d, 1)) out.push(d); return out; }
  // échange "en lieu et place" : chacun prend la position de l'autre ce jour-là
  function swapDay(s, a, b, date, by) {
    const W = mondayOf(date), wk = s.weeks[W];
    if (!wk || !wk.cells[a] || !wk.cells[b]) return null;
    const d = dayIdx(W, date), ca = wk.cells[a][d], cb = wk.cells[b][d];
    wk.cells[a][d] = cb; wk.cells[b][d] = ca;
    if (by) {
      const at = new Date().toISOString();
      s.edits[key(a, date)] = { by, at, from: ca, to: cb }; s.edits[key(b, date)] = { by, at, from: cb, to: ca };
      log(s, by, 'Échange', `${a} ${date} : ${ca} → ${cb} · ${b} : ${cb} → ${ca}`);
    }
    return checkDay(s, W, d);
  }
  function applySwaps(s, W) {
    (s.requests || []).filter(r => r.type === 'ECH' && r.status === 'ok')
      .forEach(r => reqDates(r).forEach(date => { if (mondayOf(date) === W) swapDay(s, r.by, r.with, date, null); }));
  }
  function addRequest(s, r) {
    s.requests.push(r);
    if (s.requests.length > 400) s.requests.splice(0, s.requests.length - 400);
    log(s, r.by, 'Demande agent', `${r.type === 'RC' ? 'RC spécial' : 'Échange avec ' + r.with} du ${r.from} au ${r.to}${r.motif ? ' (' + r.motif + ')' : ''}`);
  }
  function decideRequest(s, rid, ok, by, note) {
    const r = (s.requests || []).find(x => x.id === rid);
    if (!r || r.status !== 'wait') return { ok: false, msg: 'Demande déjà traitée ou retirée' };
    if (ok && r.type === 'ECH') for (const date of reqDates(r)) { const why = swapSaut(s, r.by, r.with, date); if (why) return { ok: false, msg: `Échange impossible le ${date} : ${why}. Refuse la demande.` }; }
    r.status = ok ? 'ok' : 'no'; r.dec = { by, at: new Date().toISOString(), note: note || '' };
    const warnings = [];
    if (ok) reqDates(r).forEach(date => {
      const W = mondayOf(date);
      if (r.type === 'RC') {
        setLock(s, r.by, date, 'RC', `Demande ${r.by}${r.motif ? ' : ' + r.motif : ''}`, by);
        if (s.weeks[W] && s.weeks[W].cells[r.by]) {
          const old = s.weeks[W].cells[r.by][dayIdx(W, date)];
          setCell(s, W, r.by, dayIdx(W, date), 'RC', by);
          if (vacOf(s, old)) warnings.push(`${old} du ${date} à pourvoir`);
        }
      } else {
        const w = swapDay(s, r.by, r.with, date, by);
        if (w) warnings.push(...w.map(m => `${date} : ${m}`));
      }
    });
    log(s, by, ok ? 'Demande validée' : 'Demande refusée', `${r.by} : ${r.type === 'RC' ? 'RC spécial' : 'échange avec ' + r.with} du ${r.from} au ${r.to}${note ? ' — ' + note : ''}`);
    return { ok: true, warnings };
  }

  // ---------- Changement d'indicatif ----------
  // a devient b ; si b existe déjà, les deux sont échangés (planning, verrous, maladies, demandes, droits…)
  function swapIds(s, a, b, by) {
    if (!a || !b || a === b) return { ok: false, msg: 'Indicatifs identiques' };
    const valid = new Set(allAgents(s));
    if (!valid.has(a)) return { ok: false, msg: 'Indicatif inconnu' };
    if (!ID_RE.test(b)) return { ok: false, msg: 'Nouvel indicatif invalide : lettres et chiffres uniquement' };
    const m = x => (x === a ? b : x === b ? a : x);
    const rk = obj => { const o = {}; Object.keys(obj || {}).forEach(k => { const i = k.indexOf('|'); o[i < 0 ? m(k) : m(k.slice(0, i)) + k.slice(i)] = obj[k]; }); return o; };
    GROUPS.forEach(g => { s.order[g] = (s.order[g] || []).map(m); });
    s.info = rk(s.info); s.locks = rk(s.locks); s.edits = rk(s.edits);
    Object.values(s.weeks).forEach(wk => { wk.cells = rk(wk.cells); if (wk.moved) wk.moved = rk(wk.moved); });
    (s.sick || []).forEach(x => { x.id = m(x.id); });
    (s.forces || []).forEach(x => { x.id = m(x.id); });
    (s.wishes || []).forEach(x => { x.who = m(x.who); });
    (s.requests || []).forEach(r => { r.by = m(r.by); if (r.with) r.with = m(r.with); });
    if (s.settings.shiftLock) s.settings.shiftLock = rk(s.settings.shiftLock);
    if (s.settings.fixed) s.settings.fixed = rk(s.settings.fixed);
    if (s.settings.restFixed) s.settings.restFixed = rk(s.settings.restFixed);
    if (s.settings.trusted) s.settings.trusted = s.settings.trusted.map(m);
    s.balances = rk(s.balances); if (s.archUsed) s.archUsed = rk(s.archUsed);
    (s.users || []).forEach(u => { const n = normId(u.login); if (n === a || n === b) { const t = m(n); if (u.name === u.login) u.name = t; u.login = t; } });
    s.renames = (s.renames || []).concat([{ a, b, at: new Date().toISOString(), by }]).slice(-200);
    log(s, by, 'Indicatif', valid.has(b) ? `${a} ⇄ ${b}` : `${a} → ${b}`);
    return { ok: true };
  }

  // ---------- Compléter une semaine sans la régénérer ----------
  // bouche les postes non pourvus : DISPO puis DISPO2 du créneau, puis rappel d'un fonctionnaire en repos
  // (s'il garde son repos minimum) ; verrous, horaires fixes et règles des PS respectés
  function fillGaps(s, W, by) {
    const wk = s.weeks[W]; if (!wk) return { filled: [], left: [] };
    (s.urgents || []).forEach(u => staffUrgent(s, u, by, W));
    const filled = [], left = [], fixed = s.settings.fixed || {}, at = new Date().toISOString();
    const urgCodes = new Set((s.urgents || []).map(u => u.code));
    const rank = c => (c === 'DISPO' ? 0 : c === 'DISPO2' ? 1 : 2);
    for (let d = 0; d < 7; d++) {
      const date = addDays(W, d);
      const holes = coverage(s, W)[d].unfilled.filter(v => !urgCodes.has(v));
      for (const v of holes) {
        const vac = vacOf(s, v), crew = whoAll(wk, v, d);
        if (crew.length >= capOf(s, v)) continue;
        const rests = id => wk.cells[id].filter(c => REST_CODES.has(c)).length;
        const cands = Object.keys(wk.cells).filter(id => {
          const c = wk.cells[id][d];
          if (!['DISPO2', 'DISPO', 'R'].includes(c) || s.locks[key(id, date)] || fixed[id]) return false;
          if (vac.shift !== 'U' && !vac.ps && shiftFor(s, id, W) !== vac.shift) return false;   // PS ajoutée (ex. PS15) : les deux groupes
          if (!canHold(s, id, v)) return false;
          if (isPS(s, v) && ((isGrade(s, id) && crew.some(x => isGrade(s, x))) || (isF(s, id) && crew.some(x => isF(s, x))))) return false;
          if (c === 'R' && rests(id) <= s.settings.restDays) return false;
          if (sautWith(s, id, date, v)) return false;
          return true;
        }).sort((a, b) => rank(wk.cells[a][d]) - rank(wk.cells[b][d]) || rests(b) - rests(a));
        const id = cands[0];
        if (!id) { left.push(`${DAYS[d]} ${v}`); continue; }
        const old = wk.cells[id][d];
        wk.cells[id][d] = v;
        s.edits[key(id, date)] = { by, at, from: old, to: v };
        log(s, by, 'Compléter', `${id} ${date} : ${old} → ${v}`);
        filled.push(`${DAYS[d]} ${v} → ${id}`);
      }
    }
    return { filled, left };
  }

  // ---------- Compteurs CA / RC ----------
  // jours posés dans l'année (planning publié, sinon demandes verrouillées des semaines pas encore générées)
  function usedDays(s, id, year) {
    const out = { CA: 0, RC: 0 }, seen = new Set(), ab = s.archBefore || '';
    // jours archivés (plus de 6 mois) : leurs CA / RC ont été comptés au moment de l'archivage
    const au = ((s.archUsed || {})[id] || {})[year]; if (au) { out.CA += au.CA || 0; out.RC += au.RC || 0; }
    Object.keys(s.weeks).forEach(W => {
      const row = s.weeks[W].cells[id]; if (!row) return;
      for (let d = 0; d < 7; d++) { const date = addDays(W, d); if (date.slice(0, 4) !== String(year) || date < ab) continue; seen.add(date); if (out[row[d]] != null) out[row[d]]++; }
    });
    Object.keys(s.locks).forEach(k => { const i = k.indexOf('|'), lid = k.slice(0, i), date = k.slice(i + 1), c = s.locks[k].code;
      if (lid === id && date >= ab && date.slice(0, 4) === String(year) && !seen.has(date) && out[c] != null) { out[c]++; seen.add(date); } });
    // congés saisis (menu Congés) sur des semaines pas encore générées
    (s.sick || []).filter(x => x.id === id && x.code === 'CA' && x.to).forEach(x => {
      for (let d = x.from > ab ? x.from : ab || x.from; d <= x.to; d = addDays(d, 1)) if (d.slice(0, 4) === String(year) && !seen.has(d)) { out.CA++; seen.add(d); }
    });
    return out;
  }
  // ----- Archivage : les semaines de plus de 6 mois sortent du fichier partagé (elles restent consultables dans les archives) -----
  const ARCH_KEEP = 26;   // semaines gardées avant la semaine en cours (page Équité : 26 semaines au plus)
  const archCutoff = today => addDays(mondayOf(today || todayISO()), -7 * ARCH_KEEP);
  // ce qui part aux archives, rangé par année (année du lundi de la semaine)
  function archiveSlice(s, cutoff) {
    const out = {};
    const yr = W => (out[W.slice(0, 4)] = out[W.slice(0, 4)] || { weeks: {}, locks: {}, edits: {} });
    Object.keys(s.weeks).filter(W => W < cutoff).forEach(W => { yr(W).weeks[W] = s.weeks[W]; });
    ['locks', 'edits'].forEach(k => Object.keys(s[k] || {}).forEach(key => { const d = key.slice(key.indexOf('|') + 1); if (d < cutoff) yr(mondayOf(d))[k][key] = s[k][key]; }));
    return out;
  }
  // retire du planning ce qui a été archivé, en gardant les compteurs CA / RC de l'année
  function archiveApply(s, cutoff) {
    if (!(cutoff > (s.archBefore || ''))) return 0;
    s.archUsed = s.archUsed || {};
    const years = new Set(); for (let d = (s.archBefore || Object.keys(s.weeks).sort()[0] || cutoff); d < cutoff; d = addDays(d, 1)) years.add(d.slice(0, 4));
    const ids = new Set(allAgents(s)); Object.values(s.weeks).forEach(wk => Object.keys(wk.cells).forEach(id => ids.add(id)));
    // compteurs de la partie archivée = compteurs avant moins compteurs après
    const before = {}; ids.forEach(id => years.forEach(y => { before[id + '|' + y] = usedDays(s, id, y); }));
    const n = Object.keys(s.weeks).filter(W => W < cutoff).length;
    Object.keys(s.weeks).forEach(W => { if (W < cutoff) delete s.weeks[W]; });
    ['locks', 'edits'].forEach(k => Object.keys(s[k] || {}).forEach(key => { if (key.slice(key.indexOf('|') + 1) < cutoff) delete s[k][key]; }));
    s.wishes = (s.wishes || []).filter(x => x.date >= cutoff);
    s.archBefore = cutoff;
    ids.forEach(id => years.forEach(y => {
      const b = before[id + '|' + y], a = usedDays(s, id, y), au = ((s.archUsed[id] = s.archUsed[id] || {})[y] = s.archUsed[id][y] || { CA: 0, RC: 0 });
      au.CA += b.CA - a.CA; au.RC += b.RC - a.RC;
      if (!au.CA && !au.RC) delete s.archUsed[id][y];
    }));
    Object.keys(s.archUsed).forEach(id => { if (!Object.keys(s.archUsed[id]).length) delete s.archUsed[id]; });
    return n;
  }

  function balance(s, id, year) {
    const b = (s.balances || {})[id] || {}, u = usedDays(s, id, year);
    const caRight = b.ca != null ? +b.ca : +(s.settings.caPerYear || 27), rcCredit = +(b.rc || 0);
    return { caRight, rcCredit, caUsed: u.CA, rcUsed: u.RC, ca: caRight - u.CA, rc: rcCredit - u.RC };
  }
  function setBalance(s, id, ca, rc, by) {
    s.balances = s.balances || {};
    s.balances[id] = { ca: +ca, rc: +rc };
    log(s, by, 'Compteurs', `${id} : droit CA ${ca}, crédit RC ${rc}`);
  }

  const Engine = {
    BLOCKS, VACS, ALL_VACS, RESTRICTED, PS, DISPO_CODES, SPECIALS, REST_CODES, ABSENT, DAYS, GROUPS,
    parse, fmt, addDays, mondayOf, todayISO, key, groupOf, normId, dayIdx, dispoNeed,
    defaultState, migrate, ensureAgents, allAgents, log, addAgent, delAgent, nextFreeId, moveAgentTo,
    vacOf, isRestricted, isPS, capOf, canHold, checkDay, whoAll, extrasOn, slotsFor, slotsOn, addExtraVac, removeExtraVac,
    weekIndex, morningGroup, shiftOf, shiftFor, forcedOn, fixedDay,
    generateWeek, whoHas, coverage, hoursFor, setCell, setLock, removeLock,
    reqDates, swapDay, applySwaps, addRequest, decideRequest,
    sickOn, sickCode, bridgeDays, applyBridge, addSick, endSick, delSick, swapIds,
    sautWith, swapSaut, cellAt, wishOn, wishStats, tooShort, femGaps,
    OCC, DROPPABLE, droppable, removedOn, staffUrgent, addUrgent, delUrgent, endUrgent, uEnd, fillGaps, usedDays, balance, setBalance,
    ARCH_KEEP, archCutoff, archiveSlice, archiveApply,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
  else window.Engine = Engine;
})();
