'use strict';
/* SERVICE 2.0 — v2.8.9 : codes personnels faux, l'administrateur est prévenu.
   Au 6e code faux, le téléphone (même verrouillé) inscrit une fiche { id, app, by, n, at } dans les données partagées et demande au
   relais de prévenir l'administrateur. La fiche est complétée si le bon code est retrouvé (ok) ou si l'accès est effacé (wiped).
   CIF 2.0 y ajoute les siennes, mais seulement une fois rouverte : verrouillée, elle ne peut rien envoyer.
   Seul l'administrateur voit ces fiches à l'écran. Aucun code n'est jamais envoyé. */
(() => {
  const AT = 6, CUR = 'planningOp.codeRec', PING = 'planningOp.codePing', KEEP = 30 * 864e5;
  const list = () => Array.isArray(state.secu) ? state.secu : [];
  const relay = b => { const c = state.cfg.push; return fetch(c.url.replace(/\/+$/, '') + '/ping', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Relay ' + c.key }, body: JSON.stringify(b) }); };
  const ready = () => { const c = (state.cfg || {}).push || {}; return !!(c.url && c.key); };
  async function ping(kind, who) {   // sans réseau : gardé, repart au retour du réseau
    if (!ready()) return;
    try { await relay({ to: [OWNER], kind, who }); lsSet(PING, null); } catch (e) { lsSet(PING, JSON.stringify({ kind, who })); }
  }
  const retry = () => { let p = null; try { p = JSON.parse(lsGet(PING) || 'null'); } catch (e) {} if (p && navigator.onLine) ping(p.kind, p.who); };
  window.addEventListener('online', () => setTimeout(retry, 2000)); setTimeout(retry, 9000);

  function record(patch) {
    const id = lsGet(CUR), old = id && list().find(x => x.id === id), now = new Date().toISOString();
    if (!old && patch.ok) return false;                       // déjà classée par l'administrateur
    const rec = Object.assign(old ? { ...old } : { id: 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), app: 'svc', by: ui.me, at: now }, patch);
    state.secu = list().filter(x => x.id !== rec.id && Date.now() - Date.parse(x.at) < KEEP).concat(rec).slice(-60);
    lsSet(CUR, rec.id); return true;
  }
  window.CODES = {
    fail(n) { if (n !== AT || !ui.me || !Crypt.code || !Sync.tk()) return ''; lsSet(CUR, null); record({ n }); commit('Alerte codes'); ping('code6', ui.me); return ' L\'administrateur est prévenu.'; },
    ok(n) { if (n < AT || !lsGet(CUR)) return; if (record({ n, ok: new Date().toISOString() })) { commit('Alerte codes'); ping('codeok', ui.me); } lsSet(CUR, null); },
    async wipe(n) {   // avant l'effacement : dernier envoi avec les clés encore en mémoire
      if (!ui.me || !Crypt.code || !Sync.tk()) return;
      record({ n, wiped: true }); clearTimeout(Sync.timer); Sync.pending.length = 0;
      await Promise.race([Promise.allSettled([Sync.push('Alerte codes — ' + ui.me), ping('code10', ui.me)]), new Promise(r => setTimeout(r, 6000))]);
    },
    todo: () => isOwnerDev() ? list().slice().reverse() : [],
    label(x) {
      return [`${x.by} : ${x.n} codes faux`, (x.app === 'cif' ? 'CIF 2.0' : 'SERVICE 2.0') + ' · ' + fmtDT(x.at) + (x.wiped ? (x.app === 'cif' ? ' · fiches effacées de ce téléphone' : ' · accès effacé de ce téléphone') : x.ok ? ' · bon code retrouvé' : ' · pas encore rouvert')];
    },
    test: who => relay({ to: [OWNER], kind: 'code6', who }),
  };
  Object.assign(ACTIONS, {
    codeopen(el) {
      const x = list().find(y => y.id === el.dataset.id); if (!x) return render();
      const L = [['Appli', x.app === 'cif' ? 'CIF 2.0' : 'SERVICE 2.0'], ['Codes faux', `${x.n} de suite`], ['Alerte', fmtDT(x.at)], ['Ensuite', x.wiped ? (x.app === 'cif' ? 'Fiches et photos effacées de ce téléphone' : 'Accès effacé de ce téléphone : il lui faudra le code maître et le QR') : x.ok ? 'Bon code retrouvé le ' + fmtDT(x.ok) : 'Pas de bon code depuis']];
      openModal(`<h3>${esc(idNom(x.by))}</h3><ul class="list">${L.map(([a, b]) => `<li><span><small>${a}</small><br><b>${esc(b)}</b></span></li>`).join('')}</ul>
        <p class="hint">Appelle-le : a-t-il toujours son téléphone ?${x.ok || x.wiped ? '' : ' S\'il l\'a perdu, change le jeton d\'accès (Réglages › Accès aux données).'}</p>
        <div class="actions"><button class="btn" data-act="close">Fermer</button><button class="btn primary" data-act="codedone" data-id="${esc(x.id)}">C'est vérifié</button></div>`);
    },
    codedone(el) { state.secu = list().filter(y => y.id !== el.dataset.id); commit('Alerte codes : vérifiée'); closeModal(); render(); toast('Alerte classée'); },
    codetest() { CODES.test(ui.me || OWNER).then(r => toast(r.ok ? 'Alerte de test envoyée' : r.status === 400 ? 'Relais Cloudflare à mettre à jour : il ne connaît pas encore ce message' : 'Relais : HTTP ' + r.status), () => toast('Relais injoignable')); },
  });
})();
