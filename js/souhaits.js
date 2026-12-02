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

const MOIS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
// sélection en cours (pas encore enregistrée) : { date: true (ajout) | false (retrait) }
const wiSel = () => (ui.wiSel = ui.wiSel || {});
const wiHas = date => { const p = wiSel()[date]; return p !== undefined ? p : wishes().some(x => x.who === ui.me && x.date === date); };
const wiWeekCount = W => { let n = 0; for (let k = 0; k < 7; k++) if (wiHas(E.addDays(W, k))) n++; return n; };

// calendrier du mois : toucher les jours voulus (plusieurs à la suite), puis « Enregistrer »
function wiCalendar(canSend) {
  const today = E.todayISO(), m0 = ui.wiMonth || today.slice(0, 7), [y, m] = m0.split('-').map(Number);
  const first = `${m0}-01`, start = E.mondayOf(first), nDays = new Date(Date.UTC(y, m, 0)).getUTCDate(), last = `${m0}-${String(nDays).padStart(2, '0')}`;
  let cells = '';
  for (let d = start, end = E.addDays(E.mondayOf(last), 6); d <= end; d = E.addDays(d, 1)) {
    const out = d.slice(0, 7) !== m0, past = d <= today, pub = !!state.weeks[E.mondayOf(d)], on = wiHas(d), pend = wiSel()[d] !== undefined;
    let cls = 'wc', tag = '';
    if (out) cls += ' out';
    if (past) cls += ' past';
    if (on) cls += ' on';
    if (pend) cls += ' pend';
    if (pub && !past) {
      cls += ' pub';
      if (on) { const c = cellOn(ui.me, d); tag = c == null ? '' : E.ABSENT.has(c) ? '<i class="ok">✓</i>' : '<i class="no">✗</i>'; }
    }
    const can = canSend && !out && !past && !pub;
    cells += `<button class="${cls}" ${can ? `data-act="witog" data-d="${d}"` : 'disabled'}>${E.parse(d).getUTCDate()}${tag}</button>`;
  }
  const prevOk = m0 > today.slice(0, 7), mv = k => { const t = new Date(Date.UTC(y, m - 1 + k, 1)); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}`; };
  const nPend = Object.keys(wiSel()).length;
  return `<div class="wcal-nav"><button class="btn small" data-act="wimonth" data-m="${mv(-1)}" ${prevOk ? '' : 'disabled'}>‹</button>
      <b>${MOIS[m - 1]} ${y}</b><button class="btn small" data-act="wimonth" data-m="${mv(1)}">›</button></div>
    <div class="wcal">${E.DAYS.map(x => `<span class="wh">${esc(x.slice(0, 2))}</span>`).join('')}${cells}</div>
    <p class="hint wleg"><span class="wc on mini"></span> souhaité · <span class="wc pub mini"></span> semaine publiée (verrouillée) · ✓ tenu · ✗ pas tenu</p>
    ${nPend ? `<div class="wrow"><button class="btn" data-act="wicancel">Annuler</button><button class="btn primary" data-act="wisave">Enregistrer (${nPend})</button></div>` : ''}`;
}

function viewSouhaits() {
  if (!ui.me) return '<div class="card empty">Choisis d\'abord ton indicatif.<br><button class="btn primary" data-act="idpick">Choisir mon indicatif</button></div>';
  const canSend = !!Sync.tk() && !!Crypt.code, mine = myWishes();
  let h = `<div class="card"><h2>Mes souhaits de repos — ${esc(ui.me)}</h2>
    ${canSend ? '' : '<p class="hint" style="color:var(--danger)">Envoi impossible sur ce téléphone (enregistrement partagé non activé).</p>'}
    <p class="hint">Touche les jours où tu aimerais être au repos (jusqu'à ${WISH_MAX} par semaine), puis « Enregistrer ». La génération essaie de les respecter, sans garantie : les règles, l'effectif et l'équité des repos passent avant. Pour un repos certain, fais une demande de RC.</p>
    ${wiCalendar(canSend)}</div>`;
  const missed = mine.filter(x => { const c = cellOn(x.who, x.date); return c != null && !E.ABSENT.has(c); });
  if (missed.length) h += `<div class="card"><h2>Pas tenus (${missed.length})</h2><ul class="list">${missed.map(x => `<li><span><b>${wDay(x.date)}</b><br><small class="wi-no">${wishState(x).txt}</small></span></li>`).join('')}</ul></div>`;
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
addCss(`.wi-ok { color: var(--ok); } .wi-no { color: var(--warn); } .wi-w { color: var(--muted); }
  .wcal-nav { display: flex; align-items: center; justify-content: space-between; margin: 10px 0 8px; } .wcal-nav b { text-transform: capitalize; font-size: 16px; }
  .wcal { display: grid; grid-template-columns: repeat(7, 1fr); gap: 5px; }
  .wcal .wh { text-align: center; font-size: 11px; color: var(--muted); text-transform: uppercase; padding-bottom: 2px; }
  .wc { position: relative; aspect-ratio: 1; border: 1px solid var(--line); border-radius: 10px; background: var(--card2); color: var(--text); font: inherit; font-size: 15px; padding: 0; }
  .wc.out { visibility: hidden; } .wc.past { opacity: .3; } .wc.pub { background: transparent; border-style: dashed; color: var(--muted); }
  .wc.on { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 700; }
  .wc.pub.on { background: color-mix(in srgb, var(--accent) 35%, transparent); color: var(--text); }
  .wc.pend { box-shadow: 0 0 0 2px var(--warn); }
  .wc i { position: absolute; right: 3px; bottom: 1px; font-style: normal; font-size: 11px; } .wc i.ok { color: var(--ok); } .wc i.no { color: var(--warn); }
  .wleg { margin-top: 8px; } .wc.mini { display: inline-block; width: 12px; height: 12px; aspect-ratio: auto; border-radius: 3px; vertical-align: -1px; }
  .wrow { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }`);
HOOKS.drawerAll.push(go => ui.me ? go('souhaits', 'sun', 'Souhaits de repos', myWishes().length || '') : '');

Object.assign(ACTIONS, {
  wimonth(el) { ui.wiMonth = el.dataset.m; render(); },
  witog(el) {
    const d = el.dataset.d, sel = wiSel(), saved = wishes().some(x => x.who === ui.me && x.date === d), want = !wiHas(d);
    if (want && wiWeekCount(E.mondayOf(d)) >= WISH_MAX) return toast(`Déjà ${WISH_MAX} souhaits cette semaine-là`);
    if (want === saved) delete sel[d]; else sel[d] = want;
    render();
  },
  wicancel() { ui.wiSel = {}; render(); },
  wisave() {
    const sel = wiSel(), add = [], del = [];
    Object.keys(sel).sort().forEach(d => {
      if (d <= E.todayISO() || state.weeks[E.mondayOf(d)]) return;   // jour passé ou semaine publiée entre-temps
      const has = wishes().some(x => x.who === ui.me && x.date === d);
      if (sel[d] && !has) { wishes().push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), who: ui.me, date: d, at: new Date().toISOString() }); add.push(d); }
      if (!sel[d] && has) { state.wishes = wishes().filter(x => !(x.who === ui.me && x.date === d)); del.push(d); }
    });
    ui.wiSel = {};
    if (!add.length && !del.length) { render(); return toast('Rien à enregistrer'); }
    E.log(state, ui.me, 'Souhait de repos', `${ui.me} :${add.length ? ' + ' + add.join(', ') : ''}${del.length ? ' − ' + del.join(', ') : ''}`);
    commit(`Souhaits de repos ${ui.me}`); render();
    toast(`${add.length ? add.length + ' souhait(s) ajouté(s)' : ''}${add.length && del.length ? ', ' : ''}${del.length ? del.length + ' retiré(s)' : ''}`);
  },
});
