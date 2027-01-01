/* Mode d'emploi — module commun à SERVICE 2.0 et CIF 2.0 (même fichier dans les deux applis).
   « Comment faire… » : des questions rangées par moment du service, une recherche, des étapes courtes, et un bouton qui ouvre
   directement la fonction. Chaque appli fournit son texte dans guide.js : Aide.setup({name, tour, ready, groups}).
   Aide.hints({...}) : astuces montrées une fois. Rien n'est envoyé ; seule la liste des astuces vues est gardée sur le téléphone. */
'use strict';
window.Aide = (() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rich = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').toLowerCase();
  document.head.insertAdjacentHTML('beforeend', `<style id="aideCss">
#aide{position:fixed;inset:0;z-index:290;display:flex;flex-direction:column;background:#161616;color:#f2f2f2;font-family:Inter,-apple-system,system-ui,sans-serif;padding-top:env(safe-area-inset-top)}
html.jour #aide{background:#fff;color:#141414}
#aide .ai-top{display:flex;align-items:center;gap:6px;padding:8px 14px 8px 6px;max-width:640px;width:100%;box-sizing:border-box;margin:0 auto}
#aide .ai-top h2{margin:0;font-size:19px;font-weight:800;flex:1}
#aide .ai-x{width:44px;height:44px;border:0;background:none;color:inherit;display:grid;place-items:center;flex:none}
#aide .ai-find{max-width:640px;width:100%;box-sizing:border-box;margin:0 auto;padding:0 16px 10px}
#aide .ai-find input{width:100%;box-sizing:border-box;height:46px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.07);color:inherit;font:inherit;font-size:16px;padding:0 14px}
html.jour #aide .ai-find input{background:#f4f4f7;border-color:#c9ccd2}
#aide .ai-body{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch}
#aide .ai-in{max-width:640px;margin:0 auto;padding:0 16px calc(28px + env(safe-area-inset-bottom))}
#aide h3{margin:20px 0 8px;font-size:15px;font-weight:700;color:#a7acb4}
html.jour #aide h3{color:#5b616b}
#aide .ai-it{border:1px solid rgba(255,255,255,.1);border-radius:14px;margin-bottom:8px;background:rgba(255,255,255,.05);overflow:hidden}
html.jour #aide .ai-it{background:#f4f4f7;border-color:#e4e4ea}
#aide .ai-q{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;padding:10px 14px;border:0;background:none;color:inherit;font:inherit;font-size:16px;font-weight:600;text-align:left;line-height:1.3}
#aide .ai-q span{flex:1}
#aide .ai-q svg{flex:none;width:18px;height:18px;opacity:.6;transition:transform .18s}
#aide .ai-q[aria-expanded=true] svg{transform:rotate(90deg)}
#aide .ai-a{padding:0 14px 14px}
#aide ol{margin:0;padding-left:22px;font-size:15px;line-height:1.5;color:#d3d6dc}
html.jour #aide ol{color:#33363c}
#aide ol li{margin-bottom:6px;padding-left:4px}#aide li::marker{color:#e0485a;font-weight:800}
html.jour #aide li::marker{color:#d80f26}
#aide ol b{color:#f2f2f2}html.jour #aide ol b{color:#141414}
#aide .ai-n{margin:8px 0 0;font-size:14px;line-height:1.45;color:#a7acb4}html.jour #aide .ai-n{color:#5b616b}
#aide .ai-go,#aide .ai-tour{min-height:46px;border-radius:12px;border:0;font:inherit;font-size:15px;font-weight:700;padding:0 18px;background:#f2f2f2;color:#111;margin-top:12px}
html.jour #aide .ai-go{background:#000;color:#fff}
#aide .ai-tour{width:100%;background:none;color:inherit;border:1px solid rgba(255,255,255,.25);margin-top:22px}html.jour #aide .ai-tour{border-color:#b9bdc4}
#aide .ab{text-align:center;padding:18px 0 6px}#aide .ab img{width:112px;height:112px;object-fit:contain}#aide .ab b{display:block;font-size:23px;font-weight:800;margin-top:10px}#aide .ab span{display:block;font-size:14.5px;color:#a7acb4;margin-top:3px}html.jour #aide .ab span{color:#5b616b}
#aide .ab-c{margin:16px 0 4px;padding:16px;border-radius:14px;border:1px solid rgba(255,255,255,.14);text-align:center;font-size:16px;line-height:1.5}html.jour #aide .ab-c{border-color:#d3d6dc}#aide .ab-c b{font-weight:800}
#aide .ab-n{margin:14px 0 0;text-align:center;font-size:15px;line-height:1.5;font-weight:600}
#aide .ab-p{white-space:pre-line;margin:0;font-size:15px;line-height:1.55;color:#d3d6dc}html.jour #aide .ab-p{color:#33363c}
#aide .ai-no{margin:26px 0;font-size:15.5px;line-height:1.5;color:#a7acb4}html.jour #aide .ai-no{color:#5b616b}
#astuce{position:fixed;left:14px;right:14px;bottom:calc(96px + env(safe-area-inset-bottom));z-index:2147482000;max-width:480px;margin:0 auto;padding:14px 14px 8px 16px;border-radius:16px;background:#fff;color:#141414;box-shadow:0 8px 28px rgba(0,0,0,.45),0 0 0 1px rgba(0,0,0,.08);font-family:Inter,-apple-system,system-ui,sans-serif}
html.jour #astuce{background:#1d1d1f;color:#f5f5f5}
#astuce p{margin:0;font-size:15.5px;line-height:1.42;font-weight:500}
#astuce div{display:flex;justify-content:flex-end;gap:4px;margin-top:6px}
#astuce button{min-height:44px;border:0;background:none;color:inherit;font:inherit;font-size:15px;padding:0 12px;border-radius:10px;box-shadow:none}
#astuce [data-h=off]{opacity:.65;font-weight:500}#astuce [data-h=ok]{font-weight:800}
@media (prefers-reduced-motion:reduce){#aide .ai-q svg{transition:none}}
</style>`);
  let CFG = null;
  const groups = () => CFG.groups.map(g => ({ ...g, items: g.items.filter(i => { try { return !i.show || i.show(); } catch (e) { return false; } }) })).filter(g => { try { return g.items.length && (!g.show || g.show()); } catch (e) { return false; } });
  function show() {
    if (!CFG || document.getElementById('aide')) return;
    const G = groups(), L = G.flatMap(g => g.items), el = document.createElement('div'); let open = -1;
    el.id = 'aide'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Mode d\'emploi');
    el.innerHTML = `<div class="ai-top"><button class="ai-x" type="button" aria-label="Fermer"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg></button><h2>Mode d'emploi</h2></div>
      <div class="ai-find"><input type="search" placeholder="Que veux-tu faire ?" aria-label="Rechercher dans le mode d'emploi" autocomplete="off"></div><div class="ai-body"><div class="ai-in"></div></div>`;
    document.body.appendChild(el);
    const box = el.querySelector('.ai-in'), inp = el.querySelector('input');
    const close = () => el.remove();
    const item = i => { const x = L[i], on = i === open; return `<div class="ai-it"><button class="ai-q" type="button" data-q="${i}" aria-expanded="${on}"><span>${rich(x.t)}</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
      ${on ? `<div class="ai-a"><ol>${x.s.map(s => `<li>${rich(s)}</li>`).join('')}</ol>${x.n ? `<p class="ai-n">${rich(x.n)}</p>` : ''}${x.go ? `<button class="ai-go" type="button" data-go="${i}">${esc(x.b || 'Ouvrir')}</button>` : ''}</div>` : ''}</div>`; };
    const paint = () => {
      const w = plain(inp.value).split(/\s+/).filter(x => x.length > 1), hit = x => { const t = plain([x.t, x.k || '', ...x.s, x.n || ''].join(' ')); return w.every(y => t.includes(y)); };
      const title = x => w.filter(y => plain(x.t + ' ' + (x.k || '')).includes(y)).length;
      if (w.length) { const R = L.map((x, i) => [x, i]).filter(([x]) => hit(x)).sort((a, b) => title(b[0]) - title(a[0])); box.innerHTML = R.length ? '<div style="height:4px"></div>' + R.map(([, i]) => item(i)).join('') : '<p class="ai-no">Rien avec ces mots. Essaie un mot plus simple, comme « photo » ou « envoyer », ou demande à l\'administrateur (A29).</p>'; return; }
      box.innerHTML = G.map(g => `<h3>${esc(g.g)}</h3>${g.items.map(x => item(L.indexOf(x))).join('')}`).join('') + (CFG.tour ? '<button class="ai-tour" type="button">Revoir la visite de démarrage</button>' : '');
    };
    inp.addEventListener('input', () => { open = -1; paint(); });
    el.addEventListener('click', e => {
      if (e.target.closest('.ai-x')) return close();
      if (e.target.closest('.ai-tour')) { close(); return CFG.tour(); }
      const g = e.target.closest('[data-go]'); if (g) { close(); let ok = true; try { ok = !CFG.ready || CFG.ready(); } catch (x) {} if (ok) L[+g.dataset.go].go(); return; }
      const q = e.target.closest('[data-q]'); if (!q) return; const i = +q.dataset.q; open = open === i ? -1 : i; paint();
      const b = box.querySelector(`[data-q="${i}"]`); b.focus({ preventScroll: true }); if (open === i) b.parentNode.scrollIntoView({ block: 'nearest' });
    });
    el.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    paint();
  }
  /* ---------- Astuces : une phrase au bon moment, une seule fois par fonction ----------
     Aide.hints({key, known, ready, list:[{id, when, t, base, up}]}) ; base : geste de départ, inutile si l'appli sert déjà (known). */
  let H = null, seen = new Set(), card = null;
  const keep = () => { try { localStorage.setItem(H.key, JSON.stringify([...seen])); } catch (e) {} };
  const drop = () => { card?.el.remove(); card = null; };
  const test = f => { try { return !!f(); } catch (e) { return false; } };
  function check() {
    if (!H || seen.has('*')) return drop();
    if (card) { if (test(card.h.when) && test(H.ready)) return; drop(); }
    if (!test(H.ready) || document.querySelector('#onb,#aide,#newsBar')) return;
    const h = H.list.find(x => !seen.has(x.id) && test(x.when)); if (!h) return;
    seen.add(h.id); keep();
    const el = document.createElement('div'); el.id = 'astuce'; if (h.up) el.style.bottom = `calc(${h.up}px + env(safe-area-inset-bottom))`; el.setAttribute('role', 'status');
    el.innerHTML = `<p>${rich(h.t)}</p><div><button type="button" data-h="off">Ne plus en montrer</button><button type="button" data-h="ok">Compris</button></div>`;
    el.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-h]'); if (!b) return; if (b.dataset.h === 'off') { seen.add('*'); keep(); } drop(); });
    document.body.appendChild(el); card = { el, h };
  }
  function hints(cfg) {
    H = cfg; let old = null; try { old = JSON.parse(localStorage.getItem(cfg.key) || 'null'); } catch (e) {}
    seen = new Set(Array.isArray(old) ? old : cfg.known ? cfg.list.filter(x => x.base).map(x => x.id) : []); if (!old) keep();
    document.addEventListener('click', () => { clearTimeout(hints.t); hints.t = setTimeout(check, 500); }, true);
  }
  /* ---------- À propos : auteur, droits, données, composants tiers. about({name, version, logo, copy, by, note, parts:[[titre, texte]]}) ---------- */
  function about(c) {
    if (document.getElementById('aide')) return;
    const el = document.createElement('div'); el.id = 'aide'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'À propos');
    el.innerHTML = `<div class="ai-top"><button class="ai-x" type="button" aria-label="Fermer"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg></button><h2>À propos</h2></div><div class="ai-body"><div class="ai-in">
      <div class="ab"><img src="${esc(c.logo)}" alt=""><b>${esc(c.name)}</b><span>Version ${esc(c.version)}</span></div><div class="ab-c">${rich(c.by)}<br><b>${esc(c.copy)}</b><br>Tous droits réservés</div>${c.note ? `<p class="ab-n">${rich(c.note)}</p>` : ''}
      ${c.parts.map(([t, x]) => `<h3>${esc(t)}</h3><p class="ab-p">${rich(x)}</p>`).join('')}</div></div>`;
    el.addEventListener('click', e => { if (e.target.closest('.ai-x')) el.remove(); }); document.body.appendChild(el);
  }
  return { hints, about, setup: c => { CFG = c; }, show, close: () => document.getElementById('aide')?.remove() };
})();
