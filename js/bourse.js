/* SERVICE 2.0 — bourse aux échanges : un agent propose un de ses jours, un collègue intéressé se porte volontaire ;
   cela crée une demande d'échange que le gradé valide comme d'habitude (règles vérifiées : petit saut, PS…).
   Chaque proposition dit ce que l'agent veut en retour (un matin, un après-midi, un repos ou peu importe) : l'appli ne
   propose le jour qu'à ceux dont la position ce jour-là convient, et signale les échanges qui collent dans les deux sens.
   Données : state.offers = [{ id, by, date, want, note, at, taker, req, cancel }]. L'état se déduit de la demande liée. */
'use strict';
PAGE_TITLES.bourse = 'Bourse aux échanges';
const offers = () => (state.offers = state.offers || []);
const offerReq = o => o.req ? (state.requests || []).find(r => r.id === o.req) : null;
// open : disponible · taken : un collègue l'a pris, en attente du gradé · done : échange validé · cancel : retiré
function offerState(o) {
  if (o.cancel) return 'cancel';
  const r = offerReq(o);
  if (!r || r.status === 'no') return 'open';
  return r.status === 'ok' ? 'done' : 'taken';
}
const cellOn = (id, date) => { const W = E.mondayOf(date), wk = state.weeks[W]; return wk && wk.cells[id] ? wk.cells[id][Math.round((E.parse(date) - E.parse(W)) / 864e5)] : null; };
const posTxt = (id, date) => { const c = cellOn(id, date), h = c ? E.hoursFor(state, id, E.mondayOf(date), c) : null;
  return c ? `<span class="pill ${catClass(c)}">${esc(codeLabel(c))}</span>${h ? ` <small>${h.start}–${h.end}</small>` : ''}` : '<small>non publié</small>'; };
// famille d'une position : M (matin), A (après-midi), R (repos), sinon null (absence, urgence…)
function catOf(id, date) {
  const c = cellOn(id, date); if (c == null) return null;
  if (c === 'R' || c === 'RC') return 'R';
  if (E.DISPO_CODES.includes(c)) return E.shiftFor(state, id, E.mondayOf(date));
  const v = E.vacOf(state, c); return v && (v.shift === 'M' || v.shift === 'A') ? v.shift : null;
}
const WANT = { any: 'peu importe', M: 'un matin', A: 'un après-midi', R: 'un repos' };
const CAT = { M: 'matin', A: 'après-midi', R: 'repos' };
const wantOf = o => o.want || 'any';
const fits = (want, cat) => want === 'any' || want === cat;
const dayTxt = date => `${E.DAYS[(E.parse(date).getUTCDay() + 6) % 7]} ${dmy(date)}`;
const canTrade = id => !!id && !(state.info[id] || {}).grade && !(state.settings.fixed || {})[id];
// ce qui empêche (ou fait réfléchir) : null si l'échange est possible
function takeCheck(o, me) {
  const a = cellOn(o.by, o.date), b = cellOn(me, o.date);
  if (a == null || b == null) return { no: 'planning pas encore publié pour ce jour' };
  if (a === b) return { no: 'vous avez la même position ce jour-là' };
  if (['CA', 'M', 'AT'].includes(b)) return { no: `tu es en ${b} ce jour-là` };
  const mc = catOf(me, o.date);
  if (!fits(wantOf(o), mc)) return { no: `${o.by} cherche ${WANT[wantOf(o)]}, tu es ${mc ? 'en ' + CAT[mc] : 'sur une autre position'} ce jour-là`, mismatch: true };
  const why = E.swapSaut(state, o.by, me, o.date); if (why) return { no: why };
  // aperçu des règles du jour après l'échange
  const W = E.mondayOf(o.date), d = Math.round((E.parse(o.date) - E.parse(W)) / 864e5), wk = state.weeks[W];
  wk.cells[o.by][d] = b; wk.cells[me][d] = a;
  const warn = E.checkDay(state, W, d).filter(m => m.includes(o.by) || m.includes(me));
  wk.cells[o.by][d] = a; wk.cells[me][d] = b;
  return { warn };
}
const openFor = me => offers().filter(o => o.by !== me && o.date >= E.todayISO() && offerState(o) === 'open');

function viewBourse() {
  const me = ui.me, today = E.todayISO(), canSend = !!Sync.tk() && !!Crypt.code;
  let h = '';
  if (canTrade(me)) {
    const t = E.addDays(today, 1);
    h += `<div class="card"><h2>Proposer un de mes jours</h2>
      ${canSend ? '' : '<p class="hint" style="color:var(--danger)">Envoi impossible sur ce téléphone (enregistrement partagé non activé).</p>'}
      <label class="f">Jour<input type="date" id="boDate" value="${t}" min="${t}"></label>
      <div id="boPos" class="rqprev"></div>
      <label class="f">Contre<select id="boWant">${Object.keys(WANT).map(k => `<option value="${k}">${k === 'any' ? 'Peu importe' : WANT[k].replace(/^un /, '').replace(/^./, x => x.toUpperCase())}</option>`).join('')}</select></label>
      <div id="boMatch"></div>
      <label class="f">Mot pour les collègues (facultatif)<input id="boNote" maxlength="100" placeholder="ex. je cherche plutôt un repos"></label>
      <button class="btn primary wide" data-act="boadd" ${canSend ? '' : 'disabled'}>Mettre en bourse</button>
      <p class="hint">Tes collègues voient ce jour, ta position et ce que tu veux en retour ; seuls ceux dont la position ce jour-là convient peuvent le prendre. Celui qui le prend échange sa position avec la tienne ce jour-là ; la demande part ensuite au gradé, comme un échange normal.</p></div>`;
    const list = openFor(me).map(o => ({ o, k: takeCheck(o, me) })).sort((a, b) => (!!a.k.no - !!b.k.no) || a.o.date.localeCompare(b.o.date));
    const nOk = list.filter(x => !x.k.no).length;
    h += `<div class="card"><h2>Jours proposés par les collègues (${nOk}${list.length > nOk ? ' / ' + list.length : ''})</h2><ul class="list">${list.map(({ o, k }) => {
      return `<li class="rq ${k.no ? 'bo-off' : ''}"><span><b>${esc(o.by)}</b> · ${dayTxt(o.date)} <small>· contre ${WANT[wantOf(o)]}</small>${!k.no && wantOf(o) !== 'any' ? ' <small class="bo-ok">✓ ça te correspond</small>' : ''}${o.note ? `<br><small>« ${esc(o.note)} »</small>` : ''}
        <br><small>Tu prendrais</small> ${posTxt(o.by, o.date)} <small>· tu donnerais</small> ${posTxt(me, o.date)}
        ${k.no ? `<br><small style="color:var(--danger)">Impossible : ${esc(k.no)}</small>` : k.warn.length ? `<br><small style="color:var(--warn)">${esc(k.warn.join(' · '))}</small>` : ''}</span>
        ${k.no ? '' : `<button class="btn small primary" data-act="botake" data-o="${esc(o.id)}" ${canSend ? '' : 'disabled'}>Je prends</button>`}</li>`; }).join('') || '<li><small>Aucun jour proposé pour l\'instant.</small></li>'}</ul></div>`;
    // en cours : en bourse ou pris (à venir) ; le reste (validé, retiré, passé) part dans l'historique, discret
    const live = o => ['open', 'taken'].includes(offerState(o)) && o.date >= today;
    const mineAll = offers().filter(o => o.by === me).sort((a, b) => a.date.localeCompare(b.date));
    const mine = mineAll.filter(live), past = mineAll.filter(o => !live(o)).reverse().slice(0, 40);
    const label = { open: 'en bourse', taken: 'pris — en attente du gradé', done: 'échange validé', cancel: 'retiré' };
    const line = o => { const st = offerState(o), r = offerReq(o);
      return `<li><span>${dayTxt(o.date)} · ${posTxt(me, o.date)} <small>contre ${WANT[wantOf(o)]}</small><br><small>${label[st]}${(st === 'taken' || st === 'done') && r ? ` par ${esc(r.with)}` : ''}</small></span>
        ${st === 'open' && o.date >= today ? `<button class="btn small danger" data-act="bocancel" data-o="${esc(o.id)}">Retirer</button>` : ''}</li>`; };
    h += `<div class="card"><h2>Mes propositions</h2><ul class="list">${mine.map(line).join('') || '<li><small>Aucune proposition en cours.</small></li>'}</ul></div>`;
    if (past.length) h += archD('boarch', `Historique de mes échanges (${past.length})`, `<ul class="list">${past.map(line).join('')}</ul>`);
  } else if (!me) {
    return '<div class="card empty">Choisis d\'abord ton indicatif.<br><button class="btn primary" data-act="idpick">Choisir mon indicatif</button></div>';
  }
  if (isGrade()) {
    const all = offers().filter(o => o.date >= today && ['open', 'taken'].includes(offerState(o))).sort((a, b) => a.date.localeCompare(b.date));
    const doneAll = offers().filter(o => offerState(o) === 'done').sort((a, b) => b.date.localeCompare(a.date)).slice(0, 60);
    h += `<div class="card"><h2>Toute la bourse (${all.length})</h2><ul class="list">${all.map(o => { const st = offerState(o), r = offerReq(o);
      return `<li><span><b>${esc(o.by)}</b> · ${dayTxt(o.date)} · ${posTxt(o.by, o.date)} <small>contre ${WANT[wantOf(o)]}</small><br><small>${st === 'open' ? 'en bourse' : st === 'taken' ? `pris par ${esc(r.with)} — à valider dans les notifications` : `échangé avec ${esc(r.with)}`}</small></span>
        ${st === 'open' ? `<button class="btn small danger" data-act="bocancel" data-o="${esc(o.id)}">Retirer</button>` : ''}</li>`; }).join('') || '<li><small>Rien en bourse.</small></li>'}</ul>
      <p class="hint">Quand un collègue prend un jour, une demande d'échange arrive dans les notifications : tu la valides ou la refuses comme d'habitude (un refus remet le jour en bourse).</p></div>`;
    if (doneAll.length) h += archD('boarchg', `Échanges conclus (${doneAll.length})`, `<ul class="list">${doneAll.map(o => `<li><span><b>${esc(o.by)}</b> ⇄ <b>${esc(offerReq(o).with)}</b> · ${dayTxt(o.date)}</span></li>`).join('')}</ul>`);
  }
  return h;
}
PAGES.bourse = viewBourse;
addCss(`.bo-ok { color: var(--ok); font-weight: 600; } li.bo-off { opacity: .55; } .bo-match { border: 1px solid var(--ok); border-radius: 10px; padding: 8px 10px; margin: 8px 0; }
  .bo-match li { display: flex; justify-content: space-between; align-items: center; gap: 8px; }`);

// aperçu de ma position le jour choisi
// + échanges déjà proposés par des collègues qui collent dans les deux sens (leur jour me convient, le mien leur convient)
function boLive() {
  const box = $('#boPos'), d = $('#boDate'), mb = $('#boMatch'); if (!box || !d) return;
  const date = d.value, me = ui.me, want = ($('#boWant') || {}).value || 'any', mc = date ? catOf(me, date) : null;
  box.innerHTML = date ? `<div class="rqline"><span>Ce jour-là</span>${posTxt(me, date)}${mc ? ` <small>(${CAT[mc]})</small>` : ''}</div>` : '';
  if (!mb) return;
  const m = date ? openFor(me).filter(o => o.date === date && fits(want, catOf(o.by, date)) && !takeCheck(o, me).no) : [];
  const canSend = !!Sync.tk() && !!Crypt.code;
  mb.innerHTML = m.length ? `<div class="bo-match"><b class="bo-ok">✓ Échange possible tout de suite</b><ul class="list">${m.map(o =>
    `<li><span><b>${esc(o.by)}</b> propose ${posTxt(o.by, date)} contre ${WANT[wantOf(o)]}</span>
      <button class="btn small primary" data-act="botake" data-o="${esc(o.id)}" ${canSend ? '' : 'disabled'}>Échanger</button></li>`).join('')}</ul>
    <p class="hint">Pas besoin de mettre ton jour en bourse : « Échanger » envoie directement la demande au gradé.</p></div>` : '';
}
document.addEventListener('change', e => { if (e.target.id === 'boDate' || e.target.id === 'boWant') boLive(); });

// menu, cloche
const BO_SEEN = 'planningOp.boSeen';
const boSeen = () => { try { return new Set(JSON.parse(lsGet(BO_SEEN) || '[]')); } catch (e) { return new Set(); } };
const boNews = () => offers().filter(o => o.by === ui.me && ['taken', 'done'].includes(offerState(o)));
HOOKS.drawerAll.push(go => (ui.me || isGrade()) ? go('bourse', 'swap', 'Bourse aux échanges', canTrade(ui.me) ? openFor(ui.me).filter(o => !takeCheck(o, ui.me).no).length || '' : '') : '');
HOOKS.notifCount.push(() => { if (isGrade() || !ui.me) return 0; const s = boSeen(); return boNews().filter(o => !s.has(o.id + ':' + offerState(o))).length; });
HOOKS.seen.push(() => { if (isGrade() || !ui.me) return; const s = boSeen(); boNews().forEach(o => s.add(o.id + ':' + offerState(o))); lsSet(BO_SEEN, JSON.stringify([...s].slice(-300))); });
HOOKS.notifTop.push(() => {
  if (isGrade() || !ui.me) return '';
  const list = boNews().filter(o => o.date >= E.todayISO() && !isClr(boKey(o))), s = boSeen();
  return list.length ? `<div class="card"><h2>Bourse aux échanges</h2><ul class="list">${list.map(o => boLi(o, s.has(o.id + ':' + offerState(o)))).join('')}</ul></div>` : '';
});
// v2.1.7 : ✕ sur une notification déjà vue ; toutes restent dans les archives des notifications
const boKey = o => 'b:' + o.id + ':' + offerState(o);
const boLi = (o, x) => { const r = offerReq(o); return `<li><span>${esc(r.with)} prend ton ${dayTxt(o.date)}<br><small>${offerState(o) === 'done' ? 'échange validé' : 'en attente du gradé'}</small></span>${x ? xBtn(boKey(o)) : ''}</li>`; };
HOOKS.notifClear.push(() => { if (isGrade() || !ui.me) return []; const s = boSeen(); return boNews().filter(o => o.date >= E.todayISO() && s.has(o.id + ':' + offerState(o)) && !isClr(boKey(o))).map(boKey); });
HOOKS.notifArch.push(() => isGrade() || !ui.me ? [] : boNews().map(o => { const r = offerReq(o); return { at: (r && r.dec && r.dec.at) || (r && r.at) || o.at, html: boLi(o, false) }; }));

Object.assign(ACTIONS, {
  boadd() {
    const date = $('#boDate').value, me = ui.me;
    if (!date || date <= E.todayISO()) return toast('Choisis un jour à venir');
    const c = cellOn(me, date);
    if (c == null) return toast('Ce jour n\'est pas encore publié');
    if (['CA', 'M', 'AT'].includes(c)) return toast(`Tu es en ${c} ce jour-là`);
    if (offers().some(o => o.by === me && o.date === date && ['open', 'taken'].includes(offerState(o)))) return toast('Ce jour est déjà en bourse');
    const want = $('#boWant').value || 'any';
    if (want !== 'any' && catOf(me, date) === want) return toast(`Tu es déjà ${want === 'R' ? 'en repos' : 'du ' + CAT[want]} ce jour-là`);
    offers().push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), by: me, date, want, note: $('#boNote').value.trim(), at: new Date().toISOString() });
    E.log(state, me, 'Bourse aux échanges', `${me} propose son ${date} (${c}) contre ${WANT[want]}`);
    commit(`Bourse : ${me} propose le ${date}`); render();
    const n = offers().filter(o => o.by !== me && o.date === date && offerState(o) === 'open' && fits(want, catOf(o.by, date)) && !takeCheck(o, me).no).length;
    toast(n ? `Jour mis en bourse — ${n} collègue(s) proposent déjà un échange qui colle : regarde « Jours proposés »` : 'Jour mis en bourse');
  },
  bocancel(el) {
    const o = offers().find(x => x.id === el.dataset.o); if (!o || offerState(o) !== 'open') return;
    if (!confirm('Retirer ce jour de la bourse ?')) return;
    o.cancel = true; E.log(state, by(), 'Bourse aux échanges', `${o.by} : ${o.date} retiré`);
    commit(`Bourse : ${o.date} retiré`); render();
  },
  async botake(el) {
    await Sync.refresh(true);
    const o = offers().find(x => x.id === el.dataset.o), me = ui.me;
    if (!o || offerState(o) !== 'open') { render(); return toast('Ce jour vient d\'être pris par un collègue'); }
    const k = takeCheck(o, me); if (k.no) return toast(`Impossible : ${k.no}`);
    if (!confirm(`Prendre le ${dayTxt(o.date)} de ${o.by} (tu lui donnes ta position) ? La demande part au gradé.`)) return;
    const r = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), type: 'ECH', by: o.by, with: me, from: o.date, to: o.date,
      motif: `Bourse aux échanges${o.note ? ' — ' + o.note : ''} (pris par ${me})`, at: new Date().toISOString(), status: 'wait', offer: o.id };
    E.addRequest(state, r); o.req = r.id; o.taker = me;
    // ma propre proposition du même jour n'a plus lieu d'être
    offers().forEach(x => { if (x.by === me && x.date === o.date && offerState(x) === 'open') x.cancel = true; });
    commit(`Bourse : ${me} prend le ${o.date} de ${o.by}`); render(); toast('C\'est noté : la demande d\'échange part au gradé');
  },
});
HOOKS.afterPage.push(p => { if (p === 'bourse') boLive(); });
