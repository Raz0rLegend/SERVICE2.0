/* Guide de démarrage — module commun à SERVICE 2.0 et CIF 2.0 (même fichier dans les deux applis).
   Trois écrans montrés une fois, à la première ouverture (appli pas encore configurée), puis à revoir
   depuis le menu ☰ › Application › Guide de démarrage. Chaque appli fournit son texte : Onboard.setup({...}).
   Rien n'est envoyé, rien n'est gardé sauf « déjà vu » sur ce téléphone. */
'use strict';
window.Onboard = (() => {
  const RED = '#d80f26';
  const ICO = {
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3M21 14v.5M17 21h4v-4M14 21v-3"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    face: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M9 9v1.5M15 9v1.5M12 9v4h-1M9.5 16a3.5 3.5 0 0 0 5 0"/>',
    menu: '<path d="M4 6h16M4 12h11M4 18h7"/>',
    cal: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M7 13h4M7 17h7"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    send: '<path d="M4 12 20 4l-6 16-3-7z"/><path d="m11 13 9-9"/>',
    siren: '<path d="M7 18v-6a5 5 0 0 1 10 0v6M5 18h14v3H5zM12 3v2M4.2 6.2l1.4 1.4M19.8 6.2l-1.4 1.4"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.5"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  };
  const svg = (k, s = 22) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k] || ''}</svg>`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* texte : **gras** autorisé, rien d'autre */
  const rich = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

  document.head.insertAdjacentHTML('beforeend', `<style id="onbCss">
#onb{position:fixed;inset:0;z-index:300;display:flex;flex-direction:column;background:#161616;color:#f2f2f2;font-family:Inter,-apple-system,system-ui,sans-serif;
  padding:calc(env(safe-area-inset-top) + 14px) 0 calc(env(safe-area-inset-bottom) + 14px);animation:onbIn .22s ease-out}
html.jour #onb{background:#ffffff;color:#141414}
@keyframes onbIn{from{opacity:0}to{opacity:1}}
#onb .ob-top{display:flex;align-items:center;justify-content:space-between;padding:0 18px;min-height:40px}
#onb .ob-brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:15px}
#onb .ob-brand img{height:30px;width:auto}
#onb .ob-skip{background:none;border:0;color:#a7acb4;font:inherit;font-size:15px;padding:10px 4px;min-height:44px}
html.jour #onb .ob-skip{color:#5b616b}
#onb .ob-track{flex:1;display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;-webkit-overflow-scrolling:touch}
#onb .ob-track::-webkit-scrollbar{display:none}
#onb .ob-sl > *{flex-shrink:0}
#onb .ob-sl{flex:0 0 100%;scroll-snap-align:center;overflow-y:auto;box-sizing:border-box;padding:12px max(24px,calc(50% - 280px)) 8px;display:flex;flex-direction:column;gap:14px}   /* un écran à la fois, même sur PC : le texte reste au centre */
#onb .ob-hero{width:76px;height:76px;border-radius:38px;display:grid;place-items:center;margin:14px 0 2px;color:#111;
  background:linear-gradient(180deg,#fbfbfc 0%,#e3e5e9 45%,#b9bdc4 100%);box-shadow:0 0 0 3px ${RED},0 6px 18px rgba(0,0,0,.35)}
html.jour #onb .ob-hero{box-shadow:0 0 0 3px ${RED},0 4px 12px rgba(0,0,0,.15)}
#onb h2{margin:0;font-size:27px;line-height:1.15;font-weight:800;letter-spacing:-.01em}
#onb .ob-bar{width:96px;height:4px;border-radius:2px;background:linear-gradient(90deg,${RED} 0 50%,#f2f2f2 50% 100%);margin-top:-4px}
html.jour #onb .ob-bar{background:linear-gradient(90deg,${RED} 0 50%,#ffffff 50% 100%);box-shadow:0 0 0 1px #c9ccd2}
#onb .ob-lead{margin:0;font-size:16px;line-height:1.5;color:#c9ccd2}
html.jour #onb .ob-lead{color:#3a3a40}
#onb .ob-rows{display:flex;flex-direction:column;gap:10px;margin-top:2px}
#onb .ob-row{display:flex;flex-direction:row;gap:13px;align-items:flex-start;padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08)}
html.jour #onb .ob-row{background:#f4f4f7;border-color:#e4e4ea}
#onb .ob-row .ob-ic{flex:none;width:34px;height:34px;border-radius:17px;display:grid;place-items:center;background:rgba(255,255,255,.1);color:inherit}
html.jour #onb .ob-row .ob-ic{background:#ffffff;border:1px solid #d8d8de}
#onb .ob-row .ob-n{flex:none;width:28px;height:28px;border-radius:14px;display:grid;place-items:center;background:${RED};color:#fff;font-weight:800;font-size:14px;margin-top:2px}
#onb .ob-row b.ob-t{display:block;font-size:15.5px;margin-bottom:2px}
#onb .ob-row div{font-size:14px;line-height:1.42;color:#c9ccd2}
#onb .ob-row div b{color:#f2f2f2}
html.jour #onb .ob-row div{color:#3a3a40}
html.jour #onb .ob-row div b{color:#141414}
#onb .ob-note{font-size:13.5px;line-height:1.45;color:#a7acb4;margin:2px 0 0}
html.jour #onb .ob-note{color:#5b616b}
#onb .ob-bot{display:flex;align-items:center;gap:14px;padding:10px 20px 0;max-width:560px;width:100%;box-sizing:border-box;margin:0 auto}
#onb .ob-dots{display:flex;gap:7px;flex:1}
#onb .ob-dots i{width:8px;height:8px;border-radius:4px;background:rgba(255,255,255,.25);transition:all .2s}
html.jour #onb .ob-dots i{background:#d0d2d8}
#onb .ob-dots i.on{width:22px;background:${RED}}
#onb .ob-next{min-width:150px;height:52px;border:0;border-radius:14px;font:inherit;font-size:16px;font-weight:700;color:#111;
  background:linear-gradient(180deg,#fbfbfc 0%,#e3e5e9 45%,#b9bdc4 100%);box-shadow:0 1px 0 rgba(255,255,255,.6) inset,0 2px 6px rgba(0,0,0,.35)}
html.jour #onb .ob-next{background:#000;color:#eee;box-shadow:none}
</style>`);

  let CFG = null;
  const seenKey = () => (CFG && CFG.key) || 'onb.seen';
  const seen = () => { try { return localStorage.getItem(seenKey()) === '1'; } catch (e) { return true; } };
  const markSeen = () => { try { localStorage.setItem(seenKey(), '1'); } catch (e) {} };

  function slideHTML(s) {
    let h = `<section class="ob-sl" aria-roledescription="écran">`;
    if (s.icon) h += `<div class="ob-hero">${svg(s.icon, 36)}</div>`;
    h += `<h2>${rich(s.title)}</h2><div class="ob-bar"></div>`;
    if (s.lead) h += `<p class="ob-lead">${rich(s.lead)}</p>`;
    if (s.rows) h += `<div class="ob-rows">${s.rows.map((r, i) => `<div class="ob-row">${s.numbered ? `<span class="ob-n">${i + 1}</span>` : `<span class="ob-ic">${svg(r.icon, 19)}</span>`}<span><b class="ob-t">${rich(r.t)}</b><div>${rich(r.d)}</div></span></div>`).join('')}</div>`;
    if (s.note) h += `<p class="ob-note">${rich(s.note)}</p>`;
    return h + '</section>';
  }

  function show() {
    if (!CFG || document.getElementById('onb')) return;
    const n = CFG.slides.length;
    const el = document.createElement('div'); el.id = 'onb'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Guide de démarrage');
    el.innerHTML = `<div class="ob-top"><span class="ob-brand">${CFG.logo ? `<img src="${esc(CFG.logo)}" alt="">` : ''}${esc(CFG.name)}</span><button class="ob-skip" type="button">Passer</button></div>
      <div class="ob-track">${CFG.slides.map(slideHTML).join('')}</div>
      <div class="ob-bot"><div class="ob-dots">${CFG.slides.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div><button class="ob-next" type="button">Suivant</button></div>`;
    document.body.appendChild(el);
    const tr = el.querySelector('.ob-track'), nx = el.querySelector('.ob-next'), dots = [...el.querySelectorAll('.ob-dots i')];
    const cur = () => Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth));
    const paint = () => { const i = cur(); dots.forEach((d, k) => d.classList.toggle('on', k === i)); nx.textContent = i >= n - 1 ? 'Commencer' : 'Suivant'; };
    const close = () => { markSeen(); el.remove(); try { CFG.onDone && CFG.onDone(); } catch (e) {} };
    tr.addEventListener('scroll', () => { clearTimeout(tr._t); tr._t = setTimeout(paint, 60); }, { passive: true });
    nx.onclick = () => { const i = cur(); if (i >= n - 1) return close(); tr.scrollTo({ left: (i + 1) * tr.clientWidth, behavior: 'smooth' }); setTimeout(paint, 350); };
    el.querySelector('.ob-skip').onclick = close;
    window.addEventListener('resize', () => { tr.scrollLeft = cur() * tr.clientWidth; }, { passive: true });
  }

  /* première ouverture : on attend que l'appli ait dit si elle est déjà configurée */
  function setup(cfg) {
    CFG = cfg;
    if (seen()) return;
    let tries = 0;
    const t = setInterval(() => {
      tries++;
      let first = null; try { first = cfg.isFirst(); } catch (e) {}
      if (first === true) { clearInterval(t); show(); }
      else if (first === false || tries > 40) { clearInterval(t); if (first === false) markSeen(); }   /* appli déjà en service : pas de guide */
    }, 150);
  }
  return { setup, show, ICO };
})();
