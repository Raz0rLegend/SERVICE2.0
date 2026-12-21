'use strict';
/* SERVICE 2.0 — v2.8.6 : confort sur la voie publique (même idée que dans CIF 2.0).
   1. Écran masqué quand on quitte l'appli : l'aperçu des applis récentes ne montre ni planning ni noms.
   2. « Signaler un problème » (menu ☰ › Application) : petit rapport texte (version, écran, appareil, description) à partager
      sur WhatsApp. Aucune donnée du service n'y figure.
   3. Hors réseau : un enregistrement fait sans réseau reste sur le téléphone et part tout seul au retour du réseau
      (voir Sync.push dans core.js). */
try {
(() => {
  document.head.insertAdjacentHTML('beforeend', `<style id="svcTerrain">
#svcShield{position:fixed;inset:0;z-index:9999;display:none;place-items:center;background:#121212}
#svcShield img{width:96px;height:auto;opacity:.9}
html.svcHide #svcShield{display:grid}
.svcBugBtn{flex:0 0 auto;width:30px;height:30px;margin:0 5px;padding:0;border-radius:15px;border:0;display:grid;place-items:center;background:#e8a317;color:#1a1200;position:relative}
.svcBugBtn::after{content:'';position:absolute;inset:-7px -5px}
.svcBugBtn:active{transform:scale(.92)}
</style>`);
  document.body.insertAdjacentHTML('beforeend', `<div id="svcShield" aria-hidden="true"><img src="IMG_3730.png" alt=""></div>`);
  const hide = on => document.documentElement.classList.toggle('svcHide', on);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') hide(true); else setTimeout(() => hide(false), 60); });
  window.addEventListener('pagehide', () => hide(true));
  window.addEventListener('pageshow', () => setTimeout(() => hide(false), 60));

  window.addEventListener('online', () => setTimeout(() => { if (Sync.unsent) Sync.refresh(true); }, 1500));
  // petit bouton jaune avec un insecte : signaler un bug en un geste
  // dans l'en-tête (accueil et pages), à droite du titre : jamais par-dessus un autre bouton ni le tableau
  ['header .htitle', '#pageTitle'].forEach(q => document.querySelector(q)?.insertAdjacentHTML('afterend', `<button class="svcBugBtn" type="button" aria-label="Signaler un problème" title="Signaler un problème"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 10h8v5a4 4 0 0 1-8 0z"/><path d="M9.5 10a2.5 2.5 0 0 1 5 0M12 10v9M4 13h4M16 13h4M5.5 8l2.5 2M18.5 8 16 10M5.5 19l2.5-2M18.5 19 16 17"/></svg></button>`));
  document.querySelectorAll('.svcBugBtn').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); ACTIONS.bug && ACTIONS.bug(); }));
  const device = () => { const u = navigator.userAgent, i = /iPhone OS ([\d_]+)/.exec(u), a = /Android ([\d.]+)/.exec(u);
    return i ? 'iPhone, iOS ' + i[1].replace(/_/g, '.') : a ? 'Android ' + a[1] : (navigator.platform || 'appareil inconnu'); };
  const screen = () => ui.page ? (PAGE_TITLES[ui.page] || ui.page) : ({ moi: 'Mon planning', ops: 'Opérationnel', agents: 'Par agent', gest: 'Gestion' }[ui.view] || ui.view);
  ACTIONS.bug = () => {
    const where = screen(); if (typeof closeMenu === 'function') closeMenu();
    openModal(`<h3>Signaler un problème</h3>
      <p class="hint">Décris ce qui ne va pas : ce que tu faisais, ce qui s'est passé. <b>Aucun nom ni détail du service.</b> La version et le modèle du téléphone sont ajoutés tout seuls.</p>
      <textarea id="bugTxt" rows="5" maxlength="1500" placeholder="ex. En validant une demande d'échange, la page reste blanche…" style="width:100%;box-sizing:border-box"></textarea>
      <div class="actions"><button class="btn" data-act="close">Annuler</button><button class="btn primary" data-act="bugsend" data-w="${esc(where)}">Partager (WhatsApp…)</button></div>`);
    setTimeout(() => $('#bugTxt')?.focus(), 100);
  };
  ACTIONS.bugsend = async el => {
    const d = ($('#bugTxt')?.value || '').trim(); if (!d) { toast('Décris le problème en quelques mots'); return; }
    const txt = `SERVICE 2.0 — signalement de problème\nVersion : ${VERSION}\nÉcran : ${el.dataset.w}\nProfil : ${isGrade() ? 'gradé' : 'agent'}\nAppareil : ${device()}${matchMedia('(display-mode: standalone)').matches ? ' (appli installée)' : ' (navigateur)'}\nDate : ${new Date().toLocaleString('fr-FR')}\n\n${d}`;
    closeModal();
    try { if (navigator.share) { await navigator.share({ text: txt }); return; } } catch (x) { if (x.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(txt); toast('Rapport copié : colle-le dans WhatsApp'); } catch (x) { toast('Partage impossible sur cet appareil'); }
  };
})();
} catch (e) { console.error('terrain.js', e); }
