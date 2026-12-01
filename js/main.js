/* SERVICE 2.0 — démarrage (chargé en dernier, quand toutes les rubriques sont enregistrées). */
'use strict';
// ---------- Démarrage ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
if (!ui.me) showIdPick();
pinGate();
checkUpdate();
setInterval(() => { if (document.visibilityState === 'visible') checkUpdate(); }, 300000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
Sync.base = JSON.stringify(state); Sync.lastBy = lastAuthor(state);
Sync.setStatus('local');
Sync.refresh(true);
setInterval(() => { if (document.visibilityState === 'visible') Sync.refresh(); }, 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') Sync.refresh(); });
