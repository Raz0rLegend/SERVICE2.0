/* Planning opérationnel — interface */
'use strict';
const E = window.Engine;
const LS_KEY = 'planningOp.v1', SS_KEY = 'planningOp.session', ME_KEY = 'planningOp.me';

let state = load();
const ui = { view: 'ops', week: E.mondayOf(E.todayISO()), group: 'A', me: lsGet(ME_KEY) || 'A-1', icsAbs: true };
let session = ssGet(SS_KEY);

// ---------- Stockage ----------
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
function ssSet(k, v) { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch (e) {} }
function load() {
  try { const raw = lsGet(LS_KEY); if (raw) return E.migrate(JSON.parse(raw)); } catch (e) {}
  return E.defaultState();
}
function save() { if (!lsSet(LS_KEY, JSON.stringify(state))) toast('Enregistrement impossible sur cet appareil'); }

// ---------- Utilitaires ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDT = iso => new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
const dm = date => { const d = E.parse(date); return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
const dmy = date => `${dm(date)}/${date.slice(0, 4)}`;
const dayLabel = (W, d) => `${E.DAYS[d]} ${dm(E.addDays(W, d))}`;
const currentUser = () => (session ? state.users.find(u => u.login === session) : null);
const isGrade = () => !!currentUser();
const isAdmin = () => { const u = currentUser(); return !!u && u.role === 'admin'; };
const by = () => { const u = currentUser(); return u ? (u.name || u.login) : '?'; };
const codeLabel = c => (c === 'DISPO' ? 'DISP' : c || '');
const catClass = c => (!c ? '' : E.VACS[c] ? 'c-' + E.VACS[c].block : 'c-' + c);
const normId = t => t.trim().toUpperCase().replace(/^([AB])\s*-?\s*(\d+)$/, '$1-$2');

let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 3200);
}
function openModal(html) { $('#sheet').innerHTML = html; $('#modal').classList.remove('hidden'); }
function closeModal() { $('#modal').classList.add('hidden'); $('#sheet').innerHTML = ''; }
function download(name, content, type) {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

async function hashCode(login, code) {
  const txt = `${login.toLowerCase()}|${code}|planning-op`;
  if (window.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 2166136261; for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619); }
  return 'f' + (h >>> 0).toString(16);
}

// ---------- Rendu principal ----------
function render() {
  if (!isGrade() && ['demandes', 'histo', 'reglages'].includes(ui.view)) ui.view = 'ops';
  $('#who').textContent = isGrade() ? `${by()} — gradé${isAdmin() ? ' (admin)' : ''}` : 'Consultation';
  $('#btnLogin').textContent = isGrade() ? 'Déconnexion' : 'Connexion gradés';
  document.querySelectorAll('[data-need=grade]').forEach(b => { b.hidden = !isGrade(); });
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.view === ui.view));
  const W = ui.week, m = E.morningGroup(state, W);
  $('#weekLabel').textContent = `Semaine du ${dmy(W)}`;
  $('#weekSub').textContent = `Matin : groupe ${m} · Après-midi : groupe ${m === 'A' ? 'B' : 'A'}`;
  $('#weeknav').hidden = !['ops', 'agents'].includes(ui.view);
  $('#view').innerHTML = VIEWS[ui.view]();
}

function notGenerated() {
  return `<div class="card empty">Cette semaine n'est pas encore générée.${isGrade()
    ? '<br><button class="btn primary" data-act="gen">Générer le planning</button>' : ''}</div>`;
}

function legend() {
  return `<div class="legend">
    <span class="c-M5">05h–13h</span><span class="c-M7a">07h15 / 07h45</span><span class="c-A13">13h–20h</span>
    <span class="c-A14">14h15–21h45</span><span class="c-DISPO">Dispo</span><span class="c-R">R repos</span>
    <span class="c-RC">RC</span><span class="c-CA">CA</span><span class="c-M">M maladie</span>
    <span class="locked">Demande verrouillée</span><span>● modifié</span></div>`;
}

function cellTd(id, W, d, content, extra) {
  const date = E.addDays(W, d), k = E.key(id, date);
  const L = state.locks[k], ed = state.edits[k];
  const title = [L ? `Verrouillé par ${L.by}${L.motif ? ' — ' + L.motif : ''}` : '', ed ? `Modifié par ${ed.by} le ${fmtDT(ed.at)}` : '']
    .filter(Boolean).join(' · ');
  return `<td class="cell ${extra || ''} ${L ? 'locked' : ''}" data-act="cell" data-id="${id}" data-d="${d}" title="${esc(title)}">${esc(content)}${ed ? '<i class="dot"></i>' : ''}</td>`;
}

// ---------- Vue opérationnelle (par vacation) ----------
function viewOps() {
  const W = ui.week, wk = state.weeks[W];
  if (!wk) return notGenerated();
  const morning = E.morningGroup(state, W), aft = morning === 'A' ? 'B' : 'A';
  const cov = E.coverage(state, W);
  let h = `<div class="meta">Généré par ${esc(wk.by)} le ${fmtDT(wk.generatedAt)}
    ${isGrade() ? '<button class="btn small" data-act="gen">Régénérer</button>' : ''}</div>`;
  h += '<div class="tablewrap"><table class="grid"><thead><tr><th class="sticky">Vacation</th>';
  for (let d = 0; d < 7; d++) {
    const c = cov[d];
    h += `<th>${dayLabel(W, d)}<div class="cov ${c.unfilled.length ? 'bad' : 'ok'}">${c.filled}/${c.total}</div></th>`;
  }
  h += '</tr></thead><tbody>';
  for (const b of E.BLOCKS) {
    const g = b.shift === 'M' ? morning : aft;
    h += `<tr class="blockrow"><td colspan="8" class="c-${b.id}">${b.label} — groupe ${g}</td></tr>`;
    for (const v of b.vacs) {
      h += `<tr><th class="sticky c-${b.id}">${v}${E.RESTRICTED.has(v) ? ' <span class="tag">CP</span>' : ''}</th>`;
      for (let d = 0; d < 7; d++) {
        const who = E.whoHas(wk, v, d);
        h += who ? cellTd(who, W, d, who) : `<td class="cell unfilled" data-act="fill" data-v="${v}" data-d="${d}">⚠</td>`;
      }
      h += '</tr>';
    }
  }
  h += '<tr class="blockrow"><td colspan="8">Effectifs du jour</td></tr>';
  for (const [label, sh] of [['Dispo matin', 'M'], ['Dispo aprèm', 'A']]) {
    h += `<tr><th class="sticky c-DISPO">${label}</th>`;
    for (let d = 0; d < 7; d++) {
      const n = cov[d].dispo[sh];
      h += `<td class="cell ${n ? '' : 'warn'}" data-act="day" data-d="${d}">${n}</td>`;
    }
    h += '</tr>';
  }
  for (const [label, codes] of [['Repos', ['R', 'RC']], ['CA / M', ['CA', 'M']]]) {
    h += `<tr><th class="sticky">${label}</th>`;
    for (let d = 0; d < 7; d++) {
      const n = Object.keys(wk.cells).filter(id => codes.includes(wk.cells[id][d])).length;
      h += `<td class="cell" data-act="day" data-d="${d}">${n}</td>`;
    }
    h += '</tr>';
  }
  h += '</tbody></table></div>' + legend();
  return h;
}

// ---------- Vue par agent ----------
function viewAgents() {
  const W = ui.week, wk = state.weeks[W];
  let h = `<div class="row">${E.GROUPS.map(g => `<button class="btn ${ui.group === g ? 'on' : ''}" data-act="group" data-g="${g}">Groupe ${g}</button>`).join('')}
    <span class="hint">Classés par ancienneté · ★ gradé · CP habilité</span></div>`;
  if (!wk) return h + notGenerated();
  h += '<div class="tablewrap"><table class="grid"><thead><tr><th class="sticky">Agent</th>';
  for (let d = 0; d < 7; d++) h += `<th>${dayLabel(W, d)}</th>`;
  h += '</tr></thead><tbody>';
  for (const id of state.order[ui.group]) {
    const inf = state.info[id] || {}, row = wk.cells[id];
    if (!row) continue;
    h += `<tr><th class="sticky">${id}${inf.grade ? '<span class="mk">★</span>' : ''}${inf.cp ? '<span class="mk">CP</span>' : ''}</th>`;
    for (let d = 0; d < 7; d++) h += cellTd(id, W, d, codeLabel(row[d]), catClass(row[d]));
    h += '</tr>';
  }
  return h + '</tbody></table></div>' + legend();
}

// ---------- Mon planning (consultation) ----------
function viewMoi() {
  const ids = E.allAgents(state);
  let h = `<div class="card"><h2>Mon planning</h2>
    <label class="f">Mon identifiant<select data-act="me">${ids.map(id => `<option ${id === ui.me ? 'selected' : ''}>${id}</option>`).join('')}</select></label>
    <p class="hint">Choix mémorisé sur cet appareil.</p></div>`;
  const start = E.mondayOf(E.todayISO());
  for (let w = 0; w < 4; w++) {
    const W = E.addDays(start, 7 * w), wk = state.weeks[W];
    h += `<div class="card"><h2>Semaine du ${dmy(W)}</h2>`;
    if (!wk || !wk.cells[ui.me]) { h += '<p class="hint">Pas encore publiée.</p></div>'; continue; }
    h += '<ul class="list daylist">';
    for (let d = 0; d < 7; d++) {
      const date = E.addDays(W, d), c = wk.cells[ui.me][d], hr = E.hoursFor(state, ui.me, W, c);
      const L = state.locks[E.key(ui.me, date)];
      const lbl = E.SPECIALS[c] ? E.SPECIALS[c].label : c;
      h += `<li><span>${dayLabel(W, d)}<br><small>${esc(lbl)}${hr ? ` · ${hr.start}–${hr.end}` : ''}</small></span>
        <span class="code ${catClass(c)} ${L ? 'locked' : ''}">${codeLabel(c)}</span></li>`;
    }
    h += '</ul></div>';
  }
  h += `<div class="card"><h2>Google Agenda</h2>
    <label class="chk"><input type="checkbox" data-act="icsabs" ${ui.icsAbs ? 'checked' : ''}> Inclure repos, CA et maladie</label>
    <button class="btn primary" data-act="ics">Exporter mon planning (.ics)</button>
    <p class="hint">Sur ordinateur : Google Agenda → Paramètres → Importer. Sur iPhone : ouvrir le fichier l'ajoute au Calendrier.
    La mise à jour automatique (abonnement) viendra avec l'hébergement sécurisé.</p></div>`;
  return h;
}

function buildICS(id, withAbs) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Planning operationnel//FR', 'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH', `X-WR-CALNAME:Service ${id}`, 'X-WR-TIMEZONE:Europe/Monaco'];
  const from = E.mondayOf(E.todayISO());
  let n = 0;
  Object.keys(state.weeks).sort().filter(W => W >= from).forEach(W => {
    const row = state.weeks[W].cells[id];
    if (!row) return;
    row.forEach((c, d) => {
      const date = E.addDays(W, d), ymd = date.replace(/-/g, '');
      const hr = E.hoursFor(state, id, W, c);
      const ev = ['BEGIN:VEVENT', `UID:${id}-${date}@planning-op`, `DTSTAMP:${stamp}`];
      if (hr) {
        ev.push(`DTSTART;TZID=Europe/Monaco:${ymd}T${hr.start.replace(':', '')}00`,
          `DTEND;TZID=Europe/Monaco:${ymd}T${hr.end.replace(':', '')}00`, `SUMMARY:${c === 'DISPO' ? 'Dispo' : c}`);
      } else if (withAbs && c) {
        const nx = E.addDays(date, 1).replace(/-/g, '');
        ev.push(`DTSTART;VALUE=DATE:${ymd}`, `DTEND;VALUE=DATE:${nx}`, `SUMMARY:${E.SPECIALS[c] ? E.SPECIALS[c].label : c}`, 'TRANSP:TRANSPARENT');
      } else return;
      L.push(...ev, 'END:VEVENT'); n++;
    });
  });
  L.push('END:VCALENDAR');
  return { text: L.join('\r\n'), n };
}

// ---------- Demandes / verrous ----------
function viewDemandes() {
  const ids = E.allAgents(state);
  const sat = E.addDays(ui.week, 5), sun = E.addDays(ui.week, 6);
  const codes = ['R', 'RC', 'CA', 'M', 'DISPO', ...E.ALL_VACS];
  let h = `<div class="card"><h2>Nouvelle demande verrouillée</h2>
    <div class="row">
      <label class="f">Agent<select id="dqId">${ids.map(id => `<option>${id}</option>`).join('')}</select></label>
      <label class="f">Position<select id="dqCode">${codes.map(c => `<option value="${c}">${c}${E.SPECIALS[c] ? ' — ' + E.SPECIALS[c].label : ''}</option>`).join('')}</select></label>
    </div>
    <div class="row">
      <label class="f">Du<input type="date" id="dqFrom" value="${sat}"></label>
      <label class="f">Au<input type="date" id="dqTo" value="${sun}"></label>
    </div>
    <label class="f">Motif (facultatif)<input id="dqMotif" placeholder="ex. week-end demandé"></label>
    <div class="actions"><button class="btn primary" data-act="addlock">Verrouiller</button></div>
    <p class="hint">Le verrou est respecté à chaque génération. Si la semaine est déjà générée, la case est mise à jour tout de suite.</p></div>`;
  const today = E.todayISO();
  const locks = Object.entries(state.locks).map(([k, L]) => { const [id, date] = k.split('|'); return { k, id, date, ...L }; })
    .filter(x => x.date >= E.addDays(today, -31)).sort((a, b) => (a.date + a.id).localeCompare(b.date + b.id));
  h += `<div class="card"><h2>Demandes en cours (${locks.length})</h2><ul class="list">`;
  h += locks.map(x => `<li><span><b>${x.id}</b> · ${E.DAYS[(E.parse(x.date).getUTCDay() + 6) % 7]} ${dmy(x.date)} · <span class="locked" style="padding:1px 5px;border-radius:4px">${x.code}</span>
      <br><small>${esc(x.motif)} — par ${esc(x.by)} le ${fmtDT(x.at)}</small></span>
      <button class="btn small danger" data-act="unlock" data-k="${esc(x.k)}">Retirer</button></li>`).join('') || '<li><small>Aucune demande.</small></li>';
  return h + '</ul></div>';
}

// ---------- Historique ----------
function viewHisto() {
  const items = state.log.slice(-400).reverse();
  return `<div class="card"><h2>Historique des modifications</h2><ul class="list">${items.map(l =>
    `<li><span><b>${esc(l.action)}</b> — ${esc(l.detail)}<br><small>${esc(l.by)} · ${fmtDT(l.at)}</small></span></li>`).join('')
    || '<li><small>Rien pour l\'instant.</small></li>'}</ul></div>`;
}

// ---------- Réglages ----------
function viewReglages() {
  const s = state.settings;
  let h = `<div class="card"><h2>Cycle et règles</h2>
    <div class="row">
      <label class="f">Lundi où le groupe A est du matin<input type="date" id="stCycle" value="${s.cycleStart}"></label>
      <label class="f">Repos minimum / semaine<input type="number" min="0" max="5" id="stRest" value="${s.restDays}"></label>
    </div>
    <div class="row">
      <label class="f">Repos maximum si l'effectif le permet<input type="number" min="0" max="5" id="stMaxRest" value="${s.maxRest}"></label>
      <label class="f">Dispo à garder (matin et aprèm)<input type="number" min="0" max="10" id="stDispo" value="${s.dispoTarget}"></label>
    </div>
    <div class="row">
      <label class="f">Effectif groupe A<input type="number" min="1" max="200" id="stSizeA" value="${s.sizes.A}"></label>
      <label class="f">Effectif groupe B<input type="number" min="1" max="200" id="stSizeB" value="${s.sizes.B}"></label>
    </div>
    <div class="row">
      <label class="f">Poids de l'ancienneté<select id="stJitter">
        ${[[0, 'Stricte'], [0.08, 'Forte'], [0.15, 'Légère'], [0.35, 'Faible'], [1, 'Aucune (tirage)']].map(([v, l]) =>
          `<option value="${v}" ${+s.jitter === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="f">Bonus gradé (places)<input type="number" min="0" max="60" id="stBoost" value="${s.gradeBoost}"></label>
    </div>
    <div class="actions"><button class="btn primary" data-act="savesettings">Enregistrer</button></div></div>`;

  for (const g of E.GROUPS) {
    h += `<div class="card"><h2>Ordre d'ancienneté — groupe ${g}</h2>
      <p class="hint">Du plus ancien au plus jeune, séparés par des espaces, virgules ou retours à la ligne. Les absents de la liste sont ajoutés à la fin.</p>
      <textarea id="ord${g}">${state.order[g].join(', ')}</textarea>
      <div class="actions"><button class="btn primary" data-act="saveorder" data-g="${g}">Enregistrer l'ordre</button></div>
      <details><summary>Gradés et habilitation CPM / CPAM</summary>
      <table class="grid"><thead><tr><th>Agent</th><th>Gradé</th><th>Habilité CP</th></tr></thead><tbody>
      ${state.order[g].map(id => `<tr><td>${id}</td>
        <td><input type="checkbox" data-act="info" data-id="${id}" data-f="grade" ${state.info[id].grade ? 'checked' : ''}></td>
        <td><input type="checkbox" data-act="info" data-id="${id}" data-f="cp" ${state.info[id].cp ? 'checked' : ''}></td></tr>`).join('')}
      </tbody></table></details></div>`;
  }

  h += `<div class="card"><h2>Priorité des vacations</h2>
    <p class="hint">De la plus recherchée à la moins recherchée : les plus anciens / gradés sont servis en premier.</p>
    <textarea id="prio">${s.priority.join(', ')}</textarea>
    <div class="actions"><button class="btn primary" data-act="saveprio">Enregistrer</button></div></div>`;

  if (isAdmin()) {
    h += `<div class="card"><h2>Accès gradés</h2><ul class="list">${state.users.map((u, i) => `<li><span><b>${esc(u.login)}</b> — ${esc(u.name)}
        <br><small>${u.role === 'admin' ? 'Administrateur' : 'Gradé'} · ${u.hash ? 'code créé' : 'code à créer à la 1re connexion'}</small></span>
        <span><button class="btn small" data-act="resetcode" data-i="${i}">Réinit. code</button>
        ${u.login !== session ? `<button class="btn small danger" data-act="deluser" data-i="${i}">Suppr.</button>` : ''}</span></li>`).join('')}</ul>
      <div class="row" style="margin-top:8px">
        <label class="f">Nom d'accès<input id="nuLogin" autocapitalize="none"></label>
        <label class="f">Nom affiché<input id="nuName"></label>
        <label class="f">Rôle<select id="nuRole"><option value="grade">Gradé</option><option value="admin">Administrateur</option></select></label>
      </div><div class="actions"><button class="btn primary" data-act="adduser">Ajouter</button></div></div>`;
  }

  h += `<div class="card"><h2>Données</h2>
    <p class="hint">Pour l'instant tout est enregistré dans ce navigateur. Exporte régulièrement une sauvegarde.</p>
    <div class="row"><button class="btn" data-act="export">Exporter (.json)</button>
    <label class="btn">Importer…<input type="file" accept=".json,application/json" id="importFile" hidden></label>
    ${isAdmin() ? '<button class="btn danger" data-act="reset">Tout réinitialiser</button>' : ''}</div></div>`;
  return h;
}

const VIEWS = { ops: viewOps, agents: viewAgents, moi: viewMoi, demandes: viewDemandes, histo: viewHisto, reglages: viewReglages };

// ---------- Modales ----------
function openEdit(id, d) {
  const W = ui.week, wk = state.weeks[W], date = E.addDays(W, d), k = E.key(id, date);
  const cur = wk.cells[id][d], L = state.locks[k], ed = state.edits[k];
  if (!isGrade()) {
    const hr = E.hoursFor(state, id, W, cur);
    openModal(`<h3>${id} — ${dayLabel(W, d)}</h3><p><b>${cur}</b>${hr ? ` · ${hr.start}–${hr.end}` : ''}</p>
      ${L ? `<p class="hint">Demande verrouillée${L.motif ? ' : ' + esc(L.motif) : ''}</p>` : ''}
      <div class="actions"><button class="btn" data-act="close">Fermer</button></div>`);
    return;
  }
  const shift = E.shiftOf(state, E.groupOf(id), W), cp = state.info[id] && state.info[id].cp;
  const opt = v => `<option value="${v}" ${v === cur ? 'selected' : ''} ${E.RESTRICTED.has(v) && !cp ? 'disabled' : ''}>${v}${E.VACS[v] ? ' · ' + E.VACS[v].label : ' — ' + E.SPECIALS[v].label}${E.RESTRICTED.has(v) && !cp ? ' (non habilité)' : ''}</option>`;
  const own = E.slotsFor(shift), other = E.ALL_VACS.filter(v => !own.includes(v));
  const hist = state.log.filter(l => l.detail.startsWith(`${id} ${date}`)).slice(-5).reverse();
  openModal(`<h3>${id} — ${dayLabel(W, d)}</h3>
    <label class="f">Position<select id="edCode">
      <optgroup label="Vacations ${shift === 'M' ? 'du matin' : "de l'après-midi"}">${own.map(opt).join('')}</optgroup>
      <optgroup label="Autres">${Object.keys(E.SPECIALS).map(opt).join('')}</optgroup>
      <optgroup label="Autre créneau">${other.map(opt).join('')}</optgroup></select></label>
    <p class="hint">Si la vacation est déjà tenue par un collègue, les deux sont échangés.</p>
    <label class="chk"><input type="checkbox" id="edLock" ${L ? 'checked' : ''}> Verrouiller (demande exceptionnelle)</label>
    <label class="f">Motif<input id="edMotif" value="${esc(L ? L.motif : '')}"></label>
    ${ed ? `<p class="hint">Dernière modif : ${esc(ed.by)} le ${fmtDT(ed.at)} (${esc(ed.from || '—')} → ${esc(ed.to)})</p>` : ''}
    ${L ? `<p class="hint">Verrouillé par ${esc(L.by)} le ${fmtDT(L.at)}</p>` : ''}
    ${hist.length ? `<details><summary>Historique de la case</summary><ul class="list">${hist.map(l => `<li><small>${esc(l.action)} · ${esc(l.detail)} — ${esc(l.by)}, ${fmtDT(l.at)}</small></li>`).join('')}</ul></details>` : ''}
    <div class="actions"><button class="btn" data-act="close">Annuler</button>
    <button class="btn primary" data-act="saveedit" data-id="${id}" data-d="${d}">Enregistrer</button></div>`);
}

function saveEdit(id, d) {
  const W = ui.week, date = E.addDays(W, d);
  const code = $('#edCode').value, lock = $('#edLock').checked, motif = $('#edMotif').value.trim();
  const res = E.setCell(state, W, id, d, code, by());
  if (!res.ok) { toast(res.msg); return; }
  const L = state.locks[E.key(id, date)];
  if (lock && (!L || L.motif !== motif || L.code !== code)) E.setLock(state, id, date, code, motif, by());
  if (!lock && L) E.removeLock(state, id, date, by());
  save(); closeModal(); render();
  if (res.changes.length > 1) toast(`Échange avec ${res.changes[1][0]}`);
}

function openFill(v, d) {
  if (!isGrade()) return;
  const W = ui.week, wk = state.weeks[W], g = E.VACS[v].shift === 'M' ? E.morningGroup(state, W) : (E.morningGroup(state, W) === 'A' ? 'B' : 'A');
  const cands = state.order[g].filter(id => wk.cells[id] && wk.cells[id][d] === 'DISPO' && (!E.RESTRICTED.has(v) || state.info[id].cp));
  openModal(`<h3>${v} — ${dayLabel(W, d)} non pourvu</h3>
    <p class="hint">Agents du groupe ${g} en dispo ce jour (ordre d'ancienneté) :</p>
    <div class="row">${cands.map(id => `<button class="btn" data-act="assign" data-id="${id}" data-v="${v}" data-d="${d}">${id}</button>`).join('') || '<span class="hint">Aucun agent disponible.</span>'}</div>
    <div class="actions"><button class="btn" data-act="close">Fermer</button></div>`);
}

function openDay(d) {
  const W = ui.week, wk = state.weeks[W];
  const by = code => Object.keys(wk.cells).filter(id => wk.cells[id][d] === code);
  const line = (lbl, ids) => `<p><b>${lbl} (${ids.length})</b><br><small>${ids.join(', ') || '—'}</small></p>`;
  openModal(`<h3>${dayLabel(W, d)}</h3>${line('Dispo', by('DISPO'))}${line('Repos', by('R'))}${line('Repos compensateur', by('RC'))}
    ${line('Congé annuel', by('CA'))}${line('Maladie', by('M'))}<div class="actions"><button class="btn" data-act="close">Fermer</button></div>`);
}

function openLogin(step, login) {
  if (!step) {
    openModal(`<h3>Connexion gradés</h3>
      <label class="f">Nom d'accès<input id="lgLogin" autocapitalize="none" autocomplete="username"></label>
      <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn primary" data-act="lgnext">Continuer</button></div>`);
    setTimeout(() => $('#lgLogin') && $('#lgLogin').focus(), 50);
    return;
  }
  const u = state.users.find(x => x.login.toLowerCase() === login.toLowerCase());
  if (!u) { toast('Nom d\'accès inconnu'); return; }
  if (!u.hash) {
    openModal(`<h3>Bienvenue ${esc(u.name)}</h3><p class="hint">Crée ton code personnel (4 caractères minimum).</p>
      <label class="f">Code<input type="password" id="lgC1" inputmode="numeric" autocomplete="new-password"></label>
      <label class="f">Confirmer<input type="password" id="lgC2" inputmode="numeric" autocomplete="new-password"></label>
      <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn primary" data-act="lgcreate" data-l="${esc(u.login)}">Créer et se connecter</button></div>`);
  } else {
    openModal(`<h3>${esc(u.name)}</h3>
      <label class="f">Code personnel<input type="password" id="lgCode" inputmode="numeric" autocomplete="current-password"></label>
      <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn primary" data-act="lgok" data-l="${esc(u.login)}">Se connecter</button></div>`);
  }
  setTimeout(() => { const i = $('#lgC1') || $('#lgCode'); if (i) i.focus(); }, 50);
}

// ---------- Actions ----------
const ACTIONS = {
  gen() {
    const W = ui.week;
    if (state.weeks[W] && !confirm('Régénérer la semaine ? Les modifications manuelles non verrouillées seront perdues.')) return;
    E.generateWeek(state, W, by()); save(); render(); toast('Planning généré');
  },
  group(el) { ui.group = el.dataset.g; render(); },
  cell(el) { openEdit(el.dataset.id, +el.dataset.d); },
  fill(el) { openFill(el.dataset.v, +el.dataset.d); },
  day(el) { openDay(+el.dataset.d); },
  close() { closeModal(); },
  saveedit(el) { saveEdit(el.dataset.id, +el.dataset.d); },
  assign(el) {
    const r = E.setCell(state, ui.week, el.dataset.id, +el.dataset.d, el.dataset.v, by());
    if (!r.ok) return toast(r.msg);
    save(); closeModal(); render();
  },
  ics() {
    const { text, n } = buildICS(ui.me, ui.icsAbs);
    if (!n) return toast('Aucune semaine publiée à exporter');
    download(`planning-${ui.me}.ics`, text, 'text/calendar');
  },
  addlock() {
    const id = $('#dqId').value, code = $('#dqCode').value, motif = $('#dqMotif').value.trim();
    let from = $('#dqFrom').value, to = $('#dqTo').value;
    if (!from || !to) return toast('Dates manquantes');
    if (to < from) [from, to] = [to, from];
    let n = 0, errs = [];
    for (let date = from; date <= to && n < 62; date = E.addDays(date, 1)) {
      E.setLock(state, id, date, code, motif, by()); n++;
      const W = E.mondayOf(date);
      if (state.weeks[W]) {
        const r = E.setCell(state, W, id, (E.parse(date) - E.parse(W)) / 864e5, code, by());
        if (!r.ok) errs.push(r.msg);
      }
    }
    save(); render(); toast(errs.length ? `${n} jour(s) verrouillé(s) — attention : ${errs[0]}` : `${n} jour(s) verrouillé(s) pour ${id}`);
  },
  unlock(el) { const [id, date] = el.dataset.k.split('|'); E.removeLock(state, id, date, by()); save(); render(); },
  savesettings() {
    const s = state.settings;
    const cyc = $('#stCycle').value;
    if (cyc) s.cycleStart = E.mondayOf(cyc);
    s.restDays = Math.max(0, Math.min(5, +$('#stRest').value || 0));
    s.maxRest = Math.max(s.restDays, Math.min(5, +$('#stMaxRest').value || 0));
    s.dispoTarget = Math.max(0, Math.min(10, +$('#stDispo').value || 0));
    s.sizes.A = Math.max(1, +$('#stSizeA').value || 1);
    s.sizes.B = Math.max(1, +$('#stSizeB').value || 1);
    s.jitter = +$('#stJitter').value;
    s.gradeBoost = Math.max(0, +$('#stBoost').value || 0);
    E.ensureAgents(state);
    E.log(state, by(), 'Réglages', `Cycle ${s.cycleStart}, repos ${s.restDays}, effectifs A=${s.sizes.A} B=${s.sizes.B}`);
    save(); render(); toast('Réglages enregistrés');
  },
  saveorder(el) {
    const g = el.dataset.g, valid = new Set(state.order[g]);
    const list = [];
    $('#ord' + g).value.split(/[\s,;]+/).map(normId).filter(Boolean).forEach(id => { if (valid.has(id) && !list.includes(id)) list.push(id); });
    const added = state.order[g].filter(id => !list.includes(id));
    state.order[g] = list.concat(added);
    E.log(state, by(), 'Ancienneté', `Groupe ${g} : ${state.order[g].slice(0, 5).join(', ')}…`);
    save(); render(); toast(added.length ? `Ordre enregistré (${added.length} ajouté(s) en fin de liste)` : 'Ordre enregistré');
  },
  saveprio() {
    const list = [];
    $('#prio').value.split(/[\s,;]+/).map(t => t.trim().toUpperCase()).forEach(v => { if (E.VACS[v] && !list.includes(v)) list.push(v); });
    E.ALL_VACS.forEach(v => { if (!list.includes(v)) list.push(v); });
    state.settings.priority = list;
    E.log(state, by(), 'Priorité vacations', list.slice(0, 6).join(', ') + '…');
    save(); render(); toast('Priorités enregistrées');
  },
  resetcode(el) {
    const u = state.users[+el.dataset.i];
    if (!confirm(`Réinitialiser le code de ${u.login} ?`)) return;
    u.hash = null; E.log(state, by(), 'Accès', `Code réinitialisé : ${u.login}`); save(); render();
  },
  deluser(el) {
    const u = state.users[+el.dataset.i];
    if (!confirm(`Supprimer l'accès ${u.login} ?`)) return;
    state.users.splice(+el.dataset.i, 1); E.log(state, by(), 'Accès', `Supprimé : ${u.login}`); save(); render();
  },
  adduser() {
    const login = $('#nuLogin').value.trim(), name = $('#nuName').value.trim() || login, role = $('#nuRole').value;
    if (!login) return toast('Nom d\'accès manquant');
    if (state.users.some(u => u.login.toLowerCase() === login.toLowerCase())) return toast('Ce nom existe déjà');
    state.users.push({ login, name, role, hash: null });
    E.log(state, by(), 'Accès', `Ajouté : ${login} (${role})`); save(); render();
  },
  export() { download(`planning-op-${E.todayISO()}.json`, JSON.stringify(state, null, 1), 'application/json'); },
  reset() {
    if (!confirm('Effacer TOUTES les données de cet appareil ?')) return;
    state = E.defaultState(); session = null; ssSet(SS_KEY, null); save(); render();
  },
  lgnext() { const l = $('#lgLogin').value.trim(); if (l) openLogin(2, l); },
  async lgcreate(el) {
    const a = $('#lgC1').value, b = $('#lgC2').value;
    if (a.length < 4) return toast('4 caractères minimum');
    if (a !== b) return toast('Les deux codes diffèrent');
    const u = state.users.find(x => x.login === el.dataset.l);
    u.hash = await hashCode(u.login, a);
    session = u.login; ssSet(SS_KEY, session);
    E.log(state, u.name, 'Accès', 'Code personnel créé'); save(); closeModal(); render();
  },
  async lgok(el) {
    const u = state.users.find(x => x.login === el.dataset.l);
    if (await hashCode(u.login, $('#lgCode').value) !== u.hash) return toast('Code incorrect');
    session = u.login; ssSet(SS_KEY, session); closeModal(); render();
  },
};

// ---------- Événements ----------
document.addEventListener('click', e => {
  const nav = e.target.closest('[data-nav]');
  if (nav) {
    const n = +nav.dataset.nav;
    ui.week = n === 0 ? E.mondayOf(E.todayISO()) : E.addDays(ui.week, 7 * n);
    return render();
  }
  const tab = e.target.closest('[data-view]');
  if (tab) { ui.view = tab.dataset.view; window.scrollTo(0, 0); return render(); }
  if (e.target.id === 'btnLogin') {
    if (isGrade()) { session = null; ssSet(SS_KEY, null); render(); toast('Déconnecté'); } else openLogin();
    return;
  }
  if (e.target.id === 'modal') return closeModal();
  const el = e.target.closest('[data-act]');
  if (el && el.tagName !== 'SELECT' && el.type !== 'checkbox' && ACTIONS[el.dataset.act]) ACTIONS[el.dataset.act](el);
});

document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.act === 'me') { ui.me = el.value; lsSet(ME_KEY, ui.me); render(); }
  else if (el.dataset.act === 'icsabs') { ui.icsAbs = el.checked; }
  else if (el.dataset.act === 'info') {
    state.info[el.dataset.id][el.dataset.f] = el.checked;
    E.log(state, by(), 'Agent', `${el.dataset.id} : ${el.dataset.f === 'cp' ? 'habilité CP' : 'gradé'} = ${el.checked ? 'oui' : 'non'}`);
    save();
  } else if (el.id === 'importFile' && el.files[0]) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const s = E.migrate(JSON.parse(r.result));
        if (!confirm('Remplacer les données de cet appareil par ce fichier ?')) return;
        state = s; save(); render(); toast('Données importées');
      } catch (err) { toast('Fichier invalide'); }
    };
    r.readAsText(el.files[0]);
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') return closeModal();
  if (e.key !== 'Enter') return;
  if (e.target.id === 'lgLogin') ACTIONS.lgnext();
  else if (e.target.id === 'lgCode') ACTIONS.lgok($('[data-act=lgok]'));
  else if (e.target.id === 'lgC2') ACTIONS.lgcreate($('[data-act=lgcreate]'));
});

render();
