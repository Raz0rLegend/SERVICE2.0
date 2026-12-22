/* v2.3.7 — Guide de démarrage de SERVICE 2.0 (module commun onboard.js, même présentation que dans CIF 2.0) */
'use strict';
Onboard.setup({
  key: 'planningOp.guide', name: 'SERVICE 2.0', logo: 'IMG_3730.png',
  /* première ouverture = téléphone pas encore relié (ni code maître ni QR code d'accès) */
  isFirst: () => {
    const vis = id => { const e = document.getElementById(id); return e && !e.classList.contains('hidden'); };
    if (Crypt.code || Sync.token) return false;
    if (vis('lock')) return true;
    return null;
  },
  slides: [
    { icon: 'cal', title: 'Bienvenue dans SERVICE 2.0',
      lead: 'Le planning opérationnel du service, toujours à jour dans ta poche.',
      rows: [
        { icon: 'user', t: 'Mon planning', d: 'La page d\'accueil : ton **prochain service**, ta semaine, et **tes demandes** (RC, échange, bourse, souhaits de repos). Autre page d\'accueil possible : menu ☰ › Mon compte.' },
        { icon: 'cal', t: 'Opérationnel', d: 'Qui tient quelle vacation, **jour par jour** (glisse le doigt) ou la semaine entière, avec les **DISPO** du matin et de l\'après-midi. Ton indicatif est **en or**, la colonne du jour aussi.' },
        { icon: 'menu', t: 'Menu ☰', d: 'Feuille de service, diffusions de recherche, bourse aux échanges, campagnes, ton code et Face ID.' },
      ] },
    { icon: 'key', title: 'Trois clés pour entrer', numbered: true,
      lead: 'À saisir **une seule fois** sur ce téléphone.',
      rows: [
        { t: 'Code maître', d: 'Commun au service. Donné **de vive voix** par l\'administrateur.' },
        { t: 'QR code d\'accès', d: 'Un gradé l\'affiche (bouton rouge en bas de son menu) : tu le **scannes**. Il n\'est valable que **5 minutes**.' },
        { t: 'Code personnel', d: '6 chiffres minimum, **choisi par toi**, gardé sur ce téléphone. Face ID possible ensuite. Après 6 codes faux, l\'administrateur est prévenu ; au 10e, l\'accès est effacé de ce téléphone.' },
      ],
      note: 'Ton indicatif se choisit à la première connexion et reste celui de ce téléphone. Jamais de code ni de photo du QR par message.' },
    { icon: 'bell', title: 'Notifications',
      lead: 'Le téléphone sonne pour ce qui te concerne, **même appli fermée**.',
      rows: [
        { icon: 'bell', t: 'Les activer', d: 'Menu ☰ › Mon compte › **Notifications**, puis accepte. Une notification de test arrive tout de suite. Sur iPhone, l\'appli doit être **sur l\'écran d\'accueil**.' },
        { icon: 'cal', t: 'Ce qui sonne', d: 'Réponse à ta demande, échange proposé, jour en bourse pris, **service modifié** ou nouveau planning, nouvelle campagne, PV validés, nouvelle diffusion.' },
        { icon: 'shield', t: 'Rien de sensible', d: 'Le texte reste neutre : **aucun nom, aucune vacation, aucune plaque**. Le détail s\'affiche dans l\'appli.' },
      ] },
    { icon: 'shield', title: 'Pour les gradés',
      lead: 'Tout se traite dans l\'onglet **Gestion**.',
      rows: [
        { icon: 'bell', t: 'À traiter', d: 'Demandes des agents, postes non pourvus, femme de service, brouillon à publier.' },
        { icon: 'cal', t: 'Planning et absences', d: 'Générer ou compléter les semaines, maladie, congés, urgences, **campagnes** (archives comprises), **vacations de renfort**, **demandes verrouillées**.' },
        { icon: 'user', t: 'Effectif', d: '**Droits particuliers**, **agents de confiance**, **repos fixes**. Les Réglages (menu ☰ › Administration) ne servent plus qu\'aux cas rares.' },
        { icon: 'qr', t: 'Relier un collègue', d: 'Menu ☰ › **QR code d\'accès** (bouton rouge) : il se ferme seul au bout d\'une minute.' },
      ] },
    { icon: 'help', title: 'Les bons réflexes',
      rows: [
        { icon: 'refresh', t: 'Mise à jour', d: 'Bandeau en haut : une nouvelle version est prête, **touche-le**. Ensuite, « **Nouveautés** » montre ce qui a changé.' },
        { icon: 'lock', t: 'Cadenas', d: 'Verrouille l\'appli. Elle se verrouille aussi seule au bout d\'un moment.' },
        { icon: 'bell', t: 'Cloche', d: 'Tout ce qui est nouveau pour toi : réponses, échanges, campagnes, service publié.' },
        { icon: 'help', t: 'Un bug ?', d: 'Le petit bouton **jaune à l\'insecte**, en haut de l\'écran : décris le problème et partage-le sur WhatsApp. Aucune donnée du service n\'y figure.' },
        { icon: 'help', t: 'Une question ?', d: 'L\'administrateur (A29). Ce guide se revoit dans menu ☰ › Application.' },
      ] },
  ],
});
ACTIONS.guide = () => { if (typeof closeMenu === 'function') closeMenu(); Onboard.show(); };
