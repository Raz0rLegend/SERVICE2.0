'use strict';
/* SERVICE 2.0 — v2.8.9 : première installation et jeton d'accès.
   1. « Prêt à servir » : étapes cochées toutes seules sur les écrans d'entrée, puis ce qu'il reste à faire dans « Mon planning ».
   2. Code maître collé : proposition de vider le presse-papiers dès qu'il est accepté.
   (et 10 codes personnels faux : l'accès est effacé de ce téléphone)
   3. Date de fin du jeton GitHub : l'administrateur seul est prévenu, par notification (15, 7, 3, 1 jours avant et le jour même) et dans l'onglet Gestion. */
(() => {
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent), PHONE = IOS || /Android/.test(navigator.userAgent);
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  document.head.insertAdjacentHTML('beforeend', `<style>
.rd-strip{list-style:none;display:flex;gap:6px;margin:0 0 14px;padding:0;width:100%}
.rd-strip li{flex:1;min-width:0;text-align:center;font-size:12px;line-height:1.25;color:var(--muted)}
.rd-strip i{display:block;height:4px;border-radius:2px;background:var(--line);margin-bottom:6px}
.rd-strip .ok i{background:#3fb56b}.rd-strip .now i{background:#e8b931}
.rd-strip .now{color:var(--text,#eee);font-weight:700}
.box p.rd-ios{margin:0 0 14px;padding:10px 12px;border-radius:12px;background:#3a2c0b;color:#ffe2a8;font-size:14px;line-height:1.4;text-align:left}
.rd-card .rd-r{display:flex;align-items:center;gap:12px;width:100%;min-height:48px;padding:8px 0;border:0;border-top:1px solid var(--line);background:none;color:inherit;font:inherit;text-align:left}
.rd-card .rd-r b{display:block;font-size:15px}.rd-card .rd-r small{display:block;color:var(--muted);font-size:13px;line-height:1.35}
.rd-card .rd-o{flex:0 0 24px;height:24px;border-radius:12px;border:2px solid var(--muted);box-sizing:border-box}
.rd-card .rd-ok{color:#6fcf97;font-size:14px;margin:0 0 8px}
#clipBar{position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom) + 16px);z-index:9000;max-width:520px;margin:0 auto;padding:14px 16px;border-radius:16px;background:#1f2a3a;color:#e6eefb;box-shadow:0 8px 28px rgba(0,0,0,.5);font-size:15px;line-height:1.4}
#clipBar div{display:flex;gap:8px;margin-top:12px}
#clipBar button{flex:1;min-height:46px;border:0;border-radius:12px;font:inherit;font-weight:700;background:#33445c;color:inherit}
#clipBar button.p{background:#f2f2f2;color:#111}
</style>`);

  /* ---------- 1. étapes ---------- */
  const steps = () => [['Code maître', !!Crypt.code], ['QR code', !!Sync.tk()], ['Indicatif', !!ui.me], ['Code personnel', !!ui.me && hasPin(ui.me)]];
  const strip = () => { const S = steps(), n = S.findIndex(s => !s[1]); return S.map(([t, ok], i) => `<li class="${ok ? 'ok' : i === n ? 'now' : ''}"><i></i>${ok ? '✓ ' : ''}${t}</li>`).join(''); };
  const GATES = ['#lock', '#idpick', '#pin'];
  function paintGates() {
    const first = steps().some(s => !s[1]);
    GATES.forEach(g => { const el = $(g), box = el.querySelector('.box'); if (el.classList.contains('hidden')) return;
      let u = box.querySelector('.rd-strip'); if (!first) { u?.remove(); box.querySelector('.rd-ios')?.remove(); return; }
      if (!u) { u = document.createElement('ol'); u.className = 'rd-strip'; box.querySelector('.app').after(u); }
      const h = strip(); if (u.dataset.h !== h) { u.dataset.h = h; u.innerHTML = h; }
      // iPhone : l'appli ouverte dans Safari et celle de l'écran d'accueil ne partagent rien, tout serait à refaire
      if (g === '#lock' && IOS && !installed() && !box.querySelector('.rd-ios')) u.insertAdjacentHTML('afterend', '<p class="rd-ios"><b>Installe d\'abord l\'appli :</b> dans Safari, touche Partager, puis « Sur l\'écran d\'accueil », et ouvre-la depuis son icône. Sinon, tout sera à refaire.</p>');
    });
  }
  const mo = new MutationObserver(paintGates);
  GATES.forEach(g => mo.observe($(g), { attributes: true, attributeFilter: ['class'] })); mo.observe($('#lockCode'), { attributes: true, attributeFilter: ['hidden'] });
  paintGates();

  const LATER = 'planningOp.readyLater';
  function left() {
    const L = [];
    if (PHONE && !installed()) L.push(['', 'Mettre l\'appli sur l\'écran d\'accueil', IOS ? 'Safari › Partager › « Sur l\'écran d\'accueil »' : 'Menu ⋮ du navigateur › « Ajouter à l\'écran d\'accueil »']);
    if (window.PUSH && PUSH.on() && !PUSH.active()) L.push(['pushtog', 'Activer les notifications', 'Réponse à tes demandes, service modifié, nouveau planning']);
    return L;
  }
  const baseRender = render;
  render = function () {
    baseRender();
    if (ui.page || ui.view !== 'moi' || !ui.me || lsGet(LATER)) return;
    const L = left(); if (!L.length) return;
    $('#view').insertAdjacentHTML('afterbegin', `<div class="nx-card rd-card"><div class="nx-lbl">Prêt à servir</div><p class="rd-ok">✓ Code maître, QR code, indicatif et code personnel</p>
      ${L.map(([a, t, s]) => `<${a ? `button data-act="${a}"` : 'div'} class="rd-r"><span class="rd-o"></span><span><b>${t}</b><small>${s}</small></span></${a ? 'button' : 'div'}>`).join('')}
      <button class="rd-r" data-act="rdlater"><small>Masquer cette liste</small></button></div>`);
  };
  ACTIONS.rdlater = () => { lsSet(LATER, '1'); render(); };
  { const t = ACTIONS.pushtog; if (t) ACTIONS.pushtog = async (...a) => { await t(...a); render(); }; }

  /* ---------- 10 codes personnels faux : ce téléphone perd son accès ----------
     Effacés : clés du code maître, jeton, copie du planning, codes et Face ID, mode gradé, abonnement aux notifications.
     Rien n'est touché dans les données partagées, ni dans CIF 2.0 (même adresse : seules les clés « planningOp. » sont retirées). */
  const WIPED = 'planningOp.wiped';
  let wiping = false;
  window.phoneWipe = async () => {
    if (wiping) return; wiping = true;
    for (const k of ['svcKeys', 'tk', 'state']) await KV.del(k);
    try { await CODES.wipe(10); } catch (e) {}
    try { if (window.PUSH && PUSH.active()) await Promise.race([ACTIONS.pushtog(), new Promise(r => setTimeout(r, 3000))]); } catch (e) {}
    await KV.del('state');
    for (const st of [localStorage, sessionStorage]) try { Object.keys(st).filter(k => k.startsWith('planningOp.') && !['planningOp.guide', 'planningOp.theme', 'planningOp.lastVer'].includes(k)).forEach(k => st.removeItem(k)); } catch (e) {}
    lsSet(WIPED, '1'); location.reload();
  };
  if (Guard.spent()) phoneWipe();   // appli fermée pendant l'effacement : on termine
  if (lsGet(WIPED)) { if (Crypt.code) lsSet(WIPED, null); else $('#lock .app').insertAdjacentHTML('afterend', '<p class="rd-ios"><b>Accès effacé de ce téléphone</b> après 10 codes personnels faux. Pour le remettre : code maître, puis QR code affiché par un gradé.</p>'); }

  /* ---------- 2. presse-papiers ---------- */
  let pasted = false;
  $('#svcIn').addEventListener('paste', () => { pasted = true; });
  function clipAsk() {
    if (!pasted || $('#clipBar')) return; pasted = false;
    document.body.insertAdjacentHTML('beforeend', `<div id="clipBar" role="dialog" aria-label="Vider le presse-papiers"><b>Code maître accepté.</b> Il est encore dans ton presse-papiers. Efface-le, sauf si tu dois aussi le coller dans CIF 2.0.<div><button type="button" class="k">J'en ai encore besoin</button><button type="button" class="p">Effacer</button></div></div>`);
    const b = $('#clipBar');
    b.querySelector('.k').onclick = () => { b.remove(); toast('Pense à copier un autre mot ensuite'); };
    b.querySelector('.p').onclick = async () => { try { await navigator.clipboard.writeText('-'); toast('Presse-papiers effacé'); } catch (e) { toast('Copie un autre mot pour l\'effacer'); } b.remove(); };
  }
  { const f = lockFinish; lockFinish = async function (...a) { const r = await f.apply(this, a); lsSet(WIPED, null); document.querySelectorAll('#lock .rd-ios').forEach(p => p.remove()); clipAsk(); return r; }; }   // accepté : les données ont été déchiffrées

  /* ---------- 3. date de fin du jeton ---------- */
  const DAY = 864e5, WARN = 15;
  const tkEnd = () => { const v = Sync.tkExp || (state.cfg && state.cfg.tkExp) || ''; return /^\d{4}-\d\d-\d\d$/.test(v) ? v : v === 'none' ? 'none' : ''; };
  const tkDays = () => { const v = tkEnd(); return !v || v === 'none' ? null : Math.round((Date.parse(v + 'T00:00:00') - Date.parse(E.todayISO() + 'T00:00:00')) / DAY); };
  const fr = v => v.split('-').reverse().join('/');
  window.TKEXP = {
    warn: () => { if (!isOwnerDev()) return false; const n = tkDays(); return n !== null && n <= WARN; },
    todo() {   // [classe, pastille, titre, détail] pour l'onglet Gestion, ou null
      if (!isOwnerDev()) return null;
      const n = tkDays();
      if (n !== null && n <= WARN) return ['hot', '!', n < 0 ? 'Jeton d\'accès expiré' : n === 0 ? 'Le jeton d\'accès expire aujourd\'hui' : `Le jeton d'accès expire dans ${n} jour${n > 1 ? 's' : ''}`, `le ${fr(tkEnd())} : ensuite, plus aucun téléphone n'accède aux données`];
      if (!tkEnd()) return ['warm', '?', 'Date de fin du jeton à renseigner', 'pour être prévenu 15 jours avant'];
      return null; },
    badge: () => { if (!isOwnerDev()) return ''; const v = tkEnd(); return v === 'none' ? '' : v ? 'jusqu\'au ' + fr(v) : ''; },
    html: () => !isOwnerDev() ? '' : `<h3 class="sub">Date de fin du jeton</h3>
      <p class="hint">${Sync.tkExp ? `Lue sur GitHub : <b>${fr(Sync.tkExp)}</b>.` : 'Visible sur GitHub : Settings › Developer settings › Fine-grained tokens.'} Toi seul es prévenu : notification à 10 h, 15, 7, 3 et 1 jours avant, puis le jour même.</p>
      ${window.PUSH && PUSH.on() ? '<div class="actions"><button class="btn" data-act="tkping">Tester cette notification</button></div>' : ''}
      ${Sync.tkExp ? '' : `<label class="f">Expire le<input type="date" id="tkExpIn" value="${/^\d/.test(tkEnd()) ? tkEnd() : ''}"></label>
      <div class="actions"><button class="btn" data-act="tkexpno">${tkEnd() === 'none' ? '✓ ' : ''}Sans date de fin</button><button class="btn primary" data-act="tkexpsave">Enregistrer la date</button></div>`}`,
  };
  /* Le relais ne connaît pas la date : les téléphones des gradés (celui de l'administrateur compris) lui confient l'envoi quelques jours
     avant. Même référence = un seul envoi, quel que soit le nombre de téléphones. Seul l'indicatif de l'administrateur est visé. */
  const STEPS = [15, 7, 3, 1, 0], PLAN = 'planningOp.tkPlan';
  const relay = (p, b) => { const c = state.cfg.push; return fetch(c.url.replace(/\/+$/, '') + p, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Relay ' + c.key }, body: JSON.stringify(b) }); };
  const ref = (v, n) => `tk:${v}:${n}`;
  let busy = false;
  async function plan() {
    if (busy || !window.PUSH || !PUSH.on() || !isGrade()) return;
    const v = tkEnd(); if (!v || v === 'none') return;
    busy = true;
    try {
      let done = []; try { done = JSON.parse(lsGet(PLAN) || '[]'); } catch (e) {}
      for (const n of STEPS) {
        const at = new Date(v + 'T10:00:00'); at.setDate(at.getDate() - n);
        const t = at.getTime(), r = ref(v, n);
        if (t <= Date.now() || t > Date.now() + 3.5 * DAY || done.includes(r)) continue;
        const res = await relay('/later', { ref: r, at: t, to: [OWNER], kind: 'tk' });
        if (res.ok) { done.push(r); lsSet(PLAN, JSON.stringify(done.slice(-10))); }
      }
    } catch (e) {} finally { busy = false; }
  }
  setTimeout(plan, 8000); setInterval(plan, 30 * 60e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(plan, 5000); });
  // date changée ou jeton remplacé : les envois déjà confiés pour l'ancienne date sont annulés
  window.TKEXP.drop = async old => { if (!/^\d{4}/.test(old || '') || !window.PUSH || !PUSH.on()) return; lsSet(PLAN, null); for (const n of STEPS) await relay('/cancel', { ref: ref(old, n) }).catch(() => {}); };
  ACTIONS.tkping = async () => {
    if (!PUSH.active() || ui.me !== OWNER) return toast('Active d\'abord les notifications ici avec ton indicatif (menu ☰ › Mon compte)');
    try { const r = await relay('/ping', { to: [OWNER], kind: 'tk' }); toast(r.ok ? 'Notification envoyée' : r.status === 400 ? 'Relais Cloudflare à mettre à jour : il ne connaît pas encore ce message' : 'Relais : HTTP ' + r.status); }
    catch (e) { toast('Relais injoignable'); }
  };
  const put = v => { const old = tkEnd(); if (old !== v) TKEXP.drop(old).then(plan); state.cfg = Object.assign({}, state.cfg, { tkExp: v }); E.log(state, by(), 'Jeton d\'accès', v === 'none' ? 'Sans date de fin' : `Date de fin : ${fr(v)}`); commit('Jeton d\'accès : date de fin'); render(); toast('Date de fin enregistrée'); };
  Object.assign(ACTIONS, {
    tkexpsave() { const v = $('#tkExpIn').value; if (!/^\d{4}-\d\d-\d\d$/.test(v)) return toast('Choisis la date'); put(v); },
    tkexpno() { put('none'); },
    tkgo() { folds.partage = true; ui.page = 'reglages'; render(); setTimeout(() => document.querySelector('[data-fold=partage]')?.scrollIntoView({ block: 'start' }), 50); },
  });
})();
