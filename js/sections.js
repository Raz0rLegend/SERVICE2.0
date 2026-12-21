'use strict';
/* SERVICE 2.0 — v2.8.7 : adresses des sections spécialisées (Mineurs, GLCO, DPA, DRI) et de l'état-major en copie.
   Réglages › Accès et sécurité, gradés seulement. Rangées dans state.cfg.sections, donc chiffrées avec le code maître comme
   le reste des données ; jamais écrites dans le code ni dans l'historique. CIF 2.0 s'en sert pour préparer le mail. */
(() => {
  const DEF = ['Mineurs', 'GLCO', 'DPA', 'DRI'];
  const TXT = '{bonjour},\n\nComme demandé ce jour par notre CSCO, vous trouverez ci-joint {fiche} {personne}.\n\nRespectueusement.';
  const MAIL = /^[^\s@<>,;"?&]+@[^\s@<>,;"?&]+\.[a-z]{2,}$/i;
  const cfg = () => (state.cfg && state.cfg.sections) || {};
  const parse = v => [...new Set(String(v || '').split(/[\s,;]+/).map(x => x.trim().toLowerCase()).filter(Boolean))];
  const area = (id, v, ph) => `<textarea id="${id}" rows="2" inputmode="email" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="${ph}" style="width:100%;box-sizing:border-box;min-height:0;height:64px">${esc((v || []).join('\n'))}</textarea>`;
  function body() {
    const c = cfg(), L = c.list || [];
    return `<p class="hint">Dans CIF 2.0, une fois le contrôle enregistré, l'agent choisit la section : le mail s'ouvre avec le destinataire, l'état-major en copie et le texte. Adresses gardées chiffrées avec les données du service. Plusieurs adresses possibles, une par ligne.</p>
      ${DEF.map((d, i) => `<label class="f">Nom du bouton ${i + 1}<input id="scN${i}" maxlength="20" value="${esc((L[i] && L[i].nom) || d)}" autocomplete="off"></label>
      <label class="f">Adresse du destinataire${area('scM' + i, L[i] && L[i].mail, 'adresse@…')}</label>`).join('')}
      <label class="f">Copie vers état-major (Cc), pour toutes les sections${area('scCc', c.cc, 'une adresse par ligne')}</label>
      <label class="f">Texte du mail<textarea id="scTxt" rows="7" maxlength="1200" style="width:100%;box-sizing:border-box">${esc(c.txt || TXT)}</textarea></label>
      <p class="hint">Remplacés tout seuls : <b>{bonjour}</b> (Bonjour ou Bonsoir selon l'heure), <b>{fiche}</b> (« la fiche d'interpellation détaillée », au pluriel s'il y en a plusieurs), <b>{personne}</b> (« du nommé… », « de la nommée… » ou « du disant se nommer… » et le nom de la fiche).</p>
      <div class="actions" style="justify-content:flex-start"><button class="btn primary" data-act="scsave">Enregistrer</button></div>`;
  }
  const base = PAGES.reglages;
  PAGES.reglages = (...a) => { const h = base(...a); if (!isAdmin()) return h;
    const n = (cfg().list || []).filter(x => x.mail && x.mail.length).length;
    return h + fold('sections', 'Envoi vers les sections spécialisées', body(), n ? `${n} sur ${DEF.length}` : 'à remplir'); };
  ACTIONS.scsave = () => {
    if (!isAdmin()) return;
    const bad = [], read = id => { const v = parse($(id).value); v.forEach(m => { if (!MAIL.test(m)) bad.push(m); }); return v.slice(0, 10); };
    const list = DEF.map((d, i) => ({ nom: $('#scN' + i).value.trim() || d, mail: read('#scM' + i) })), cc = read('#scCc');
    if (bad.length) return toast(`Adresse incorrecte : ${bad[0]}`);   // rien n'est enregistré : la saisie reste à l'écran
    const t = $('#scTxt').value.trim();
    if (t && !t.includes('{personne}')) return toast('Le texte doit contenir {personne}, remplacé par le nom de la fiche');
    state.cfg = Object.assign({}, state.cfg, { sections: { list, cc, txt: t && t !== TXT ? t : '' } });
    E.log(state, by(), 'Sections spécialisées', 'Adresses ou texte mis à jour');
    commit('Sections spécialisées : réglages'); render(); toast('Sections spécialisées enregistrées');
  };
})();
