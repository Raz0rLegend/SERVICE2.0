/* SERVICE 2.0 — souhaits de repos : chaque agent coche jusqu'à 2 jours par semaine où il aimerait être au repos.
   La génération essaie de les respecter (préférence souple : jamais avant les règles, l'effectif ou l'équité des repos).
   Données : state.wishes = [{ id, who, date, at }]. */
'use strict';
PAGE_TITLES.souhaits = 'Souhaits de repos';
const WISH_MAX = 2;
const wishes = () => (state.wishes = state.wishes || []);
const myWishes = () => wishes().filter(x => x.who === ui.me && x.date >= E.todayISO()).sort((a, b) => a.date.localeCompare(b.date));
const wDay = date => `${E.DAYS[(E.parse(date).getUTCDay() + 6) % 7]} ${dmy(date)}`;
// où en est un souhait : semaine pas encore publiée, ou publiée (tenu / pas tenu)
function wishState(x) {
  const c = cellOn(x.who, x.date);
  if (c == null) return { cls: 'w', txt: 'semaine pas encore publiée : pris en compte à la génération' };
  return E.ABSENT.has(c) ? { cls: 'ok', txt: `✓ tenu (${esc(codeLabel(c))})` } : { cls: 'no', txt: `pas tenu : ${esc(codeLabel(c))} — l'effectif ne le permettait pas` };
}

function viewSouhaits() {
  if (!ui.me) return '<div class="card empty">Choisis d\'abord ton indicatif.<br><button class="btn primary" data-act="idpick">Choisir mon indicatif</button></div>';
  const canSend = !!Sync.tk() && !!Crypt.code, t = E.addDays(E.todayISO(), 1), mine = myWishes();
  let h = `<div class="card"><h2>Mes souhaits de repos — ${esc(ui.me)}</h2>
    ${canSend ? '' : '<p class="hint" style="color:var(--danger)">Envoi impossible sur ce téléphone (enregistrement partagé non activé).</p>'}
    <p class="hint">Jusqu'à ${WISH_MAX} jours par semaine. La génération essaie d'y mettre ton repos, sans garantie : les règles, l'effectif et l'équité des repos passent avant. Pour un repos certain, fais une demande de RC.</p>
    <label class="f">Jour<input type="date" id="wiDate" value="${t}" min="${t}"></label>
    <button class="btn primary wide" data-act="wiadd" ${canSend ? '' : 'disabled'}>Ajouter ce souhait</button></div>`;
  h += `<div class="card"><h2>À venir (${mine.length})</h2><ul class="list">${mine.map(x => { const st = wishState(x);
    return `<li><span><b>${wDay(x.date)}</b><br><small class="wi-${st.cls}">${st.txt}</small></span>
      ${cellOn(x.who, x.date) == null && canSend ? `<button class="btn small danger" data-act="widel" data-w="${x.id}">Retirer</button>` : ''}</li>`; }).join('') || '<li><small>Aucun souhait.</small></li>'}</ul></div>`;
  if (isGrade()) {
    // vue d'ensemble pour les gradés : souhaits à venir par semaine
    const all = wishes().filter(x => x.date >= E.todayISO()), byW = {};
    all.forEach(x => { (byW[E.mondayOf(x.date)] = byW[E.mondayOf(x.date)] || []).push(x); });
    h += fold('wiall', 'Tous les souhaits à venir', Object.keys(byW).sort().map(W => `<h3 class="sub">Semaine du ${dm(W)} · ${byW[W].length}${state.weeks[W] ? ` · ${E.wishStats(state, W).kept} tenu(s)` : ' · pas encore publiée'}</h3>
      <p class="hint">${byW[W].sort((a, b) => a.date.localeCompare(b.date) || a.who.localeCompare(b.who, 'fr', { numeric: true })).map(x => `${esc(x.who)} ${E.DAYS[(E.parse(x.date).getUTCDay() + 6) % 7].toLowerCase()}.`).join(' · ')}</p>`).join('') || '<p class="hint">Aucun.</p>', all.length);
  }
  return h;
}
PAGES.souhaits = viewSouhaits;
addCss(`.wi-ok { color: var(--ok); } .wi-no { color: var(--warn); } .wi-w { color: var(--muted); }`);
HOOKS.drawerAll.push(go => ui.me ? go('souhaits', 'sun', 'Souhaits de repos', myWishes().length || '') : '');

Object.assign(ACTIONS, {
  wiadd() {
    const date = $('#wiDate').value;
    if (!date || date <= E.todayISO()) return toast('Choisis un jour à venir');
    if (wishes().some(x => x.who === ui.me && x.date === date)) return toast('Ce jour est déjà dans tes souhaits');
    const W = E.mondayOf(date), n = wishes().filter(x => x.who === ui.me && E.mondayOf(x.date) === W).length;
    if (n >= WISH_MAX) return toast(`Déjà ${WISH_MAX} souhaits cette semaine-là`);
    wishes().push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), who: ui.me, date, at: new Date().toISOString() });
    E.log(state, ui.me, 'Souhait de repos', `${ui.me} : ${date}`);
    commit(`Souhait de repos ${ui.me} ${date}`); render();
    toast(state.weeks[W] ? 'Souhait noté — cette semaine est déjà publiée : il comptera si elle est régénérée' : 'Souhait noté');
  },
  widel(el) {
    const x = wishes().find(w => w.id === el.dataset.w && w.who === ui.me); if (!x) return;
    state.wishes = wishes().filter(w => w !== x);
    E.log(state, ui.me, 'Souhait de repos', `${ui.me} : ${x.date} retiré`);
    commit(`Souhait retiré ${ui.me}`); render();
  },
});
