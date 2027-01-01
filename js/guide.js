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
        { icon: 'menu', t: 'Menu ☰', d: 'Feuille de service, bourse aux échanges, souhaits de repos, ton code et Face ID. Diffusions et PV de campagne sont dans **CIF 2.0**.' },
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
        { icon: 'cal', t: 'Ce qui sonne', d: 'Réponse à ta demande, échange proposé, jour en bourse pris, **service modifié** ou nouveau planning.' },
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
        { icon: 'bell', t: 'Cloche', d: 'Tout ce qui est nouveau pour toi : réponses, échanges, service publié.' },
        { icon: 'help', t: 'Un bug ?', d: 'Le petit bouton **jaune à l\'insecte**, en haut de l\'écran : décris le problème et partage-le sur WhatsApp. Aucune donnée du service n\'y figure.' },
        { icon: 'help', t: 'Une question ?', d: 'L\'administrateur (A29). Et le **mode d\'emploi** en haut du menu ☰ : chaque fonction, étape par étape.' },
      ] },
  ],
});

/* v3.0.0 — Mode d'emploi (aide.js) : une question = des étapes courtes, avec les mots exacts de l'écran.
   Toute nouvelle fonction doit avoir sa question ici. */
{
  const page = p => () => { ui.page = p; render(); }, vue = v => () => { ui.page = null; ui.view = v; render(); };
  const moi = () => !!ui.me, hid = id => { const e = document.getElementById(id); return !e || e.classList.contains('hidden'); };
  Aide.setup({
    tour: () => Onboard.show(), ready: () => hid('lock') && hid('pin'),
    groups: [
      { g: 'Mon planning', items: [
        { t: 'Voir mes prochains services', k: 'planning semaine horaire vacation', s: ['Onglet **Mon planning** : ton prochain service est en haut, ta semaine en dessous.', 'Les flèches font défiler les semaines, un jour touché donne son détail.'], go: vue('moi') },
        { t: 'Voir qui travaille, et où', k: 'operationnel equipe collegue dispo jour', s: ['Onglet **Opérationnel**.', 'En vue **Jour**, glisse le doigt pour changer de jour. En vue **Semaine**, tout le groupe s\'affiche.', 'Ton indicatif est en or.'], go: vue('ops') },
        { t: 'Mettre mon planning dans mon agenda', k: 'calendrier google iphone ics exporter', show: moi, s: ['Onglet **Mon planning**, tout en bas : **Exporter vers mon agenda**.', 'Choisis si tu veux les repos et les congés, puis **Exporter mon planning (.ics)**.', 'Sur iPhone, ouvre le fichier : il s\'ajoute au Calendrier.'], n: 'C\'est une copie du jour : si ton service change, exporte-le à nouveau.', go: vue('moi') },
        { t: 'Imprimer la feuille de service', k: 'pdf feuille papier', s: ['Menu ☰ › **Feuille de service**.', 'Choisis le jour, puis **Imprimer / PDF**.'], go: page('feuille') },
      ] },
      { g: 'Mes demandes', show: moi, items: [
        { t: 'Poser un RC ou demander un échange', k: 'repos compensateur absence changer', s: ['Onglet **Mon planning** › **RC ou échange**.', 'Choisis le type et les dates, et le collègue si c\'est un échange.', 'Touche **Envoyer aux gradés**. La réponse arrive dans la cloche.'], n: 'Plus rapide pour un échange : touche ta case dans Opérationnel, puis « ⇄ Proposer un échange ».', go: page('newreq') },
        { t: 'Proposer ou prendre un jour à la bourse', k: 'echange bourse donner', s: ['Onglet **Mon planning** › **Bourse**.', 'Pour donner un jour : **Mettre en bourse**.', 'Pour en prendre un : **Je prends**. Les gradés valident.'], n: 'L\'appli indique les jours qui te correspondent.', go: page('bourse') },
        { t: 'Indiquer mes souhaits de repos', k: 'souhait repos preference', s: ['Onglet **Mon planning** › **Souhaits de repos**.', 'Touche les jours voulus sur le calendrier, puis enregistre.', 'L\'appli en tient compte quand la semaine est préparée, si c\'est possible.'], go: page('souhaits') },
        { t: 'Suivre une demande', k: 'reponse refusee acceptee attente cloche', s: ['Touche la **cloche** en haut.', 'Tes réponses, échanges et changements de service y sont.'], go: page('notifs') },
      ] },
      { g: 'Recherches et campagnes', items: [
        { t: 'Consulter les diffusions de recherche', k: 'recherche personne vehicule', show: () => isGrade(), s: ['Menu ☰ › **Diffusions de recherche**.', 'Les plus récentes sont en haut.', 'La coche verte met fin à une recherche, pour tout le monde.'], go: page('diffusions') },
        { t: 'Déclarer mes PV de campagne, voir les diffusions', k: 'campagne verbalisation recherche personne vehicule cif', show: () => !isGrade(), s: ['Ouvre **CIF 2.0**.', 'Menu ☰ › **Campagnes** ou **Diffusions de recherche**.'], n: 'CIF 2.0 doit être relié à SERVICE 2.0 : menu ☰ › Réglages › SERVICE 2.0.' },
      ] },
      { g: 'Gradés', show: () => isGrade(), items: [
        { t: 'Traiter les demandes des agents', k: 'valider refuser rc', s: ['Onglet **Gestion** › **À traiter** › **Demandes des agents**.', '**Valider** ou **Refuser** : l\'agent est prévenu.'], go: vue('gest') },
        { t: 'Préparer et publier une semaine', k: 'generer brouillon planning trous', s: ['Onglet **Gestion** › **Planning** : touche la semaine, puis **Générer la semaine**.', 'Relis le brouillon : postes non pourvus et anomalies sont signalés.', '**Publier** : les agents sont prévenus. Avant ça, personne ne voit le brouillon.'], go: vue('gest') },
        { t: 'Noter une maladie, un congé ou une urgence', k: 'absence ca chpg', s: ['Onglet **Gestion** › **Absences et services**.', 'Choisis la personne et les dates, puis enregistre.', 'Les postes à pourvoir apparaissent en alerte.'], go: vue('gest') },
        { t: 'Échanger deux agents', k: 'permuter deplacer', s: ['Onglet **Opérationnel**, touche la case d\'un agent, puis **⇄ Échanger**.', 'Touche l\'autre agent, le même jour.', 'L\'appli prévient si une règle n\'est pas respectée. Un bouton **Annuler** reste 10 secondes.'], go: vue('ops') },
        { t: 'Lancer une campagne', k: 'campagne creer bilan excel', s: ['Onglet **Gestion** › **Campagnes**, puis crée la campagne avec ses dates et ses infractions.', 'Les agents concernés sont prévenus et déclarent leurs PV.', 'Valide les déclarations, puis exporte le bilan.'], go: page('campagnes') },
        { t: 'Donner l\'accès à un collègue', k: 'qr code installer nouveau telephone', s: ['Donne-lui le **code maître** de vive voix, jamais par message.', 'Menu ☰ › **QR code d\'accès**, le bouton rouge tout en bas.', 'Il le scanne sur son téléphone. Le code se ferme au bout d\'une minute.'] },
      ] },
      { g: 'Mon téléphone', items: [
        { t: 'Recevoir les notifications', k: 'sonner alerte prevenir', s: ['Menu ☰ › **Mon compte** › **Notifications sur ce téléphone**, puis accepte.', 'Sur iPhone, l\'appli doit être sur l\'écran d\'accueil.'] },
        { t: 'Changer mon code ou activer Face ID', k: 'mot de passe oublie', s: ['Menu ☰ › **Mon code et Face ID**.'], n: 'Code oublié : un gradé peut le réinitialiser depuis l\'effectif.' },
        { t: 'Mettre à jour l\'appli', k: 'version nouveautes', s: ['Touche le **bandeau** en haut dès qu\'il apparaît.', 'Ce qui a changé est dans menu ☰ › **Application** › **Nouveautés**.'] },
        { t: 'Signaler un problème', k: 'bug erreur marche pas insecte', s: ['Touche le bouton **jaune à l\'insecte**, en haut.', 'Décris ce qui s\'est passé et partage-le à l\'administrateur (A29).'], n: 'Aucune donnée du service ne part avec.' },
      ] },
    ],
  });
}
/* Astuces : une phrase, la première fois qu'on arrive quelque part (aide.js) */
{
  const on = (v, p) => () => p ? ui.page === p : !ui.page && ui.view === v;
  Aide.hints({
    key: 'planningOp.astuces', known: lsGet('planningOp.guide') === '1', ready: () => !['lock', 'pin', 'idpick'].some(x => { const e = document.getElementById(x); return e && !e.classList.contains('hidden'); }) && !document.querySelector('#modal:not(.hidden),#drawer:not(.hidden)'),
    list: [
      { id: 'moi', base: 1, when: on('moi'), t: 'Ton prochain service est en haut. Tes demandes de RC et d\'échange partent de cette page.' },
      { id: 'ops', when: () => on('ops')() && !!document.querySelector('#view [data-act="cell"]'), t: isGrade() ? 'Touche une case pour échanger deux agents du même jour.' : 'Touche ta case pour proposer un échange à un collègue.' },
      { id: 'gest', when: on('gest'), t: 'Ce qui attend une décision est en haut, dans « À traiter ».' },
      { id: 'brouillon', when: on('', 'brouillon'), t: 'Les agents ne voient pas ce brouillon tant que tu n\'as pas touché « Publier ».' },
      { id: 'bourse', when: on('', 'bourse'), t: 'Les jours qui te conviennent sont signalés. « Je prends » envoie la demande aux gradés.' },
      { id: 'souhaits', when: on('', 'souhaits'), t: 'Touche tous les jours voulus, puis « Enregistrer ». L\'appli essaie de les respecter, sans garantie.' },
      { id: 'feuille', when: on('', 'feuille'), t: 'Change de jour avec les flèches, puis « Imprimer / PDF ».' },
    ],
  });
}
ACTIONS.guide = () => { if (typeof closeMenu === 'function') closeMenu(); Aide.show(); };

/* À propos : menu ☰ › Application, et la mention en bas du menu */
ACTIONS.apropos = () => { if (typeof closeMenu === 'function') closeMenu(); Aide.about({ name: 'SERVICE 2.0', version: VERSION, logo: 'IMG_3730.png', copy: '© 2025-2027 Kevin F.', by: 'Conçue et développée par Kevin F.', note: 'Projet personnel, non officiel, ni commandé ni validé par la Direction de la Sûreté Publique.',
  parts: [
    ['Mentions légales', '**Éditeur** : Kevin F., à titre personnel et non commercial.\n**Contact** : l\'administrateur de l\'application (A29).\n**Hébergeur** : GitHub Pages, GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.\n**Notifications** : Cloudflare, Inc. Seul l\'indicatif y passe, aucune fiche ni planning.'],
    ['Droits d\'auteur', 'Le code, les écrans et les textes de cette application sont protégés. Toute copie, modification, diffusion ou réutilisation, même partielle, demande l\'accord écrit de l\'auteur.'],
    ['Utilisation', 'L\'application est réservée aux personnes à qui l\'accès a été donné. C\'est une aide : chacun relit et vérifie avant d\'envoyer. Elle est fournie en l\'état, sans garantie.'],
    ['Données', 'Le planning et les données partagées sont chiffrés chez GitHub. Ils ne se lisent qu\'avec le code maître.\nNi publicité, ni mesure d\'audience, ni cookie.'],
    ['Éléments tiers', 'Les armoiries, insignes et documents officiels restent à leurs titulaires. QR codes : jsQR et qrcode-generator, sous leurs licences libres.'],
  ] }); };
