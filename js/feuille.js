/* SERVICE 2.0 — feuille de service du jour : une page propre par jour (matin et après-midi, qui tient quoi),
   à imprimer ou à enregistrer en PDF pour l'affichage au poste. Ne montre que le planning publié. */
'use strict';
PAGE_TITLES.feuille = 'Feuille de service';
let feuilleDay = null;

function viewFeuille() {
  const date = feuilleDay || E.todayISO(), W = E.mondayOf(date), wk = state.weeks[W], d = Math.round((E.parse(date) - E.parse(W)) / 864e5);
  const longDay = new Date(E.parse(date)).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  let h = `<div class="card noprint"><div class="row" style="align-items:center">
      <button class="btn" data-act="fdnav" data-n="-1" aria-label="Jour précédent">‹</button>
      <input type="date" id="fdDate" value="${date}" style="flex:1">
      <button class="btn" data-act="fdnav" data-n="1" aria-label="Jour suivant">›</button></div>
    <div class="actions"><button class="btn" data-act="fdnav" data-n="0">Aujourd'hui</button><button class="btn primary" data-act="fdprint" ${wk ? '' : 'disabled'}>Imprimer / PDF</button></div>
    <p class="hint">Sur iPhone : « Imprimer / PDF », puis le bouton de partage de l'aperçu pour enregistrer le PDF ou l'envoyer.</p></div>`;
  if (!wk) return h + `<div class="card empty">Le planning du ${dmy(date)} n'est pas encore publié.</div>`;
  const m = E.morningGroup(state, W), who = code => E.whoAll(wk, code, d);
  const name = id => `${esc(idNom(id))}${(state.info[id] || {}).f ? '<sup>F</sup>' : ''}`;
  const L = (state.locks || {});
  const cellTxt = (code, ids, cap) => {
    const crew = ids.map(id => `${name(id)}${L[E.key(id, date)] ? '*' : ''}${wk.cells[id][d] !== code ? ` <small>(${esc(wk.cells[id][d])} ${esc(E.vacOf(state, wk.cells[id][d]).start.replace(':', 'h'))} – ${esc(E.vacOf(state, wk.cells[id][d]).end.replace(':', 'h'))})</small>` : ''}`).join(' + ');
    const miss = Math.max(0, cap - ids.length);
    return crew + (miss ? `${crew ? ' + ' : ''}<b class="fd-miss">à pourvoir${miss > 1 ? ' ×' + miss : ''}</b>` : '');
  };
  const block = sh => {
    const g = sh === 'M' ? m : (m === 'A' ? 'B' : 'A');
    let b = `<section class="fd-sh"><h3>${sh === 'M' ? 'Matin' : 'Après-midi'} — groupe ${g}</h3><table class="fd-t"><tbody>`;
    const db = dispBlocks(date, date);
    db.blocks.filter(x => x.shift === sh).forEach(bl => {
      b += `<tr class="fd-bl"><td colspan="2">${bl.label}</td></tr>`;
      bl.vacs.forEach(v => {
        const ids = who(v);
        if (!ids.length && ((db.ext[v] && db.ext[v].occ) || E.removedOn(state, v, date) || E.droppable(state).includes(v))) return;
        b += `<tr><th>${esc(codeLabel(v))}</th><td>${cellTxt(v, ids, E.capOf(state, v))}</td></tr>`;
      });
    });
    const disp = E.DISPO_CODES.map(c => [c, Object.keys(wk.cells).filter(id => wk.cells[id][d] === c && E.shiftFor(state, id, W) === sh)]);
    b += `<tr class="fd-bl"><td colspan="2">Disponibles</td></tr>${disp.map(([c, ids]) => `<tr><th>${codeLabel(c)}</th><td>${ids.map(name).join(', ') || '—'}</td></tr>`).join('')}`;
    return b + '</tbody></table></section>';
  };
  const fg = state.settings.femCover === false ? [] : E.femGaps(state, W, d);
  h += `<div class="fd"><div class="fd-head"><b>Feuille de service</b><span>${longDay}</span></div>${fg.length ? `<div class="fd-fem">♀︎ Pas de femme de service de ${fg.map(x => `${x.from.replace(':', 'h')} à ${x.to.replace(':', 'h')}`).join(', de ')}</div>` : ''}${block('M')}${block('A')}`;
  // services d'urgence / CHPG, hors rotation, absents
  const urg = (state.urgents || []).filter(u => u.from <= date && date <= E.uEnd(u));
  if (urg.length) h += `<section class="fd-sh"><h3>Services d'urgence et CHPG</h3><table class="fd-t"><tbody>${[...new Set(urg.map(u => u.code))].map(c => { const u = urg.find(x => x.code === c);
    return `<tr><th>${esc(u.name || c)}<small> ${u.start}–${u.end}</small></th><td>${who(c).map(name).join(', ') || '<b class="fd-miss">à pourvoir</b>'}</td></tr>`; }).join('')}</tbody></table></section>`;
  const fx = Object.keys(state.settings.fixed || {}).filter(id => wk.cells[id] && !E.ABSENT.has(wk.cells[id][d]));
  const abs = c => Object.keys(wk.cells).filter(id => wk.cells[id][d] === c);
  h += `<section class="fd-sh"><h3>Autres</h3><table class="fd-t"><tbody>
    ${fx.length ? `<tr><th>Hors rotation</th><td>${fx.map(id => { const c = wk.cells[id][d], h = c === 'HB' ? E.hoursFor(state, id, W, c) : null; return `${name(id)} (${c === 'HB' ? 'Responsable SPG' + (h ? ` ${h.start}–${h.end}` : '') : esc(c)})`; }).join(', ')}</td></tr>` : ''}
    ${[['CA', 'Congés'], ['M', 'Maladie'], ['AT', 'Accident du travail'], ['RC', 'Repos compensateur']].map(([c, l]) => abs(c).length ? `<tr><th>${l}</th><td>${abs(c).map(name).join(', ')}</td></tr>` : '').join('')}
    <tr><th>Repos</th><td>${abs('R').length} fonctionnaire(s)</td></tr></tbody></table></section>
    <div class="fd-foot">* demande verrouillée · F : fille · SERVICE 2.0 v${esc(VERSION)} · imprimé le ${new Date().toLocaleString('fr-FR')}</div></div>`;
  return h;
}
PAGES.feuille = viewFeuille;

addCss(`.fd { background: var(--card); border-radius: var(--radius); padding: 14px; }
  .fd-head { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; border-bottom: 2px solid var(--text); padding-bottom: 6px; margin-bottom: 8px; }
  .fd-head b { font-size: 18px; letter-spacing: .04em; text-transform: uppercase; } .fd-head span { text-transform: capitalize; font-weight: 600; }
  .fd-sh { margin-top: 10px; break-inside: avoid; } .fd-sh h3 { margin: 0 0 4px; font-size: 15px; }
  .fd-t { width: 100%; border-collapse: collapse; font-size: 14px; } .fd-t th, .fd-t td { border: 1px solid var(--line, #555); padding: 4px 6px; text-align: left; vertical-align: top; }
  .fd-t th { width: 32%; white-space: nowrap; } .fd-t th small { font-weight: 400; opacity: .7; } .fd-bl td { background: var(--card2); font-size: 12px; font-weight: 700; letter-spacing: .04em; }
  .fd-miss { color: var(--danger); } .fd-fem { margin: 4px 0 6px; padding: 5px 8px; border: 2px solid #ec4899; border-radius: 6px; font-weight: 800; color: #c2185b; } .fd-foot { margin-top: 10px; font-size: 11px; color: var(--muted); }
  @media print {
    @page { size: A4 portrait; margin: 10mm; }
    html, body { background: #fff !important; color: #000 !important; }
    body > *:not(#page) { display: none !important; }
    #page { position: static !important; display: block !important; height: auto !important; background: #fff !important; }
    #page .top, .noprint { display: none !important; }
    #pageBody { overflow: visible !important; height: auto !important; padding: 0 !important; }
    .fd { background: #fff !important; color: #000 !important; padding: 0; box-shadow: none; }
    .fd-sh { margin-top: 6px; } .fd-t { font-size: 10.5pt; } .fd-t th, .fd-t td { border-color: #888 !important; color: #000 !important; padding: 2px 5px; }
    .fd-bl td { background: #eee !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; } .fd-head { border-color: #000; } .fd-foot { color: #555; }
  }`);

HOOKS.drawerAll.push(go => go('feuille', 'sheet', 'Feuille de service (imprimable)'));
document.addEventListener('change', e => { if (e.target.id === 'fdDate' && e.target.value) { feuilleDay = e.target.value; render(); } });
Object.assign(ACTIONS, {
  fdnav(el) { const n = +el.dataset.n; feuilleDay = n ? E.addDays(feuilleDay || E.todayISO(), n) : null; render(); },
  fdprint() { window.print(); },
});
