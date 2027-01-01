/* Canal développeur, côté page — module commun à CIF 2.0 et SERVICE 2.0. Le téléchargement est fait par canal-sw.js.
   Canal.box(élément) : état et boutons, dans le mode développeur. Le bandeau n'apparaît que sur un téléphone où le canal est allumé. */
'use strict';
window.Canal = (() => {
  const sha = document.documentElement.dataset.canal || '', say = m => (typeof toast === 'function' ? toast(m) : 0);
  const ask = (m, ms = 90000) => new Promise((ok, ko) => { const w = navigator.serviceWorker && navigator.serviceWorker.controller; if (!w) return ko(new Error('ferme l\'appli, rouvre-la et réessaie')); const c = new MessageChannel(), t = setTimeout(() => ko(new Error('pas de réponse, vérifie le réseau')), ms); c.port1.onmessage = e => { clearTimeout(t); e.data.err ? ko(new Error(e.data.err)) : ok(e.data); }; w.postMessage({ canal: m }, [c.port2]); });
  const again = () => setTimeout(() => location.reload(), 500);
  async function load() { say('Téléchargement de la version développeur…'); try { await ask('charge'); say('Version développeur installée'); again(); } catch (e) { say('Impossible : ' + e.message); } }
  async function leave() { try { await ask('quitte'); say('Retour à la version publique'); again(); } catch (e) { say('Impossible : ' + e.message); } }
  function bar(t) {
    let b = document.getElementById('canalBar'); if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'canalBar'; b.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:2147481000;min-height:50px;max-width:480px;margin:0 auto;padding:10px 16px;border:0;border-radius:14px;background:#5b2fbf;color:#fff;font:700 15.5px/1.3 Inter,-apple-system,system-ui,sans-serif;box-shadow:0 8px 26px rgba(0,0,0,.45)'; document.body.appendChild(b); b.onclick = () => { b.remove(); load(); }; }
    b.textContent = t;
  }
  let last = 0;
  async function check(manual) {
    if (!sha || (!manual && (Date.now() - last < 300000 || !navigator.onLine))) return; last = Date.now();
    try { const r = await ask('neuf', 20000); if (r.dev && r.dev.slice(0, 7) !== sha) bar('Nouvelle version développeur : toucher pour l\'installer'); else if (manual) say('Tu as la dernière version développeur'); } catch (e) { if (manual) say('Impossible : ' + e.message); }
  }
  function box(el) {
    if (!el) return;
    el.innerHTML = `<h3>Canal développeur</h3><p class="hint" style="margin:0 0 8px">${sha ? `Allumé : ce téléphone utilise la version en préparation (${sha}). Les collègues gardent la version publique.` : 'Éteint : ce téléphone utilise la version publique. Allume-le pour recevoir les modifications dès qu\'elles sont prêtes, avant la mise à jour de 15 h.'}</p>
      ${sha ? '<button type="button" class="btn sec" data-canal="check">Chercher une nouvelle version</button><button type="button" class="btn sec" data-canal="off" style="margin-top:8px">Revenir à la version publique</button>' : '<button type="button" class="btn sec" data-canal="on">Allumer le canal développeur</button>'}`;
    el.onclick = e => { const b = e.target.closest('[data-canal]'); if (!b) return; e.stopPropagation(); ({ on: load, off: leave, check: () => check(true) })[b.dataset.canal](); };
  }
  /* démarrage réussi : remet à zéro le compteur de secours ; cherche ensuite une nouveauté */
  if (sha) { setTimeout(() => { if (window.Aide) ask('ok', 5000).catch(() => {}); check(); }, 3000); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); }); }
  /* canal allumé mais page publique affichée (juste après « Mettre à jour ») : on recharge une fois */
  else setTimeout(() => ask('etat', 5000).then(r => { try { if (r.sha && !sessionStorage.getItem('canal.re')) { sessionStorage.setItem('canal.re', '1'); location.reload(); } } catch (e) {} }).catch(() => {}), 3000);
  return { sha, box, check };
})();
