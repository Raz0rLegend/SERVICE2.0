/* SERVICE 2.0 — v2.1.0 : Diffusions de recherche communes (personnes et véhicules), partagées avec CIF 2.0.
   Tout le monde voit, ajoute, modifie et retire (le retrait est demandé une fois en confirmation).
   Données : state.diffP (personnes : nom, prénom, date de naissance, motif, date de la diffusion, auteur)
             state.diffV (véhicules : type, plaque, pays, description, motif, date, auteur)
   Rangées dans les données partagées chiffrées avec le code maître (le même fichier que le planning) ;
   CIF 2.0 les lit avec sa liaison SERVICE 2.0 pour ses alertes rouges, sans rien envoyer.
   Pas de photo ici : elles restent dans les téléphones (CIF les transmet d'appli à appli, en fichier chiffré).
   Les messages de commit restent neutres (« Diffusions de recherche mises à jour ») : aucun nom n'apparaît sur GitHub en clair.
   Doublon : même nom + même prénom (accents, majuscules et tirets ignorés) → « Diffusion déjà renseignée » ;
   même plaque et même pays pour un véhicule. */
'use strict';
window.Diff = (() => {
  const P = () => (state.diffP = state.diffP || []), V = () => (state.diffV = state.diffV || []);
  /* v2.9.0 : diffusion éphémère (d.end = dernier jour valable, éteinte à minuit) et cessation de recherche.
     Les recherches terminées sont À PART (state.diffOld : la fiche + k 'p' ou 'v' + off { at, by, why : 'cess' ou 'fin' }) : une version
     plus ancienne de CIF ne les voit pas et n'alerte donc plus. Gardées 12 mois après une cessation, 30 jours après une éphémère ou
     pour une fiche sans nom (mêmes règles que CIF). Le ménage se fait à l'occasion d'un enregistrement, jamais pour lui seul. */
  const isOn = d => !d.end || d.end >= E.todayISO(), aP = () => P().filter(isOn), aV = () => V().filter(isOn);
  const keepOld = d => Date.now() - (Date.parse((d.off || {}).at) || 0) < ((d.off || {}).why === 'cess' && ((d.nom && d.prenom) || d.plaque) ? 365 : 30) * 864e5;
  const olds = () => { const fin = k => d => ({ ...d, k, off: { at: d.end + 'T23:59:59', by: '', why: 'fin' } }), live = new Set(aP().concat(aV()).map(d => d.id));
    return (state.diffOld || []).filter(d => !live.has(d.id) && keepOld(d)).concat(P().filter(d => !isOn(d)).map(fin('p')), V().filter(d => !isOn(d)).map(fin('v'))).sort((a, b) => String(b.off.at).localeCompare(String(a.off.at))); };
  function sweep() {
    const now = new Date().toISOString(), all = state.diffOld || [];
    for (const [k, key] of [['p', 'diffP'], ['v', 'diffV']]) { const off = (state[key] || []).filter(d => !isOn(d)); if (!off.length) continue;
      state[key] = state[key].filter(isOn); off.forEach(d => all.push({ ...d, k, off: { at: now, by: '', why: 'fin' } })); }
    const live = new Set(P().concat(V()).map(d => d.id)), keep = all.filter(d => !live.has(d.id) && keepOld(d));
    all.filter(d => !live.has(d.id) && !keepOld(d)).forEach(d => [d.ph, ...(d.phs || [])].filter(Boolean).forEach(phDel));
    if (keep.length) state.diffOld = keep; else delete state.diffOld;
  }
  const save_ = () => { sweep(); commit(COMMIT); };
  const MOT = { p: ['Vol', 'Cambriolage', 'Agression', 'Agression sexuelle', 'Viol', 'Violences conjugales', 'Escroquerie', 'Stupéfiants', 'Fugue', 'Fugue foyer de l\'enfance', 'Disparition inquiétante', 'Fiche de recherche'],
    v: ['Vol', 'Délit de fuite', 'Refus d\'obtempérer', 'Cambriolage', 'Agression', 'Enlèvement', 'Fugue'] };
  const motHead = (t, k) => { t = String(t || '').trim().toLowerCase(); return MOT[k].slice().sort((a, b) => b.length - a.length).find(m => t === m.toLowerCase() || t.startsWith(m.toLowerCase() + ' — ')) || ''; };
  const chips = (k, t) => `<div class="dfmot">${MOT[k].map(m => `<button type="button" data-act="dfmot" class="${motHead(t, k) === m ? 'on' : ''}">${esc(m)}</button>`).join('')}</div>`;
  const durBox = ed => `<label class="f" style="margin-bottom:0">Durée de la diffusion</label><div class="dftabs sm dfdur"><button type="button" data-act="dfdur" data-d="perm" class="${ed && ed.end ? '' : 'on'}">Permanente<small>jusqu'à la cessation</small></button><button type="button" data-act="dfdur" data-d="jour" class="${ed && ed.end ? 'on' : ''}">Éphémère<small>jusqu'à ce soir minuit</small></button></div>`;
  const durGet = () => { const b = $('#dfForm .dfdur .on'); return b && b.dataset.d === 'jour' ? E.todayISO() : ''; };
  const dayFR = x => { const d = new Date(String(x).length === 10 ? x + 'T12:00' : x); return isNaN(d) ? '?' : d.toLocaleDateString('fr-FR'); };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const nk = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z]/g, '');
  const pk = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const pName = d => [(d.nom || '').toUpperCase(), d.prenom].filter(Boolean).join(' ') || 'INCONNU';   /* v2.6.0 : personne inconnue (intitulé seul, depuis CIF) */
  const vName = d => `${d.plaque} (${d.pays || 'F'})`;
  const atFR = iso => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '';
  const canWrite = () => !!Sync.tk() && !!Crypt.code;
  const COMMIT = 'Diffusions de recherche mises à jour';
  const PERSON_SVG = '<svg viewBox="0 0 24 24" width="60%" height="60%" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity=".55"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>';
  // v2.2.9 : icônes des véhicules (comme dans CIF 2.0)
  const VIC = { VL: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4.3 16H2.8a.8.8 0 0 1-.8-.8v-2.4c0-.6.4-1.1 1-1.3l3-.9 2.6-3a2 2 0 0 1 1.5-.6h4.6a2 2 0 0 1 1.5.7l2.7 2.9 2.2.5c.6.2 1 .7 1 1.3v2.8a.8.8 0 0 1-.8.8h-1.5M9 16h6"/><path d="M7 10.6h12.5"/><path d="M12 7.2v3.4"/><circle cx="6.7" cy="16.2" r="2.2"/><circle cx="17.3" cy="16.2" r="2.2"/></svg>', '2RM': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="16.5" r="3"/><circle cx="19" cy="16.5" r="3"/><path d="M5 16.5 8.5 12h6l1.5 1.5"/><path d="M7.5 12 9 9.5h4.5l1 2.5z" fill="currentColor"/><path d="M9.5 16.5h4.5l1.5-3"/><path d="M19 16.5 16.5 8H18.5"/><path d="M15.5 6.5h3.5"/></svg>' };
  const ui2 = { tab: 'p', q: '', edit: null, ph: null, phOff: false };   // ph : nouvelle photo { b64, url } · phOff : photo retirée
  const dupP = (nom, prenom, not) => aP().filter(d => d.id !== not && nk(d.nom) === nk(nom) && nk(d.prenom) === nk(prenom));
  const dupV = (plaque, pays, not) => aV().filter(d => d.id !== not && pk(d.plaque) === pk(plaque) && (d.pays || 'F') === (pays || 'F'));
  // ---------- photos (v2.1.1) : 240 × 300, JPEG compressé (~10-20 Ko), chiffrées une par une dans data/diff/<id>.json ----------
  // Un fichier par photo, à part du planning : chaque téléphone ne la télécharge qu'une fois. Retirer une fiche supprime le
  // fichier, mais la version chiffrée reste dans l'historique du dépôt.
  const PH = new Map();                                   // id → URL d'affichage (déchiffrée en mémoire)
  const phPath = id => `diff/${id}.json`;
  const u8b64 = u => { let x = ''; for (let i = 0; i < u.length; i += 0x8000) x += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(x); };
  const b64u8 = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
  const shrink = blob => new Promise((res, rej) => {     // recadrage 4:5 au centre, 240 × 300, JPEG qualité 0,62 → base64 (~12-20 Ko)
    const u = URL.createObjectURL(blob), im = new Image();
    im.onload = () => { const W = 240, H = 300, r = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * r, h = im.naturalHeight * r;
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); URL.revokeObjectURL(u); res(cv.toDataURL('image/jpeg', 0.6).split(',')[1]); };
    im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('image')); }; im.src = u;
  });
  // fichier photo : { enc:'AES-GCM', bin:1, iv, ct } — les octets du JPEG chiffrés directement (pas de double base64)
  async function encBin(u8) { const key = await Crypt.getKey(2), iv = crypto.getRandomValues(new Uint8Array(12));
    return { enc: 'AES-GCM', bin: 1, v: 2, iv: u8b64(iv), ct: u8b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, u8))) }; }
  async function decBin(doc) { const key = await Crypt.getKey(doc.v === 2 ? 2 : 1); return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64u8(doc.iv) }, key, b64u8(doc.ct))); }
  async function phPut(id, b64) {
    const r = await Sync.api(`contents/${phPath(id)}`, { method: 'PUT', body: JSON.stringify({ message: 'Diffusions : photo ajoutée', content: b64enc(JSON.stringify(await encBin(b64u8(b64)))), branch: REPO.branch }) });
    if (!r.ok) throw new Error('photo ' + r.status);
    PH.set(id, URL.createObjectURL(new Blob([b64u8(b64)], { type: 'image/jpeg' })));
  }
  async function phDel(id) {
    try { const r = await Sync.api(`contents/${phPath(id)}?ref=${REPO.branch}`); if (!r.ok) return;
      await Sync.api(`contents/${phPath(id)}`, { method: 'DELETE', body: JSON.stringify({ message: 'Diffusions : photo retirée', sha: (await r.json()).sha, branch: REPO.branch }) }); } catch (e) { /* hors ligne : tant pis */ }
    PH.delete(id);
  }
  const phLoading = new Set();
  async function phGet(id) {
    if (PH.has(id)) return PH.get(id);
    if (phLoading.has(id)) return null; phLoading.add(id);
    try { const t = Sync.tk() ? await repoGet(phPath(id)) : null;
      if (!t) return null; const bytes = await decBin(JSON.parse(t));
      const url = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })); PH.set(id, url); return url; }
    catch (e) { return null; } finally { phLoading.delete(id); }
  }
  // après chaque affichage : vignettes de la liste et de la fiche en cours
  function hydrate() { document.querySelectorAll('img[data-dfph]').forEach(async im => { const u = await phGet(im.dataset.dfph); if (u && im.isConnected) { im.src = u; im.classList.add('ok'); } }); }
  const COUNTRIES = ['F', 'MC', 'I', 'CH', 'D', 'B', 'E', 'NL', 'GB', 'L', 'A', 'P', 'PL', 'RO', 'Autre'];

  // ---------- page ----------
  function view() {
    const tab = ui2.tab, q = nk(ui2.q) || pk(ui2.q), e = ui2.edit;
    const ed = e && (tab === 'p' ? aP() : aV()).find(x => x.id === e) || null;
    let h = `<div class="dftabs"><button class="${tab === 'p' ? 'on' : ''}" data-act="dftab" data-t="p">${PERSON_SVG}Personnes (${aP().length})</button><button class="${tab === 'v' ? 'on' : ''}" data-act="dftab" data-t="v">${VIC.VL}Véhicules (${aV().length})</button></div>`;
    if (!canWrite()) h += `<div class="card"><p class="hint" style="color:var(--warn);margin:0">Consultation seule sur cet appareil (enregistrement partagé non activé) : ajout et retrait impossibles.</p></div>`;
    else if (tab === 'p') h += `<div class="card" id="dfForm"><h3 class="sub" style="margin-top:0">${ed ? '✎ Modifier la diffusion' : 'Ajouter une personne recherchée'}</h3>
        <label class="f">Nom<input id="dfNom" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(ed ? ed.nom : '')}"></label>
        <label class="f">Prénom<input id="dfPre" autocomplete="off" spellcheck="false" value="${esc(ed ? ed.prenom : '')}"></label>
        <label class="f">Date de naissance<input id="dfDn" inputmode="numeric" placeholder="JJ/MM/AAAA" autocomplete="off" value="${esc(ed ? ed.dn || '' : '')}"></label>
        <label class="f">Motif (facultatif)<input id="dfMot" maxlength="80" placeholder="Fiche de recherche, mandat…" value="${esc(ed ? ed.motif || '' : '')}"></label>
        ${chips('p', ed ? ed.motif : '')}${durBox(ed)}
        <label class="f">Date de diffusion<input id="dfLe" inputmode="numeric" placeholder="JJ/MM/AAAA" value="${esc(ed ? ed.le || '' : '')}"></label><div class="dfmot" style="margin-top:0"><button type="button" data-act="dfle" data-n="0">Aujourd'hui</button><button type="button" data-act="dfle" data-n="1">Hier</button></div>
        ${phBox(ed)}
        <div id="dfDup"></div>
        <div class="actions">${ed ? '<button class="btn" data-act="dfcancel">Annuler</button>' : ''}<button class="btn primary" data-act="dfsave">${ed ? '✓ Enregistrer' : '＋ Ajouter à la diffusion'}</button></div></div>`;
    else h += `<div class="card" id="dfForm"><h3 class="sub" style="margin-top:0">${ed ? '✎ Modifier la diffusion' : 'Ajouter un véhicule recherché'}</h3>
        <div class="dftabs sm"><button class="${!ed || ed.type !== '2RM' ? 'on' : ''}" data-act="dftype" data-t="VL">${VIC.VL}Voiture</button><button class="${ed && ed.type === '2RM' ? 'on' : ''}" data-act="dftype" data-t="2RM">${VIC['2RM']}2 roues</button></div>
        <div class="dfrow"><label class="f">Pays<select id="dfPays">${COUNTRIES.map(c => `<option${(ed ? ed.pays || 'F' : 'F') === c ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
          <label class="f" style="flex:1">Plaque<input id="dfPl" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(ed ? ed.plaque : '')}"></label></div>
        <label class="f">Description (facultatif)<input id="dfDesc" maxlength="80" placeholder="Marque, modèle, couleur" value="${esc(ed ? ed.desc || '' : '')}"></label>
        <label class="f">Motif<input id="dfMot" maxlength="80" value="${esc(ed ? ed.motif || '' : 'Vol')}"></label>
        ${chips('v', ed ? ed.motif : 'Vol')}${durBox(ed)}
        <label class="f">Date de diffusion<input id="dfLe" inputmode="numeric" placeholder="JJ/MM/AAAA" value="${esc(ed ? ed.le || '' : '')}"></label><div class="dfmot" style="margin-top:0"><button type="button" data-act="dfle" data-n="0">Aujourd'hui</button><button type="button" data-act="dfle" data-n="1">Hier</button></div>
        <div id="dfDup"></div>
        <div class="actions">${ed ? '<button class="btn" data-act="dfcancel">Annuler</button>' : ''}<button class="btn primary" data-act="dfsave">${ed ? '✓ Enregistrer' : '＋ Ajouter à la diffusion'}</button></div></div>`;
    const when = d => Date.parse(d.modAt || d.at || '') || 0;   // v2.6.6 : la plus récente en haut
    const all = (tab === 'p' ? aP().slice().sort((a, b) => when(b) - when(a) || pName(a).localeCompare(pName(b), 'fr')) : aV().slice().sort((a, b) => when(b) - when(a) || pk(a.plaque).localeCompare(pk(b.plaque))));
    const list = q ? all.filter(d => tab === 'p' ? (nk(d.nom + d.prenom + (d.motif || '')).includes(nk(ui2.q)) || (d.dn || '').includes(ui2.q.trim())) : pk(d.plaque + d.desc).includes(pk(ui2.q))) : all;
    h += `<div class="card"><input id="dfQ" class="dfq" type="search" placeholder="${tab === 'p' ? 'Rechercher un nom…' : 'Rechercher une plaque…'}" value="${esc(ui2.q)}" autocomplete="off">
      ${list.length ? `<ul class="list">${list.map(d => `<li class="${d.id === e ? 'dfed' : ''}">${tab === 'p' ? (d.ph ? `<span class="dfth">${(d.ia || []).includes(d.ph) ? '<i class="dfia">IA</i>' : ''}<img data-dfph="${esc(d.ph)}" alt=""></span>` : '') + ((d.ia || []).length && !(d.ia || []).includes(d.ph) ? '<small class="dfnph" title="Une photo est retravaillée par IA">IA</small>' : '') + ((d.phs || []).length ? `<small class="dfnph">+${d.phs.length}</small>` : '') : `<span class="dfvi">${VIC[d.type === '2RM' ? '2RM' : 'VL']}</span>`}<span class="dfx"><b>${tab === 'p' ? esc(pName(d)) : esc(vName(d))}</b>${tab === 'p' ? (d.dn ? ` · né(e) le ${esc(d.dn)}` : '') : (d.desc ? ' · ' + esc(d.desc) : '')}
        <br><small>${esc(d.motif || 'Diffusion')}${d.le ? ' · diffusée le ' + esc(d.le) : ''} · saisie par ${esc(d.by || '?')}${d.at ? ' le ' + atFR(d.at) : ''}${d.mod ? ` · modifiée par ${esc(d.mod)}` : ''}</small>${d.sig ? `<br><small style="white-space:normal">${esc(d.sig)}</small>` : ''}${d.end ? '<br><span class="dfeph">Éphémère · ce soir minuit</span>' : ''}</span>
        ${canWrite() ? `<span class="rqb"><button class="btn small dfok" data-act="dfcess" data-id="${esc(d.id)}" aria-label="Cessation de recherche" title="Cessation de recherche">✓</button><button class="btn small" data-act="dfedit" data-id="${esc(d.id)}" aria-label="Modifier">✎</button><button class="btn small danger" data-act="dfdel" data-id="${esc(d.id)}" aria-label="Retirer">✕</button></span>` : ''}</li>`).join('')}</ul>`
        : `<p class="hint">${q ? 'Aucun résultat.' : tab === 'p' ? 'Aucune personne en diffusion.' : 'Aucun véhicule en diffusion.'}</p>`}</div>`;
    const old = olds().filter(d => d.k === tab);
    if (old.length) h += `<details class="card dfend"${ui2.old ? ' open' : ''}><summary>Recherches terminées (${old.length})</summary><p class="hint">Plus d'alerte rouge. Au contrôle, CIF 2.0 rappelle seulement « anciennement recherchée », avec le motif. Gardées 12 mois après une cessation, 30 jours pour une éphémère.</p><ul class="list">${old.map(d => `<li><span class="dfx"><b>${esc(tab === 'p' ? pName(d) : vName(d))}</b>${d.dn ? ` · né(e) le ${esc(d.dn)}` : ''}<br><small>${d.motif ? esc(d.motif) + ' · ' : ''}${d.le ? 'diffusée le ' + esc(d.le) + ' · ' : ''}${d.off.why === 'cess' ? `cessation le ${dayFR(d.off.at)}${d.off.by ? ` (${esc(d.off.by)})` : ''}` : `diffusion du jour, éteinte le ${dayFR(d.end)} : aucune cessation notée`}</small></span>${canWrite() ? `<span class="rqb"><button class="btn small" data-act="dfback" data-id="${esc(d.id)}" aria-label="Remettre en recherche" title="Remettre en recherche">↺</button><button class="btn small danger" data-act="dfolddel" data-id="${esc(d.id)}" aria-label="Effacer définitivement">✕</button></span>` : ''}</li>`).join('')}</ul></details>`;
    if (canWrite()) h += `<div class="card"><h3 class="sub" style="margin-top:0">Verser une liste de CIF 2.0</h3>
      <p class="hint">Dans CIF 2.0 (Diffusion › « Verser dans la liste commune »), crée le fichier puis importe-le ici. Les doublons sont écartés ; les photos sont réduites (240 × 300) et chiffrées avant l'envoi.</p>
      <div class="actions" style="justify-content:flex-start"><button class="btn small" data-act="dfimp">Importer un fichier de CIF 2.0</button></div><input type="file" id="dfFile" hidden></div>`;
    h += `<p class="hint">Liste commune chiffrée avec le code maître, lue par CIF 2.0 pour ses alertes. Photos réduites (240 × 300) et chiffrées une par une.</p>`;
    setTimeout(hydrate, 0);
    return h;
  }

  function phBox(ed) {
    const cur = ui2.ph ? ui2.ph.url : (!ui2.phOff && ed && ed.ph) ? null : '';
    const img = ui2.ph ? `<img src="${ui2.ph.url}" alt="" class="ok">` : (!ui2.phOff && ed && ed.ph) ? `<img data-dfph="${esc(ed.ph)}" alt="">` : '';
    return `<div class="dfphrow">${img ? `<span class="dfph">${img}</span>` : ''}<div><button class="btn small" data-act="dfphoto">${cur === '' ? 'Ajouter une photo' : 'Changer la photo'}</button>${cur !== '' ? '<button class="btn small" data-act="dfphoff">Retirer la photo</button>' : ''}<br><small class="hint">Réduite et chiffrée avant l'envoi.</small></div></div><input type="file" id="dfPhFile" accept="image/*" hidden>`;
  }
  function dupHtml(list, kind) {
    return list.length ? `<div class="dfwarn"><b>Diffusion déjà renseignée</b> : ${list.map(d => `${esc(kind === 'p' ? pName(d) : vName(d))}${kind === 'p' && d.dn ? ' (né(e) le ' + esc(d.dn) + ')' : ''}, saisie par ${esc(d.by || '?')}${d.at ? ' le ' + atFR(d.at) : ''}`).join(' ; ')}</div>` : '';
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
    dfle(el) { const d = new Date(); d.setDate(d.getDate() - +el.dataset.n); $('#dfLe').value = d.toLocaleDateString('fr-FR'); },
    dfmot(el) { const i = $('#dfMot'), k = ui2.tab, h = motHead(i.value, k), rest = (h ? i.value.trim().slice(h.length).replace(/^ — /, '') : i.value).trim(), m = el.textContent === h ? '' : el.textContent;
      i.value = [m, rest].filter(Boolean).join(' — '); el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', !!m && b === el)); },
    dfdur(el) { el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); },
    dfcess(el) {
      if (!canWrite()) return; const isP = ui2.tab === 'p', key = isP ? 'diffP' : 'diffV', d = (state[key] || []).find(x => x.id === el.dataset.id); if (!d) return;
      if (!confirm(`Cessation de recherche : ${isP ? pName(d) : vName(d)} ?\nL'alerte rouge disparaît pour tout le monde ; la fiche reste dans « Recherches terminées ».`)) return;
      state[key] = state[key].filter(x => x !== d); (state.diffOld = state.diffOld || []).push({ ...d, k: ui2.tab, off: { at: new Date().toISOString(), by: by(), why: 'cess' } });
      if (ui2.edit === d.id) ui2.edit = null; save_(); render(); toast('Cessation enregistrée');
    },
    dfback(el) {
      if (!canWrite()) return; sweep(); const d = (state.diffOld || []).find(x => x.id === el.dataset.id); if (!d) return; const isP = d.k === 'p';
      if (isP ? d.nom && d.prenom && dupP(d.nom, d.prenom).length : dupV(d.plaque, d.pays).length) return toast('Déjà de nouveau en recherche');
      if (!confirm(`Remettre ${isP ? pName(d) : vName(d)} en recherche${d.end ? ' jusqu\'à ce soir minuit' : ''} ?\nL'alerte rouge revient pour tout le monde.`)) return;
      state.diffOld = state.diffOld.filter(x => x !== d); const x = { ...d, mod: by(), modAt: new Date().toISOString() }; delete x.k; delete x.off; if (x.end) x.end = E.todayISO();
      (isP ? P() : V()).push(x); save_(); render(); toast('Remis en recherche');
    },
    dfolddel(el) {
      if (!canWrite()) return; sweep(); const d = (state.diffOld || []).find(x => x.id === el.dataset.id); if (!d) return;
      if (!confirm(`Effacer définitivement ${d.k === 'p' ? pName(d) : vName(d)} des recherches terminées ?\nIl n'y aura plus aucun rappel au contrôle.`)) return;
      state.diffOld = state.diffOld.filter(x => x !== d); [d.ph, ...(d.phs || [])].filter(Boolean).forEach(phDel); save_(); render(); toast('Effacé');
    },
    dftab(el) { ui2.tab = el.dataset.t; ui2.edit = null; ui2.q = ''; ui2.ph = null; ui2.phOff = false; render(); },
    dfphoto() { const f = $('#dfPhFile'); if (f) f.click(); },
    dfphoff() { ui2.ph = null; ui2.phOff = true; keepForm(render); },
    dftype(el) { el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); },
    dfcancel() { ui2.edit = null; ui2.ph = null; ui2.phOff = false; render(); },
    dfedit(el) { ui2.edit = el.dataset.id; ui2.ph = null; ui2.phOff = false; render(); const f = $('#dfForm'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    async dfsave(el) {
      if (!canWrite()) return toast('Enregistrement partagé non activé sur cet appareil');
      if (el && el.disabled) return;
      const at = new Date().toISOString(), me = by(), end = durGet();
      if (ui2.tab === 'p') {
        const nom = $('#dfNom').value.trim().toUpperCase(), prenom = $('#dfPre').value.trim().replace(/\s+/g, ' '), dn = dateFix($('#dfDn').value), le = dateFix($('#dfLe').value), motif = $('#dfMot').value.trim();
        if (!(nom && prenom) && !motif) return toast('Nom et prénom, ou un motif pour une personne inconnue');
        if (!okDate(dn) || !okDate(le)) return toast('Date au format JJ/MM/AAAA');
        if (le && le.split('/').reverse().join('-') > E.todayISO()) return toast('Date de diffusion dans le futur');
        const dup = nom && prenom ? dupP(nom, prenom, ui2.edit) : [];
        if (dup.length) { $('#dfDup').innerHTML = dupHtml(dup, 'p'); return toast('Diffusion déjà renseignée'); }
        const old = ui2.edit && P().find(x => x.id === ui2.edit);
        let ph = old ? old.ph || '' : '', drop = '';
        if (ui2.ph) {           // nouvelle photo : envoyée d'abord, la fiche ensuite
          const id = uid(); if (el) { el.disabled = true; el.textContent = 'Envoi de la photo…'; }
          try { await phPut(id, ui2.ph.b64); } catch (e) { if (el) el.disabled = false; render(); return toast('Photo non envoyée (réseau ?) : réessaie, ou retire la photo'); }
          drop = ph; ph = id;
        } else if (ui2.phOff) { drop = ph; ph = ''; }
        if (old) Object.assign(old, { nom, prenom, dn, le, motif, end, ph, mod: me, modAt: at });
        else P().push({ id: uid(), nom, prenom, dn, le, motif, ...(end ? { end } : {}), ph, by: me, at });
        if (drop) phDel(drop);
        toast(old ? 'Diffusion modifiée' : `${pName({ nom, prenom })} ajouté(e) à la diffusion`);
      } else {
        const pays = $('#dfPays').value, plaque = $('#dfPl').value.trim().toUpperCase().replace(/\s+/g, ' '), desc = $('#dfDesc').value.trim(), motif = $('#dfMot').value.trim() || 'Vol', le = dateFix($('#dfLe').value);
        const on = $('#dfForm .dftabs .on'), type = on ? on.dataset.t : 'VL';
        if (pk(plaque).length < 3) return toast('La plaque est obligatoire');
        if (!okDate(le)) return toast('Date au format JJ/MM/AAAA');
        if (le && le.split('/').reverse().join('-') > E.todayISO()) return toast('Date de diffusion dans le futur');
        const dup = dupV(plaque, pays, ui2.edit);
        if (dup.length) { $('#dfDup').innerHTML = dupHtml(dup, 'v'); return toast('Diffusion déjà renseignée'); }
        const old = ui2.edit && V().find(x => x.id === ui2.edit);
        if (old) Object.assign(old, { type, plaque, pays, desc, motif, le, end, mod: me, modAt: at });
        else V().push({ id: uid(), type, plaque, pays, desc, motif, le, ...(end ? { end } : {}), by: me, at });
        toast(old ? 'Diffusion modifiée' : `${plaque} ajouté à la diffusion`);
      }
      ui2.edit = null; ui2.ph = null; ui2.phOff = false; save_(); render();
    },
    dfdel(el) {
      if (!canWrite()) return;
      const isP = ui2.tab === 'p', d = (isP ? P() : V()).find(x => x.id === el.dataset.id); if (!d) return;
      if (!confirm(`Retirer ${isP ? pName(d) : vName(d)} de la diffusion commune ?\nIl disparaîtra pour tous les utilisateurs, ici et dans CIF 2.0.`)) return;
      if (isP) state.diffP = P().filter(x => x !== d); else state.diffV = V().filter(x => x !== d);
      [d.ph, ...(d.phs || [])].filter(Boolean).forEach(phDel);   // v2.6.0 : toutes les photos de la fiche
      if (ui2.edit === d.id) ui2.edit = null;
      save_(); render(); toast('Retiré de la diffusion');
    },
    dfimp() { const f = $('#dfFile'); if (f) f.click(); },
  };

  // fichier de CIF 2.0 (« Diffusions CIF vers SERVICE.json ») : { enc:1, iv, ct } chiffré avec la clé du code maître → { kind:'cif-diffusion', p:[…], v:[…] }
  const okEnd = e => /^\d{4}-\d\d-\d\d$/.test(e || '') ? e : '';
  async function importFile(file) {
    try {
      const doc = JSON.parse(await file.text());
      const data = await Crypt.decrypt(doc);
      if (!data || data.kind !== 'cif-diffusion') throw new Error('format');
      const me = by(), at = new Date().toISOString(); let np = 0, nv = 0, skip = 0;
      let nph = 0, nadd = 0, nerr = 0;
      for (const x of data.p || []) {
        const nom = String(x.nom || '').trim().toUpperCase(), prenom = String(x.prenom || '').trim(); if (!nom || !prenom) { skip++; continue; }
        const dup = dupP(nom, prenom);
        // v2.2.1 : personne déjà dans la liste mais sans photo → la photo reçue lui est ajoutée
        const noPh = dup.find(d => !d.ph);
        if (dup.length && !(x.photo && noPh)) { skip++; continue; }
        let ph = '', phErr = '';
        if (x.photo) { try { toast(`Envoi des photos… (${nph + 1})`); const b = await shrink(new Blob([b64u8(x.photo)], { type: 'image/jpeg' })); const id = uid(); await phPut(id, b); ph = id; nph++; } catch (e) { phErr = e.message; nerr++; } }
        if (dup.length) { if (ph) { Object.assign(noPh, { ph, mod: me, modAt: at }); nadd++; } else skip++; continue; }
        P().push({ id: uid(), nom, prenom, dn: String(x.dn || ''), le: String(x.le || ''), motif: String(x.motif || ''), end: okEnd(x.end), ph, by: me, at, from: 'CIF' }); np++;
      }
      (data.v || []).forEach(x => {
        const plaque = String(x.plaque || '').trim().toUpperCase(), pays = String(x.pays || 'F'); if (pk(plaque).length < 3) { skip++; return; }
        if (dupV(plaque, pays).length) { skip++; return; }
        V().push({ id: uid(), type: x.type === '2RM' ? '2RM' : 'VL', plaque, pays, desc: String(x.desc || ''), motif: String(x.motif || 'Vol'), le: String(x.le || ''), end: okEnd(x.end), by: me, at, from: 'CIF' }); nv++;
      });
      if (np || nv || nadd) save_();
      render();
      toast(`${np} personne${np > 1 ? 's' : ''} et ${nv} véhicule${nv > 1 ? 's' : ''} ajouté${np + nv > 1 ? 's' : ''}${nph ? ` (${nph} photo${nph > 1 ? 's' : ''})` : ''}${nadd ? ` · photo ajoutée à ${nadd} fiche${nadd > 1 ? 's' : ''} existante${nadd > 1 ? 's' : ''}` : ''}${skip ? ` · ${skip} déjà présent${skip > 1 ? 's' : ''} ou incomplet${skip > 1 ? 's' : ''}` : ''}${nerr ? ` · ${nerr} photo${nerr > 1 ? 's' : ''} non envoyée${nerr > 1 ? 's' : ''} (réseau ?) : réimporte le fichier` : ''}`);
    } catch (e) {
      toast(e && e.code === 'BADKEY' ? 'Fichier illisible : il n\'a pas été créé avec ce code maître' : 'Fichier non reconnu (fichier « Diffusions CIF » attendu)');
    }
  }
  // garde ce qui est tapé quand la fiche se réaffiche (choix ou retrait de photo)
  function keepForm(fn) { const ids = ['dfNom', 'dfPre', 'dfDn', 'dfMot', 'dfLe'], v = {}; ids.forEach(i => { const x = $('#' + i); if (x) v[i] = x.value; }); const jour = !!durGet(); fn(); document.querySelectorAll('#dfForm .dfdur button').forEach(b => b.classList.toggle('on', (b.dataset.d === 'jour') === jour)); ids.forEach(i => { const x = $('#' + i); if (x && i in v) x.value = v[i]; }); const mh = motHead(v.dfMot, ui2.tab); document.querySelectorAll('#dfForm .dfmot [data-act=dfmot]').forEach(b => b.classList.toggle('on', b.textContent === mh)); liveDup(); }
  document.addEventListener('change', async e => {
    if (e.target.id !== 'dfPhFile' || !e.target.files[0]) return;
    const f = e.target.files[0]; e.target.value = '';
    try { const pic = window.photoCrop ? await window.photoCrop(f) : f; if (!pic) return; const b64 = await shrink(pic); if (ui2.ph) URL.revokeObjectURL(ui2.ph.url); ui2.ph = { b64, url: URL.createObjectURL(new Blob([b64u8(b64)], { type: 'image/jpeg' })) }; ui2.phOff = false;
      keepForm(render); toast(`Photo prête (${Math.round(b64.length * 0.75 / 1024)} Ko)`); }
    catch (er) { toast('Image illisible'); }
  });
  document.addEventListener('change', e => { if (e.target.id === 'dfFile' && e.target.files[0]) { importFile(e.target.files[0]); e.target.value = ''; } });
  document.addEventListener('input', e => {
    if (e.target.id === 'dfQ') { ui2.q = e.target.value; const pos = e.target.selectionStart; render(); const q = $('#dfQ'); if (q) { q.focus(); q.setSelectionRange(pos, pos); } return; }
    if (e.target.id === 'dfNom' || e.target.id === 'dfPl') { const p = e.target.selectionStart; e.target.value = e.target.value.toUpperCase(); e.target.setSelectionRange(p, p); }
    if (e.target.id === 'dfMot') { const mh = motHead(e.target.value, ui2.tab); document.querySelectorAll('#dfForm .dfmot [data-act=dfmot]').forEach(b => b.classList.toggle('on', b.textContent === mh)); }
    if (['dfNom', 'dfPre', 'dfPl'].includes(e.target.id)) liveDup();
  });
  document.addEventListener('change', e => { if (e.target.id === 'dfPays') liveDup(); });
  document.addEventListener('focusout', e => { if (e.target.id === 'dfDn' || e.target.id === 'dfLe') e.target.value = dateFix(e.target.value); });

  addCss(`.dftabs button { display: flex !important; align-items: center; justify-content: center; gap: 8px; } .dftabs svg { width: 20px !important; height: 20px !important; flex: none; } .dftabs svg[opacity] { opacity: 1; }
    .dfvi { flex: 0 0 auto; width: 40px; display: flex; align-items: center; justify-content: center; margin-right: 10px; } .dfvi svg { width: 32px; height: 32px; }
    .dftabs { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 12px; }
    .dftabs button { border: 1px solid var(--line, #444); background: var(--card2, #222); color: var(--muted); border-radius: 12px; padding: 11px 4px; font: inherit; font-size: 15px; cursor: pointer; }
    .dftabs button.on { background: #c62828; border-color: #c62828; color: #fff; font-weight: 700; }
    .dftabs.sm button { padding: 8px 4px; font-size: 14px; } .dftabs.sm button.on { background: var(--text, #f2f2f2); border-color: var(--text, #f2f2f2); color: var(--bg, #111); }
    .dfmot { display: flex; flex-wrap: wrap; gap: 7px; margin: 8px 0 12px; } .dfmot button { border: 1px solid var(--line, #444); background: var(--card2, #222); color: var(--text); border-radius: 18px; min-height: 36px; padding: 0 13px; font: inherit; font-size: 14px; cursor: pointer; } .dfmot button.on { background: #c62828; border-color: #c62828; color: #fff; font-weight: 700; }
    .dftabs.dfdur { margin-top: 6px; } .dfdur button { flex-direction: column; gap: 1px !important; } .dfdur small { font-size: 11.5px; font-weight: 400; opacity: .85; } .dftabs.dfdur button.on[data-d=jour] { background: #ffb84d; border-color: #ffb84d; color: #241500; }
    .dfeph { display: inline-block; margin-top: 3px; padding: 1px 8px; border-radius: 7px; background: #4a3208; color: #ffcf80; font-size: 12px; font-weight: 700; } .btn.small.dfok { background: #23853f; border-color: #23853f; color: #fff; }
    .dfend summary { font-weight: 600; cursor: pointer; padding: 4px 0; }
    .dfrow { display: flex; gap: 8px; } .dfrow .f:first-child { flex: 0 0 96px; }
    .dfwarn { margin: 8px 0 4px; padding: 10px 12px; border-radius: 10px; border: 1px solid #c62828; background: rgba(198,40,40,.16); font-size: 14px; line-height: 1.35; }
    .dfq { width: 100%; box-sizing: border-box; margin-bottom: 6px; }
    .dfth { position: relative; } .dfia { position: absolute; left: 2px; bottom: 2px; z-index: 1; padding: 0 4px; border-radius: 5px; background: #8a4fff; color: #fff; font: 700 10px/1.4 system-ui; font-style: normal; }   /* v2.6.1 : photo retravaillée par IA (depuis CIF) */
    .dfphrow { display: flex; gap: 12px; align-items: center; margin: 10px 0 4px; } .dfphrow .btn { margin: 0 6px 4px 0; }
    .dfph, .dfth { flex: 0 0 auto; width: 64px; height: 80px; border-radius: 8px; background: #000; overflow: hidden; display: flex; align-items: center; justify-content: center; font-size: 26px; }
    .dfth { width: 44px; height: 55px; font-size: 20px; margin-right: 10px; } .dfph img, .dfth img { width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity .2s; } .dfph img.ok, .dfth img.ok { opacity: 1; }
    .list li .dfx { flex: 1; }
    .list li.dfed { outline: 2px solid var(--accent, #4a8fe7); outline-offset: 2px; border-radius: 6px; }`);

  document.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('dfend')) ui2.old = e.target.open; }, true);
  // minuit : les éphémères s'éteignent même si la page est restée ouverte (sans effacer une saisie en cours)
  let day = E.todayISO(); setInterval(() => { if (E.todayISO() === day) return; day = E.todayISO(); if (ui.page === 'diffusions' && !($('#dfNom') || $('#dfPl') || {}).value) render(); }, 30e3);
  // ---------- branchement sur l'appli ----------
  PAGE_TITLES.diffusions = 'Diffusions de recherche';
  PAGES.diffusions = view;
  ICON.search = '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>';
  Object.assign(ACTIONS, actions);
  HOOKS.drawerAll.push(go => (ui.me || isGrade()) ? go('diffusions', 'search', 'Diffusions de recherche', (aP().length + aV().length) || '') : '');
  // lien direct depuis CIF 2.0 : …/SERVICE2.0/#diffusions
  if (location.hash === '#diffusions') { ui.page = 'diffusions'; history.replaceState(null, '', location.pathname + location.search); }

  return { view, actions, dupP, dupV };
})();
