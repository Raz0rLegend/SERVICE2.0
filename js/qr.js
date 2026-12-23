/* SERVICE 2.0 — v2.2.0 : jeton d'accès par QR code.
   Les données partagées sont dans un dépôt GitHub privé (Raz0rLegend/SERVICE2.0-data) : sans jeton, rien ne se télécharge.
   Le jeton n'est jamais en ligne : un gradé l'affiche en QR code sur son téléphone, l'agent le scanne en face de lui.
   Le QR est lui-même chiffré avec la clé du code maître : une photo du QR ne sert à rien sans le code maître, et le
   scan vérifie au passage que l'agent a saisi le bon code.
   Bibliothèques QR (open source, MIT) hébergées avec l'appli (lib/), empreinte SHA-256 vérifiée, gardées dans la base locale. */
'use strict';
const QR = (() => {
  const LIBS = [
    { k: 'qrgen', g: 'qrcode', h: '18ae399f81182bc9de916e9c77b195df20cc58d6f2d55a62b085a299f1bf1780',
      u: ['./lib/qrcode.js'] },
    { k: 'jsqr', g: 'jsQR', h: 'bc40c8a15196236b2314db0856f72ca0b49980cd5413b8c852a7349f5fee0859',
      u: ['./lib/jsQR.js'] },
  ];
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  async function fetchLib(l) {
    for (const u of l.u) {
      try { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) continue;
        const t = await r.text(); if (hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))) === l.h) return t; } catch (e) {}
    }
    throw new Error('Module QR indisponible (connexion nécessaire une première fois)');
  }
  let libsP = null;
  function libs() {
    if (window.qrcode && window.jsQR) return Promise.resolve();
    return libsP || (libsP = (async () => {
      const c = (await KV.get('qrlib')) || {}; let ch = false;
      // v2.9.1 : empreinte revérifiée à chaque chargement (copie altérée sur l'appareil = rechargée), plus seulement au téléchargement
      for (const l of LIBS) if (typeof c[l.k] !== 'string' || hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(c[l.k]))) !== l.h) { c[l.k] = await fetchLib(l); ch = true; }
      if (ch) await KV.set('qrlib', c);
      for (const l of LIBS) if (!window[l.g]) await new Promise((res, rej) => {
        const s = document.createElement('script'); s.src = URL.createObjectURL(new Blob([c[l.k]], { type: 'text/javascript' }));
        s.onload = () => { URL.revokeObjectURL(s.src); res(); }; s.onerror = rej; document.head.appendChild(s);
      });
    })().catch(e => { libsP = null; throw e; }));
  }

  // ---------- jeton chiffré ↔︎ texte du QR ----------
  /* v2.6.3 : QR daté (S2T2) — l'heure d'affichage est chiffrée avec le jeton ; il n'est accepté que 5 minutes.
     Une photo ou une capture qui traîne ne sert plus. L'ancien format (S2T1, sans heure) est refusé.
     Le jeton et le code maître ne changent pas. */
  const PREFIX = 'S2T2:', OLD = 'S2T1:', TTL = 5 * 60e3, SKEW = 2 * 60e3;
  async function pack(token) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const pt = new TextEncoder().encode(JSON.stringify({ k: token, at: Date.now() }));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await Crypt.getKey(2), pt));
    const all = new Uint8Array(12 + ct.length); all.set(iv); all.set(ct, 12);
    return PREFIX + bytesToB64(all);
  }
  async function unpack(text) {
    text = String(text || '');
    if (text.startsWith(OLD)) { const e = new Error('QR code d\'une ancienne version : le gradé doit mettre à jour SERVICE 2.0, puis l\'afficher à nouveau'); e.code = 'OLDQR'; throw e; }
    if (!text.startsWith(PREFIX)) { const e = new Error('Ce QR code n\'est pas un accès SERVICE 2.0'); e.code = 'NOTQR'; throw e; }
    const all = b64ToBytes(text.slice(PREFIX.length));
    let o;
    try { o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, await Crypt.getKey(2), all.slice(12)))); }
    catch (e) { const er = new Error('QR illisible avec ce code maître : vérifie le code maître'); er.code = 'BADKEY'; throw er; }
    const age = Date.now() - (+o.at || 0);
    if (age > TTL) { const e = new Error('QR code expiré (valable 5 minutes) : demande au gradé de l\'afficher à nouveau'); e.code = 'EXPIRED'; throw e; }
    if (age < -SKEW) { const e = new Error('L\'heure du téléphone est fausse : règle l\'heure automatique, puis scanne à nouveau'); e.code = 'CLOCK'; throw e; }
    return String(o.k || '');
  }

  // ---------- afficher un QR (gradé) ----------
  /* v2.6.3 : ttl (secondes) → la fenêtre se ferme seule, compte à rebours affiché */
  let showT = null;
  async function show(text, title, note, ttl) {
    await libs();
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    clearInterval(showT);
    openModal(`<h3>${esc(title)}</h3><div class="qrbox">${q.createSvgTag({ cellSize: 6, margin: 3, scalable: true })}</div>
      ${ttl ? `<p class="hint qrttl" style="text-align:center">Se ferme dans <b>${ttl}</b> s</p>` : ''}
      <p class="hint">${note}</p><div class="actions"><button class="btn primary" data-act="close">Fermer</button></div>`);
    if (!ttl) return;
    const box = $('#sheet .qrbox'), end = Date.now() + ttl * 1e3;
    showT = setInterval(() => {
      const left = Math.ceil((end - Date.now()) / 1e3), b = $('#sheet .qrttl b');
      if (!b || $('#sheet .qrbox') !== box) return clearInterval(showT);   // fenêtre déjà fermée ou remplacée
      if (left <= 0) { clearInterval(showT); closeModal(); return; }
      b.textContent = left;
    }, 500);
  }

  // ---------- scanner un QR (agent) : renvoie le texte lu, ou null si annulé ----------
  function scan(hint) {
    return new Promise(async resolve => {
      try { await libs(); } catch (e) { toast(e.message); return resolve(null); }
      const ov = document.createElement('div'); ov.className = 'qrscan';
      ov.innerHTML = `<div class="qrv"><video playsinline muted autoplay></video><div class="qrframe"></div></div>
        <p class="qrst">Ouverture de la caméra…</p><button class="btn wide" type="button">Annuler</button>`;
      document.body.appendChild(ov);
      const video = ov.querySelector('video'), st = ov.querySelector('.qrst'), cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
      let stream = null, t = null, done = false;
      const end = v => { if (done) return; done = true; clearTimeout(t); if (stream) stream.getTracks().forEach(x => x.stop()); ov.remove(); resolve(v); };
      ov.querySelector('button').onclick = () => end(null);
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
        video.srcObject = stream; await video.play().catch(() => {}); st.textContent = hint || 'Vise le QR code';
      } catch (e) { st.textContent = e.name === 'NotAllowedError' ? 'Accès à la caméra refusé : autorise-le dans Réglages iPhone › Safari › Caméra.' : 'Caméra indisponible.'; return; }
      const tick = () => { t = setTimeout(() => {
        if (done) return;
        if (video.readyState >= 2 && video.videoWidth) {
          const s = Math.min(1, 800 / Math.max(video.videoWidth, video.videoHeight));
          cv.width = Math.round(video.videoWidth * s); cv.height = Math.round(video.videoHeight * s);
          cx.drawImage(video, 0, 0, cv.width, cv.height);
          const r = jsQR(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height, { inversionAttempts: 'dontInvert' });
          if (r && r.data) { if (navigator.vibrate) navigator.vibrate(60); return end(r.data); }
        }
        tick(); }, 140); };
      tick();
    });
  }

  addCss(`.qrbox { background: #fff; border-radius: 14px; padding: 10px; margin: 8px auto; max-width: 320px; } .qrbox svg { width: 100%; height: auto; display: block; }
    .qrscan { position: fixed; inset: 0; z-index: 2147483001; background: #000; display: flex; flex-direction: column; justify-content: center; padding: 20px; gap: 14px; }
    .qrv { position: relative; width: 100%; aspect-ratio: 1; max-width: 420px; margin: 0 auto; border-radius: 16px; overflow: hidden; background: #111; }
    .qrv video { width: 100%; height: 100%; object-fit: cover; display: block; }
    .qrframe { position: absolute; inset: 14%; border: 3px solid rgba(255,255,255,.8); border-radius: 16px; pointer-events: none; }
    .qrst { color: #ddd; text-align: center; font-size: 15px; margin: 0; }`);
  // v2.2.8 : QR lu dans une image (capture d'écran, photo) — pour un PC sans caméra
  async function fromImage(file) {
    await libs();
    const u = URL.createObjectURL(file);
    try {
      const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; });
      for (const max of [1600, 900, 2400]) {
        const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
        const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        const r = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'attemptBoth' });
        if (r && r.data) return r.data;
      }
      return null;
    } finally { URL.revokeObjectURL(u); }
  }
  return { pack, unpack, show, scan, libs, fromImage };
})();
