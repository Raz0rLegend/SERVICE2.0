/* SERVICE 2.0 — v2.1.0 : Diffusions de recherche communes (personnes et véhicules), partagées avec CIF 2.0.
   Tout le monde voit, ajoute, modifie et retire (le retrait est demandé une fois en confirmation).
   Données : state.diffP (personnes : nom, prénom, date de naissance, motif, date de la diffusion, auteur)
             state.diffV (véhicules : type, plaque, pays, description, motif, date, auteur)
   Rangées dans les données partagées chiffrées avec le code service (le même fichier que le planning) ;
   CIF 2.0 les lit avec sa liaison SERVICE 2.0 pour ses alertes rouges, sans rien envoyer.
   Pas de photo ici : elles restent dans les téléphones (CIF les transmet d'appli à appli, en fichier chiffré).
   Les messages de commit restent neutres (« Diffusions de recherche mises à jour ») : aucun nom n'apparaît sur GitHub en clair.
   Doublon : même nom + même prénom (accents, majuscules et tirets ignorés) → « Diffusion déjà renseignée » ;
   même plaque et même pays pour un véhicule. */
'use strict';
window.Diff = (() => {
  const P = () => (state.diffP = state.diffP || []), V = () => (state.diffV = state.diffV || []);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const nk = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z]/g, '');
  const pk = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const pName = d => [(d.nom || '').toUpperCase(), d.prenom].filter(Boolean).join(' ');
  const vName = d => `${d.plaque} (${d.pays || 'F'})`;
  const todayFR = () => { const t = E.todayISO(); return `${t.slice(8, 10)}/${t.slice(5, 7)}/${t.slice(0, 4)}`; };
  const atFR = iso => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '';
  const canWrite = () => !!Sync.tk() && !!Crypt.code;
  const COMMIT = 'Diffusions de recherche mises à jour';
  const ui2 = { tab: 'p', q: '', edit: null };
  const dupP = (nom, prenom, not) => P().filter(d => d.id !== not && nk(d.nom) === nk(nom) && nk(d.prenom) === nk(prenom));
  const dupV = (plaque, pays, not) => V().filter(d => d.id !== not && pk(d.plaque) === pk(plaque) && (d.pays || 'F') === (pays || 'F'));
  const COUNTRIES = ['F', 'MC', 'I', 'CH', 'D', 'B', 'E', 'NL', 'GB', 'L', 'A', 'P', 'PL', 'RO', 'Autre'];

  // ---------- page ----------
  function view() {
    const tab = ui2.tab, q = nk(ui2.q) || pk(ui2.q), e = ui2.edit;
    const ed = e && (tab === 'p' ? P() : V()).find(x => x.id === e) || null;
    let h = `<div class="dftabs"><button class="${tab === 'p' ? 'on' : ''}" data-act="dftab" data-t="p">👤 Personnes (${P().length})</button><button class="${tab === 'v' ? 'on' : ''}" data-act="dftab" data-t="v">🚗 Véhicules (${V().length})</button></div>`;
    if (!canWrite()) h += `<div class="card"><p class="hint" style="color:var(--warn);margin:0">Consultation seule sur cet appareil (enregistrement partagé non activé) : ajout et retrait impossibles.</p></div>`;
    else if (tab === 'p') h += `<div class="card" id="dfForm"><h3 class="sub" style="margin-top:0">${ed ? '✎ Modifier la diffusion' : 'Ajouter une personne recherchée'}</h3>
        <label class="f">Nom<input id="dfNom" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(ed ? ed.nom : '')}"></label>
        <label class="f">Prénom<input id="dfPre" autocomplete="off" spellcheck="false" value="${esc(ed ? ed.prenom : '')}"></label>
        <label class="f">Date de naissance<input id="dfDn" inputmode="numeric" placeholder="JJ/MM/AAAA" autocomplete="off" value="${esc(ed ? ed.dn || '' : '')}"></label>
        <label class="f">Motif (facultatif)<input id="dfMot" maxlength="80" placeholder="Fiche de recherche, mandat…" value="${esc(ed ? ed.motif || '' : '')}"></label>
        <label class="f">Diffusion établie le<input id="dfLe" inputmode="numeric" placeholder="JJ/MM/AAAA" value="${esc(ed ? ed.le || '' : todayFR())}"></label>
        <div id="dfDup"></div>
        <div class="actions">${ed ? '<button class="btn" data-act="dfcancel">Annuler</button>' : ''}<button class="btn primary" data-act="dfsave">${ed ? '✓ Enregistrer' : '＋ Ajouter à la diffusion'}</button></div></div>`;
    else h += `<div class="card" id="dfForm"><h3 class="sub" style="margin-top:0">${ed ? '✎ Modifier la diffusion' : 'Ajouter un véhicule recherché'}</h3>
        <div class="dftabs sm"><button class="${!ed || ed.type !== '2RM' ? 'on' : ''}" data-act="dftype" data-t="VL">🚗 Voiture</button><button class="${ed && ed.type === '2RM' ? 'on' : ''}" data-act="dftype" data-t="2RM">🏍️ 2 roues</button></div>
        <div class="dfrow"><label class="f">Pays<select id="dfPays">${COUNTRIES.map(c => `<option${(ed ? ed.pays || 'F' : 'F') === c ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
          <label class="f" style="flex:1">Plaque<input id="dfPl" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(ed ? ed.plaque : '')}"></label></div>
        <label class="f">Description (facultatif)<input id="dfDesc" maxlength="80" placeholder="Marque, modèle, couleur" value="${esc(ed ? ed.desc || '' : '')}"></label>
        <label class="f">Motif<input id="dfMot" maxlength="80" value="${esc(ed ? ed.motif || '' : 'Vol')}"></label>
        <label class="f">Diffusion établie le<input id="dfLe" inputmode="numeric" placeholder="JJ/MM/AAAA" value="${esc(ed ? ed.le || '' : todayFR())}"></label>
        <div id="dfDup"></div>
        <div class="actions">${ed ? '<button class="btn" data-act="dfcancel">Annuler</button>' : ''}<button class="btn primary" data-act="dfsave">${ed ? '✓ Enregistrer' : '＋ Ajouter à la diffusion'}</button></div></div>`;
    const all = (tab === 'p' ? P().slice().sort((a, b) => pName(a).localeCompare(pName(b), 'fr')) : V().slice().sort((a, b) => pk(a.plaque).localeCompare(pk(b.plaque))));
    const list = q ? all.filter(d => tab === 'p' ? (nk(d.nom + d.prenom).includes(nk(ui2.q)) || (d.dn || '').includes(ui2.q.trim())) : pk(d.plaque + d.desc).includes(pk(ui2.q))) : all;
    h += `<div class="card"><input id="dfQ" class="dfq" type="search" placeholder="${tab === 'p' ? 'Rechercher un nom…' : 'Rechercher une plaque…'}" value="${esc(ui2.q)}" autocomplete="off">
      ${list.length ? `<ul class="list">${list.map(d => `<li class="${d.id === e ? 'dfed' : ''}"><span><b>${tab === 'p' ? esc(pName(d)) : (d.type === '2RM' ? '🏍️ ' : '🚗 ') + esc(vName(d))}</b>${tab === 'p' ? (d.dn ? ` · né(e) le ${esc(d.dn)}` : '') : (d.desc ? ' · ' + esc(d.desc) : '')}
        <br><small>${esc(d.motif || 'Diffusion')}${d.le ? ' · établie le ' + esc(d.le) : ''} · saisie par ${esc(d.by || '?')}${d.at ? ' le ' + atFR(d.at) : ''}${d.mod ? ` · modifiée par ${esc(d.mod)}` : ''}</small></span>
        ${canWrite() ? `<span class="rqb"><button class="btn small" data-act="dfedit" data-id="${d.id}" aria-label="Modifier">✎</button><button class="btn small danger" data-act="dfdel" data-id="${d.id}" aria-label="Retirer">✕</button></span>` : ''}</li>`).join('')}</ul>`
        : `<p class="hint">${q ? 'Aucun résultat.' : tab === 'p' ? 'Aucune personne en diffusion.' : 'Aucun véhicule en diffusion.'}</p>`}</div>`;
    if (canWrite()) h += `<div class="card"><h3 class="sub" style="margin-top:0">Verser une liste de CIF 2.0</h3>
      <p class="hint">Dans CIF 2.0 (Diffusion › « Verser dans la liste commune »), crée le fichier puis importe-le ici. Les doublons sont écartés et les photos ne sont jamais reprises.</p>
      <div class="actions" style="justify-content:flex-start"><button class="btn small" data-act="dfimp">📥 Importer un fichier de CIF 2.0</button></div><input type="file" id="dfFile" hidden></div>`;
    h += `<p class="hint">🔒 Liste commune chiffrée avec le code service, lue par CIF 2.0 pour ses alertes. Aucune photo n'est enregistrée ici.</p>`;
    return h;
  }

  function dupHtml(list, kind) {
    return list.length ? `<div class="dfwarn">⚠ <b>Diffusion déjà renseignée</b> : ${list.map(d => `${esc(kind === 'p' ? pName(d) : vName(d))}${kind === 'p' && d.dn ? ' (né(e) le ' + esc(d.dn) + ')' : ''}, saisie par ${esc(d.by || '?')}${d.at ? ' le ' + atFR(d.at) : ''}`).join(' ; ')}</div>` : '';
  }
  // alerte en direct pendant la saisie
  function liveDup() {
    const box = $('#dfDup'); if (!box) return;
    if (ui2.tab === 'p') { const n = $('#dfNom'), p = $('#dfPre'); box.innerHTML = n && p && nk(n.value) && nk(p.value) ? dupHtml(dupP(n.value, p.value, ui2.edit), 'p') : ''; }
    else { const pl = $('#dfPl'), pa = $('#dfPays'); box.innerHTML = pl && pk(pl.value).length >= 3 ? dupHtml(dupV(pl.value, pa.value, ui2.edit), 'v') : ''; }
  }
  const dateFix = v => { const m = /^(\d{2})\/?(\d{2})\/?(\d{2}|\d{4})$/.exec(String(v || '').trim()); if (!m) return String(v || '').trim(); const y = m[3].length === 2 ? (+m[3] > +String(new Date().getFullYear()).slice(2) ? '19' : '20') + m[3] : m[3]; return `${m[1]}/${m[2]}/${y}`; };
  const okDate = v => !v || /^\d{2}\/\d{2}\/\d{4}$/.test(v);

  // ---------- actions ----------
  const actions = {
    dftab(el) { ui2.tab = el.dataset.t; ui2.edit = null; ui2.q = ''; render(); },
    dftype(el) { el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); },
    dfcancel() { ui2.edit = null; render(); },
    dfedit(el) { ui2.edit = el.dataset.id; render(); const f = $('#dfForm'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    dfsave() {
      if (!canWrite()) return toast('Enregistrement partagé non activé sur cet appareil');
      const at = new Date().toISOString(), me = by();
      if (ui2.tab === 'p') {
        const nom = $('#dfNom').value.trim().toUpperCase(), prenom = $('#dfPre').value.trim().replace(/\s+/g, ' '), dn = dateFix($('#dfDn').value), le = dateFix($('#dfLe').value), motif = $('#dfMot').value.trim();
        if (!nom || !prenom) return toast('Nom et prénom obligatoires');
        if (!okDate(dn) || !okDate(le)) return toast('Date au format JJ/MM/AAAA');
        const dup = dupP(nom, prenom, ui2.edit);
        if (dup.length) { $('#dfDup').innerHTML = dupHtml(dup, 'p'); return toast('Diffusion déjà renseignée'); }
        const old = ui2.edit && P().find(x => x.id === ui2.edit);
        if (old) Object.assign(old, { nom, prenom, dn, le, motif, mod: me, modAt: at });
        else P().push({ id: uid(), nom, prenom, dn, le, motif, by: me, at });
        toast(old ? 'Diffusion modifiée' : `${pName({ nom, prenom })} ajouté(e) à la diffusion`);
      } else {
        const pays = $('#dfPays').value, plaque = $('#dfPl').value.trim().toUpperCase().replace(/\s+/g, ' '), desc = $('#dfDesc').value.trim(), motif = $('#dfMot').value.trim() || 'Vol', le = dateFix($('#dfLe').value);
        const on = $('#dfForm .dftabs .on'), type = on ? on.dataset.t : 'VL';
        if (pk(plaque).length < 3) return toast('La plaque est obligatoire');
        if (!okDate(le)) return toast('Date au format JJ/MM/AAAA');
        const dup = dupV(plaque, pays, ui2.edit);
        if (dup.length) { $('#dfDup').innerHTML = dupHtml(dup, 'v'); return toast('Diffusion déjà renseignée'); }
        const old = ui2.edit && V().find(x => x.id === ui2.edit);
        if (old) Object.assign(old, { type, plaque, pays, desc, motif, le, mod: me, modAt: at });
        else V().push({ id: uid(), type, plaque, pays, desc, motif, le, by: me, at });
        toast(old ? 'Diffusion modifiée' : `${plaque} ajouté à la diffusion`);
      }
      ui2.edit = null; commit(COMMIT); render();
    },
    dfdel(el) {
      if (!canWrite()) return;
      const isP = ui2.tab === 'p', d = (isP ? P() : V()).find(x => x.id === el.dataset.id); if (!d) return;
      if (!confirm(`Retirer ${isP ? pName(d) : vName(d)} de la diffusion commune ?\nIl disparaîtra pour tous les utilisateurs, ici et dans CIF 2.0.`)) return;
      if (isP) state.diffP = P().filter(x => x !== d); else state.diffV = V().filter(x => x !== d);
      if (ui2.edit === d.id) ui2.edit = null;
      commit(COMMIT); render(); toast('Retiré de la diffusion');
    },
    dfimp() { const f = $('#dfFile'); if (f) f.click(); },
  };

  // fichier de CIF 2.0 (« Diffusions CIF vers SERVICE.json ») : { enc:1, iv, ct } chiffré avec la clé du code service → { kind:'cif-diffusion', p:[…], v:[…] }
  async function importFile(file) {
    try {
      const doc = JSON.parse(await file.text());
      const data = await Crypt.decrypt(doc);
      if (!data || data.kind !== 'cif-diffusion') throw new Error('format');
      const me = by(), at = new Date().toISOString(); let np = 0, nv = 0, skip = 0;
      (data.p || []).forEach(x => {
        const nom = String(x.nom || '').trim().toUpperCase(), prenom = String(x.prenom || '').trim(); if (!nom || !prenom) { skip++; return; }
        if (dupP(nom, prenom).length) { skip++; return; }
        P().push({ id: uid(), nom, prenom, dn: String(x.dn || ''), le: String(x.le || ''), motif: String(x.motif || ''), by: me, at, from: 'CIF' }); np++;
      });
      (data.v || []).forEach(x => {
        const plaque = String(x.plaque || '').trim().toUpperCase(), pays = String(x.pays || 'F'); if (pk(plaque).length < 3) { skip++; return; }
        if (dupV(plaque, pays).length) { skip++; return; }
        V().push({ id: uid(), type: x.type === '2RM' ? '2RM' : 'VL', plaque, pays, desc: String(x.desc || ''), motif: String(x.motif || 'Vol'), le: String(x.le || ''), by: me, at, from: 'CIF' }); nv++;
      });
      if (np || nv) commit(COMMIT);
      render();
      toast(`${np} personne${np > 1 ? 's' : ''} et ${nv} véhicule${nv > 1 ? 's' : ''} ajouté${np + nv > 1 ? 's' : ''}${skip ? ` · ${skip} déjà présent${skip > 1 ? 's' : ''} ou incomplet${skip > 1 ? 's' : ''}` : ''}`);
    } catch (e) {
      toast(e && e.code === 'BADKEY' ? 'Fichier illisible : il n\'a pas été créé avec ce code service' : 'Fichier non reconnu (fichier « Diffusions CIF » attendu)');
    }
  }
  document.addEventListener('change', e => { if (e.target.id === 'dfFile' && e.target.files[0]) { importFile(e.target.files[0]); e.target.value = ''; } });
  document.addEventListener('input', e => {
    if (e.target.id === 'dfQ') { ui2.q = e.target.value; const pos = e.target.selectionStart; render(); const q = $('#dfQ'); if (q) { q.focus(); q.setSelectionRange(pos, pos); } return; }
    if (e.target.id === 'dfNom' || e.target.id === 'dfPl') { const p = e.target.selectionStart; e.target.value = e.target.value.toUpperCase(); e.target.setSelectionRange(p, p); }
    if (['dfNom', 'dfPre', 'dfPl'].includes(e.target.id)) liveDup();
  });
  document.addEventListener('change', e => { if (e.target.id === 'dfPays') liveDup(); });
  document.addEventListener('focusout', e => { if (e.target.id === 'dfDn' || e.target.id === 'dfLe') e.target.value = dateFix(e.target.value); });

  addCss(`.dftabs { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 12px; }
    .dftabs button { border: 1px solid var(--line, #444); background: var(--card2, #222); color: var(--muted); border-radius: 12px; padding: 11px 4px; font: inherit; font-size: 15px; cursor: pointer; }
    .dftabs button.on { background: #c62828; border-color: #c62828; color: #fff; font-weight: 700; }
    .dftabs.sm button { padding: 8px 4px; font-size: 14px; } .dftabs.sm button.on { background: var(--text, #f2f2f2); border-color: var(--text, #f2f2f2); color: var(--bg, #111); }
    .dfrow { display: flex; gap: 8px; } .dfrow .f:first-child { flex: 0 0 96px; }
    .dfwarn { margin: 8px 0 4px; padding: 10px 12px; border-radius: 10px; border: 1px solid #c62828; background: rgba(198,40,40,.16); font-size: 14px; line-height: 1.35; }
    .dfq { width: 100%; box-sizing: border-box; margin-bottom: 6px; }
    .list li.dfed { outline: 2px solid var(--accent, #4a8fe7); outline-offset: 2px; border-radius: 6px; }`);

  // ---------- branchement sur l'appli ----------
  PAGE_TITLES.diffusions = 'Diffusions de recherche';
  PAGES.diffusions = view;
  ICON.search = '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>';
  Object.assign(ACTIONS, actions);
  HOOKS.drawerAll.push(go => (ui.me || isGrade()) ? go('diffusions', 'search', 'Diffusions de recherche', (P().length + V().length) || '') : '');
  // lien direct depuis CIF 2.0 : …/SERVICE2.0/#diffusions
  if (location.hash === '#diffusions') { ui.page = 'diffusions'; history.replaceState(null, '', location.pathname + location.search); }

  return { view, actions, dupP, dupV };
})();
