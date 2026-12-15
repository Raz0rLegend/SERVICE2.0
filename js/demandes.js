/* SERVICE 2.0 — demandes des agents (RC spécial, échange) et notifications. */
'use strict';
// ---------- Demandes des agents et notifications ----------
const seenSet = () => { try { return new Set(JSON.parse(lsGet(SEEN_KEY) || '[]')); } catch (e) { return new Set(); } };
const myGroup = () => (session ? E.groupOf(normId(session), state) : '');
// demandes en attente visibles par le gradé connecté (son groupe, ou tout pour un admin)
const pendingForMe = () => (state.requests || []).filter(r => r.status === 'wait' &&
  (isAdmin() || E.groupOf(r.by, state) === myGroup() || (r.with && E.groupOf(r.with, state) === myGroup())));
// notifications de l'agent : réponses à ses demandes, échanges qui le concernent
const agentNotifs = () => (state.requests || []).filter(r => ui.me && ((r.by === ui.me && r.status !== 'wait') || (r.with === ui.me)));
// cloche : demandes (ici) + ce que les autres rubriques ajoutent (campagnes, bourse aux échanges…)
function notifCount() {
  const extra = HOOKS.notifCount.reduce((t, f) => t + (f() || 0), 0);
  if (isGrade()) return pendingForMe().length + extra;
  const seen = seenSet();
  return agentNotifs().filter(r => !seen.has(r.id + ':' + r.status)).length + extra;
}
function markSeen() {
  HOOKS.seen.forEach(f => f());
  if (isGrade()) return;
  const seen = seenSet(); agentNotifs().forEach(r => seen.add(r.id + ':' + r.status));
  lsSet(SEEN_KEY, JSON.stringify([...seen].slice(-500)));
  ui.bell = 0; $('#bellN').hidden = true;
}
const rqWhen = r => r.from === r.to ? `le ${E.DAYS[(E.parse(r.from).getUTCDay() + 6) % 7]} ${dmy(r.from)}` : `du ${dmy(r.from)} au ${dmy(r.to)}`;
const rqTitle = r => r.type === 'RC' ? `<b>${r.by}</b> · RC spécial ${rqWhen(r)}` : `<b>${r.by}</b> ⇄ <b>${r.with}</b> · échange ${rqWhen(r)}`;
const rqStatus = r => r.status === 'wait' ? '⏳ En attente de validation'
  : `${r.status === 'ok' ? '✅ Validée' : '❌ Refusée'} par ${esc(r.dec.by)} le ${fmtDT(r.dec.at)}${r.dec.note ? ' — ' + esc(r.dec.note) : ''}`;
// aperçu : ce que la validation va changer sur les semaines déjà publiées
function rqPreview(r) {
  return E.reqDates(r).map(date => {
    const W = E.mondayOf(date), wk = state.weeks[W], d = Math.round((E.parse(date) - E.parse(W)) / 864e5), j = `${E.DAYS[d]} ${dm(date)}`;
    if (!wk || !wk.cells[r.by] || (r.with && !wk.cells[r.with])) return `${j} : planning pas encore publié (appliqué à la génération)`;
    const ca = wk.cells[r.by][d];
    if (r.type === 'RC') return `${j} : ${r.by} ${ca} → RC${E.vacOf(state, ca) ? ` (${ca} à pourvoir)` : ''}`;
    const cb = wk.cells[r.with][d];
    wk.cells[r.by][d] = cb; wk.cells[r.with][d] = ca;
    const w = E.checkDay(state, W, d);
    wk.cells[r.by][d] = ca; wk.cells[r.with][d] = cb;
    return `${j} : ${r.by} ${ca} ⇄ ${r.with} ${cb}${w.length ? ' ⚠ ' + w.join(', ') : ''}`;
  });
}
// ---------- v2.1.7 : notifications déjà vues effaçables (propre au téléphone) + archives ----------
// Chaque rubrique déclare ses notifications : HOOKS.notifClear → clés vues encore affichées (effaçables),
// HOOKS.notifArch → [{ at, html }] pour les archives. Les archives ne gardent que les 60 derniers jours.
const CLR_KEY = 'planningOp.notifClr';
const clrSet = () => { try { return new Set(JSON.parse(lsGet(CLR_KEY) || '[]')); } catch (e) { return new Set(); } };
const isClr = k => clrSet().has(k);
function clrAdd(keys) { const s = clrSet(); keys.forEach(k => s.add(k)); lsSet(CLR_KEY, JSON.stringify([...s].slice(-800))); }
const xBtn = k => `<button class="nclr" data-act="nclr" data-k="${esc(k)}" aria-label="Effacer cette notification">✕</button>`;
HOOKS.notifClear = HOOKS.notifClear || []; HOOKS.notifArch = HOOKS.notifArch || [];
const ARCH_DAYS = 60;
function notifFoot() {
  const keys = [].concat(...HOOKS.notifClear.map(f => f() || []));
  const lim = Date.now() - ARCH_DAYS * 864e5;
  const arch = [].concat(...HOOKS.notifArch.map(f => f() || [])).filter(x => !x.at || Date.parse(x.at) >= lim).sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  let h = keys.length ? `<button class="nclrall" data-act="nclrall">🧹 Effacer les notifications déjà vues (${keys.length})</button>` : '';
  if (arch.length) h += archD('narch', `🗂 Archives des notifications (${arch.length})`, `<ul class="list narch">${arch.map(x => x.html).join('')}</ul><p class="hint">Les ${ARCH_DAYS} derniers jours, y compris les notifications effacées.</p>`);
  return h;
}
Object.assign(ACTIONS, {
  nclr(el) { clrAdd([el.dataset.k]); render(); },
  nclrall() { const keys = [].concat(...HOOKS.notifClear.map(f => f() || [])); clrAdd(keys); render(); toast(`${keys.length} notification${keys.length > 1 ? 's' : ''} effacée${keys.length > 1 ? 's' : ''} · toujours dans les archives`); },
});
// demandes : réponses passées → archives (les nouvelles réponses ne s'affichent qu'une fois, puis passent aux archives)
HOOKS.notifArch.push(() => {
  const reqs = state.requests || [];
  const done = isGrade() ? reqs.filter(r => r.status !== 'wait' && (isAdmin() || [r.by, r.with].some(x => x && E.groupOf(x, state) === myGroup())))
    : ui.me ? agentNotifs().filter(r => r.status !== 'wait') : [];
  return done.map(r => ({ at: (r.dec && r.dec.at) || r.at, html: archLine(r) }));
});

// ---------- Page des notifications : « Changements en attente » en gros, réponses rangées dans « Archives » ----------
const nDay = date => `${E.DAYS[(E.parse(date).getUTCDay() + 6) % 7]} ${dmy(date)}`;
const when = r => r.from === r.to ? nDay(r.from) : `du ${nDay(r.from)} au ${nDay(r.to)}`;
const kind = r => r.type === 'RC' ? 'RC spécial' : 'Échange de vacation';
const who = r => r.type === 'RC' ? `<b>${esc(r.by)}</b>` : `<b>${esc(r.by)}</b><span class="nx">⇄</span><b>${esc(r.with)}</b>`;
const stat = r => r.status === 'wait' ? '<span class="nst nst-w">⏳ En attente</span>'
  : r.status === 'ok' ? '<span class="nst nst-ok">✅ Validée</span>' : '<span class="nst nst-no">❌ Refusée</span>';

// un changement en attente : grande carte lisible avec l'aperçu et deux gros boutons
const pendingCard = r => `<div class="ncard">
  <div class="nkind">${kind(r)}</div>
  <div class="nwho">${who(r)}</div>
  <div class="nwhen">${when(r)}</div>
  <ul class="nprev">${rqPreview(r).map(l => `<li>${esc(l)}</li>`).join('')}</ul>
  ${r.motif ? `<div class="nmotif">« ${esc(r.motif)} »</div>` : ''}
  <div class="nmeta">Demandée le ${fmtDT(r.at)}</div>
  <div class="nbtns"><button class="btn danger" data-act="rqno" data-r="${r.id}">Refuser</button><button class="btn primary" data-act="rqok" data-r="${r.id}">Valider</button></div></div>`;

// une réponse passée : ligne compacte dans les archives
const archLine = r => `<li><span><span class="nline">${who(r)} · ${kind(r).toLowerCase()}</span><small>${when(r)}</small>
  <small>${r.dec ? `par ${esc(r.dec.by)} le ${fmtDT(r.dec.at)}${r.dec.note ? ' — ' + esc(r.dec.note) : ''}` : ''}</small></span>${stat(r)}</li>`;
// archives : simple lien discret en bas de page, déplié à la demande
const archD = (k, title, inner) => `<details class="arch-d" data-fold="${k}" ${folds[k] ? 'open' : ''}><summary>${title}</summary>${inner}</details>`;


function viewNotifs() {
  const reqs = state.requests || [];
  if (isGrade()) {
    const p = pendingForMe();
    let h = `<div class="card"><div class="nhead"><h2>Changements en attente</h2><span class="ncount ${p.length ? 'on' : ''}">${p.length}</span></div>
      ${p.length ? '' : '<div class="nempty">✓ Aucun changement en attente</div>'}
      <p class="hint">Demandes des agents de ton groupe (et celles qui le concernent par un échange). À la validation, le RC est verrouillé ou l'échange appliqué, puis l'agent est prévenu.</p></div>`;
    h += p.map(pendingCard).join('');
    const done = reqs.filter(r => r.status !== 'wait' && (isAdmin() || [r.by, r.with].some(x => x && E.groupOf(x, state) === myGroup()))).slice(-60).reverse();
    return HOOKS.notifTop.map(f => f()).join('') + h + notifFoot();
  }
  if (!ui.me) return '<div class="card empty">Choisis d\'abord ton indicatif.<br><button class="btn primary" data-act="idpick">Choisir mon indicatif</button></div>';
  const mine = agentNotifs().concat(reqs.filter(r => r.by === ui.me && r.status === 'wait'));
  const wait = mine.filter(r => r.status === 'wait'), done = mine.filter(r => r.status !== 'wait').slice(-60).reverse();
  let h = `<div class="card"><div class="nhead"><h2>Mes demandes en attente</h2><span class="ncount ${wait.length ? 'on' : ''}">${wait.length}</span></div>
    ${wait.length ? `<ul class="list narch">${wait.map(archLine).join('')}</ul>` : '<div class="nempty">✓ Rien en attente</div>'}</div>`;
  const fresh = done.filter(r => !seenSet().has(r.id + ':' + r.status));
  if (fresh.length) h += `<div class="card"><div class="nhead"><h2>Nouvelles réponses</h2><span class="ncount on">${fresh.length}</span></div><ul class="list narch">${fresh.map(archLine).join('')}</ul></div>`;
  return HOOKS.notifTop.map(f => f()).join('') + h + `<button class="btn primary wide" data-act="go" data-p="newreq">＋ Faire une demande</button>` + notifFoot();
}

const NOTIF_CSS = `.arch-d { margin: 16px 4px 6px; color: var(--muted); } .arch-d > summary { list-style: none; cursor: pointer; font-size: 12px; letter-spacing: .05em; padding: 6px 0; }
  .arch-d > summary::-webkit-details-marker { display: none; } .arch-d > summary::before { content: '▸ '; } .arch-d[open] > summary::before { content: '▾ '; }
  .arch-d .list { opacity: .75; font-size: 13px; }
  .nclr { flex: none; border: 0; background: none; color: var(--muted); font-size: 16px; padding: 4px 8px; margin: -4px -6px -4px 4px; border-radius: 8px; cursor: pointer; }
  .nclr:active { background: var(--card2); }
  .nclrall { display: block; margin: 14px auto 0; border: 0; background: none; color: var(--muted); font-size: 13px; padding: 8px 12px; border-radius: 10px; cursor: pointer; }
  .nclrall:active { background: var(--card2); }
  .nhead { display: flex; align-items: center; gap: 10px; } .nhead h2 { flex: 1; margin: 0; font-size: 15px; letter-spacing: .06em; color: var(--text); }
  .ncount { min-width: 32px; height: 32px; padding: 0 10px; border-radius: 16px; display: grid; place-items: center; font-weight: 800; font-size: 17px; background: var(--card2); color: var(--muted); }
  .ncount.on { background: var(--red); color: #fff; }
  .nempty { font-size: 19px; font-weight: 700; color: var(--ok); text-align: center; padding: 18px 0 8px; }
  .ncard { background: var(--card); border-radius: var(--radius); padding: 16px; margin-bottom: 12px; border-left: 5px solid var(--warn); box-shadow: 0 4px 14px rgba(0,0,0,.22); }
  .nkind { font-size: 12px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: var(--warn); }
  .nwho { font-size: 24px; margin: 4px 0 2px; display: flex; align-items: center; gap: 10px; } .nwho .nx { color: var(--muted); font-size: 20px; }
  .nwhen { font-size: 16px; font-weight: 600; margin-bottom: 8px; }
  .nprev { list-style: none; margin: 0 0 8px; padding: 8px 10px; border-radius: 10px; background: var(--field); font-size: 15px; }
  .nprev li { padding: 3px 0; }
  .nmotif { font-size: 15px; font-style: italic; margin-bottom: 6px; } .nmeta { font-size: 12.5px; color: var(--muted); }
  .nbtns { display: flex; gap: 10px; margin-top: 12px; } .nbtns .btn { flex: 1; height: 48px; font-size: 16px; }
  .narch li > span { display: flex; flex-direction: column; gap: 2px; } .narch .nline { font-size: 15px; display: flex; gap: 6px; align-items: center; flex-wrap: wrap; } .narch .nx { color: var(--muted); }
  .nst { flex: none; font-size: 12px; font-weight: 700; padding: 3px 9px; border-radius: 10px; white-space: nowrap; }
  .nst-w { background: rgba(245,185,66,.16); color: var(--warn); } .nst-ok { background: rgba(61,220,151,.14); color: var(--ok); } .nst-no { background: rgba(255,107,107,.14); color: var(--danger); }
  html.jour .nst-w, html.jour .nkind { color: #8a5a00; } html.jour .nst-ok, html.jour .nempty { color: #1f7a4a; } html.jour .ncard { border-left-color: #d99a00; }`;
addCss(NOTIF_CSS);

function viewNewreq() {
  let h = '';
  const reqs = state.requests || [];
  const canSend = !!Sync.tk() && !!Crypt.code;
  if (!ui.me) return '<div class="card empty">Choisis d\'abord ton indicatif.<br><button class="btn primary" data-act="idpick">Choisir mon indicatif</button></div>';
  const others = E.allAgents(state).filter(id => id !== ui.me && !(state.info[id] || {}).grade && !(state.settings.fixed || {})[id]);
  const t = E.addDays(E.todayISO(), 1);
  h += `<div class="card"><h2>Nouvelle demande — ${esc(ui.me)}</h2>
    ${canSend ? '' : '<p class="hint" style="color:var(--danger)">Les demandes ne sont pas encore ouvertes sur ce téléphone (enregistrement partagé non activé par l\'administrateur).</p>'}
    <label class="f">Type<select id="rqType"><option value="RC">RC spécial</option><option value="ECH">Échange de vacation avec un collègue</option></select></label>
    <label class="f" id="rqWithL" hidden>Avec (prend ta place, tu prends la sienne)<select id="rqWith">${others.map(id => `<option>${id}</option>`).join('')}</select></label>
    <label class="f">Jour<input type="date" id="rqDate" value="${t}" min="${E.todayISO()}"></label>
    <div id="rqPrev" class="rqprev"></div>
    <label class="f">Motif (facultatif)<input id="rqMotif" maxlength="120"></label>
    <button class="btn primary wide" data-act="rqsend" ${canSend ? '' : 'disabled'}>Envoyer aux gradés</button></div>`;
  const mine = reqs.filter(r => r.by === ui.me || r.with === ui.me).slice(-30).reverse();
  h += `<div class="card"><h2>Mes demandes</h2><ul class="list">${mine.map(r => `<li><span>${rqTitle(r)}${r.motif ? `<br><small>${esc(r.motif)}</small>` : ''}<br><small>${r.with === ui.me ? `Demande de ${r.by} · ` : ''}${rqStatus(r)}</small></span>
      ${r.status === 'wait' && r.by === ui.me && canSend ? `<button class="btn small danger" data-act="rqcancel" data-r="${r.id}">Annuler</button>` : ''}</li>`).join('') || '<li><small>Aucune demande.</small></li>'}</ul>
    <p class="hint">La réponse s'affiche ici avec la 🔔 dès qu'un gradé a validé ou refusé (l'appli se met à jour toute seule quand elle est ouverte).</p></div>`;
  return h;
}

// Aperçu en direct dans le formulaire : ce que l'agent donne et ce qu'il reçoit
function rqLive() {
  const box = $('#rqPrev'); if (!box) return;
  const type = $('#rqType').value, date = $('#rqDate').value, w = $('#rqWith').value;
  if (!date || !ui.me) { box.innerHTML = ''; return; }
  const W = E.mondayOf(date), wk = state.weeks[W], d = Math.round((E.parse(date) - E.parse(W)) / 864e5);
  if (!wk || !wk.cells[ui.me]) { box.innerHTML = `<small>Le planning du ${dm(date)} n'est pas encore publié : la demande sera appliquée à sa génération.</small>`; return; }
  const pos = (id, c) => { const hr = E.hoursFor(state, id, W, c);
    return `<span class="pill ${catClass(c)}">${esc(codeLabel(c) || '—')}</span> <small>${hr ? `${hr.start}–${hr.end}` : esc(vacLabel(c) || '')}</small>`; };
  const mine = wk.cells[ui.me][d];
  if (type === 'RC') { box.innerHTML = `<div class="rqline"><span>Ce jour-là</span>${pos(ui.me, mine)}</div><div class="rqline"><span>Deviendrait</span>${pos(ui.me, 'RC')}</div>`; return; }
  if (!w || !wk.cells[w]) { box.innerHTML = ''; return; }
  const his = wk.cells[w][d];
  wk.cells[ui.me][d] = his; wk.cells[w][d] = mine;
  const warn = E.checkDay(state, W, d);
  wk.cells[ui.me][d] = mine; wk.cells[w][d] = his;
  box.innerHTML = `<div class="rqline"><span>Tu donnes</span>${pos(ui.me, mine)}</div>
    <div class="rqline"><span>Tu reçois (${esc(w)})</span>${pos(w, his)}</div>
    ${mine === his ? '<small>⚠ Vous avez la même position ce jour-là.</small>' : ''}${warn.length ? `<small>⚠ ${esc(warn.join(' · '))}</small>` : ''}`;
}
Object.assign(PAGES, { newreq: viewNewreq, notifs: viewNotifs });
Object.assign(ACTIONS, {
  rqsend() {
    const type = $('#rqType').value, w = type === 'ECH' ? $('#rqWith').value : null;
    const from = $('#rqDate').value, to = from;
    if (!from) return toast('Choisis le jour');
    if (from < E.todayISO()) return toast('Date passée');
    if (type === 'ECH' && !w) return toast('Choisis le collègue');
    if (type === 'ECH') { const why = E.swapSaut(state, ui.me, w, from); if (why) return toast(`Échange impossible : ${why}`); }
    const r = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), type, by: ui.me, with: w, from, to,
      motif: $('#rqMotif').value.trim(), at: new Date().toISOString(), status: 'wait' };
    E.addRequest(state, r);
    commit(`Demande ${ui.me} : ${type === 'RC' ? 'RC spécial' : 'échange avec ' + w}`); render(); toast('Demande envoyée aux gradés');
  },
  rqcancel(el) {
    if (!confirm('Annuler cette demande ?')) return;
    state.requests = state.requests.filter(r => !(r.id === el.dataset.r && r.status === 'wait' && r.by === ui.me));
    E.log(state, ui.me, 'Demande agent', 'Demande annulée'); commit(`Demande annulée — ${ui.me}`); render();
  },
  async rqok(el) {
    await Sync.refresh(true);
    const res = E.decideRequest(state, el.dataset.r, true, by());
    if (!res.ok) { render(); return toast(res.msg); }
    commit('Demande validée'); render();
    toast(res.warnings.length ? '✅ Validée — ⚠ ' + res.warnings.join(' · ') : '✅ Demande validée, l\'agent est prévenu');
  },
  async rqno(el) {
    const note = prompt('Motif du refus (facultatif)');
    if (note === null) return;
    await Sync.refresh(true);
    const res = E.decideRequest(state, el.dataset.r, false, by(), note.trim());
    if (!res.ok) { render(); return toast(res.msg); }
    commit('Demande refusée'); render(); toast('Demande refusée, l\'agent est prévenu');
  },
});
