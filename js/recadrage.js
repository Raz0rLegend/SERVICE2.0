'use strict';
/* CIF 2.0 et SERVICE 2.0 (même fichier) — recadrer une photo de diffusion juste après la prise.
   Cadre au format des fiches (4 × 5) : ce qui est dans le cadre est exactement ce que verront les collègues. Un doigt déplace, deux doigts
   (ou le curseur) zooment, « Pivoter » tourne d'un quart de tour. Zoom au minimum : photo entière, avec des bandes noires.
   Tout se passe sur le téléphone. window.photoCrop(blob) → Promise<Blob JPEG 960 × 1200, ou null si annulé>. */
(() => {
  const st = document.createElement('style');
  st.textContent = `#crSheet{position:fixed;inset:0;z-index:960;background:#0c0c0d;color:#fff;display:flex;flex-direction:column;align-items:center;gap:12px;padding:calc(env(safe-area-inset-top) + 12px) 16px calc(env(safe-area-inset-bottom) + 14px);touch-action:none;-webkit-user-select:none;user-select:none}
#crSheet h3{margin:0;font-size:18px}
#crSheet p{margin:0;font-size:13.5px;color:#b9b9bf;text-align:center}
#crBox{flex:1;min-height:0;width:100%;display:flex;align-items:center;justify-content:center}
#crBox canvas{touch-action:none;border-radius:12px;outline:2px solid #fff;background:#000;cursor:grab}
#crSheet .z{width:100%;max-width:440px;display:flex;align-items:center;gap:10px}
#crSheet .z input{flex:1;min-width:0;accent-color:#fff;touch-action:auto;padding:0;border:0;background:linear-gradient(#66666c,#66666c) center/100% 4px no-repeat;min-height:34px}
#crSheet .z button,#crSheet .b button{min-height:48px;border:0;border-radius:12px;font:inherit;font-size:15px;font-weight:600;background:#2c2c30;color:#fff;padding:0 14px}
#crSheet .b{width:100%;max-width:440px;display:flex;gap:10px}
#crSheet .b button{flex:1}
#crSheet .b button.ok{flex:1.6;background:#fff;color:#111}`;
  document.head.appendChild(st);
  let end = null;
  window.photoCropClose = () => end && end(null);
  window.photoCrop = async blob => {
    if (end) end(null);
    const url = URL.createObjectURL(blob), im = new Image();
    try { await new Promise((ok, ko) => { im.onload = ok; im.onerror = () => ko(new Error('image')); im.src = url; }); } catch (e) { URL.revokeObjectURL(url); throw e; }
    const s = document.createElement('div'); s.id = 'crSheet'; s.setAttribute('role', 'dialog'); s.setAttribute('aria-label', 'Recadrer la photo');
    s.innerHTML = `<h3>Recadrer</h3><p>Déplace avec un doigt, zoome avec deux. Le cadre montre ce que verront les collègues.</p><div id="crBox"><canvas></canvas></div>
      <div class="z"><input type="range" min="0" max="1000" value="0" aria-label="Zoom"><button type="button" data-c="rot">Pivoter</button></div>
      <div class="b"><button type="button" data-c="no">Annuler</button><button type="button" class="ok" data-c="ok">Valider</button></div>`;
    document.body.appendChild(s);
    const box = s.querySelector('#crBox'), cv = s.querySelector('canvas'), g = cv.getContext('2d'), sl = s.querySelector('input');
    let W = 0, H = 0, rot = 0, z = 1, x = 0, y = 0;   // z : pixels d'écran par pixel d'image ; x, y : décalage du centre de l'image, en pixels d'écran
    const iw = () => rot % 2 ? im.naturalHeight : im.naturalWidth, ih = () => rot % 2 ? im.naturalWidth : im.naturalHeight;
    const zMin = () => Math.min(W / iw(), H / ih()), zFit = () => Math.max(W / iw(), H / ih()), zMax = () => zFit() * 6;
    const clamp = () => { z = Math.min(zMax(), Math.max(zMin(), z)); const mx = Math.max(0, (iw() * z - W) / 2), my = Math.max(0, (ih() * z - H) / 2); x = Math.min(mx, Math.max(-mx, x)); y = Math.min(my, Math.max(-my, y)); };
    const paint = (c, k) => { c.fillStyle = '#000'; c.fillRect(0, 0, W * k, H * k); c.save(); c.imageSmoothingQuality = 'high'; c.translate((W / 2 + x) * k, (H / 2 + y) * k); c.rotate(rot * Math.PI / 2); c.scale(z * k, z * k); c.drawImage(im, -im.naturalWidth / 2, -im.naturalHeight / 2); c.restore(); };
    const draw = () => { clamp(); sl.value = Math.round(1000 * Math.log(z / zMin()) / Math.log(zMax() / zMin())); paint(g, cv.width / W); };
    const size = () => { const r = box.getBoundingClientRect(), w = Math.max(120, Math.min(r.width - 4, (r.height - 4) * 4 / 5, 440)), k = W ? w / W : 0, d = Math.min(3, window.devicePixelRatio || 1);
      W = w; H = w * 5 / 4; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.width = Math.round(W * d); cv.height = Math.round(H * d); if (k) { z *= k; x *= k; y *= k; } else z = zFit(); draw(); };
    const zoomAt = (nz, px, py) => { const o = z; z = Math.min(zMax(), Math.max(zMin(), nz)); const f = z / o; x = px - (px - x) * f; y = py - (py - y) * f; draw(); };
    const P = new Map(); let last = null;
    const mid = () => { const a = [...P.values()], r = cv.getBoundingClientRect(), n = a.length; return { x: a.reduce((t, p) => t + p.x, 0) / n - r.left - W / 2, y: a.reduce((t, p) => t + p.y, 0) / n - r.top - H / 2, d: n > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0 }; };
    box.addEventListener('pointerdown', e => { e.preventDefault(); try { box.setPointerCapture(e.pointerId); } catch (x) {} P.set(e.pointerId, { x: e.clientX, y: e.clientY }); last = mid(); });
    box.addEventListener('pointermove', e => { if (!P.has(e.pointerId)) return; P.set(e.pointerId, { x: e.clientX, y: e.clientY }); const m = mid(); x += m.x - last.x; y += m.y - last.y; if (m.d && last.d) zoomAt(z * m.d / last.d, m.x, m.y); else draw(); last = m; });
    const up = e => { P.delete(e.pointerId); last = P.size ? mid() : null; }; box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
    box.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); zoomAt(z * Math.exp(-e.deltaY / 400), e.clientX - r.left - W / 2, e.clientY - r.top - H / 2); }, { passive: false });
    sl.addEventListener('input', () => zoomAt(zMin() * Math.pow(zMax() / zMin(), sl.value / 1000), 0, 0));
    window.addEventListener('resize', size); size();
    return new Promise(res => {
      end = r => { end = null; window.removeEventListener('resize', size); s.remove(); URL.revokeObjectURL(url); res(r); };
      s.addEventListener('click', e => { const a = e.target.closest('[data-c]')?.dataset.c; if (!a) return;
        if (a === 'rot') { const full = z <= zFit() * 1.001; rot = (rot + 1) % 4; [x, y] = [-y, x]; if (full) z = zFit(); return draw(); }
        if (a === 'no') return end(null);
        const o = document.createElement('canvas'); o.width = 960; o.height = 1200; paint(o.getContext('2d'), 960 / W); const f = end; o.toBlob(b => f && f(b), 'image/jpeg', 0.86); });
    });
  };
})();
