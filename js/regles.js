/* SERVICE 2.0 — Réglages → « Règles du planning » : toutes les règles mises en place, en clair.
   Bloc en lecture seule, inséré dans la page Réglages juste avant « Priorité des vacations ». */
'use strict';
function rulesFold(s) {
  const v = (x, d) => (x != null ? x : d), drop = E.droppable(state).join(', ');
  const xps = (state.extraVacs || []).filter(x => x.ps).map(x => `${x.id} (${x.start}–${x.end}, ${x.shift === 'M' ? 'matin' : 'après-midi'})`);
  const R = [
    ['Créneaux et rotation', [
      'Groupes A et B alternent chaque semaine : matin (05h00–13h00) et après-midi (13h00–20h00), selon le lundi de référence du cycle.',
      'Chaque jour : 1 DISPO et 1 DISPO2 le matin, 1 DISPO et 1 DISPO2 l\'après-midi ; tous les autres non employés sont en repos. La DISPO2 est demandée à chaque génération (avec ou sans) ; un service réel importé n\'en a pas.',
      'La DISPO2 n\'est pas essentielle : le repos minimum passe avant elle. S\'il manque du monde pour donner à chacun ses jours de repos, c\'est la DISPO2 qui saute en premier (puis la DISPO), avant toute vacation.',
      'Service d\'ordre prévu au planning (ex. SOMAT) : compté comme un jour de travail ; ceux qui y vont le font à la place d\'une vacation, pas sur un repos. Gradés demandés pris après CPM / CPAM et PS, agents parmi les moins prioritaires du jour.',
      'Créneau trop court (maladies…) : les postes vides puis les DISPO sont tenus par ceux qui ont plus que leur repos minimum, au besoin de l\'autre créneau, sans petit saut.',
      'Les DISPO tournent entre tous les agents, anciens compris : celui qui en a eu le moins sur les 5 dernières semaines la prend.',
      `Toutes les vacations permanentes sont pourvues ; quand l'effectif ne suffit pas, ${esc(drop)} sont retirées en premier.`,
      'Créneau imposé, vacation imposée, horaire fixe (hors rotation) et repos fixes sont posés avant le tirage. Chef de section : semaine type (ex. repos lundi et samedi, Responsable SPG 09h–16h30 mardi, jeudi, vendredi, CS 13h–20h le mercredi, CPM le dimanche) ; le jour où il tient le CPM, un gradé tient l\'ACPM.',
    ]],
    ['Repos', [
      `Au moins ${v(s.restDays, 2)} repos par semaine ; 3 le plus souvent, chacun reçoit la même part.`,
      'Personne à 4 repos tant qu\'un autre n\'en a que 2, même d\'un groupe à l\'autre (celui qui a 4 repos vient tenir une vacation dans l\'autre créneau). Mêmes règles entre gradés.',
      'Quand il reste des repos en plus, ce sont les plus anciens qui en prennent 4 ; quand il en manque, ce sont les moins anciens qui passent à 2.',
      `Repos minimum de ${v(s.minRestH, 9)} h entre deux vacations : pas de « petit saut » (21h45 → 05h00). Respecté à la génération, par « Compléter », les urgences et les échanges.`,
      'Week-ends tournants : ceux qui ont le moins eu de week-ends de repos sur les 8 semaines précédentes passent en priorité.',
    ]],
    ['Patrouilles (PS)', [
      `PS1 à PS4 (PS11 à PS14 l'après-midi)${xps.length ? ', et ' + esc(xps.join(', ')) : ''} : équipages de 2. Jamais deux gradés, jamais deux filles, jamais deux juniors dans un même PS ; toujours un titulaire.`,
      `Au moins ${v(s.minFemPS, 1)} fille dans les 4 PS du matin et dans ceux de l'après-midi${+v(s.femPSEvery, 1) > 1 ? ', un jour sur deux' : ', chaque jour'}, dès qu'une fille travaille.`,
      ...(s.femCover !== false ? ['Règle absolue : une femme de service à chaque heure, de la première prise de service à la dernière fin (en général 05h00 → 21h45), pour pouvoir palper une femme auteur d\'infraction. Si une heure n\'est pas couverte, une fille échange sa vacation ou une fille au repos (au-delà de son repos minimum) est rappelée ; s\'il n\'y a vraiment personne, le jour et le créneau sans femme sont signalés en rose dans le tableau et sur la feuille de service.'] : []),
      'Rotation : les plus anciens passent d\'abord, mais chaque PS déjà fait dans la semaine (et la moitié de ceux de la semaine passée) fait passer un collègue moins ancien devant.',
      `Juniors : 1 PS toutes les 2 semaines en principe, ${v(s.jrPsMax, 3)} au maximum sur 2 semaines.`,
      'Agents de confiance : légère priorité en PS (liste réglable, vide = aucun effet).',
      'PS ajoutés (ex. PS15) : peuvent être tenus par les deux groupes (souvent un du matin et un de l\'après-midi dans le service réel) ; « Compléter » et le rappel d\'un agent en repos proposent les deux groupes.',
    ]],
    ['Gradés', [
      'CPM / CPAM jamais vacants : un gradé habilité CP d\'abord (chef de groupe en priorité), sinon un autre gradé en dépannage.',
      'Gradés en PS1 et PS4 (PS11 et PS14) en priorité ; PS2 / PS3 seulement les jours où ils sont en plus des besoins.',
      'Un gradé peut tenir ACPM / ACPAM (comme dans le service réel).',
      `Environ ${v(s.gradeDays, 4)} jours travaillés par semaine, présents chaque jour week-end compris ; jamais en DISPO (un gradé non employé est au repos).`,
    ]],
    ['Autres vacations', [
      `ACPM / ACPAM : tout le monde y tourne, ${v(s.acpMax, 2)} au maximum par semaine et par agent.`,
      'SBM, MV et WURT : un titulaire dans chaque secteur (pas que des juniors, pas que des filles).',
      'SBM et MV : jamais deux jours d\'affilée (SBM puis SBM, MV puis MV, SBM puis MV, MV puis SBM) quand c\'est évitable, ni séparés d\'un seul jour (MV, repos, MV) ; le haut du classement en fait moins, et chacun en fait peu par semaine.',
      'Haut du classement : son SBM / MV est étalé sur les 4 semaines (chacun a sa semaine du cycle, 2 ou 3 au plus la même semaine), jamais deux la même semaine.',
      ...(s.heavyCap != null && s.heavyCap !== '' ? [`Les ${v(s.heavyTopN, 10)} premiers agents de chaque groupe : au plus ${s.heavyCap} SBM / MV sur 4 semaines glissantes (dépassé seulement quand l'effectif ne laisse pas le choix).`] : []),
      'WURT3, JE3 et SR3 : légère priorité aux titulaires.',
      'Vacations finissant à 21h45 (SR4, SR5, WURT4, WURT5, JE4, JE5) : le haut du classement en fait le moins possible ; elles sont réparties sur les moins anciens.',
      'CHPG (transfèrement) et missions express : agents en repos, jamais de gradé en CHPG.',
    ]],
    ['Congés, maladies, demandes', [
      `Congés : ${v(s.caPerYear, 27)} CA par an, décomptés ; l'appli colle si possible les week-ends et lundi-mardi autour (en RC ou en repos), seulement si l'effectif le permet.`,
      'Maladie et AT : les jours passent en M / AT dans toutes les semaines concernées.',
      'Demandes (RC, échange) : un jour par demande, validées par un gradé du groupe ; une fois validées, elles sont verrouillées et survivent aux régénérations.',
      'Échange ou bourse : bloqué si un petit saut ou une règle des PS serait enfreinte. En bourse, chacun dit ce qu\'il veut en retour (matin, après-midi, repos ou peu importe) : seuls ceux dont la position convient peuvent prendre le jour.',
      'Souhaits de repos : autant de jours que voulu, respectés si possible, jamais avant les règles, l\'effectif ou l\'équité des repos.',
    ]],
    ['Publication', [
      'Toute génération passe par un brouillon : rien n\'est visible des agents avant « Publier ».',
      'Deux gradés qui enregistrent en même temps : les modifications sont fusionnées ; sur la même ligne, la première enregistrée est gardée.',
      'Données chiffrées avec le code service ; chacun a son code personnel.',
      'Archives : les semaines de plus de 6 mois sortent du planning partagé (environ une fois par mois) et restent consultables dans « Archives » ; les compteurs CA / RC de l\'année en tiennent compte.',
    ]],
  ];
  const form = `<div class="rset"><div class="row">
      <label class="f">Fille dans les PS<select id="rgFemPS"><option value="1" ${+v(s.femPSEvery, 1) === 1 ? 'selected' : ''}>Tous les jours</option><option value="2" ${+v(s.femPSEvery, 1) === 2 ? 'selected' : ''}>Un jour sur deux</option></select></label>
      <label class="f">SBM / MV max sur 4 semaines<input type="number" id="rgCap" min="0" max="8" value="${s.heavyCap != null ? s.heavyCap : ''}" placeholder="aucun"></label>
      <label class="f">… pour les N premiers agents<input type="number" id="rgTop" min="0" max="60" value="${v(s.heavyTopN, 10)}"></label></div>
    <label class="chk"><input type="checkbox" id="rgCover" ${s.femCover !== false ? 'checked' : ''}> Une femme de service à chaque heure (05h00 → 21h45)</label>
    <div class="actions"><button class="btn primary" data-act="saverules">Enregistrer</button></div>
    <p class="hint">Régénère les semaines à venir après une modification.</p></div>`;
  return fold('regles', 'Règles du planning', `<p class="hint">Les règles appliquées par la génération et les contrôles. Les chiffres viennent des réglages ci-dessus (« Cycle et règles ») et de ceux-ci, et changent avec eux.</p>` + form +
    R.map(([t, l]) => `<h3 class="sub">${t}</h3><ul class="rules">${l.map(x => `<li>${x}</li>`).join('')}</ul>`).join(''));
}
addCss(`ul.rules { margin: 4px 0 10px; padding-left: 18px; } ul.rules li { margin: 4px 0; line-height: 1.4; font-size: 14px; }`);

{ const base = PAGES.reglages;
  PAGES.reglages = (...a) => { const h = base(...a), f = rulesFold(state.settings), at = h.indexOf('<details class="card fold" data-fold="prio"');
    return at < 0 ? h + f : h.slice(0, at) + f + h.slice(at); }; }
Object.assign(ACTIONS, {
  saverules() {
    const s = state.settings, cap = $('#rgCap').value;
    s.femPSEvery = Math.max(1, Math.min(2, +$('#rgFemPS').value || 1));
    s.heavyCap = cap === '' ? null : Math.max(0, Math.min(8, Math.round(+cap)));
    s.heavyTopN = Math.max(0, Math.min(60, Math.round(+$('#rgTop').value || 0)));
    s.femCover = $('#rgCover').checked;
    E.log(state, by(), 'Réglages', `Fille en PS ${s.femPSEvery === 2 ? 'un jour sur deux' : 'tous les jours'}, SBM/MV max ${s.heavyCap == null ? 'aucun' : s.heavyCap} sur 4 sem. pour les ${s.heavyTopN} premiers, femme à chaque heure ${s.femCover ? 'oui' : 'non'}`);
    commit('Règles du planning'); render(); toast('Règles enregistrées — régénère les semaines à venir');
  },
});
addCss(`.rset { border: 1px solid var(--border); border-radius: 10px; padding: 8px 10px; margin: 6px 0 10px; }`);
