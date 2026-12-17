/* SERVICE 2.0 — v2.6.0 : échange express entre deux agents, en deux touches.
   Gradé : toucher une case (vue Jour, Semaine ou Par agent) → « ⇄ Échanger » → toucher l'autre agent du même jour : les deux
   positions basculent aussitôt (matin ⇄ après-midi, 5 h ⇄ 7 h…). Un bouton « Annuler » reste 10 secondes dans le bandeau.
   Un appui long sur une case passe directement en mode échange. Si une demande d'échange des deux agents attend pour ce jour,
   elle est validée du même coup.
   Agent : toucher sa propre case → « ⇄ Proposer un échange » → toucher le collègue : la demande part aux gradés (après confirmation). */
'use strict';
(() => {
  addCss(`
#swBar{position:fixed;left:10px;right:10px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:60;display:flex;align-items:center;gap:10px;
  padding:12px 14px;border-radius:14px;background:#1f3b73;color:#fff;font-size:14.5px;box-shadow:0 8px 24px rgba(0,0,0,.45)}
#swBar[hidden]{display:none}
#swBar b{font-weight:700}
#swBar .t{flex:1;min-width:0;line-height:1.3}
#swBar small{display:block;opacity:.85;font-size:12.5px}
#swBar button{border:0;border-radius:10px;padding:9px 13px;font:inherit;font-weight:700;background:#fff;color:#1f3b73;flex:none}
#swBar.done{background:#1d5c34}
#swBar.done button{color:#1d5c34}
.cell.swsel,.mate.swsel{outline:3px solid #4d8dff;outline-offset:-3px;border-radius:6px;background:rgba(77,141,255,.28)!important}
td.cell[data-act=cell],.mate[data-act=cell]{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
body.swmode .cell[data-act=cell],body.swmode .mate[data-act=cell]{cursor:copy}
.swbtn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:50px;margin:0 0 12px;border:0;border-radius:12px;
  background:#2f6fe0;color:#fff;font:inherit;font-size:16px;font-weight:700}
`);
  document.body.insertAdjacentHTML('beforeend', '<div id="swBar" hidden><span class="t"></span><button type="button" data-act="swcancel">Annuler</button></div>');
  const bar = $('#swBar'), txt = bar.querySelector('.t');
  let sel = null, undo = null, undoT = null;

  const posTxt = (id, W, d) => { const c = state.weeks[W].cells[id][d], hr = E.hoursFor(state, id, W, c);
    return `${codeLabel(c) || '—'}${hr ? ` ${hr.start}–${hr.end}` : ''}`; };
  const mark = () => {
    document.querySelectorAll('.swsel').forEach(x => x.classList.remove('swsel'));
    document.body.classList.toggle('swmode', !!sel);
    if (sel && sel.W === ui.week) document.querySelectorAll(`[data-act=cell][data-id="${CSS.escape(sel.id)}"][data-d="${sel.d}"]`).forEach(x => x.classList.add('swsel'));
  };
  const show = (html, done) => { txt.innerHTML = html; bar.classList.toggle('done', !!done); bar.hidden = false; };
  const hide = () => { bar.hidden = true; clearTimeout(undoT); };
  function start(id, d) {
    undo = null; clearTimeout(undoT);
    sel = { id, d, W: ui.week };
    show(`<b>⇄ ${esc(idNom(id))}</b> · ${esc(posTxt(id, ui.week, d))}<small>${isGrade() ? 'Touche l\'agent avec qui échanger' : 'Touche le collègue avec qui échanger'} — ${esc(dayLabel(ui.week, d))}</small>`);
    closeModal(); mark();
  }
  function stop() { sel = null; mark(); hide(); }

  function doSwap(a, b, W, d, force) {
    const date = E.addDays(W, d), wk = state.weeks[W], ca = wk.cells[a][d], cb = wk.cells[b][d];
    if (ca === cb) { toast('Même position ce jour-là : rien à échanger'); return; }
    const pb = [];
    if (E.vacOf(state, cb) && !E.canHold(state, a, cb)) pb.push(`${a} ne peut pas tenir ${codeLabel(cb)}`);
    if (E.vacOf(state, ca) && !E.canHold(state, b, ca)) pb.push(`${b} ne peut pas tenir ${codeLabel(ca)}`);
    const why = E.swapSaut(state, a, b, date); if (why) pb.push(why);
    [a, b].forEach(x => { const L = state.locks[E.key(x, date)]; if (L) pb.push(`${x} a une demande verrouillée ce jour-là${L.motif ? ' (' + L.motif + ')' : ''}`); });
    if (pb.length && !force) {
      openModal(`<h3>⇄ ${esc(a)} et ${esc(b)} — ${esc(dayLabel(W, d))}</h3><p class="fembox">${pb.map(esc).join('<br>')}</p>
        <p class="hint">${esc(a)} : ${esc(posTxt(a, W, d))} → ${esc(posTxt(b, W, d))}<br>${esc(b)} : ${esc(posTxt(b, W, d))} → ${esc(posTxt(a, W, d))}</p>
        <div class="actions"><button class="btn" data-act="swcancel">Annuler</button><button class="btn primary" data-act="swforce" data-a="${esc(a)}" data-b="${esc(b)}" data-w="${W}" data-d="${d}">Échanger quand même</button></div>`);
      return;
    }
    const pa = posTxt(a, W, d), pbx = posTxt(b, W, d);
    /* une demande d'échange de ces deux agents attend pour ce jour : elle est validée (c'est elle qui fait l'échange) */
    const rq = (state.requests || []).find(r => r.type === 'ECH' && r.status === 'wait' && r.from === date && r.to === date && ((r.by === a && r.with === b) || (r.by === b && r.with === a)));
    let warn;
    if (rq && !pb.length) { const res = E.decideRequest(state, rq.id, true, by(), 'Échange express'); if (!res.ok) { toast(res.msg); return; } warn = res.warnings || []; }
    else warn = E.swapDay(state, a, b, date, by()) || [];
    commit(`Échange ${a} ⇄ ${b} ${date}`);
    sel = null; closeModal(); render(); mark();
    undo = { a, b, date, rq: rq && !pb.length ? rq.id : null };
    show(`<b>✓ ${esc(a)} ⇄ ${esc(b)}</b> · ${esc(dayLabel(W, d))}<small>${esc(a)} : ${esc(pbx)} · ${esc(b)} : ${esc(pa)}${warn.length ? ' · ' + esc(warn.join(' · ')) : ''}${rq && !pb.length ? ' · demande validée' : ''}</small>`, true);
    bar.querySelector('button').textContent = 'Annuler';
    clearTimeout(undoT); undoT = setTimeout(() => { undo = null; hide(); }, 10000);
  }
  function revert() {
    if (!undo) return; const { a, b, date, rq } = undo; undo = null;
    E.swapDay(state, a, b, date, by());
    if (rq) { const r = state.requests.find(x => x.id === rq); if (r) { r.status = 'wait'; delete r.dec; } }
    commit(`Échange annulé ${a} ⇄ ${b} ${date}`); hide(); render(); toast('Échange annulé');
  }

  /* agent : proposer l'échange (demande aux gradés), avec confirmation */
  function propose(b, W, d) {
    const a = ui.me, date = E.addDays(W, d);
    if (date < E.todayISO()) { toast('Jour passé'); return; }
    const why = E.swapSaut(state, a, b, date); if (why) { toast(`Échange impossible : ${why}`); return; }
    openModal(`<h3>⇄ Proposer l'échange</h3><p>${esc(dayLabel(W, d))}</p>
      <div class="rqline"><span>Tu donnes</span><b>${esc(posTxt(a, W, d))}</b></div><div class="rqline"><span>Tu reçois (${esc(idNom(b))})</span><b>${esc(posTxt(b, W, d))}</b></div>
      <label class="f">Motif (facultatif)<input id="swMotif" autocomplete="off"></label>
      <div class="actions"><button class="btn" data-act="swcancel">Annuler</button><button class="btn primary" data-act="swsend" data-b="${esc(b)}" data-date="${date}">Envoyer aux gradés</button></div>`);
  }

  const baseCell = ACTIONS.cell;
  Object.assign(ACTIONS, {
    cell(el) {
      const id = el.dataset.id, d = +el.dataset.d;
      if (!sel) return baseCell(el);
      if (sel.W !== ui.week || sel.d !== d) { toast(`Échange sur le même jour : ${dayLabel(sel.W, sel.d)}`); return; }
      if (id === sel.id) { stop(); return; }
      const a = sel.id;
      if (isGrade()) doSwap(a, id, sel.W, d); else { sel = null; mark(); hide(); propose(id, ui.week, d); }
    },
    swstart(el) { start(el.dataset.id, +el.dataset.d); },
    swcancel() { if (undo && !bar.hidden && bar.classList.contains('done')) return revert(); closeModal(); stop(); },
    swforce(el) { doSwap(el.dataset.a, el.dataset.b, el.dataset.w, +el.dataset.d, true); },
    swsend(el) {
      const b = el.dataset.b, date = el.dataset.date;
      const r = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), type: 'ECH', by: ui.me, with: b, from: date, to: date,
        motif: ($('#swMotif')?.value || '').trim(), at: new Date().toISOString(), status: 'wait' };
      E.addRequest(state, r); commit(`Demande ${ui.me} : échange avec ${b}`); closeModal(); render(); toast('Demande envoyée aux gradés');
    },
  });

  /* bouton « Échanger » en tête de la fenêtre d'une case (gradé : toute case ; agent : sa propre case) */
  const baseOpen = openEdit;
  openEdit = function (id, d) {
    baseOpen(id, d);
    const wk = state.weeks[ui.week]; if (!wk || !wk.cells[id]) return;
    const can = isGrade() || (ui.me && id === ui.me && E.addDays(ui.week, d) >= E.todayISO());
    if (!can) return;
    const h3 = $('#sheet h3'); if (!h3) return;
    h3.insertAdjacentHTML('afterend', `<button class="swbtn" data-act="swstart" data-id="${esc(id)}" data-d="${d}">⇄ ${isGrade() ? 'Échanger avec un collègue' : 'Proposer un échange ce jour-là'}</button>`);
  };

  /* appui long sur une case : mode échange direct (gradés, ou sa propre case pour un agent) */
  let lp = null;
  document.addEventListener('touchstart', e => {
    const c = e.target.closest('[data-act=cell]'); if (!c || sel) return;
    const id = c.dataset.id, d = +c.dataset.d;
    if (!(isGrade() || id === ui.me)) return;
    clearTimeout(lp); const x0 = e.touches[0].clientX, y0 = e.touches[0].clientY;
    lp = setTimeout(() => { lp = 'fired'; navigator.vibrate?.(30); start(id, d); }, 480);
    const mv = ev => { const t = ev.touches[0]; if (Math.abs(t.clientX - x0) > 10 || Math.abs(t.clientY - y0) > 10) { clearTimeout(lp); lp = null; } };
    c.addEventListener('touchmove', mv, { passive: true, once: true });
  }, { passive: true });
  document.addEventListener('touchend', () => { if (lp !== 'fired') { clearTimeout(lp); lp = null; } }, { passive: true });
  /* le clic qui suit un appui long ne doit pas ouvrir la fenêtre de la case */
  document.addEventListener('click', e => { if (lp === 'fired') { lp = null; e.stopPropagation(); e.preventDefault(); } }, true);

  /* après chaque rendu : la case choisie reste surlignée ; changer de semaine annule le mode */
  const baseRender = render;
  render = function () { baseRender(); if (sel && sel.W !== ui.week) stop(); else mark(); };
})();
