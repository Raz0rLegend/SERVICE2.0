/* SERVICE 2.0 — v2.7.0 (PRÉPARÉ, branche « notifications ») : notifications sur le téléphone.
   Le téléphone s'abonne auprès du relais (dossier relay/, Cloudflare Worker de l'administrateur). Après un enregistrement,
   l'appli qui a fait le changement demande au relais de prévenir les indicatifs concernés, avec un simple mot-clé
   (req, ech, new, pub) : le texte affiché est fixé par le relais, sans nom, ni vacation, ni date.
   Réglages (adresse du relais, clé publique VAPID, clé du relais) saisis par l'administrateur dans le mode développeur et
   rangés chiffrés dans les données partagées (cfg.push) : rien dans le code public. Sans eux, rien ne s'affiche, rien ne part. */
'use strict';
const PUSH = (() => {
  const cfg = () => (state.cfg && state.cfg.push) || {};
  const KEY = 'planningOp.push';
  const on = () => { const c = cfg(); return !!(c.url && c.vapid && c.key && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window); };
  const active = () => on() && Notification.permission === 'granted' && lsGet(KEY) === ui.me;
  const call = (p, body) => fetch(cfg().url.replace(/\/+$/, '') + p, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Relay ' + cfg().key }, body: JSON.stringify(body) });
  const u8 = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
  async function enable() {
    if (!ui.me) return toast('Choisis d\'abord ton indicatif');
    const p = await Notification.requestPermission();
    if (p !== 'granted') return toast(/iPhone|iPad/.test(navigator.userAgent) ? 'Notifications refusées : Réglages iPhone › Notifications › SERVICE 2.0' : 'Notifications refusées par le téléphone');
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(cfg().vapid) });
    const r = await call('/sub', { id: ui.me, app: 'svc', sub: sub.toJSON() });
    if (!r.ok) return toast('Relais injoignable (HTTP ' + r.status + ')');
    lsSet(KEY, ui.me); await call('/ping', { to: [ui.me], kind: 'test' }).catch(() => {});
    toast('Notifications activées sur ce téléphone'); renderDrawer();
  }
  async function disable() {
    try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
      if (sub) { await call('/unsub', { id: ui.me, app: 'svc', endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); } } catch (e) {}
    lsSet(KEY, null); toast('Notifications désactivées sur ce téléphone'); renderDrawer();
  }
  ACTIONS.pushtog = () => (active() ? disable() : enable()).catch(e => toast('Notifications : ' + e.message));
  /* Qui prévenir, d'après ce que CE téléphone vient d'enregistrer (comparaison avec la version d'avant) */
  function targets(prev, cur) {
    const out = {}, add = (k, ids) => ids.forEach(i => { if (i) (out[k] = out[k] || new Set()).add(i); });
    const old = new Map((prev.requests || []).map(r => [r.id, r]));
    const grades = r => (cur.users || []).filter(u => u.role === 'admin' || E.groupOf(u.login, cur) === E.groupOf(r.by, cur)).map(u => u.login);
    for (const r of cur.requests || []) {
      const o = old.get(r.id);
      if (!o && r.status === 'wait') { add('new', grades(r)); if (r.type === 'ECH' && r.offer) add('bo', [r.by]); else if (r.type === 'ECH' && r.with) add('ech', [r.with]); }
      else if (o && o.status === 'wait' && r.status !== 'wait') add('req', [r.by, r.with]);   // v2.8.0 : le collègue de l'échange aussi, validé ou refusé
    }
    if (Object.keys(cur.weeks || {}).some(W => !(prev.weeks || {})[W])) add('pub', E.allAgents(cur));
    // semaine republiée (régénérée) : les agents qu'elle contient, comme la cloche « Nouveau service publié »
    Object.keys(cur.weeks || {}).forEach(W => { const a = (prev.weeks || {})[W], b = cur.weeks[W]; if (a && b && a.generatedAt !== b.generatedAt && E.addDays(W, 6) >= E.todayISO()) add('pub', Object.keys(b.cells || {})); });
    // service d'un agent modifié dans une semaine déjà publiée (à partir d'aujourd'hui) → cet agent
    const today = E.todayISO();
    Object.keys(cur.weeks || {}).forEach(W => { const a = (prev.weeks || {})[W], b = cur.weeks[W]; if (!a || !b || E.addDays(W, 6) < today) return;
      Object.keys(b.cells || {}).forEach(id => { for (let d = 0; d < 7; d++) if (E.addDays(W, d) >= today && ((a.cells || {})[id] || [])[d] !== (b.cells[id] || [])[d]) { add('mod', [id]); break; } }); });
    if (out.pub && out.mod) out.pub.forEach(i => out.mod.delete(i));
    // déclarations de campagne validées ou refusées → dans CIF 2.0, l'agent et ses équipiers
    const oc = new Map((prev.campReports || []).map(r => [r.id, r]));
    (cur.campReports || []).forEach(r => { const o = oc.get(r.id);
      if (o && o.status === 'wait' && r.status !== 'wait') add('campok', [r.by].concat(r.with || []));
      else if (!o && r.status === 'wait') add('camp', grades(r)); });   // v2.8.0 : déclaration faite dans SERVICE 2.0 → les gradés
    // v2.8.0 : nouvelle campagne → les agents qu'elle vise (tout le monde si aucune liste)
    const kc = new Set((prev.campaigns || []).map(c => c.id));
    (cur.campaigns || []).forEach(c => { if (!kc.has(c.id) && !c.closed && Date.now() - Date.parse(c.at || 0) < 864e5) add('campn', c.agents && c.agents.length ? c.agents : E.allAgents(cur)); });
    // nouvelle diffusion de recherche saisie dans SERVICE 2.0 → dans CIF 2.0, tout le monde
    const known = new Set((prev.diffP || []).concat(prev.diffV || []).map(x => x.id));
    if ((cur.diffP || []).concat(cur.diffV || []).some(x => x.id && !known.has(x.id))) add('diff', E.allAgents(cur));
    const me = [ui.me, session && normId(session)];
    Object.values(out).forEach(s => me.forEach(m => s.delete(m)));
    return out;
  }
  HOOKS.pushed.push((prevJSON, cur) => {
    if (!on() || !prevJSON) return;
    const t = targets(JSON.parse(prevJSON), cur);
    Object.entries(t).forEach(([kind, ids]) => { const a = [...ids]; for (let i = 0; i < a.length; i += 8) { const to = a.slice(i, i + 8);
      call('/ping', { to, kind }).then(async r => logSend(kind, to, r.status + ' ' + (await r.text().catch(() => '')).slice(0, 60)), e => logSend(kind, to, 'injoignable')); } });
    if (!Object.keys(t).length) logSend('—', [], 'enregistrement sans destinataire (moi exclu : ' + [ui.me, session].filter(Boolean).join(', ') + ')');
  });
  /* Administrateur : réglages du relais (mode développeur) */
  const newKey = () => { const b = crypto.getRandomValues(new Uint8Array(32)); let x = ''; for (const c of b) x += String.fromCharCode(c); return btoa(x).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  // v2.8.1 : journal des 12 derniers envois de ce téléphone (mode développeur), pour comprendre une notification qui n'arrive pas
  const LOG = [];
  function logSend(kind, to, res) { LOG.unshift({ at: new Date().toLocaleTimeString('fr-FR'), kind, to: to.join(', '), res }); LOG.length = Math.min(LOG.length, 12); if (ui.page === 'dev') render(); }
  const logHtml = () => `<h3 class="sub">Derniers envois de ce téléphone</h3>${LOG.length ? `<ul class="list">${LOG.map(x => `<li><span><b>${esc(x.at)} · ${esc(x.kind)}</b>${x.to ? ' → ' + esc(x.to) : ''}<br><small>${esc(x.res)}</small></span></li>`).join('')}</ul>` : '<p class="hint">Rien depuis l\'ouverture de l\'appli.</p>'}`;
  function card() {
    const c = cfg();
    return `<div class="card"><h2>Notifications (relais)</h2><p class="hint">${c.url && c.vapid && c.key ? 'Relais configuré : les agents peuvent activer les notifications (menu ☰ › Mon compte).' : 'Pas encore configuré. Marche à suivre : relay/README.md.'} Ces réglages sont rangés chiffrés dans les données partagées.</p>
      <label class="f">Adresse du relais<input id="pfUrl" value="${esc(c.url || '')}" placeholder="https://service2-relais.….workers.dev" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <label class="f">Clé publique VAPID<input id="pfVap" value="${esc(c.vapid || '')}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <div id="pfVapBox"></div><div class="actions" style="justify-content:flex-start;margin-top:0"><button class="btn" data-act="pfvapid">Générer les clés VAPID</button></div>
      <p class="hint">Clé du relais : ${c.key ? 'définie' : 'pas encore générée'}.</p><div id="pfKeyBox"></div>
      <div class="actions" style="justify-content:flex-start"><button class="btn" data-act="pfkey">${c.key ? 'Nouvelle clé du relais' : 'Générer la clé du relais'}</button><button class="btn primary" data-act="pfsave">Enregistrer</button>${c.url && c.key ? '<button class="btn" data-act="pftest">Tester sur ce téléphone</button><button class="btn" data-act="pfcheck">Vérifier le relais</button><button class="btn" data-act="codetest">Tester l\'alerte « codes faux »</button>' : ''}</div>${logHtml()}</div>`;
  }
  Object.assign(ACTIONS, {
    pfkey() {
      ui.pfKey = newKey();
      $('#pfKeyBox').innerHTML = `<div class="svcgen"><div class="svcgen-code" style="font-size:13px;word-break:break-all">${esc(ui.pfKey)}</div>
        <p class="hint">À coller dans Cloudflare comme secret RELAY_KEY, puis touche « Enregistrer ». Ne l'envoie pas par message.</p>
        <div class="actions" style="justify-content:flex-start"><button class="btn" data-act="pfcopy">Copier</button></div></div>`;
    },
    async pfvapid() {   // paire de clés de signature : la publique va dans le champ, la privée ne s'affiche qu'une fois (secret Cloudflare)
      const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
      const raw = new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey)); let x = ''; for (const c of raw) x += String.fromCharCode(c);
      $('#pfVap').value = btoa(x).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      ui.pfPriv = (await crypto.subtle.exportKey('jwk', k.privateKey)).d;
      $('#pfVapBox').innerHTML = `<div class="svcgen"><div class="svcgen-code" style="font-size:13px;word-break:break-all">${esc(ui.pfPriv)}</div>
        <p class="hint">Clé PRIVÉE : à coller dans Cloudflare comme secret VAPID_PRIVATE. Elle n'est gardée nulle part ici. Copie aussi la clé publique (champ ci-dessus) en secret VAPID_PUBLIC, puis touche « Enregistrer ».</p>
        <div class="actions" style="justify-content:flex-start"><button class="btn" data-act="pfcpriv">Copier la clé privée</button><button class="btn" data-act="pfcpub">Copier la clé publique</button></div></div>`;
    },
    async pfcpriv() { try { await navigator.clipboard.writeText(ui.pfPriv || ''); toast('Clé privée copiée'); } catch (e) { toast('Copie impossible : recopie-la à la main'); } },
    async pfcpub() { try { await navigator.clipboard.writeText($('#pfVap').value); toast('Clé publique copiée'); } catch (e) { toast('Copie impossible'); } },
    async pfcopy() { try { await navigator.clipboard.writeText(ui.pfKey || ''); toast('Clé copiée : colle-la dans Cloudflare puis efface le presse-papiers'); } catch (e) { toast('Copie impossible : recopie-la à la main'); } },
    pfsave() {
      const url = $('#pfUrl').value.trim(), vapid = $('#pfVap').value.trim(), c = cfg();
      if (url && !/^https:\/\/[^\s/]+\.[^\s/]+/.test(url)) return toast('Adresse du relais : https://…');
      if (vapid && !/^[A-Za-z0-9_-]{80,100}$/.test(vapid)) return toast('Clé publique VAPID incorrecte');
      const key = ui.pfKey || c.key || '', fresh = !!ui.pfKey;
      state.cfg = Object.assign({}, state.cfg, { push: { url, vapid, key } }); ui.pfKey = ''; ui.pfPriv = '';
      E.log(state, by(), 'Notifications', fresh ? 'Nouvelle clé du relais' : 'Réglages du relais');
      commit('Notifications : réglages du relais'); render(); toast('Réglages du relais enregistrés');
    },
    async pfcheck() {   // v2.9.0 : version du worker collé dans Cloudflare et dernier passage du déclencheur planifié (rappels)
      try { const r = await fetch(cfg().url.replace(/\/+$/, '') + '/check', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Relay ' + cfg().key }, body: '{}' });
        if (r.status === 404) return toast('Relais ancien : colle le nouveau worker dans Cloudflare'); if (!r.ok) return toast('Relais : HTTP ' + r.status);
        const j = await r.json(), m = Math.round((Date.now() - (j.cron || 0)) / 6e4); toast(`Relais version ${j.v}. ${!j.cron ? 'Déclencheur planifié : pas encore vu (attends 15 min après l\'installation)' : m > 20 ? 'Déclencheur planifié ARRÊTÉ : Cloudflare › Settings › Triggers' : 'Déclencheur planifié actif'}`); }
      catch (e) { toast('Relais injoignable'); }
    },
    pftest() { (active() ? fetch(cfg().url.replace(/\/+$/, '') + '/ping', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Relay ' + cfg().key }, body: JSON.stringify({ to: [ui.me], kind: 'test' }) }).then(r => toast(r.ok ? 'Notification de test envoyée' : 'Relais : HTTP ' + r.status)) : enable()).catch(e => toast('Test : ' + e.message)); },
  });
  return { on, active, targets, card };
})();
window.PUSH = PUSH;
