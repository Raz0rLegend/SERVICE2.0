/* SERVICE 2.0 — import du service réel (menu ☰ → Gestion, gradés).
   Tant que le gradé de service fait le planning dans l'outil de la Sûreté, on importe ici ses semaines : elles écrasent les
   semaines générées et sont publiées telles quelles. Le fichier (.json) ne contient que des indicatifs et des codes, jamais de noms.
   Format : { "type": "service-reel", "weeks": { "2026-12-21": { "A26": ["SBM11", "RC*", …7 jours], … } } }
   Codes : RC / RF → repos (R) ; « * » = repos verrouillé / demandé par l'agent ; CA/RC → CA ; SO… (ex. SOMAT) → service d'ordre.
   Une semaine importée n'attend qu'une DISPO par créneau (pas de DISPO2).
   Le chef de section (hors rotation, absent des feuilles) suit sa semaine type (« fixed » du fichier ou Réglages) ; un jour en HB
   (horaire de bureau) où le CPM est vide sur la feuille, il prend le CPM ; un jour prévu en CPM déjà tenu sur la feuille, il passe en HB.
   Avant l'import, l'aperçu signale ce qui semble faux (poste en double, CPM / CPAM / JE1 vide, vacation de l'autre créneau,
   7 jours sans repos, repos trop court) : rien n'est bloqué.
   Le fichier peut porter « fixed » : { "A1": { code, start, end, off, days: [7 codes] } } (semaine type des horaires fixes). */
'use strict';
PAGE_TITLES.import = 'Importer le service réel';
GRADE_PAGES.push('import');
let impFile = null;   // { name, data, plan }

// codes « service d'ordre » et autres codes inconnus de l'appli : enregistrés pour l'affichage (libellé, couleur)
function regCustomCodes() {
  const cc = (state.settings && state.settings.customCodes) || {};
  Object.keys(cc).forEach(c => { if (!E.SPECIALS[c]) E.SPECIALS[c] = { label: cc[c].label, work: true }; });
}
regCustomCodes();
{ const base = render; render = (...a) => { regCustomCodes(); return base(...a); }; }   // eslint-disable-line no-global-assign

// indicatif du fichier → indicatif de l'appli (A02 → A2 ; JUNIOR35 → JUNIOR35, JR35, J35…)
function impId(raw, roster) {
  const id = normId(raw);
  if (roster.has(id)) return id;
  const m = /^(?:JUNIOR|JR|J)(\d+)$/.exec(id);
  if (m) for (const c of ['JUNIOR' + m[1], 'JR' + m[1], 'J' + m[1]]) if (roster.has(c)) return c;
  return null;
}
// code du fichier → { code, lock }
function impCode(raw) {
  let c = String(raw || '').trim().toUpperCase(), lock = false;
  if (c.endsWith('*')) { lock = true; c = c.slice(0, -1); }
  if (c === 'RC' || c === 'RF' || c === 'R' || c === '') c = 'R';
  else if (c === 'CA/RC') c = 'CA';
  return { code: c, lock: lock && c === 'R' };
}
// semaine type des horaires fixes apportée par le fichier (indicatifs normalisés, 7 codes connus)
function impFixed(data, roster) {
  const out = {};
  Object.keys(data.fixed || {}).forEach(raw => {
    const id = impId(raw, roster), f = data.fixed[raw];
    if (!id || !f || typeof f !== 'object') return;
    const days = Array.isArray(f.days) && f.days.length === 7 ? f.days.map(c => impCode(c).code) : null;
    out[id] = { code: String(f.code || 'CS').toUpperCase(), start: f.start || '09:00', end: f.end || '17:00', off: Array.isArray(f.off) ? f.off.filter(d => d >= 0 && d <= 6) : [] };
    if (days) out[id].days = days;
  });
  return out;
}
const impKnown = c => !!(E.vacOf(state, c) || E.SPECIALS[c] || E.OCC[c]);

// prépare l'import sans rien modifier : ce qui sera écrit, ce qui pose question
function impPlan(data) {
  if (!data || data.type !== 'service-reel' || !data.weeks) throw new Error('Ce fichier n\'est pas un service réel (type « service-reel » attendu)');
  const roster = new Set(E.allAgents(state)), unknownIds = new Set(), newCodes = new Set(), weeks = [];
  const fixedNew = impFixed(data, roster), fixedAll = Object.assign({}, state.settings.fixed, fixedNew);
  Object.keys(data.weeks).sort().forEach(W => {
    if (E.mondayOf(W) !== W) throw new Error(`${W} n'est pas un lundi`);
    const rows = data.weeks[W], cells = {}, locks = [];
    let n = 0, shA = { M: 0, A: 0 };
    Object.keys(rows).forEach(raw => {
      const id = impId(raw, roster), r = rows[raw];
      if (!Array.isArray(r) || r.length !== 7) throw new Error(`${raw}, semaine du ${dm(W)} : 7 jours attendus`);
      if (!id) { unknownIds.add(raw); return; }
      cells[id] = r.map((x, d) => { const { code, lock } = impCode(x); if (lock) locks.push([id, d]);
        if (!impKnown(code)) newCodes.add(code);
        const v = E.vacOf(state, code); if (v && E.groupOf(id, state) === 'A' && (v.shift === 'M' || v.shift === 'A')) shA[v.shift]++;
        return code; });
      n++;
    });
    // chef de section (hors rotation, absent des feuilles) : sa semaine type ; HB + CPM vide sur la feuille → CPM ; CPM déjà tenu → HB
    const chef = Object.keys(fixedAll).find(id => roster.has(id) && !cells[id]);
    let chefCpm = [];
    if (chef) {
      const f = fixedAll[chef];
      cells[chef] = [0, 1, 2, 3, 4, 5, 6].map(d => {
        const hole = !E.removedOn(state, 'CPM', E.addDays(W, d)) && !Object.keys(cells).some(id => id !== chef && cells[id][d] === 'CPM');
        let c = Array.isArray(f.days) ? f.days[d] : 'HB';
        if (c === 'HB' && hole) c = 'CPM'; else if (c === 'CPM' && !hole) c = 'HB';
        return c;
      });
      chefCpm = [0, 1, 2, 3, 4, 5, 6].filter(d => cells[chef][d] === 'CPM');
    }
    // le groupe A est-il du matin cette semaine-là (d'après ses vacations) ? À comparer avec le cycle de l'appli
    const realM = shA.M + shA.A ? (shA.M >= shA.A ? 'A' : 'B') : null;
    weeks.push({ W, cells, locks, n, realM, chef, chefCpm, appM: E.morningGroup(state, W), exists: !!state.weeks[W], warn: impCheck(W, cells, realM || E.morningGroup(state, W), chef) });
  });
  return { weeks, fixedNew, unknownIds: [...unknownIds], newCodes: [...newCodes], missing: [...roster].filter(id => !weeks.some(w => w.cells[id])) };
}

// contrôle de vraisemblance (erreurs de saisie ou de lecture des feuilles) : rien n'est bloqué, tout est signalé
function impCheck(W, cells, morning, chef) {
  const out = [], ids = Object.keys(cells), day = d => E.DAYS[d].toLowerCase() + ' ' + dm(E.addDays(W, d));
  for (let d = 0; d < 7; d++) {
    const date = E.addDays(W, d), by = {};
    ids.forEach(id => { const c = cells[id][d], v = E.vacOf(state, c); if (!v) return; const k = (E.VACS[c] && E.VACS[c].of) || c; (by[k] = by[k] || []).push(id); });
    // poste tenu par trop de monde (PS : 2, autres : 1)
    Object.keys(by).forEach(v => { const v_ = E.vacOf(state, v); if (!v_ || v_.block === 'U' || v_.block === 'H') return;
      if (by[v].length > E.capOf(state, v)) out.push(`${day(d)} : ${v} tenu par ${by[v].length} (${by[v].join(', ')}) pour ${E.capOf(state, v)} place${E.capOf(state, v) > 1 ? 's' : ''}`); });
    // postes de commandement et JE1 vides
    ['CPM', 'CPAM', 'JE1'].forEach(v => { if (!by[v] && !E.removedOn(state, v, date)) out.push(`${day(d)} : personne en ${v}`); });
  }
  ids.forEach(id => {
    if (id === chef) return;
    const g = E.groupOf(id, state), sh = g === morning ? 'M' : 'A', r = cells[id];
    // vacation de l'autre créneau (prêt à l'autre groupe, ou case mal lue)
    const odd = r.map((c, d) => { const v = E.vacOf(state, c); return v && !(v.temp && v.ps) && (v.shift === 'M' || v.shift === 'A') && v.shift !== sh ? `${E.DAYS[d].toLowerCase()} ${c}` : null; }).filter(Boolean);
    if (odd.length) out.push(`${id} (groupe ${g}, ${sh === 'M' ? 'matin' : 'après-midi'}) : ${odd.join(', ')} — vacation${odd.length > 1 ? 's' : ''} de l'autre créneau (prêt à l'autre groupe, ou case mal lue)`);
    // aucun repos dans la semaine
    if (!r.some(c => ['R', 'RC', 'CA', 'M', 'AT'].includes(c))) out.push(`${id} : 7 jours sans repos`);
    // petit saut (repos trop court entre deux vacations)
    for (let d = 1; d < 7; d++) { const h1 = E.vacOf(state, r[d - 1]), h2 = E.vacOf(state, r[d]);
      if (h1 && h2 && h1.start && h2.start && E.tooShort(state, h1, h2)) out.push(`${id} : ${r[d - 1]} ${E.DAYS[d - 1].toLowerCase()} puis ${r[d]} ${E.DAYS[d].toLowerCase()} (repos trop court)`); }
  });
  return out;
}

function viewImport() {
  let h = `<div class="card"><h2>Service réel</h2>
    <p class="hint">Choisis le fichier préparé à partir des feuilles de service (.json). Il ne contient que des indicatifs et des codes.
    Les semaines du fichier remplacent les semaines générées et sont publiées telles quelles ; rien n'est écrit avant « Écraser et publier ».</p>
    <label class="btn primary">Choisir le fichier…<input type="file" accept=".json,application/json" id="impFile" hidden></label></div>`;
  if (!impFile) return h;
  const { name, plan } = impFile;
  if (plan.error) return h + `<div class="card"><h2>⚠ Fichier refusé</h2><p class="hint">${esc(name)} : ${esc(plan.error)}</p></div>`;
  h += `<div class="card"><h2>${esc(name)}</h2><ul class="list">${plan.weeks.map(w => `<li><span><b>Semaine du ${dmy(w.W)}</b> · ${w.n} fonctionnaires · ${w.locks.length} repos verrouillés
      <br><small>${w.exists ? 'remplace la semaine déjà générée' : 'semaine pas encore générée'}${w.realM && w.realM !== w.appM ? ` — ⚠ matin : groupe ${w.realM} dans le service réel, groupe ${w.appM} dans l'appli (vérifie Réglages → Cycle)` : ''}${w.warn.length ? `<br><span class="warnc">⚠ À vérifier sur la feuille (${w.warn.length}) :</span><br>${w.warn.map(esc).join('<br>')}` : '<br>✓ Aucune incohérence détectée'}${w.chef ? `<br>${esc(w.chef)} : CPM ${w.chefCpm.length ? w.chefCpm.map(d => E.DAYS[d].toLowerCase()).join(', ') : 'aucun jour'} (semaine type, ou CPM vide sur la feuille)` : ''}</small></span></li>`).join('')}</ul>
    ${Object.keys(plan.fixedNew).length ? `<p class="hint">Semaine type enregistrée dans Réglages → Hors rotation : ${Object.keys(plan.fixedNew).map(id => { const f = plan.fixedNew[id]; return `<b>${esc(id)}</b> ${f.days ? f.days.map((c, d) => E.DAYS[d].toLowerCase() + ' ' + esc(c)).join(', ') : ''} (${esc(f.code)} ${esc(f.start)}–${esc(f.end)})`; }).join(' · ')}.</p>` : ''}
    ${plan.unknownIds.length ? `<p class="hint">⚠ Indicatifs absents de l'effectif de l'appli, ignorés : <b>${plan.unknownIds.map(esc).join(', ')}</b>. Crée-les (Réglages → Effectif) puis recharge le fichier si besoin.</p>` : ''}
    ${plan.missing.length ? `<p class="hint">Dans l'appli mais pas dans le fichier (ligne inchangée, ou repos si la semaine n'existe pas) : ${plan.missing.map(esc).join(', ')}.</p>` : ''}
    ${plan.newCodes.some(c => /^SO/.test(c)) ? `<p class="hint">Services d'ordre (horaires non connus), ajoutés comme codes de travail : <b>${plan.newCodes.filter(c => /^SO/.test(c)).map(esc).join(', ')}</b>.</p>` : ''}
    ${plan.newCodes.some(c => !/^SO/.test(c)) ? `<p class="hint">⚠ Codes inconnus de l'appli, gardés tels quels sans horaire : <b>${plan.newCodes.filter(c => !/^SO/.test(c)).map(esc).join(', ')}</b>. Si c'est une vacation ajoutée (ex. PS15), crée-la d'abord dans « Vacations ajoutées » puis recharge le fichier.</p>` : ''}
    <p class="hint">RC devient repos (R) ; un repos en vert foncé (verrouillé / demandé) devient un repos verrouillé ; CA/RC devient CA. Les semaines importées sont protégées : « Régénérer » demandera confirmation.</p>
    <div class="actions"><button class="btn" data-act="impcancel">Annuler</button><button class="btn primary" data-act="impgo">Écraser et publier</button></div></div>`;
  return h;
}
PAGES.import = viewImport;
HOOKS.drawerGestion.push(go => go('import', 'list', 'Importer le service réel'));

document.addEventListener('change', e => {
  if (e.target.id !== 'impFile' || !e.target.files[0]) return;
  const f = e.target.files[0], r = new FileReader();
  r.onload = () => {
    let plan;
    try { const data = JSON.parse(r.result); plan = impPlan(data); impFile = { name: f.name, data, plan }; }
    catch (err) { impFile = { name: f.name, plan: { error: err.message } }; }
    render();
  };
  r.readAsText(f);
});

Object.assign(ACTIONS, {
  impcancel() { impFile = null; render(); },
  async impgo() {
    if (!impFile || impFile.plan.error) return;
    if (!confirm(`Écraser ${impFile.plan.weeks.length} semaine(s) par le service réel et publier ?`)) return;
    await Sync.refresh(true);
    const plan = impPlan(impFile.data), at = new Date().toISOString(), who = by();
    state.settings.customCodes = Object.assign({}, state.settings.customCodes);
    plan.newCodes.forEach(c => { state.settings.customCodes[c] = { label: /^SO/.test(c) ? `Service d'ordre (${c})` : c }; });
    regCustomCodes();
    if (Object.keys(plan.fixedNew).length) {
      state.settings.fixed = Object.assign({}, state.settings.fixed, plan.fixedNew);
      Object.keys(plan.fixedNew).forEach(id => E.log(state, who, 'Hors rotation', `${id} : semaine type ${(plan.fixedNew[id].days || []).join(' ')} (service réel)`));
    }
    plan.weeks.forEach(w => {
      const old = state.weeks[w.W], cells = {};
      E.allAgents(state).forEach(id => { cells[id] = w.cells[id] ? w.cells[id].slice() : (old && old.cells[id] ? old.cells[id].slice() : Array(7).fill('R')); });
      state.weeks[w.W] = { generatedAt: at, by: `service réel (import ${who})`, morning: E.morningGroup(state, w.W), cells, moved: {}, imported: { at, by: who, file: impFile.name } };
      for (let d = 0; d < 7; d++) { const date = E.addDays(w.W, d); Object.keys(state.edits).forEach(k => { if (k.endsWith('|' + date)) delete state.edits[k]; }); }
      w.locks.forEach(([id, d]) => { const date = E.addDays(w.W, d); if (!state.locks[E.key(id, date)]) state.locks[E.key(id, date)] = { code: 'R', motif: 'Repos demandé (service réel)', by: who, at }; });
      E.log(state, who, 'Service réel', `Semaine du ${w.W} importée (${w.n} fonctionnaires, ${impFile.name})`);
    });
    const n = plan.weeks.length; impFile = null; ui.page = null; ui.week = plan.weeks[0].W;
    commit(`Service réel importé (${n} semaine${n > 1 ? 's' : ''})`); render(); toast(`Service réel publié : ${n} semaine(s)`);
  },
});

// une semaine importée ne se fait pas écraser par une génération sans confirmation
{ const base = makeDraft;
  makeDraft = async (weeks, label, dispo2) => {   // eslint-disable-line no-global-assign
    const imp = weeks.filter(W => state.weeks[W] && state.weeks[W].imported);
    if (dispo2 == null && imp.length && !confirm(`${imp.map(dm).join(', ')} : service réel importé. Le remplacer par un tirage de l'appli (en brouillon) ?`)) return;
    return base(weeks, label, dispo2);
  }; }
addCss(`.warnc { color: var(--warn); font-weight: 600; }`);
