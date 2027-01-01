/* SERVICE 2.0 — « Nouveau service publié » : chaque semaine publiée (ou republiée) qui contient
   l'indicatif du téléphone arrive dans les notifications. Pas d'annonce des nouveautés de l'appli (décision de l'administrateur). */
'use strict';
// ----- nouveau service publié : chaque semaine publiée (ou republiée) qui contient mon indicatif arrive dans les notifications -----
const SV_SEEN = 'planningOp.svSeen';
const svKey = W => W + '@' + (state.weeks[W].generatedAt || '');
const svSeen = () => { try { return JSON.parse(lsGet(SV_SEEN) || 'null'); } catch (e) { return null; } };
const svMine = () => ui.me ? Object.keys(state.weeks).filter(W => W >= E.mondayOf(E.todayISO()) && state.weeks[W].cells[ui.me]).sort() : [];
function svNew() {
  const s = svSeen();
  if (!s) { if (ui.me && Object.keys(state.weeks).length) lsSet(SV_SEEN, JSON.stringify(svMine().map(svKey))); return []; }   // premier lancement : rien d'ancien à signaler
  return svMine().filter(W => !s.includes(svKey(W)));
}
let svShow = [], svAt = 0;   // ce qui vient d'être lu reste affiché quelques minutes sur la page des notifications
HOOKS.notifCount.push(() => svNew().length);
HOOKS.seen.push(() => { const n = svNew(); if (n.length) { svShow = n; svAt = Date.now(); } lsSet(SV_SEEN, JSON.stringify(svMine().map(svKey).slice(-30))); });
HOOKS.notifTop.unshift(() => {
  const n = svNew(), list = n.length ? n : Date.now() - svAt < 10 * 60e3 ? svShow : []; if (!list.length) return '';
  return `<div class="card an"><h2>Nouveau service publié</h2><ul class="list">${list.map(W => `<li><span>Semaine du ${dmy(W)}</span>
    <button class="btn small" data-act="svgo" data-w="${W}">Voir</button></li>`).join('')}</ul></div>`;
});
ACTIONS.svgo = el => { ui.page = null; ui.view = 'moi'; render(); };

addCss(`.card.an { border-left: 5px solid var(--accent); } .card.an h2 { color: var(--text); } .card.an li { display: flex; justify-content: space-between; align-items: center; gap: 8px; }`);
