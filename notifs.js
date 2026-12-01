/* SERVICE 2.0 — page Notifications plus lisible : « Changements en attente » en gros, réponses rangées dans une tuile « Archives » fermable.
   Module chargé après app.js (et avant campagnes.js, qui ajoute sa carte en haut de la page). */
'use strict';
(() => {
  const DAY = date => `${E.DAYS[(E.parse(date).getUTCDay() + 6) % 7]} ${dmy(date)}`;
  const when = r => r.from === r.to ? DAY(r.from) : `du ${DAY(r.from)} au ${DAY(r.to)}`;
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
  const archives = list => list.length ? fold('narch', `Archives`, `<ul class="list narch">${list.map(archLine).join('')}</ul>`, list.length) : '';

  function view() {
    const reqs = state.requests || [];
    if (isGrade()) {
      const p = pendingForMe();
      let h = `<div class="card"><div class="nhead"><h2>Changements en attente</h2><span class="ncount ${p.length ? 'on' : ''}">${p.length}</span></div>
        ${p.length ? '' : '<div class="nempty">✓ Aucun changement en attente</div>'}
        <p class="hint">Demandes des agents de ton groupe (et celles qui le concernent par un échange). À la validation, le RC est verrouillé ou l'échange appliqué, puis l'agent est prévenu.</p></div>`;
      h += p.map(pendingCard).join('');
      const done = reqs.filter(r => r.status !== 'wait' && (isAdmin() || [r.by, r.with].some(x => x && E.groupOf(x, state) === myGroup()))).slice(-60).reverse();
      return h + archives(done);
    }
    if (!ui.me) return '<div class="card empty">Choisis d\'abord ton indicatif.<br><button class="btn primary" data-act="idpick">Choisir mon indicatif</button></div>';
    const mine = agentNotifs().concat(reqs.filter(r => r.by === ui.me && r.status === 'wait'));
    const wait = mine.filter(r => r.status === 'wait'), done = mine.filter(r => r.status !== 'wait').slice(-60).reverse();
    let h = `<div class="card"><div class="nhead"><h2>Mes demandes en attente</h2><span class="ncount ${wait.length ? 'on' : ''}">${wait.length}</span></div>
      ${wait.length ? `<ul class="list narch">${wait.map(archLine).join('')}</ul>` : '<div class="nempty">✓ Rien en attente</div>'}</div>`;
    const fresh = done.filter(r => !seenSet().has(r.id + ':' + r.status));
    if (fresh.length) h += `<div class="card"><div class="nhead"><h2>Nouvelles réponses</h2><span class="ncount on">${fresh.length}</span></div><ul class="list narch">${fresh.map(archLine).join('')}</ul></div>`;
    h += archives(done);
    return h + `<button class="btn primary wide" data-act="go" data-p="newreq">＋ Faire une demande</button>`;
  }
  PAGES.notifs = view;

  const CSS = `.nhead { display: flex; align-items: center; gap: 10px; } .nhead h2 { flex: 1; margin: 0; font-size: 15px; letter-spacing: .06em; color: var(--text); }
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
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
})();
