/* Canal développeur, côté service hors ligne — module commun à CIF 2.0 et SERVICE 2.0 (même fichier dans les deux applis).
   Éteint (cas normal, tous les collègues) : aucun effet. Allumé depuis le mode développeur : l'appli de CE téléphone est servie
   depuis la branche « dev » du même dépôt, téléchargée en entier (tout ou rien) et vérifiée fichier par fichier avant d'être
   utilisée. Même adresse, donc mêmes données. Sécurité : trois ouvertures de suite sans démarrage réussi = retour automatique
   à la version publique. Canal.setup({name, repo}) dans sw.js, puis Canal.get(req, u) avant le service habituel. */
'use strict';
self.Canal = (() => {
  let C = null, on = null;   // on : null (pas encore lu), false, ou numéro du code servi
  const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', webmanifest: 'application/manifest+json', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif' };
  const KEEP = /^(?!lib\/|tests\/|relay\/|sw\.js$|canal-sw\.js$)[\w./-]+\.(html|js|css|webmanifest|json|svg|png|jpg|gif)$/;
  const base = () => new URL(self.registration.scope).pathname, at = p => new URL(p, self.registration.scope).href;
  const memo = async (k, v) => { const c = await caches.open(C.name); if (v !== undefined) { await c.put(at('__' + k), new Response(String(v))); return v; } const r = await c.match(at('__' + k)); return r ? r.text() : ''; };
  const state = async () => { if (on === null) on = (await caches.has(C.name)) ? (await memo('sha')) || false : false; return on; };
  const off = async () => { await caches.delete(C.name); on = false; };
  const api = async (p, accept) => { const r = await fetch('https://api.github.com/repos/' + C.repo + p, { cache: 'no-store', headers: { Accept: accept } }); if (!r.ok) throw new Error(r.status === 403 || r.status === 429 ? 'GitHub limite les demandes, réessaie dans une heure' : 'GitHub répond ' + r.status); return r; };
  const latest = async () => { const s = (await (await api('/commits/dev', 'application/vnd.github.sha')).text()).trim(); if (!/^[0-9a-f]{40}$/.test(s)) throw new Error('réponse inattendue de GitHub'); return s; };
  /* empreinte git d'un fichier : compare ce qui est reçu à ce que le dépôt annonce */
  const blob = async b => { const h = new TextEncoder().encode(`blob ${b.byteLength}\0`), a = new Uint8Array(h.length + b.byteLength); a.set(h); a.set(new Uint8Array(b), h.length); return [...new Uint8Array(await crypto.subtle.digest('SHA-1', a))].map(x => x.toString(16).padStart(2, '0')).join(''); };
  async function load() {
    const sha = await latest(), t = await (await api(`/git/trees/${sha}?recursive=1`, 'application/vnd.github+json')).json();
    const F = (t.tree || []).filter(x => x.type === 'blob' && KEEP.test(x.path)); if (t.truncated || !F.some(x => x.path === 'index.html')) throw new Error('liste de fichiers incomplète');
    /* fichiers déjà présents dans la version installée (même empreinte) : repris du téléphone, seul ce qui a changé est téléchargé */
    const old = (await caches.has(C.name)) ? await caches.open(C.name) : null, kept = async f => { if (!old || f.path === 'index.html') return null; const r = await old.match(at(f.path)); if (!r) return null; const b = await r.arrayBuffer(); return await blob(b) === f.sha ? b : null; };
    const got = []; let i = 0;
    await Promise.all(Array.from({ length: 6 }, async () => { while (i < F.length) { const f = F[i++], k = await kept(f).catch(() => null); if (k) { got.push([f.path, k]); continue; } const r = await fetch(`https://raw.githubusercontent.com/${C.repo}/${sha}/${f.path}`); if (!r.ok) throw new Error(f.path + ' : ' + r.status); const b = await r.arrayBuffer(); if (await blob(b) !== f.sha) throw new Error(f.path + ' : fichier altéré'); got.push([f.path, b]); } }));
    await caches.delete(C.name); const c = await caches.open(C.name);
    try { for (const [p, b] of got) await c.put(at(p), new Response(p === 'index.html' ? new TextDecoder().decode(b).replace(/<html\b/, `<html data-canal="${sha.slice(0, 7)}"`) : b, { headers: { 'Content-Type': MIME[p.split('.').pop()] } })); await memo('boot', 0); await memo('sha', sha); }
    catch (e) { await off(); throw e; }
    on = sha; return sha;
  }
  /* réponse du canal, ou null : l'appli publique est servie comme d'habitude */
  async function get(req, u) {
    try {
      if (!(await state())) return null;
      let p = u.pathname.slice(base().length); const nav = req.mode === 'navigate';
      if (nav) { if (p && p !== 'index.html') return null; const n = +(await memo('boot')) + 1; if (n > 3) { await off(); return null; } await memo('boot', n); }
      return (await (await caches.open(C.name)).match(at(p || 'index.html'))) || null;
    } catch (e) { return null; }
  }
  self.addEventListener('message', e => {
    const m = e.data && e.data.canal, port = e.ports[0]; if (!m || !C) return;
    const DO = { etat: async () => ({ sha: await state() }), neuf: async () => ({ sha: await state(), dev: await latest() }), charge: async () => ({ sha: await load() }), quitte: async () => { await off(); return { sha: false }; }, ok: async () => { if (await state()) await memo('boot', 0); return {}; } };
    if (DO[m]) e.waitUntil(DO[m]().then(r => port && port.postMessage(r), x => port && port.postMessage({ err: String(x && x.message || x) })));
  });
  return { setup: c => { C = c; state().catch(() => { on = false; }); }, get, off: () => on === false };
})();
