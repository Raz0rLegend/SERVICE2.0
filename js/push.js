/* SERVICE 2.0 — v2.7.0 (PRÉPARÉ, branche « notifications ») : notifications sur le téléphone.
   Le téléphone s'abonne auprès du relais (dossier relay/, Cloudflare Worker de l'administrateur). Après un enregistrement,
   l'appli qui a fait le changement demande au relais de prévenir les indicatifs concernés, avec un simple mot-clé
   (req, ech, new, pub) : le texte affiché est fixé par le relais, sans nom, ni vacation, ni date.
   Inactif tant que RELAY et VAPID sont vides : rien ne s'affiche, rien ne part. */
'use strict';
const PUSH = (() => {
  const RELAY = '';   // ex. 'https://service2-relais.<compte>.workers.dev'
  const VAPID = '';   // clé publique donnée par relay/vapid.mjs
  const KEY = 'planningOp.push';
  const on = () => !!(RELAY && VAPID && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);
  const active = () => on() && Notification.permission === 'granted' && lsGet(KEY) === ui.me;
  const call = (p, body) => fetch(RELAY + p, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + Sync.tk() }, body: JSON.stringify(body) });
  const u8 = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
  async function enable() {
    if (!ui.me) return toast('Choisis d\'abord ton indicatif');
    if (!Sync.tk()) return toast('Accès aux données à activer d\'abord (QR code d\'accès)');
    const p = await Notification.requestPermission();
    if (p !== 'granted') return toast(/iPhone|iPad/.test(navigator.userAgent) ? 'Notifications refusées : Réglages iPhone › Notifications › SERVICE 2.0' : 'Notifications refusées par le téléphone');
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(VAPID) });
    const r = await call('/sub', { id: ui.me, sub: sub.toJSON() });
    if (!r.ok) return toast('Relais injoignable (HTTP ' + r.status + ')');
    lsSet(KEY, ui.me); await call('/ping', { to: [ui.me], kind: 'test' }).catch(() => {});
    toast('Notifications activées sur ce téléphone'); renderDrawer();
  }
  async function disable() {
    try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
      if (sub) { await call('/unsub', { id: ui.me, endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); } } catch (e) {}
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
      if (!o && r.status === 'wait') { add('new', grades(r)); if (r.type === 'ECH' && r.with) add('ech', [r.with]); }
      else if (o && o.status === 'wait' && r.status !== 'wait') add('req', [r.by].concat(r.type === 'ECH' && r.status === 'ok' && r.with ? [r.with] : []));
    }
    if (Object.keys(cur.weeks || {}).some(W => !(prev.weeks || {})[W])) add('pub', E.allAgents(cur));
    const me = [ui.me, session && normId(session)];
    Object.values(out).forEach(s => me.forEach(m => s.delete(m)));
    return out;
  }
  HOOKS.pushed.push((prevJSON, cur) => {
    if (!on() || !prevJSON) return;
    const t = targets(JSON.parse(prevJSON), cur);
    Object.entries(t).forEach(([kind, ids]) => { if (ids.size) call('/ping', { to: [...ids], kind }).catch(() => {}); });
  });
  return { on, active, targets };
})();
window.PUSH = PUSH;
