/* SERVICE 2.0 — v2.4.0 : vues plus simples au téléphone (validées sur maquette le 16/12/2026).
   • Mon planning : « Mon prochain service » en tête, la semaine sur une ligne, « Mes demandes » (RC ou échange, bourse,
     souhaits) avec l'état des demandes en cours, compteurs compacts.
   • Opérationnel : bascule Jour / Semaine. Jour = une seule journée lisible, qu'on fait défiler d'un geste (vue par défaut
     des agents) ; Semaine = le tableau habituel, ouvert sur la colonne du jour. Mon indicatif en or partout.
   Aucune donnée nouvelle : tout est lu dans le planning existant. */
'use strict';
(() => {
  const DOW = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  const DOWs = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
  const dIdx = date => (E.parse(date).getUTCDay() + 6) % 7;
  const OFF = new Set(['R', 'RC', 'CA', 'M', 'AT', 'RP', 'RF', 'F']);
  const OFFNAME = { R: 'repos', RC: 'RC', CA: 'congé', M: 'maladie', AT: 'accident du travail' };
  const codeAt = (id, date) => { const W = E.mondayOf(date), wk = state.weeks[W]; return wk && wk.cells[id] ? { W, d: dIdx(date), c: wk.cells[id][dIdx(date)] } : null; };
  const works = (id, x) => !!x && !!x.c && !OFF.has(x.c) && !!(E.vacOf(state, x.c) || E.hoursFor(state, id, x.W, x.c));
  const nowHM = () => new Date().toTimeString().slice(0, 5);
  const fmtJ = date => `${cap1(DOW[dIdx(date)])} ${dm(date)}`;
  const hours = (id, x) => { const v = E.vacOf(state, x.c); if (v && v.start) return `${v.start.replace(':', 'h')} – ${v.end.replace(':', 'h')}`; const hr = E.hoursFor(state, id, x.W, x.c); return hr ? `${hr.start.replace(':', 'h')} – ${hr.end.replace(':', 'h')}` : ''; };
  const mates = (id, x) => { const wk = state.weeks[x.W]; return wk && E.isPS(state, x.c || '') ? E.whoAll(wk, x.c, x.d).filter(m => m !== id) : []; };

  addCss(`
/* ----- Mon planning ----- */
.nx-card{background:var(--card);border-radius:16px;padding:14px;margin:0 0 10px;border:1px solid var(--line)}
.nx-lbl{font-size:11.5px;letter-spacing:.09em;text-transform:uppercase;color:var(--muted);font-weight:700;margin:0 0 8px}
.nx-big{display:flex;align-items:center;gap:14px}
.nx-vac{min-width:74px;height:58px;padding:0 10px;border-radius:14px;display:grid;place-items:center;font-size:24px;font-weight:800;color:#111;background:var(--chrome);box-shadow:0 0 0 2px var(--red)}
.nx-big b{display:block;font-size:20px}
.nx-big span{color:var(--muted);font-size:14px}
.nx-sub{margin-top:10px;font-size:14px}
.nx-sub b{color:#e8b931}
html.jour .nx-sub b{color:#9a6b00}
.nx-head{display:flex;align-items:center;gap:6px;margin:0 0 8px}
.nx-head .nx-lbl{margin:0;flex:1}
.nx-head button{width:36px;height:32px;border-radius:9px;border:1px solid var(--line);background:none;color:inherit;font-size:16px}
.nx-head button:disabled{opacity:.3}
.nx-strip{display:grid;grid-template-columns:repeat(7,1fr);gap:5px}
.nx-strip button{border-radius:10px;padding:6px 0;text-align:center;background:rgba(127,127,127,.08);border:1px solid var(--line);color:inherit;font:inherit;min-height:48px}
.nx-strip small{display:block;font-size:11px;color:var(--muted)}
.nx-strip b{font-size:12.5px}
.nx-strip .off b{color:var(--muted);font-weight:600}
.nx-strip .wk{background:#203a63;border-color:#2e5591;color:#fff}
.nx-strip .wk small{color:#b9cbe8}
html.jour .nx-strip .wk{background:#dbe7fb;border-color:#9fbbe8;color:#0d2c5a}
html.jour .nx-strip .wk small{color:#46608a}
.nx-strip .td{box-shadow:0 0 0 2px #e8b931}
.nx-strip .sel{outline:2px solid var(--text,#fff);outline-offset:1px}
.nx-day{margin-top:10px;font-size:14px;line-height:1.45}
.nx-day small{color:var(--muted)}
.nx-hub{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.nx-hub button{min-height:64px;border-radius:13px;background:rgba(127,127,127,.08);border:1px solid var(--line);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font:inherit;font-size:12.5px;font-weight:600;color:inherit;line-height:1.15;text-align:center}
.nx-hub svg{width:21px;height:21px}
.nx-req{display:flex;align-items:center;gap:10px;font-size:13.5px;padding:9px 0;border-top:1px solid var(--line)}
.nx-req:first-child{border-top:0}
.nx-req span{flex:1;min-width:0}
.nx-req i{font-style:normal;font-size:12px;font-weight:700;padding:3px 9px;border-radius:9px;white-space:nowrap}
.nx-w{background:#3a2a14;color:#ffcf8a}.nx-ok{background:#173a22;color:#7be29a}.nx-no{background:#3d1717;color:#ff9a90}
html.jour .nx-w{background:#fff1d6;color:#7a4b00}html.jour .nx-ok{background:#ddf5e4;color:#11662f}html.jour .nx-no{background:#fde2e0;color:#a3201a}
.nx-all{display:block;margin-top:6px;background:none;border:0;color:#6fa8ff;font:inherit;font-size:13.5px;padding:6px 0}
.nx-cnt{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 10px}
.nx-cnt button{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:10px 12px;display:flex;align-items:center;justify-content:space-between;font:inherit;color:inherit}
.nx-cnt span{font-size:13px;color:var(--muted)}
.nx-cnt b{font-size:20px}
/* ----- Opérationnel ----- */
.ox-seg{display:flex;border:1px solid var(--line);border-radius:11px;padding:3px;gap:3px;margin:2px 0 10px}
.ox-seg button{flex:1;padding:8px;border-radius:8px;font:inherit;font-weight:700;font-size:14px;color:var(--muted);background:none;border:0}
.ox-seg button.on{background:var(--chrome);color:#111}
html.jour .ox-seg button.on{background:#000;color:#eee}
.ox-days{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin:0 0 10px}
.ox-days button{text-align:center;padding:6px 0;border-radius:10px;font:inherit;font-size:12px;color:var(--muted);background:none;border:0}
.ox-days b{display:block;font-size:16px;color:var(--text,#ddd)}
.ox-days .on{background:var(--chrome);color:#333}.ox-days .on b{color:#111}
html.jour .ox-days .on{background:#000;color:#ccc}html.jour .ox-days .on b{color:#fff}
.ox-days .td{box-shadow:inset 0 -3px 0 var(--red)}
.ox-title{font-size:17px;font-weight:700;margin:0 2px 8px}
.ox-blk{font-size:12.5px;font-weight:700;padding:6px 9px;border-radius:5px;margin:12px 0 4px;background:rgba(127,127,127,.12);border-left:3px solid #5b8def}
.ox-blk.aft{border-left-color:#e8963a}
.ox-row{display:grid;grid-template-columns:64px 1fr;align-items:center;gap:8px;padding:3px 0}
.ox-row > span.code{text-align:center;padding:6px 0;border-radius:8px;font-weight:700;font-size:13px}
.ox-names{display:flex;gap:6px;flex-wrap:wrap}
.ox-names .mate{padding:5px 10px;border-radius:8px;font-weight:600;font-size:14px;background:rgba(127,127,127,.16)}
.ox-names .mate{border:1px solid transparent}
html.jour .ox-names .mate{background:#ececf0;border-color:#d6d6dc}
.ox-names .mate.unfilled{background:rgba(226,72,61,.18);color:#ff8a80}
.ox-empty{color:var(--muted);text-align:center;padding:30px 10px}
/* mon indicatif en or, partout */
[data-me]{background:#e8b931!important;color:#111!important;border-radius:7px;box-shadow:0 0 0 2px rgba(255,255,255,.25)}
/* colonne du jour dans le tableau de la semaine */
table.grid .ox-td{background-color:rgba(232,185,49,.09)}
table.grid th.ox-td{box-shadow:inset 0 3px 0 #e8b931;color:#e8b931}
table.grid thead th.ox-td,table.grid .sticky.ox-td{background-color:var(--thead);background-image:linear-gradient(rgba(232,185,49,.09),rgba(232,185,49,.09))}
html.jour table.grid th.ox-td{color:#9a6b00}
#btnPlus{display:none!important}
`);

  /* ===================== Mon planning ===================== */
  const baseMoi = VIEWS.moi;
  let moiW = 0, moiSel = null;
  function nextService(id) {
    const today = E.todayISO(), t = nowHM();
    for (let i = 0; i < 35; i++) {
      const date = E.addDays(today, i), x = codeAt(id, date);
      if (!x) { if (i === 0) continue; return { none: true, date }; }
      if (!works(id, x)) continue;
      if (i === 0) { const v = E.vacOf(state, x.c), end = v && v.end; if (end && end > (v.start || '') && t >= end) continue; }   /* service de jour déjà terminé */
      return { date, x, i };
    }
    return null;
  }
  function viewMoi2() {
    const ids = E.allAgents(state), me = ui.me;
    let h = '';
    if (isOwnerDev()) {
      h += `<div class="nx-card"><label class="f" style="margin:0">Indicatif affiché<select data-act="me">${ids.map(id => `<option ${id === me ? 'selected' : ''}>${id}</option>`).join('')}</select></label></div>`;
    } else if (!ids.includes(me)) return baseMoi();
    if (!ids.includes(me)) return h + baseMoi();

    /* --- mon prochain service --- */
    const n = nextService(me);
    h += '<div class="nx-card"><div class="nx-lbl">Mon prochain service</div>';
    if (!n || n.none) h += `<p class="hint" style="margin:0">${n && n.none ? `Planning publié jusqu'au ${dm(E.addDays(n.date, -1))} : rien de prévu d'ici là.` : 'Planning pas encore publié.'}</p>`;
    else {
      const when = n.i === 0 ? 'aujourd\'hui' : n.i === 1 ? 'demain' : `dans ${n.i} jours`;
      const v = E.vacOf(state, n.x.c), live = n.i === 0 && v && v.start && nowHM() >= v.start;
      const mt = mates(me, n.x);
      h += `<div class="nx-big"><div class="nx-vac">${esc(codeLabel(n.x.c))}</div><div><b>${n.i === 0 ? 'Aujourd\'hui' : n.i === 1 ? 'Demain' : fmtJ(n.date)}</b><span>${esc(hours(me, n.x))}${n.i > 1 ? ' · ' + when : ''}${live ? ' · en cours' : ''}</span></div></div>`;
      if (mt.length) h += `<div class="nx-sub">Avec <b>${mt.map(m => esc(idNom(m))).join(' + ')}</b></div>`;
      /* jours d'ici là */
      const between = []; for (let i = 1; i < n.i; i++) { const date = E.addDays(E.todayISO(), i), x = codeAt(me, date); if (x) between.push([date, x.c]); }
      if (between.length) {
        const allR = between.every(([, c]) => c === 'R');
        const names = between.map(([date]) => DOW[dIdx(date)]);
        const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' et ' + names[names.length - 1] : names[0];
        h += `<div class="nx-sub">${allR ? `Repos ${list}` : between.map(([date, c]) => `${DOW[dIdx(date)]} ${OFFNAME[c] || c}`).join(' · ')}</div>`;
      }
    }
    h += '</div>';

    /* --- ma semaine sur une ligne --- */
    const W0 = E.mondayOf(E.todayISO()), W = E.addDays(W0, 7 * moiW), wk = state.weeks[W];
    h += `<div class="nx-card"><div class="nx-head"><div class="nx-lbl">Semaine du ${dm(W)}</div>
      <button data-act="nxw" data-dw="-1" ${moiW <= 0 ? 'disabled' : ''} aria-label="Semaine précédente">‹</button><button data-act="nxw" data-dw="1" ${moiW >= 3 ? 'disabled' : ''} aria-label="Semaine suivante">›</button></div>`;
    if (!wk || !wk.cells[me]) h += '<p class="hint" style="margin:0">Pas encore publiée.</p>';
    else {
      const today = E.todayISO(); if (moiSel == null || E.mondayOf(moiSel) !== W) moiSel = W === W0 ? today : W;
      h += '<div class="nx-strip">' + [0, 1, 2, 3, 4, 5, 6].map(d => { const date = E.addDays(W, d), x = { W, d, c: wk.cells[me][d] };
        return `<button data-act="nxd" data-date="${date}" class="${works(me, x) ? 'wk' : 'off'}${date === today ? ' td' : ''}${date === moiSel ? ' sel' : ''}"><small>${DOWs[d]}</small><b>${esc(codeLabel(x.c) || '·')}</b></button>`; }).join('') + '</div>';
      const x = codeAt(me, moiSel);
      if (x) { const mt = mates(me, x), hr = hours(me, x);
        h += `<div class="nx-day"><b>${fmtJ(moiSel)}</b> · ${esc(vacLabel(x.c))}${hr && !E.vacOf(state, x.c) ? ` · ${esc(hr)}` : ''}${mt.length ? `<br><small>avec ${mt.map(m => `${esc(idNom(m))}${(state.info[m] || {}).grade ? ' ★' : ''}`).join(' + ')}</small>` : ''}</div>`; }
    }
    h += '</div>';

    /* --- mes demandes --- */
    if (!isGrade()) {
      const IC = {
        plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
        swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3l4 4-4 4M21 7H9M7 21l-4-4 4-4M3 17h12"/></svg>',
        sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2"/></svg>',
      };
      const today = E.todayISO();
      const reqs = (state.requests || []).filter(r => (r.by === me || r.with === me) && (r.status === 'wait' || (r.to || r.from) >= today))
        .sort((a, b) => (a.status === 'wait' ? 0 : 1) - (b.status === 'wait' ? 0 : 1) || (a.from || '').localeCompare(b.from || ''));
      const lab = r => `${r.type === 'RC' ? 'RC' : 'Échange'} ${r.from === r.to ? DOW[dIdx(r.from)] + ' ' + dm(r.from) : `du ${dm(r.from)} au ${dm(r.to)}`}${r.type !== 'RC' ? ` avec ${esc(r.by === me ? r.with : r.by)}` : ''}`;
      const st = r => r.status === 'wait' ? '<i class="nx-w">en attente</i>' : r.status === 'ok' ? '<i class="nx-ok">acceptée ✓</i>' : '<i class="nx-no">refusée</i>';
      h += `<div class="nx-card"><div class="nx-lbl">Mes demandes</div><div class="nx-hub">
        <button data-act="go" data-p="newreq">${IC.plus}RC ou<br>échange</button>
        <button data-act="go" data-p="bourse">${IC.swap}Bourse</button>
        <button data-act="go" data-p="souhaits">${IC.sun}Souhaits<br>de repos</button></div>`;
      if (reqs.length) h += `<div style="margin-top:8px">${reqs.slice(0, 4).map(r => `<div class="nx-req"><span>${lab(r)}</span>${st(r)}</div>`).join('')}</div>`;
      h += `<button class="nx-all" data-act="bell">Toutes mes demandes et réponses ›</button></div>`;
    }

    /* --- compteurs --- */
    const y = E.todayISO().slice(0, 4), b = E.balance(state, me, y);
    h += `<div class="nx-cnt"><button data-act="bal" data-id="${esc(me)}" data-y="${y}"><span>CA restants</span><b>${b.ca}</b></button><button data-act="bal" data-id="${esc(me)}" data-y="${y}"><span>RC restants</span><b>${b.rc}</b></button></div>`;

    /* --- Google Agenda (inchangé), replié --- */
    h += `<details class="nx-card"><summary class="nx-lbl" style="margin:0;cursor:pointer">Exporter vers mon agenda</summary>
      <label class="chk" style="margin-top:10px"><input type="checkbox" data-act="icsabs" ${ui.icsAbs ? 'checked' : ''}> Inclure repos, CA et maladie</label>
      <button class="btn primary" data-act="ics">Exporter mon planning (.ics)</button>
      <p class="hint">Sur ordinateur : Google Agenda → Paramètres → Importer. Sur iPhone : ouvrir le fichier l'ajoute au Calendrier.</p></details>`;
    return h;
  }
  VIEWS.moi = viewMoi2;
  ACTIONS.nxw = el => { moiW = Math.max(0, Math.min(3, moiW + +el.dataset.dw)); moiSel = null; render(); };
  ACTIONS.nxd = el => { moiSel = el.dataset.date; render(); };

  /* ===================== Opérationnel ===================== */
  const baseOps = VIEWS.ops, MODE_KEY = 'planningOp.opsMode';
  const mode = () => lsGet(MODE_KEY) || (isGrade() ? 'semaine' : 'jour');
  let day = null;   /* index du jour affiché (0 = lundi) dans ui.week */
  const meAttr = h => ui.me ? h.split(`data-id="${ui.me}"`).join(`data-id="${ui.me}" data-me="1"`) : h;
  const seg = () => `<div class="ox-seg"><button data-act="oxm" data-m="jour" class="${mode() === 'jour' ? 'on' : ''}">Jour</button><button data-act="oxm" data-m="semaine" class="${mode() === 'semaine' ? 'on' : ''}">Semaine</button></div>`;

  function viewDay() {
    const W = ui.week, wk = state.weeks[W];
    const today = E.todayISO(), tW = E.mondayOf(today);
    if (day == null) day = W === tW ? dIdx(today) : 0;
    let h = '<div class="ox-days">' + [0, 1, 2, 3, 4, 5, 6].map(d => { const date = E.addDays(W, d);
      return `<button data-act="oxd" data-d="${d}" class="${d === day ? 'on' : ''}${date === today ? ' td' : ''}">${DOWs[d]}<b>${+date.slice(8)}</b></button>`; }).join('') + '</div>';
    if (!wk) return h + notGenerated();
    const date = E.addDays(W, day), morning = E.morningGroup(state, W), aft = morning === 'A' ? 'B' : 'A';
    h += `<div class="ox-title">${fmtJ(date)}</div>`;
    const db = dispBlocks(date, date); let any = false;
    for (const b of db.blocks) {
      const rows = b.vacs.map(v => {
        const x = db.ext[v]; if (x && !x.occ && !(x.from <= date && date <= x.to)) return '';
        const crew = E.whoAll(wk, v, day), cap = E.capOf(state, v);
        if (!crew.length && (E.removedOn(state, v, date) || E.droppable(state).includes(v) || (x && x.occ))) return '';
        const cls = catClass(v);
        const names = crew.map(id => crewSpan(id, W, day, '')).join('') + (crew.length < cap && isGrade() ? `<span class="mate unfilled" data-act="fill" data-v="${v}" data-d="${day}">à pourvoir</span>` : crew.length < cap && !crew.length ? '<span class="mate unfilled">non pourvu</span>' : '');
        return `<div class="ox-row"><span class="code ${cls}">${esc(codeLabel(v))}</span><div class="ox-names">${names}</div></div>`;
      }).join('');
      if (!rows) continue; any = true;
      const g = b.shift === 'M' ? morning : b.shift === 'A' ? aft : '';
      h += `<div class="ox-blk ${b.shift === 'A' ? 'aft' : ''}">${b.label}${g ? ` · groupe ${g}` : ''}</div>` + rows;
    }
    const urg = (state.urgents || []).filter(u => u.from <= date && date <= E.uEnd(u));
    if (urg.length) { any = true; h += '<div class="ox-blk">Services d\'urgence et CHPG</div>' + [...new Set(urg.map(u => u.code))].map(code => {
      const crew = E.whoAll(wk, code, day); return `<div class="ox-row"><span class="code ${catClass(code)}">${esc(codeLabel(code))}</span><div class="ox-names">${crew.map(id => crewSpan(id, W, day, '')).join('') || '<span class="hint">—</span>'}</div></div>`; }).join(''); }
    const fx = Object.keys(state.settings.fixed || {}).filter(id => wk.cells[id] && works(id, { W, d: day, c: wk.cells[id][day] }));
    if (fx.length) { any = true; h += '<div class="ox-blk">Hors rotation</div>' + fx.map(id => `<div class="ox-row"><span class="code ${catClass(wk.cells[id][day])}">${esc(codeLabel(wk.cells[id][day]))}</span><div class="ox-names">${crewSpan(id, W, day, '')}</div></div>`).join(''); }
    // v2.8.1 : les DISPO du jour, matin et après-midi (DISPO d'abord, puis DISPO2)
    const dR = c => (c === 'DISPO' ? 0 : 1);
    const dRows = [['M', 'Matin'], ['A', 'Aprèm']].map(([sh, lb]) => { const ids = Object.keys(wk.cells).filter(id => E.DISPO_CODES.includes(wk.cells[id][day]) && E.shiftFor(state, id, W) === sh)
      .sort((a, b) => dR(wk.cells[a][day]) - dR(wk.cells[b][day]) || a.localeCompare(b, 'fr', { numeric: true }));
      return ids.length ? `<div class="ox-row"><span class="code v-DI">${lb}</span><div class="ox-names">${ids.map(id => crewSpan(id, W, day, '')).join('')}</div></div>` : ''; }).join('');
    if (dRows) { any = true; h += '<div class="ox-blk">Disponibilité</div>' + dRows; }
    if (!any) h += '<div class="ox-empty">Rien de prévu ce jour-là.</div>';
    return h;
  }
  VIEWS.ops = () => {
    if (mode() === 'jour') return seg() + meAttr(viewDay());
    const h = seg() + meAttr(baseOps());
    setTimeout(decorateWeek, 0);
    return h;
  };
  /* tableau de la semaine : colonne du jour surlignée, et la vue s'ouvre dessus */
  let scrolledFor = null;
  function decorateWeek() {
    const tbl = document.querySelector('#view table.grid'); if (!tbl) return;
    const today = E.todayISO(); if (E.mondayOf(today) !== ui.week) return;
    const col = dIdx(today) + 1;
    tbl.querySelectorAll('tr').forEach(tr => { if (tr.classList.contains('blockrow')) return; const c = tr.children[col]; if (c) c.classList.add('ox-td'); });
    const wrap = tbl.closest('.tablewrap'), th = tbl.querySelector('thead tr')?.children[col];
    if (wrap && th && scrolledFor !== ui.week + today) { scrolledFor = ui.week + today; const sticky = tbl.querySelector('thead th.sticky')?.offsetWidth || 0; wrap.scrollLeft = Math.max(0, th.offsetLeft - sticky - 8); }
  }
  ACTIONS.oxm = el => { lsSet(MODE_KEY, el.dataset.m); render(); };
  ACTIONS.oxd = el => { day = +el.dataset.d; render(); };
  /* glisser le doigt en vue Jour : jour suivant / précédent (et semaine suivante après dimanche) */
  { let sx = 0, sy = 0, t0 = 0;
    document.addEventListener('touchstart', e => { if (ui.view !== 'ops' || mode() !== 'jour' || ui.page || !e.target.closest('#view')) return; sx = e.touches[0].clientX; sy = e.touches[0].clientY; t0 = Date.now(); }, { passive: true });
    document.addEventListener('touchend', e => {
      if (!t0) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy, dt = Date.now() - t0; t0 = 0;
      if (dt > 600 || Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * .6) return;
      const step = dx < 0 ? 1 : -1; let d = (day ?? 0) + step;
      if (d > 6) { ui.week = E.addDays(ui.week, 7); d = 0; } else if (d < 0) { ui.week = E.addDays(ui.week, -7); d = 6; }
      day = d; render();
    }, { passive: true });
  }
  /* changement de semaine (flèches du haut) : la vue Jour garde le même jour de la semaine */
})();
