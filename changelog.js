/* Changelog — chargé seulement à l'ouverture de « Application » (menu ☰). Seule la version est dans version.js. */
window.CHANGELOG = [
  {
    v: '3.0.0', date: '2027-01-01',
    items: ['Mode d\'emploi : en haut du menu ☰, chaque fonction expliquée en quelques étapes, avec une recherche et un bouton pour l\'ouvrir', 'Astuces : une phrase d\'explication la première fois que tu ouvres une page', 'À propos et mentions légales : menu ☰ › Application', 'Agents : les diffusions de recherche et les campagnes se trouvent maintenant dans CIF 2.0 seulement. Les gradés gardent tout', 'Mises à jour : SERVICE 2.0 n\'efface plus les fichiers hors ligne de CIF 2.0 sur le même appareil', 'Dates : un document édité ou un planning généré entre minuit et 2 h porte la date du jour, plus celle de la veille'],
  },
  {
    v: '2.9.2', date: '2026-12-24',
    items: ['Sécurité : un fichier de données non chiffré est refusé, les identifiants reçus sont neutralisés avant affichage'],
  },
  {
    v: '2.9.1', date: '2026-12-24',
    items: ['Sécurité : les modules QR sont hébergés avec l\'appli, plus aucun téléchargement depuis un site extérieur'],
  },
  {
    v: '2.9.0', date: '2026-12-23',
    items: [
      'Diffusions de recherche : coche verte « Cessation de recherche ». L\'alerte rouge disparaît pour tout le monde et la fiche passe dans « Recherches terminées »',
      'Au contrôle, CIF 2.0 rappelle « personne anciennement recherchée », avec le motif',
      'Motifs tout prêts : vol, agression, viol, fugue, foyer de l\'enfance…',
      '« Date de diffusion » distincte du jour de la saisie, et photo à recadrer juste après la prise',
      'Diffusion permanente ou éphémère : l\'éphémère s\'éteint toute seule à minuit',
    ],
  },
  {
    v: '2.8.9', date: '2026-12-22',
    items: [
      'Première installation : les 4 étapes (code maître, QR code, indicatif, code personnel) se cochent en haut de l\'écran, puis « Mon planning » rappelle ce qu\'il reste à activer',
      'Code maître collé : une fois accepté, l\'appli propose de l\'effacer du presse-papiers',
      '6 codes personnels faux de suite : l\'administrateur est prévenu, pour vérifier que tout va bien',
      '10 codes personnels faux de suite : l\'accès est effacé de ce téléphone. Les données partagées ne sont pas touchées ; pour revenir, code maître puis QR code',
      'Administrateur : notification avant la fin du jeton d\'accès (15, 7, 3, 1 jours avant et le jour même)',
    ],
  },
  {
    v: '2.8.8', date: '2026-12-22',
    items: [
      '« Mon planning » est maintenant le premier onglet, à gauche',
      'Menu : une icône différente pour chaque outil (feuille de service, équité, bourse aux échanges, souhaits de repos…)',
    ],
  },
  {
    v: '2.8.7', date: '2026-12-21',
    items: ['Réglages › Accès et sécurité : adresses des sections spécialisées (Mineurs, GLCO, DPA, DRI), état-major en copie et texte du mail, gardés chiffrés. CIF 2.0 s\'en sert pour préparer l\'envoi d\'une fiche',
      'Sécurité : l\'appli n\'exécute plus que ses propres fichiers et ne communique qu\'avec une liste fermée d\'adresses'],
  },
  {
    v: '2.8.6', date: '2026-12-21',
    items: [
      'Bouton jaune à l\'insecte (en haut de l\'écran) : signaler un bug en un geste, partagé sur WhatsApp avec la version et l\'écran, sans aucune donnée du service',
      'Écran masqué quand on quitte l\'appli : l\'aperçu des applis récentes ne montre plus le planning',
      'Hors réseau : un enregistrement fait sans réseau reste sur le téléphone et part tout seul au retour du réseau, même après avoir fermé l\'appli',
    ],
  },
  {
    v: '2.8.5', date: '2026-12-21',
    items: ['Gestion du personnel : adresse e-mail des gradés (gardée chiffrée). CIF 2.0 s\'en sert pour envoyer une fiche au chef de poste et à son adjoint du jour'],
  },
  {
    v: '2.8.4', date: '2026-12-21',
    items: ['Répertoire des infractions : le stationnement interdit (CR31) ne mentionne plus « ou arrêt », l\'article ne visant que le stationnement. Le stationnement gênant (CR32) et dangereux (CR32-1) gardent l\'arrêt. Correction valable dans SERVICE 2.0 et CIF 2.0'],
  },
  {
    v: '2.8.3', date: '2026-12-19',
    items: [
      'Notifications : le titre donne le sujet (Demandes, Échanges, Planning, Campagnes…) au lieu de répéter « SERVICE 2.0 »',
      'Onglet Gestion enrichi : vacations de renfort (ex-« vacations ajoutées »), demandes verrouillées, droits particuliers, agents de confiance et repos fixes. Ils quittent le menu et les Réglages, réservés aux cas rares',
      'Page d\'accueil : les gradés peuvent aussi choisir l\'onglet Gestion',
      'Indicatif affiché : celui choisi à la première connexion reste celui du téléphone ; seul le développeur peut en afficher un autre',
      'Guide de démarrage complété (notifications, onglet Gestion des gradés, QR code, nouveautés) et lisible sur ordinateur : un écran à la fois, centré',
    ],
  },
  {
    v: '2.8.2', date: '2026-12-19',
    items: [
      'Activation d\'un téléphone gradé : un code créé quelques instants plus tôt sur un autre appareil n\'est plus refusé (« code incorrect ») ; l\'appli relit les données avant de refuser',
    ],
  },
  {
    v: '2.8.1', date: '2026-12-19',
    items: [
      'Campagnes : dossier « Archives » en bas de la page. Une campagne clôturée (ou terminée, sans déclaration à valider) y passe, de la plus récente à la plus ancienne, avec toutes ses données : totaux, qui a verbalisé et combien, déclarations validées, bilan Excel et .csv. Les agents y retrouvent leurs participations',
      'Planning opérationnel : les DISPO sont nommées (matin et après-midi), dans le tableau de la semaine comme en vue Jour, au lieu d\'un simple nombre',
      'Tous les gradés ont maintenant les outils d\'administration : accès gradés (ajouter un gradé, activer un téléphone), jeton GitHub, code maître, demandes de tous les groupes, réinitialisation. Seul le mode développeur reste réservé',
      'Mode développeur › Notifications : journal des derniers envois de ce téléphone (quoi, à qui, réponse du relais)',
      'Tableau de la semaine : l\'en-tête du jour (surligné en or) ne laisse plus voir les cases qui défilent dessous',
    ],
  },
  {
    v: '2.8.0', date: '2026-12-19',
    items: [
      'Page d\'accueil au choix (menu ☰ › Mon compte) : « Mon planning » par défaut, ou le planning opérationnel',
      'Notifications sur le téléphone pour tout ce qui allume la cloche : jour en bourse pris par un collègue, réponse à un échange (aussi pour le collègue), semaine republiée, nouvelle campagne, déclaration de campagne faite dans SERVICE 2.0',
    ],
  },
  {
    v: '2.7.1', date: '2026-12-19',
    items: [
      'Notifications : l\'agent est prévenu quand son service est modifié dans une semaine déjà publiée (jours à venir seulement)',
    ],
  },
  {
    v: '2.7.0', date: '2026-12-18',
    items: [
      'Notifications sur le téléphone, dès que l\'administrateur les a mises en service (menu ☰ › Mon compte) : réponse à une demande, échange proposé, nouvelle demande et déclaration de campagne à traiter pour les gradés, nouveau planning publié. Texte neutre, sans aucune donnée du service',
    ],
  },
  {
    v: '2.6.6', date: '2026-12-18',
    items: [
      'Diffusions de recherche : la plus récente en haut de la liste (personnes et véhicules)',
    ],
  },
  {
    v: '2.6.5', date: '2026-12-18',
    items: [
      'Diffusions de recherche : le signalement saisi dans CIF 2.0 (outil « Signalement ») s\'affiche sous le motif',
      'Après une mise à jour, un petit bandeau « Mise à jour installée » propose un bouton « Nouveautés » pour voir ce qui a changé (il se ferme seul au bout de 20 secondes)',
    ],
  },
  {
    v: '2.6.4', date: '2026-12-18',
    items: [
      'Gradés : le bouton rouge « QR code d\'accès » passe tout en bas du menu ☰ (même présentation que dans CIF 2.0)',
    ],
  },
  {
    v: '2.6.3', date: '2026-12-18',
    items: [
      'QR code d\'accès daté : valable 5 minutes après son affichage, puis refusé. Une photo ou une capture qui traîne ne sert plus à rien. Le code maître et l\'accès ne changent pas : les téléphones déjà reliés n\'ont rien à refaire',
      'La fenêtre du QR code d\'accès se ferme seule au bout d\'une minute (compte à rebours affiché)',
      'Les QR codes d\'accès des versions précédentes sont refusés : les gradés mettent à jour SERVICE 2.0 avant d\'enrôler un agent',
      'Ancienneté : année d\'entrée dans la police, facultative, saisie à la création d\'un indicatif (case « Entrée » à côté) ou en touchant un indicatif dans l\'effectif. L\'ancienneté s\'affiche sur la tuile (ex. « 12 ans ») ; l\'ordre de l\'effectif ne change pas',
      'Code développeur : 12 caractères minimum (lettres et chiffres, signes permis), clavier complet. L\'ancien code, trop court, doit être changé à l\'entrée du mode développeur. Seule son empreinte est gardée, dans les données chiffrées',
    ],
  },
  {
    v: '2.6.2', date: '2026-12-17',
    items: [
      '« Code service » renommé « code maître » partout (le code commun qui ouvre les données partagées), pour ne plus le confondre avec le code personnel',
      'Campagnes : les agents peuvent aussi déclarer leurs PV depuis CIF 2.0 (téléphone relié) ; les déclarations arrivent « en attente » comme d\'habitude, à valider dans Gestion',
    ],
  },
  {
    v: '2.6.1', date: '2026-12-17',
    items: [
      'Diffusions : badge « IA » sur une photo retravaillée par IA (défloutage, portrait reconstitué), cochée dans CIF : ressemblance indicative',
    ],
  },
  {
    v: '2.6.0', date: '2026-12-17',
    items: [
      'Échange express (gradés) : toucher une case → « ⇄ Échanger avec un collègue » → toucher l\'autre agent du même jour : les deux positions basculent aussitôt (matin ⇄ après-midi, 5 h ⇄ 7 h…). « Annuler » reste 10 secondes dans le bandeau bleu',
      'Appui long sur une case : passe directement en mode échange',
      'Contrôles gardés : gradé seul sur une PS, repos entre deux services, demande verrouillée → avertissement et « Échanger quand même »',
      'Une demande d\'échange des deux mêmes agents pour ce jour est validée du même coup',
      'Agents : toucher sa propre case → « ⇄ Proposer un échange » → toucher le collègue : la demande part aux gradés',
      'Diffusions : personne inconnue acceptée (intitulé / motif sans nom ni prénom, depuis CIF) ; plusieurs photos par fiche (« +2 » sur la vignette), toutes retirées avec la fiche',
    ],
  },
  {
    v: '2.5.0', date: '2026-12-16',
    items: [
      'Gradés : nouvel onglet « Gestion ». En haut, ce qui attend une décision (demandes des agents, postes non pourvus, femme de service, brouillon) ; puis l\'état des 5 prochaines semaines avec Générer, Compléter, Régénérer, Supprimer ; puis maladies, congés, urgences et campagnes',
      'Opérationnel (gradés) : une seule ligne d\'alerte, le tableau prend toute la place (les boutons de génération sont dans Gestion)',
      'Menu ☰ des gradés raccourci : QR code, outils, Administration repliée (réglages, code service, vacations ajoutées, demandes verrouillées, import), Mon compte',
      'Réglages rangés sous 4 thèmes (effectif, règles du planning, accès et sécurité, données), avec une ligne d\'explication par rubrique',
    ],
  },
  {
    v: '2.4.0', date: '2026-12-16',
    items: [
      'Mon planning : « Mon prochain service » en tête (vacation, horaires, binôme, repos d\'ici là), la semaine sur une ligne (toucher un jour pour le détail, 4 semaines), « Mes demandes » (RC ou échange, bourse, souhaits) avec l\'état des demandes en cours, compteurs CA / RC compacts',
      'Opérationnel : bascule Jour / Semaine. Vue Jour (par défaut sur le téléphone des agents) : une journée lisible, qu\'on fait défiler en glissant le doigt. Vue Semaine : ouverte sur la colonne du jour, surlignée',
      'Ton indicatif en or partout ; toucher un collègue affiche toute sa semaine',
      'En-tête allégé (le + rejoint « Mes demandes »), bandeau d\'état réduit à « ● à jour à … »',
    ],
  },
  {
    v: '2.3.7', date: '2026-12-16',
    items: [
      'Guide de démarrage : trois écrans à la première ouverture (ce que fait l\'appli, les 3 clés, les bons réflexes), même présentation que dans CIF 2.0. À revoir dans menu ☰ › Application › Guide de démarrage',
    ],
  },
  {
    v: '2.3.6', date: '2026-12-16',
    items: [
      'Mêmes repères que CIF 2.0 : titre sur une ligne dans l\'en-tête, connexion gradés rangée en tête du menu ☰',
      'Menu ☰ : rubrique « Mon compte » (binôme, code et Face ID), rubrique « Application » repliable comme dans CIF ; « Changelog » devient « Nouveautés »',
      'Écran du code : texte d\'aide des champs lisible (plus espacé lettre par lettre)',
    ],
  },
  {
    v: '2.3.5', date: '2026-12-16',
    items: [
      'Changement du code service : tous les fichiers chiffrés du dépôt sont rechiffrés (répertoire des infractions, photos des diffusions, stationnements abusifs et leurs photos), plus seulement le planning',
      'Code service › « Vérifier les fichiers » : repère les fichiers restés chiffrés avec un ancien code et les rechiffre avec le code actuel, une fois le ou les anciens codes saisis (ils ne sont pas gardés)',
    ],
  },
  {
    v: '2.3.4', date: '2026-12-16',
    items: [
      'Ouverture par Face ID : menu ☰ → Mon code → « Activer Face ID » (code actuel demandé une fois). L\'appli propose ensuite Face ID dès l\'écran du code ; le code reste utilisable en secours. Nécessite iOS 18',
      'Face ID est gardé sur ce téléphone seulement et se désactive automatiquement au changement ou au renouvellement du code (à réactiver ensuite)',
    ],
  },
  {
    v: '2.3.3', date: '2026-12-16',
    items: [
      'Code service sécurisé : l\'administrateur peut générer un code de 12 caractères vraiment aléatoire (majuscules, minuscules, chiffres et signes, sans caractères qui se confondent), affiché une seule fois par groupes de 4 pour être dicté ou recopié. Un nouveau code service fait désormais au moins 12 caractères',
      'Le code service se saisit avec le clavier complet (lettres et signes), à l\'écran d\'accès comme dans les réglages',
    ],
  },
  {
    v: '2.3.2', date: '2026-12-15',
    items: [
      'Bouton de mise à jour fiable : les fichiers de l\'appli sont appelés avec leur numéro de version, si bien qu\'une nouvelle version n\'est plus jamais servie périmée par le cache de GitHub (le toucher rechargeait l\'ancienne version, d\'où le « flash » sans effet). Le bandeau affiche « Mise à jour en cours… », puis un message confirme la version installée — ou prévient si GitHub est encore en train de la publier',
    ],
  },
  {
    v: '2.3.1', date: '2026-12-15',
    items: [
      'Bandeau de mise à jour rangé dans l\'en-tête, sous le titre, sur toute la largeur : il pousse le contenu vers le bas au lieu de flotter par-dessus, plus de risque de toucher les flèches de semaine ou le tableau en dessous. Couleurs de CIF 2.0 (bleu)',
    ],
  },
  {
    v: '2.3.0', date: '2026-12-15',
    items: [
      'Génération — SBM / MV du haut du classement étalés sur 4 semaines : chacun des 10 premiers agents a sa semaine du cycle, si bien que 2 ou 3 au plus en prennent un la même semaine (avant, beaucoup le recevaient la même semaine, souvent la première générée)',
      'Génération — jamais deux SBM / MV la même semaine pour le haut du classement, et plus de « SBM / MV, repos, SBM / MV » (évité pour tout le monde, exclu pour le haut du classement). Une passe finale échange tout SBM / MV en trop avec un collègue moins ancien du même créneau (secteurs, repos minimum et verrous respectés)',
      'Testé sur 52 semaines avec 7 agents et 2 gradés en congé par groupe chaque semaine : plafond du haut du classement dépassé dans 4 à 6 % des fenêtres de 4 semaines (contre 22 à 35 %), aucun poste non pourvu, aucune anomalie',
    ],
  },
  {
    v: '2.2.9', date: '2026-12-15',
    items: [
      'Diffusions de recherche : icônes dessinées de retour (personne, voiture, 2 roues) sur les onglets, les boutons et la liste des véhicules. Sans photo, plus de carré noir : rien ne s\'affiche',
    ],
  },
  {
    v: '2.2.8', date: '2026-12-15',
    items: [
      'Ordinateur sans caméra : à l\'écran « Accès aux données », « Sur ordinateur : lire une image du QR » lit une capture d\'écran (ou une photo) du QR code d\'accès. Le QR reste chiffré avec le code service : efface la capture après usage et ne l\'envoie jamais par messagerie',
    ],
  },
  {
    v: '2.2.7', date: '2026-12-15',
    items: [
      'Noms des fonctionnaires affichés « A1 - NOM » partout où l\'indicatif apparaît : tableau opérationnel, feuille de service (écran et impression), lignes par agent, binôme de Mon planning, choix d\'un agent pour pourvoir un poste et fenêtres d\'une case. Sans nom renseigné, l\'indicatif seul reste affiché',
    ],
  },
  {
    v: '2.2.6', date: '2026-12-15',
    items: [
      'Cadenas sur l\'effectif et le classement, et sur la priorité des vacations (Réglages) : une fois verrouillés, plus d\'ajout, de suppression, de glisser-déposer ni de modification de fiche, pour tous les gradés. La fiche d\'un fonctionnaire s\'ouvre en lecture seule ; son code personnel reste réinitialisable. Déverrouillage d\'un toucher, après confirmation, noté dans l\'historique',
    ],
  },
  {
    v: '2.2.5', date: '2026-12-15',
    items: [
      'Effectif : plus d\'exemple de nom pré-affiché dans le champ « Nom »',
    ],
  },
  {
    v: '2.2.4', date: '2026-12-15',
    items: [
      'Effectif : champ « Nom » dans la fiche d\'un fonctionnaire (touche son indicatif). Il s\'affiche « A1 - NOM » dans les tuiles de l\'effectif et dans la liste du choix de l\'indicatif. Il suit la personne si son indicatif change, et reste chiffré dans les données privées',
    ],
  },
  {
    v: '2.2.3', date: '2026-12-15',
    items: [
      'Sécurité — mode gradé : il ne s\'ouvre plus sur un téléphone neuf avec un simple code personnel (n\'importe qui pouvait choisir l\'indicatif d\'un gradé et y créer son code). Un nouveau téléphone s\'active une fois avec un code à 8 chiffres donné par un administrateur (Réglages → Accès gradés → « Activer un téléphone », valable 30 min, une seule fois). Les téléphones où le gradé avait déjà son code restent actifs',
      'A29 est administrateur, avec les mêmes accès que les gradés (génération, vérifications…), sans passer par le mode développeur. Ses modifications sont signées « Dev » dans l\'historique et les enregistrements',
      'Diffusions de recherche : les ajouts et retraits faits depuis CIF 2.0 arrivent directement dans la liste commune',
    ],
  },
  {
    v: '2.2.2', date: '2026-12-15',
    items: [
      'QR code d\'accès mis en évidence : gros bouton rouge en haut du menu ☰ des gradés, pour le faire scanner à un agent en un geste',
      'Mode développeur : le même QR code d\'accès s\'affiche aussi depuis l\'écran développeur',
    ],
  },
  {
    v: '2.2.1', date: '2026-12-15',
    items: [
      'Diffusions de recherche : à l\'import d\'un fichier de CIF 2.0, une personne déjà dans la liste mais sans photo reçoit la photo du fichier (réduite à 240 × 300 et chiffrée). Si une photo ne part pas (réseau), le message le dit : il suffit de réimporter le fichier',
      'Présentation plus sobre : les émojis sont retirés des écrans, boutons, messages et notifications. Les fiches sans photo affichent une silhouette discrète',
    ],
  },
  {
    v: '2.2.0', date: '2026-12-15',
    items: [
      'Sécurité — les données partagées (planning, diffusions et leurs photos, répertoire des infractions, archives) quittent le dépôt public : elles sont maintenant dans un dépôt GitHub privé, toujours chiffrées avec le code service. Sans jeton d\'accès, plus rien ne se télécharge, même chiffré',
      'Jeton d\'accès par QR code : un gradé l\'affiche (☰ → Réglages → Accès aux données → « Afficher le QR code d\'accès »), l\'agent le scanne devant lui, une seule fois, après avoir saisi le code service. Le QR est chiffré avec le code service : une photo du QR ne sert à rien sans ce code, et ne s\'ouvre pas avec un mauvais code (compté comme un essai faux)',
      'À la première ouverture après la mise à jour, chaque téléphone demande le QR code d\'accès. L\'ancien « jeton partagé » rangé dans les données est supprimé',
      'Si le jeton est changé (téléphone perdu, départ), l\'appli le détecte et redemande simplement de scanner le nouveau QR',
    ],
  },
  {
    v: '2.1.9', date: '2026-12-15',
    items: [
      'Sécurité — code personnel : 6 chiffres minimum, à changer tous les 2 mois, jamais deux fois le même d\'affilée. Il n\'est plus rangé dans les données partagées : il est vérifié sur l\'appareil seulement, avec une empreinte lente. À la première ouverture après la mise à jour, chacun saisit son code actuel puis en choisit un nouveau',
      'Mode gradé : il s\'ouvre avec le code personnel, depuis l\'indicatif du gradé (plus de code gradé partagé). Un gradé qui réinitialise un code oublié ne transmet aucun code : l\'appareil demande simplement d\'en choisir un nouveau',
      'Sécurité — code service : il n\'est plus gardé en clair sur l\'appareil (seulement une clé non exportable), et les données partagées sont chiffrées avec une clé 4 fois plus lente à attaquer (600 000 itérations). La copie locale des données et le jeton GitHub sont eux aussi chiffrés. Un téléphone pas encore mis à jour affiche « code service incorrect » : il suffit d\'appuyer sur le bandeau de mise à jour',
      'Planning : quand de longues alertes s\'affichent au-dessus (femme de service, postes vides), le tableau n\'est plus écrasé en bas de l\'écran. Il prend toute la hauteur sous l\'en-tête, la page défile jusqu\'à lui puis on fait défiler le tableau',
      'Mode développeur : le code n\'est plus retrouvable dans le code de l\'appli ; il peut être changé (8 chiffres minimum) et sa nouvelle empreinte est rangée dans les données chiffrées',
    ],
  },
  {
    v: '2.1.8', date: '2026-12-15',
    items: [
      'Sécurité : protection contre les essais de code sur le code personnel, le code service, le mode gradé et le mode développeur. 4 erreurs permises, puis blocage 1 min à la 5e, 5 min à la 6e, 15 min, 1 h et 3 h ensuite. Fermer l\'appli ne remet pas le compteur à zéro ; le bon code le remet à zéro',
    ],
  },
  {
    v: '2.1.7', date: '2026-12-15',
    items: [
      'Notifications : une notification déjà vue (réponse de campagne, bourse aux échanges) peut s\'effacer avec son ✕, ou toutes d\'un coup avec « Effacer les notifications déjà vues ». L\'effacement est propre à ton téléphone',
      'En bas de la page, un lien discret « Archives des notifications » regroupe les réponses à tes demandes, tes campagnes et la bourse, effacées comprises, sur les 60 derniers jours (les plus anciennes ne sont pas gardées)',
    ],
  },
  {
    v: '2.1.6', date: '2026-12-15',
    items: [
      'iPhone : l\'en-tête est maintenant fixe, comme dans CIF 2.0. Il ne bouge plus quand on fait défiler ou qu\'on tire la page, et iOS ne pose plus son flou sur le logo et le titre',
    ],
  },
  {
    v: '2.1.5', date: '2026-12-15',
    items: [
      'iPhone : en plus de la 2.1.4, une bande pleine de la couleur de l\'en-tête occupe le tout haut de l\'écran (même méthode que CIF 2.0). iOS en prend la teinte au lieu de poser son flou sur le logo et le titre',
    ],
  },
  {
    v: '2.1.4', date: '2026-12-15',
    items: [
      'iPhone (iOS 27) : fin du dégradé flou en haut de l\'écran. Comme CIF 2.0, l\'appli démarre maintenant sous la barre de l\'heure et de la batterie au lieu de passer dessous. Si le flou est encore là après la mise à jour, ferme complètement l\'appli et rouvre-la',
    ],
  },
  {
    v: '2.1.3', date: '2026-12-15',
    items: [
      'iPhone : le haut de l\'appli n\'est plus flou. L\'en-tête et la barre d\'onglets sont opaques (plus d\'effet verre dépoli), et la zone de l\'heure et de la batterie reste couverte même quand on tire la page vers le bas',
    ],
  },
  {
    v: '2.1.2', date: '2026-12-15',
    items: [
      'Bandeau « Nouvelle version disponible » : de retour au premier plan sur téléphone (l\'en-tête passait par-dessus et prenait les appuis). Il est placé sous l\'en-tête, avec une zone d\'appui plus grande',
    ],
  },
  {
    v: '2.1.1', date: '2026-12-15',
    items: [
      'Diffusions de recherche : photo des personnes (sur la fiche). Recadrée et réduite à 240 × 300 (environ 10 à 20 Ko), chiffrée avec le code service dans son propre fichier, à part du planning : chaque téléphone ne la télécharge qu\'une fois',
      'CIF 2.0 (v3.1.1) reçoit les photos et les garde chiffrées sur le téléphone ; l\'import d\'un fichier de CIF reprend les photos, réduites',
      'Retirer une fiche ou sa photo supprime le fichier photo ; sa version chiffrée reste toutefois dans l\'historique du dépôt',
    ],
  },
  {
    v: '2.1.0', date: '2026-12-14',
    items: [
      'Nouveau : Diffusions de recherche (menu ☰), une liste commune à tous les utilisateurs. Personnes (nom, prénom, date de naissance, motif, date de la diffusion) et véhicules (voiture ou 2 roues, plaque, pays, description, motif)',
      'Tout le monde peut ajouter, modifier et retirer une diffusion (le retrait est confirmé). Chaque fiche indique qui l\'a saisie et quand',
      '« Diffusion déjà renseignée » : alerte en direct si le nom et le prénom (accents, majuscules et tirets ignorés), ou la plaque et le pays, figurent déjà dans la liste',
      'Rangée dans les données partagées chiffrées avec le code service ; les enregistrements sur GitHub ne portent aucun nom en clair. Aucune photo n\'est enregistrée ici',
      'CIF 2.0 (v3.1.0) reçoit la liste par sa liaison SERVICE 2.0 pour ses alertes rouges, sans rien envoyer. « Importer un fichier de CIF 2.0 » pour verser la liste d\'un téléphone (sans photo, doublons écartés)',
    ],
  },
  {
    v: '2.0.9', date: '2026-12-14',
    items: [
      'Campagnes : bouton « Envoyer par mail » à côté du bilan Excel. Sur le téléphone, la feuille de partage s\'ouvre avec le classeur déjà en pièce jointe, plus un objet et un message prêts : choisis Mail, Outlook ou Gmail, il ne reste que le destinataire. Sur un ordinateur sans partage, le classeur est téléchargé et un nouveau mail s\'ouvre, prêt à recevoir la pièce jointe',
    ],
  },
  {
    v: '2.0.8', date: '2026-12-14',
    items: [
      'Campagnes (gradés) : bouton « Bilan Excel », pendant ou après la campagne. Le classeur s\'ouvre sur un en-tête stylisé (intitulé, période, lieux, motifs de verbalisation, agents concernés, bilan validé, auteur) puis trois feuilles : Bilan par fonctionnaire, Détail (qui a verbalisé, quel jour, combien, par motif) et Par équipage avec les totaux',
      'Toutes les feuilles se trient et se filtrent par les flèches des en-têtes (date, fonctionnaire, motif…) ; les dates sont de vraies dates Excel. S\'ouvre dans Excel, Numbers, LibreOffice et Google Sheets ; l\'export .csv reste disponible',
    ],
  },
  {
    v: '2.0.7', date: '2026-12-13',
    items: [
      'Mon planning : quand tu es en PS, ton binôme s\'affiche en discret sous la vacation (« avec A12 », ★ pour un gradé)',
      'Menu ☰ → Application : « Mon planning : binôme en PS » pour l\'afficher ou le masquer ; réglage propre à chaque téléphone ou ordinateur, affiché par défaut',
    ],
  },
  {
    v: '2.0.6', date: '2026-12-12',
    items: [
      'Femme de service : une fille en DISPO (ou DISPO2) ne compte plus comme femme de service. La génération la fait passer au besoin sur une vacation pour couvrir chaque heure, et les alertes roses, la ligne « Femme de service » et la feuille de service en tiennent compte',
    ],
  },
  {
    v: '2.0.5', date: '2026-12-12',
    items: [
      'Femme de service : la ligne des effectifs du jour indique combien de filles sont de service (✓ 3 ♀︎) ; un toucher montre lesquelles, avec leur vacation et leurs horaires (une fille en DISPO compte, même si elle n\'apparaît pas dans une vacation du tableau)',
      'Tableau : le « F » des filles s\'affiche aussi sur les vacations à un agent (MV, SBM, SR, JE, WURT…), plus seulement dans les PS',
    ],
  },
  {
    v: '2.0.4', date: '2026-12-12',
    items: [
      'Règle absolue : une femme de service à chaque heure, de 05h00 à 21h45, pour pouvoir palper une femme auteur d\'infraction. La génération échange au besoin la vacation d\'une fille, ou rappelle une fille au repos (au-delà de son repos minimum)',
      'Jour sans femme sur un créneau : alerte rose en haut de la semaine (gradés), créneau affiché sous le jour, vacations concernées encadrées en rose, ligne « Femme de service » dans les effectifs du jour, et rappel sur la feuille de service',
      'Fille dans les PS : un jour sur deux (au lieu de chaque jour) ; réglable dans Réglages → Règles du planning',
      'SBM / MV : les 10 premiers agents de chaque groupe en font au plus 1 sur 4 semaines glissantes (dépassé seulement si l\'effectif ne laisse pas le choix) ; plafond et nombre d\'agents réglables',
    ],
  },
  {
    v: '2.0.3', date: '2026-12-12',
    items: [
      'Génération : SBM et MV ne se suivent plus d\'un jour à l\'autre (SBM puis SBM, MV puis MV, SBM puis MV, MV puis SBM, semaine précédente comprise) — une dernière passe corrige les cas recréés par les DISPO, l\'équilibrage des repos ou les rappels',
      'Génération : le haut du classement fait environ deux fois moins de SBM / MV (0,7 par semaine au lieu de 1,2 sur 8 semaines simulées) ; chacun en fait peu par semaine',
      'Réglages → Priorité des vacations : on glisse les vacations par leur poignée ⠿ (ou toute la ligne à la souris), comme les tuiles de l\'effectif ; matin et après-midi côte à côte sur grand écran',
    ],
  },
  {
    v: '2.0.2', date: '2026-12-11',
    items: [
      'Chef de section : la vacation HB s\'appelle maintenant « Responsable SPG », en 09h00 – 16h30 (au lieu de « Horaire de bureau » 09h00 – 17h00) ; « RSPG » dans le tableau, nom et horaires sur la feuille de service',
    ],
  },
  {
    v: '2.0.1', date: '2026-12-10',
    items: [
      'Campagnes : les infractions proposées viennent maintenant du répertoire commun avec CIF 2.0 — les quelque 430 infractions du memento EPSP (stationnement, EDP, conducteur-circulation, deux roues, aménagement, police générale, taxis-VLC, DPMA), avec prévu par, réprimé par, montant et commentaire. Champ vide : la liste des grands chapitres ; quelques lettres (trottoir, casque, prudence…) suffisent pour resserrer. Une correction ou un ajout dans le répertoire vaut pour les deux applis ; l\'ancienne liste interne de 33 stationnements est retirée',
      'Le répertoire est chiffré avec le code service, comme le planning, et reste disponible hors connexion',
    ],
  },
  {
    v: '2.0.0', date: '2026-12-10',
    items: [
      'Campagnes : en saisissant une infraction, l\'appli propose la liste de référence par famille — « Stationnement interdit » (12) et « Stationnement gênant » (21) — dès les premiers mots (ou un mot du libellé : trottoir, bus, taxi…) ; un toucher remplit « Libellé - Prévu par - Réprimé par - Montant » (ex. Stationnement gênant sur trottoir - CR32 - CR207 - 100€), avec le commentaire utile sous chaque infraction ; une infraction libre reste possible',
      'Campagnes : « Clôturer » marque vraiment la campagne « clôturée » (avant, clôturée le jour même, elle restait « en cours » jusqu\'au soir) ; plus aucune déclaration possible, bouton « Rouvrir » le jour même si besoin',
    ],
  },
  {
    v: '1.9.9', date: '2026-12-10',
    items: [
      'Campagnes : « Supprimer » ouvre d\'abord un choix — clôturer aujourd\'hui (archive et statistiques gardées) ou supprimer définitivement (avec une seconde confirmation) ; une campagne déjà terminée propose de la garder',
      'Campagnes : nouveau bouton « Récupérer une campagne supprimée… » en bas de page (gradés) ; il retrouve les campagnes effacées dans l\'historique des données partagées et les restaure avec leurs déclarations',
    ],
  },
  {
    v: '1.9.8', date: '2026-12-10',
    items: [
      'Équité sur grand écran : réglages en bandeau, tableau sur toute la largeur (plus de colonne étroite avec défilement sur le côté), explication sous chaque titre de colonne, lignes alternées et survol ; rien ne change sur téléphone',
    ],
  },
  {
    v: '1.9.7', date: '2026-12-07',
    items: [
      'Tableau : une case tenue par plus de 4 personnes (ex. SOMAT) est repliée en « ▸ 14 fonct. » pour ne plus élargir toute la colonne ; on la touche pour voir les indicatifs en grille de 2 colonnes',
    ],
  },
  {
    v: '1.9.6', date: '2026-12-07',
    items: [
      'Services d\'ordre prévus au planning (ex. SOMAT) : dans « Services d\'urgence », case « Prévu au planning ». La génération le compte comme un jour de travail normal : les fonctionnaires y vont à la place d\'une vacation, pas sur leurs repos. Gradés après CPM / CPAM et PS ; « Tous » est partagé entre le matin et l\'après-midi',
      'Import du service réel : l\'aperçu signale ce qui semble faux avant de publier (poste tenu par trop de monde, CPM / CPAM / JE1 vide, vacation de l\'autre créneau — prêt ou case mal lue —, 7 jours sans repos, repos trop court)',
    ],
  },
  {
    v: '1.9.5', date: '2026-12-06',
    items: [
      'Ligne JE1 : quand le JE1 est tenu en horaire week-end / férié / vacances (JE1WE, 07h45 – 15h15), « WE » s\'affiche à côté de l\'indicatif ; sur la feuille de service, l\'horaire est précisé entre parenthèses',
    ],
  },
  {
    v: '1.9.4', date: '2026-12-06',
    items: [
      'Hors rotation : semaine type jour par jour. A1 (chef de section) : repos lundi et samedi, HB (09h00 – 17h00) mardi, jeudi et vendredi, CS en 13h00 – 20h00 le mercredi, CPM le dimanche',
      'Génération : le jour où le chef de section tient le CPM, un gradé tient l\'ACPM',
      'Import du service réel : le fichier peut apporter la semaine type (enregistrée dans Réglages → Hors rotation) ; le chef de section la suit, prend le CPM un jour de HB où il est vide sur la feuille, et passe en HB si le CPM est déjà tenu',
    ],
  },
  {
    v: '1.9.3', date: '2026-12-06',
    items: [
      'DISPO2 au choix à chaque génération : « Régénérer » et « 4 semaines » demandent « Avec DISPO2 » ou « Sans DISPO2 » (une seule DISPO matin et après-midi) ; le brouillon rappelle le choix et permet de refaire le tirage dans l\'autre sens',
      'Service réel importé : une seule DISPO par créneau attendue, plus d\'alerte « Dispo » parce qu\'il n\'y a pas de DISPO2',
      'PS ajoutés (ex. PS15) : tenus par les deux groupes — « Compléter » et le rappel d\'un agent sur une case vide proposent le matin comme l\'après-midi',
      'Gradés : ils peuvent tenir ACPM / ACPAM sans que ce soit signalé comme une anomalie',
    ],
  },
  {
    v: '1.9.2', date: '2026-12-06',
    items: [
      'Service réel : le JE1WE tient le poste JE1 aussi dans le tableau et la feuille de service — une seule ligne JE1 (on y voit qui tient le JE1 ou le JE1WE), plus d\'alerte quand l\'un des deux est pris',
      'Import du service réel : le chef de section (A1, hors rotation, absent des feuilles) prend le CPM les jours où il est vide sur la feuille, et HB (horaire de bureau) les autres jours ; l\'aperçu indique ses jours de CPM',
      'Nouveau code HB (horaire de bureau), aux horaires fixes du chef de section (09h00 – 17h00 par défaut), couleur « Chef de section »',
    ],
  },
  {
    v: '1.9.1', date: '2026-12-06',
    items: [
      'Nouveau (gradés, menu ☰ → Gestion) : « Importer le service réel ». Un fichier .json (indicatifs et codes seulement, aucun nom) remplace les semaines générées par le service fait par le gradé de service, après un aperçu : indicatifs inconnus, codes nouveaux, groupe du matin différent du cycle de l\'appli',
      'Import : RC et RF deviennent des repos, les repos en vert foncé deviennent des repos verrouillés (demandés), CA/RC devient CA ; une semaine importée demande confirmation avant d\'être régénérée',
      'Nouvelles vacations : JE1WE (JE1 en 07h45 – 15h15 le week-end, les jours fériés et pendant les vacances scolaires, il tient le poste JE1) et PS5 (renfort 05h00 – 13h00, ex. 1er de l\'an)',
      'Services d\'ordre (codes SO…, ex. SOMAT) : comptés comme du travail, sans horaire, dans une ligne « Services d\'ordre » du tableau les jours où quelqu\'un en tient un ; JE1WE, PS5 et les services d\'ordre sont aussi proposés dans « Autres » quand on modifie une case',
    ],
  },
  {
    v: '1.9.0', date: '2026-12-06',
    items: [
      'DISPO et DISPO2 partagées entre tous les agents, anciens compris : celui qui en a eu le moins sur les 5 dernières semaines la prend, et le collègue qui restait libre reprend sa vacation (sur 12 semaines simulées : 2 à 8 DISPO par agent au lieu de 0 à 37)',
      'Vacations finissant à 21h45 (SR4, SR5, WURT4, WURT5, JE4, JE5) : le haut du classement en fait le moins possible (environ 1 sur 12 semaines pour le premier tiers au lieu de 2 à 3)',
      'Effectif court dans un créneau (beaucoup de maladies) : les postes encore vides et les DISPO manquantes sont maintenant tenus par quelqu\'un qui a plus que son repos minimum, au besoin de l\'autre créneau (repos minimum entre vacations respecté) ; avant, ils pouvaient rester vides alors que des collègues avaient 4 repos',
      'Règles du planning : précisé qu\'il y a chaque jour 1 DISPO et 1 DISPO2 le matin et l\'après-midi, et que la DISPO2 saute en premier quand il manque du monde pour donner à chacun ses jours de repos',
    ],
  },
  {
    v: '1.8.9', date: '2026-12-04',
    items: [
      'Vacation imposée : l\'agent garde quand même 2 jours de repos par semaine — ses repos fixes s\'il en a, sinon deux jours qui se suivent et qui tournent d\'une semaine à l\'autre (sam.-dim., lun.-mar., mer.-jeu., jeu.-ven.) ; un collègue tient la vacation ces jours-là',
    ],
  },
  {
    v: '1.8.8', date: '2026-12-04',
    items: [
      'Tableau et feuille de service : plus de rubrique « Vacations ajoutées » à part ; chaque vacation ajoutée se range dans l\'ordre de prise de service (ex. PS15 12h00 – 19h00 entre le 07h45 et le 13h00, juste au-dessus des PS de l\'après-midi) ; si elle a les mêmes horaires qu\'un bloc existant, elle va dedans, un PS juste après les autres PS',
    ],
  },
  {
    v: '1.8.7', date: '2026-12-04',
    items: [
      'Brouillon de génération sur grand écran : les cartes (résumé, répartition des repos, souhaits…) passent en bandeau en haut et le tableau prend toute la largeur avec les 7 jours visibles d\'un coup, sans défilement sur le côté ; rien ne change sur téléphone',
    ],
  },
  {
    v: '1.8.6', date: '2026-12-04',
    items: [
      '« Vacations ajoutées » passe dans le menu ☰ (Gestion), en tête : elle quitte les Réglages',
      'Une vacation ajoutée peut être un PS à 2 agents (ex. PS15, 12h–19h, l\'après-midi) : il suit toutes les règles des PS (jamais deux gradés, deux filles ou deux juniors, rotation, filles dans les PS) et se place après les PS du créneau dans la priorité',
      'Possible sans date de fin, avec un bouton « Arrêter » quand l\'état-major la désactive',
      'Dans le tableau, un PS ajouté a la couleur des PS ; la feuille de service lui donne 2 places ; l\'équité le compte dans les PS',
    ],
  },
  {
    v: '1.8.5', date: '2026-12-04',
    items: [
      'Le bandeau « Nouvelle version disponible » passe au premier plan, même par-dessus l\'écran du code : on peut toujours appuyer dessus',
      '« Mode dev » s\'appelle maintenant « Mode développeur » dans le menu et ses écrans',
    ],
  },
  {
    v: '1.8.4', date: '2026-12-04',
    items: [
      'Finitions graphiques : dans les PS, les deux équipiers s\'affichent en pastilles nettes de même largeur (fini la barre de gauche qui donnait « (A13 »), chiffres alignés dans le tableau et les compteurs',
    ],
  },
  {
    v: '1.8.3', date: '2026-12-03',
    items: [
      'Notifications : retrait de la carte « Nouveau dans SERVICE 2.0 » ; la cloche ne signale plus que la publication d\'un nouveau service (et les demandes)',
    ],
  },
  {
    v: '1.8.2', date: '2026-12-03',
    items: [
      'Choix de l\'indicatif à la première connexion : la liste suit maintenant l\'effectif à jour (Réglages → Effectif) et se met à jour toute seule à chaque synchronisation — nouveaux arrivants créés, juniors renommés A/B, indicatifs supprimés',
      'Si l\'indicatif choisi vient d\'être renommé ou supprimé, l\'appli le signale au lieu de l\'enregistrer'
    ]
  },
  {
    v: '1.8.1', date: '2026-12-03',
    items: [
      'Nouveau service publié : quand un gradé publie (ou republie) une semaine où tu figures, une notification arrive dans ta cloche, avec « Voir » vers Mon planning',
    ],
  },
  {
    v: '1.8.0', date: '2026-12-03',
    items: [
      'Annonces : quand une nouveauté sort, une notification arrive dans les notifications de tout le monde, avec un bouton « Voir » pour chaque nouveauté (affichée en haut des notifications pendant 14 jours)',
      'Première annonce : bourse aux échanges « contre un matin / après-midi / repos », souhaits de repos en calendrier, feuille de service imprimable, archives',
    ],
  },
  {
    v: '1.7.9', date: '2026-12-03',
    items: [
      'Archives des demandes et des échanges plus discrètes : un simple lien « ▸ Archives » en bas de page, déplié à la demande (notifications et bourse aux échanges)',
      'Bourse : « Mes propositions » ne montre plus que ce qui est en cours ; l\'historique (validés, retirés, passés) est replié dessous ; côté gradés, les échanges conclus aussi',
      'Équité (gradés) : nouvelle colonne « Éch. » = nombre d\'échanges validés par agent sur la période (demandes et bourse), triable et exportée dans le .csv',
    ],
  },
  {
    v: '1.7.8', date: '2026-12-03',
    items: [
      'Bourse aux échanges : en proposant un jour, on choisit ce qu\'on veut en retour (un matin, un après-midi, un repos ou peu importe) ; la vacation du jour est affichée automatiquement',
      'Si un collègue propose déjà ce jour-là un échange qui colle dans les deux sens, l\'appli le montre tout de suite avec un bouton « Échanger » : la demande part directement au gradé, sans passer par la bourse',
      'Dans les jours proposés, ceux qui te correspondent passent en premier (« ✓ ça te correspond ») ; les autres sont grisés avec la raison',
    ],
  },
  {
    v: '1.7.7', date: '2026-12-03',
    items: [
      'Archives : les semaines de plus de 6 mois sortent automatiquement du planning partagé (environ une fois par mois, depuis le téléphone d\'un gradé) pour qu\'il reste léger ; elles restent consultables en lecture seule dans le menu ☰ → Archives (par année et par semaine, « Seulement moi » possible). Les compteurs CA / RC de l\'année ne changent pas',
      'Une semaine archivée ouverte depuis le tableau propose « Voir dans les archives »',
    ],
  },
  {
    v: '1.7.6', date: '2026-12-03',
    items: [
      'Optimisation : la relecture automatique du planning (chaque minute) ne retélécharge plus rien quand le planning n\'a pas changé — moins de données et de batterie, et le quota GitHub partagé par tous les téléphones n\'est plus entamé',
      'Optimisation : le changelog n\'est chargé qu\'à l\'ouverture de « Application » ; la recherche de mise à jour (toutes les 5 min) ne lit plus qu\'un tout petit fichier',
    ],
  },
  {
    v: '1.7.5', date: '2026-12-03',
    items: [
      'Souhaits de repos : plus de limite de jours, on peut en cocher autant que nécessaire (toujours sans garantie)',
    ],
  },
  {
    v: '1.7.4', date: '2026-12-03',
    items: [
      'Réglages → nouveau bloc « Règles du planning » : toutes les règles mises en place (créneaux, repos, PS, gradés, autres vacations, congés et demandes, publication), avec les chiffres réglés en direct',
    ],
  },
  {
    v: '1.7.3', date: '2026-12-03',
    items: [
      'Souhaits de repos : calendrier du mois ; on touche plusieurs jours à la suite (2 par semaine au plus), puis « Enregistrer ». Les semaines déjà publiées sont verrouillées et montrent si le souhait a été tenu (✓) ou non (✗)',
    ],
  },
  {
    v: '1.7.2', date: '2026-12-02',
    items: [
      'Souhaits de repos (menu ☰) : chaque agent coche jusqu\'à 2 jours par semaine où il aimerait être au repos ; la génération essaie de les respecter, sans garantie (règles, effectif et équité des repos d\'abord) ; le brouillon indique combien sont tenus et lesquels ne le sont pas',
      'Week-ends tournants : la génération regarde les week-ends travaillés des 8 semaines précédentes et donne les week-ends de repos en priorité à ceux qui en ont eu le moins (écart entre agents divisé par deux environ)',
      'Feuille de service du jour (menu ☰) : une page propre par jour, matin et après-midi, qui tient quoi, dispo, urgences, absents ; bouton « Imprimer / PDF »',
      'Mode dev : « Simulation 12 semaines » génère 12 semaines sur une copie des vraies données (rien n\'est publié) et fait le bilan des règles (postes non pourvus, CPM / CPAM, petits sauts, filles en PS, repos 2 et 4, PS selon l\'ancienneté, week-ends, souhaits) ; « Copier le rapport » pour me l\'envoyer',
    ],
  },
  {
    v: '1.7.1', date: '2026-12-01',
    items: [
      'Repos : plus personne à 4 repos tant qu\'un agent n\'en a que 2, même d\'un groupe à l\'autre — quand un créneau est plus fourni que l\'autre, celui qui a 4 repos vient tenir une vacation dans l\'autre créneau un de ses jours de repos (repos minimum entre vacations et règles des PS respectés) ; même chose entre gradés',
      'Brouillon : la répartition des repos est affichée séparément pour les agents du matin, ceux de l\'après-midi et les gradés',
    ],
  },
  {
    v: '1.7.0', date: '2026-12-01',
    items: [
      'Brouillon avant publication : « Régénérer » et « 4 semaines » préparent d\'abord un brouillon (tableau, postes non pourvus, règles, et pour une régénération ce qui change pour chacun : PS, repos, week-ends) ; rien n\'est visible des agents avant « Publier » ; « Nouveau tirage » ou « Abandonner » possibles',
      'Nouvelle page « Équité » (gradés, menu ☰) : pour chaque agent sur 4 à 26 semaines, jours travaillés, PS, week-ends, repos, ACPM, SBM·MV, dispo et soirées ; écarts nets surlignés, tri par colonne, export .csv',
      'Nouvelle « Bourse aux échanges » (menu ☰) : un agent met un de ses jours en bourse, un collègue intéressé appuie sur « Je prends » et la demande d\'échange part au gradé ; règles vérifiées avant (petit saut, PS…) ; un refus remet le jour en bourse ; le proposant est prévenu par la cloche',
      'Repos minimum entre deux vacations réglable (Réglages → Cycle et règles, 9 h par défaut) : remplace la règle fixe 21h → 6h ; respecté à la génération, par « Compléter », les services d\'urgence et les échanges',
      'Deux gradés qui enregistrent en même temps : les modifications des deux sont fusionnées au lieu que la dernière écrase l\'autre ; si vous avez touché la même ligne, la version enregistrée en premier est gardée et c\'est signalé ; le bandeau indique qui a fait la dernière modification',
      'Code remis au propre : l\'interface est découpée par rubrique (cœur, affichage, gestion, accès, demandes, génération, équité, bourse, campagnes) au lieu d\'un gros fichier et de modules greffés par-dessus',
    ],
  },
  {
    v: '1.6.7', date: '2026-12-01',
    items: [
      'Génération : plus personne à 4 repos tant qu\'un collègue du même créneau n\'en a que 2 — une passe finale fait céder une vacation à celui qui a 4 repos au profit de celui qui n\'en a que 2 (verrous, repos fixes et règles des PS respectés ; les plus anciens gardent leur 4e repos en dernier)',
      'Seule exception : la seule fille disponible pour les PS du créneau, qu\'on ne retire pas',
      'Petit saut interdit (finir à 21h45 le dimanche et reprendre à 5h le lundi) : à la génération, celui qui a fini tard le dimanche est mis au repos le lundi ; « Compléter » et les services d\'urgence ne rappellent jamais quelqu\'un dans ce cas',
      'Échanges : une demande qui entraînerait un petit saut est bloquée dès l\'envoi, et ne peut pas être validée ; en modification manuelle, le gradé est averti',
    ],
  },
  {
    v: '1.6.6', date: '2026-12-01',
    items: [
      'Repos plus justes : dans une même semaine, plus de jeunes à 4 repos pendant que d\'autres sont à 2 — chacun reçoit la même part (3 repos le plus souvent) ; quand il reste des repos en plus, ce sont les plus anciens qui en prennent 4, et quand il en manque, ce sont les moins anciens qui passent à 2',
      'Les jours de travail ne dépassent plus la part de chacun tant que d\'autres n\'ont pas eu la leur',
    ],
  },
  {
    v: '1.6.5', date: '2026-12-01',
    items: [
      'CPM / CPAM ne restent plus vacantes : un gradé habilité CP est toujours pris en premier ; s\'il n\'y en a aucun de service ce jour-là, un autre gradé tient le poste en dépannage (le gradé en PS1 / PS4 n\'est pas obligatoire, ces PS passent alors à deux agents)',
    ],
  },
  {
    v: '1.6.4', date: '2026-12-01',
    items: [
      'Génération des PS revue : les plus anciens passent d\'abord, mais chaque PS déjà fait dans la semaine (et la moitié de ceux de la semaine passée) fait passer un collègue moins ancien devant — fini les 4 premiers du tableau en PS tous les jours pendant que les suivants n\'en font presque jamais',
      'Règle « plus grand écart d\'ancienneté dans un PS » supprimée : c\'est cette rotation qui choisit l\'équipier (toujours un titulaire avec un junior, jamais deux filles ni deux gradés)',
      'Réglages → nouveau bloc « Agents de confiance » : légère priorité en PS pour valoriser un fonctionnaire loin dans le tableau mais intéressé ; liste vide = aucun effet',
    ],
  },
  {
    v: '1.6.3', date: '2026-12-01',
    items: [
      'Mode dev : il s\'ouvre avec le code dev sans avoir à se connecter en gradé (menu ☰ → Mode dev)',
      'Mode dev : « Code oublié » réinitialise le code personnel de n\'importe quel fonctionnaire, agents compris (liste par groupe, « pas encore de code » indiqué) ; il en choisit un nouveau à sa prochaine ouverture',
    ],
  },
  {
    v: '1.6.2', date: '2026-12-01',
    items: [
      'Correction génération : il y a de nouveau au moins une fille dans les 4 PS du matin et dans ceux de l\'après-midi dès qu\'une fille travaille (la règle passait après « un titulaire dans chaque PS » et se retrouvait sans place) ; les jours de repos sont aussi choisis pour garder une fille de service chaque jour quand c\'est possible',
    ],
  },
  {
    v: '1.6.1', date: '2026-12-01',
    items: [
      'Notifications plus lisibles : « Changements en attente » en gros avec un compteur, chaque demande dans une grande carte (type, qui ⇄ qui, jour, ce qui change, motif) avec deux gros boutons Valider / Refuser',
      'Les réponses passées sont rangées dans une tuile « Archives » fermable, avec un statut clair (validée / refusée / en attente)',
      'Campagnes : le bouton « Ma participation » devient un simple ＋ rond à droite du titre de la campagne',
    ],
  },
  {
    v: '1.6.0', date: '2026-12-01',
    items: [
      'Nouvelle rubrique « Campagnes » (menu ☰) : un gradé lance une campagne (ex. stationnement gênant secteur Grimaldi) avec ses dates, un ou plusieurs lieux, une ou plusieurs infractions, et les agents concernés (ou tous)',
      'Agents : « ＋ Ma participation » sur une campagne en cours — jour, équipier(s), nombre de verbalisations par infraction (boutons − / ＋), remarque ; envoyé aux gradés, réponse dans les notifications',
      'Gradés : déclarations à valider ou refuser (alerte si un membre de l\'équipage a déjà déclaré ce jour-là), compteurs validés par infraction, archive réservée aux gradés (qui a verbalisé, combien, combien de jours) et export .csv ; clôturer ou supprimer une campagne',
    ],
  },
  {
    v: '1.5.1', date: '2026-12-01',
    items: [
      'Menu ☰ : petite frise en bas (soleil · auto · lune) pour bloquer l\'affichage en clair, en sombre, ou le laisser automatique ; les horaires de bascule du jour sont affichés dessous',
    ],
  },
  {
    v: '1.5.0', date: '2026-12-01',
    items: [
      'Révision complète du code : anciennes fonctions inutilisées retirées, code personnel et habillage intégrés au cœur de l\'appli (un seul fichier de styles au lieu de couches qui se recouvraient), cache hors ligne mis à jour',
      'Plus rapide : le tableau de la semaine n\'est plus reconstruit en arrière-plan quand une page (réglages, congés…) est ouverte — glisser-déposer et saisies plus fluides',
      'En-tête : toucher le badge Police (ou le titre) ramène à l\'accueil (Opérationnel, semaine en cours) ; nouveau cadenas pour verrouiller l\'appli tout de suite',
      'Code personnel : chacun choisit son code (4 chiffres minimum) à la première ouverture, puis le saisit à chaque lancement et après 10 min en arrière-plan ; pour un gradé c\'est le même code que le mode gradé, qui s\'ouvre directement ; code oublié : un gradé le réinitialise depuis la tuile ; « Changer mon code personnel » dans le menu ☰',
      'Nouvel habillage comme CIF 2.0 : noir et argent chromé, liseré rouge et blanc sous l\'en-tête, badge Police en haut à gauche, dans le menu et en filigrane (le logo SERVICE reste pour l\'icône et les écrans de code)',
      'Mode jour / nuit : automatique (clair de l\'aube au crépuscule à Monaco), ou toujours clair / toujours sombre (menu ☰ → Affichage jour / nuit)',
      'Réglages : « Effectif et priorité » devient un bloc repliable comme les autres (fermé par défaut, A xx · B xx affiché sur la ligne)',
      'Congés : bouton « ＋ Autre fonctionnaire sur la même période » pour poser les mêmes CA à plusieurs fonctionnaires d\'un coup (✕ pour retirer une ligne)',
      'Grand écran : une fois ouvert, l\'effectif prend toute la largeur et les tuiles sont rangées en grille (lecture ligne par ligne, rang affiché) au lieu d\'une longue liste ; poignée et ✕ discrets, visibles au survol',
    ],
  },
  {
    v: '1.3.4', date: '2026-11-30',
    items: [
      'Effectif : glisser une tuile à la souris est plus précis (elle s\'insère là où est le pointeur, même entre deux tuiles) ; elle ne part plus en bas de liste quand le pointeur passe sur un interstice ; Échap annule le déplacement',
      'Fenêtre d\'une tuile : nouveau champ « Rang » pour placer directement un fonctionnaire (ex. 12e du groupe)',
    ],
  },
  {
    v: '1.3.3', date: '2026-11-30',
    items: [
      'Grand écran : réglages, maladies, congés… affichés en petites fenêtres côte à côte (environ 500 px de large) au lieu de blocs qui traversent tout l\'écran ; tuiles de l\'effectif resserrées',
    ],
  },
  {
    v: '1.3.2', date: '2026-11-30',
    items: [
      'Congés : l\'appli colle si possible le samedi + dimanche d\'avant et le lundi + mardi d\'après la période de CA (en RC s\'il reste du crédit RC, sinon en repos), seulement quand l\'effectif du jour le permet',
      'Grand écran (PC 24” à 34”) : texte et tableau plus grands, cases aérées, survol de ligne, onglets centrés, pages (réglages, maladies, congés…) en colonne centrée',
    ],
  },
  {
    v: '1.3.1', date: '2026-11-30',
    items: [
      'Nouveau menu « Congés (CA) » (sous Maladies / AT) : poser les vacances d\'un fonctionnaire sur une période, changer la fin ou supprimer ; les jours passent en CA dans les semaines générées et à venir, et sont décomptés du droit annuel (solde affiché)',
    ],
  },
  {
    v: '1.3.0', date: '2026-11-30',
    items: [
      'Juniors en PS : 1 PS toutes les 2 semaines en principe, 3 au maximum sur 2 semaines ; un junior n\'est pris comme 2e équipier que s\'il n\'a pas fait de PS depuis 2 semaines, sinon c\'est un titulaire (avant, le moins ancien — donc souvent un junior — était pris d\'office)',
    ],
  },
  {
    v: '1.2.9', date: '2026-11-30',
    items: [
      'WURT3, JE3 et SR3 : légère priorité aux titulaires (environ 2 fois sur 3 un titulaire, les juniors y passent encore de temps en temps)',
    ],
  },
  {
    v: '1.2.8', date: '2026-11-30',
    items: [
      'Bouton « 4 semaines » (protégé par le cadenas) à côté de « Régénérer » : génère la semaine affichée et les 3 suivantes ; aussi proposé quand une semaine n\'est pas encore générée',
      'ACPM / ACPAM : tout le monde y tourne, 2 au maximum par semaine et par agent (ceux qui en ont fait le moins récemment passent d\'abord)',
    ],
  },
  {
    v: '1.0.27', date: '2026-11-30',
    items: [
      'Réglages → Cycle et règles : nombre minimum de filles dans les 4 PS du matin et dans les 4 PS de l\'après-midi (1 par défaut), et nombre de jours travaillés par gradé',
    ],
  },
  {
    v: '1.0.26', date: '2026-11-30',
    items: [
      'Gradés : environ 4 jours travaillés par semaine (comme sur le terrain) ; les jours où ils sont en plus des besoins (CPM / CPAM, PS1, PS4), ils tiennent un PS2 ou PS3 à la place d\'un agent',
    ],
  },
  {
    v: '1.0.25', date: '2026-11-30',
    items: [
      'Gradés : PS1 et PS4 (PS11 et PS14 l\'après-midi) en priorité, PS2 et PS3 tenus par deux agents (un titulaire + le moins ancien possible) ; un gradé ne va en PS2 / PS3 que s\'il y en a un de libre',
      'Gradés jamais en DISPO : un gradé non employé est en repos',
    ],
  },
  {
    v: '1.0.24', date: '2026-11-30',
    items: [
      'Génération : les gradés sont toujours présents, week-end compris (si l\'effectif de gradés est court, le manque est réparti sur toute la semaine)',
      'Juniors : un indicatif qui commence par JR est junior d\'office ; jamais deux juniors dans un PS ; un titulaire dans chaque secteur SBM, MV et WURT (pas que des juniors), et pas que des filles',
      'PS : au moins une fille dans les 4 PS du matin et dans les 4 PS de l\'après-midi quand c\'est possible ; PS tenu par deux agents : le plus grand écart d\'ancienneté',
      'Nouvelle position AT (accident du travail), saisie comme une maladie (menu Maladies / AT)',
      'Nommer un chef de section depuis sa tuile (CS 09h–17h hors rotation)',
      'Réglages : nouveau bloc « Repos fixes » (ex. A18 toujours mardi + jeudi) ; blocs repliables d\'une ligne avec une flèche ; priorité des vacations, partage et accès gradés déplacés en bas',
      'Mode dev : réinitialiser le code d\'accès de n\'importe quel gradé en cas d\'oubli',
    ],
  },
  {
    v: '1.0.23', date: '2026-11-29',
    items: [
      'Jours de repos fixes par fonctionnaire (ex. samedi + dimanche) : touche son indicatif dans « Effectif et priorité » ; ils sont respectés à chaque génération et affichés sur la tuile',
      'Vacation verrouillée : le motif (et qui l\'a verrouillée) s\'affiche en passant la souris dessus',
    ],
  },
  {
    v: '1.0.22', date: '2026-11-29',
    items: [
      'Réglages → « Effectif et priorité » : tout se fait depuis les tuiles des groupes A et B — glisser une tuile pour la classer ou la changer de groupe, toucher l\'indicatif pour le renommer / changer ses cases, ＋ pour créer, ✕ (deux fois) pour supprimer',
      'Le groupe ne dépend plus de la lettre de l\'indicatif (un B peut être dans le groupe A et inversement), indicatifs libres (ex. J3 pour un junior) et nouvelle case « Jr » junior',
    ],
  },
  {
    v: '1.0.21', date: '2026-11-29',
    items: [
      'Réglages → Effectif : créer un fonctionnaire (indicatif, gradé, CP, F) ou en supprimer un (bouton protégé par le cadenas) ; ses vacations à venir passent en postes à pourvoir',
      'L\'effectif n\'est plus fixé par des nombres (10 gradés + 45 agents) : la liste des fonctionnaires est libre, les compteurs se mettent à jour tout seuls',
      'Changer un indicatif : possible aussi vers un indicatif libre (ex. A11 devient A60)',
    ],
  },
  {
    v: '1.0.20', date: '2026-11-29',
    items: [
      'Boutons de la semaine revus : une barre compacte « Compléter » (bleu, s\'il manque quelqu\'un), « Régénérer » et « Supprimer » (rouges), de taille fixe adaptée au téléphone',
      'Cadenas : 1er appui il s\'ouvre, 2e « Confirmer ? », 3e l\'action ; plus aucun agrandissement au toucher',
    ],
  },
  {
    v: '1.0.19', date: '2026-11-29',
    items: [
      'Nouveau bouton « Supprimer la semaine » (les demandes verrouillées sont conservées)',
      '« Régénérer » et « Supprimer la semaine » en rouge et protégés par un cadenas : 1er appui il s\'ouvre, 2e il disparaît, 3e l\'action est lancée (il se referme tout seul après 4 s)',
      'iPhone : la fenêtre de connexion (et les autres fenêtres) reste au-dessus du clavier dès le premier appui',
      'Plus de zoom quand on appuie vite deux fois sur les flèches (réglages) ni en touchant un champ',
    ],
  },
  {
    v: '1.0.18', date: '2026-11-29',
    items: [
      'Alerte postes non pourvus (gradés) : bandeau rouge en haut sur toutes les semaines à venir (ex. après une maladie), pastille sur l\'onglet Opérationnel, carte détaillée jour par jour avec « Voir dans le tableau » et « Compléter » ; les cases vides clignotent',
      'Correction : le tableau ne reste plus décalé vers le haut après la fermeture du clavier',
      'Correction : la colonne des vacations reste opaque quand on fait défiler le tableau sur le côté, et les titres de créneau (05h00 – 13h00…) restent visibles',
    ],
  },
  {
    v: '1.0.17', date: '2026-11-29',
    items: [
      'Par agent : colonne « CA · RC » après l\'indicatif = jours restants de l\'année (27 CA par défaut, décomptés à chaque CA posé ; crédit RC saisi par un gradé, décompté à chaque RC posé)',
      'Mon planning : carte « Mes compteurs » avec CA et RC restants',
      'Refonte graphique : une couleur par famille de vacation (PS bleu, CP or, MV violet, SBM turquoise, SR orange, JE vert, WURT rose, dispo gris, CHPG cyan, urgence rouge-orangé), interface plus légère',
      'Correction du défilement : le tableau occupe la hauteur de l\'écran et défile seul, plus besoin d\'aller chercher un coin pour faire défiler la page ; légende repliable au-dessus du tableau',
    ],
  },
  {
    v: '1.0.16', date: '2026-11-29',
    items: [
      'Bouton « Compléter » : la DISPO est rappelée en premier, puis la DISPO2, puis un fonctionnaire en repos',
    ],
  },
  {
    v: '1.0.15', date: '2026-11-29',
    items: [
      'Mission express (ex. SOFootbal) : un seul jour, et nombre d\'agents et de gradés choisis séparément',
      'CHPG : agents uniquement (jamais de gradé), à partir d\'une date et chaque jour jusqu\'à ce qu\'un gradé le termine (bouton « Terminer »)',
      'Bouton « Compléter » à côté de « Régénérer » : bouche uniquement les cases rouges (DISPO2, DISPO, puis rappel d\'un fonctionnaire en repos s\'il garde son repos minimum) sans toucher au reste de la semaine',
    ],
  },
  {
    v: '1.0.14', date: '2026-11-29',
    items: [
      'Réglages → Changer un indicatif : ex. A11 devient A25 (et A25 devient A11) ; planning, verrous, maladies, demandes et droits suivent la personne, et son téléphone bascule tout seul',
      'CHPG : un seul choix ; l\'appli affecte 1 fonctionnaire le matin (05h–13h) et 1 l\'après-midi (13h–20h) chaque jour, tant que dure le transfèrement',
    ],
  },
  {
    v: '1.0.13', date: '2026-11-29',
    items: [
      'Bouton ＋ à côté de la cloche pour faire une demande ; la cloche ne sert plus qu\'aux notifications',
      'Génération : répartition équitable des jours travaillés (fini les agents à 1 jour pendant que d\'autres en font 5)',
      'Outils gradés : services d\'urgence (mission express, ex. SOFootbal 18h–23h30 avec 10 fonctionnaires) et CHPG M / CHPG AM (transfèrement hôpital), affectés aux fonctionnaires en repos',
      'Réglages : retrait de vacations — SR3 et JE3 retirées en premier quand l\'effectif ne suffit pas, et retrait manuel sur une période',
    ],
  },
  {
    v: '1.0.12', date: '2026-11-29',
    items: [
      'Réglages → Droits particuliers : créneau imposé (un agent toujours l\'après-midi ou toujours le matin, quelle que soit la semaine de son groupe)',
      'Réglages → Droits particuliers : vacation imposée à un agent d\'une date à une autre',
    ],
  },
  {
    v: '1.0.11', date: '2026-11-29',
    items: [
      'Demande d\'échange : dès le collègue et le jour choisis, l\'appli affiche la vacation que tu donnes et celle que tu reçois (avec horaires et alerte si une règle des PS serait enfreinte)',
    ],
  },
  {
    v: '1.0.10', date: '2026-11-29',
    items: [
      'Demandes des agents : un seul jour par demande (ex. échanger la vacation du 18) au lieu d\'une période',
    ],
  },
  {
    v: '1.0.9', date: '2026-11-29',
    items: [
      'Outils gradés : tableau des maladies (fonctionnaire, début, fin ou « indéterminé ») ; les jours passent en M dans toutes les semaines concernées',
      'SBM et MV : un agent ne les enchaîne plus deux jours d\'affilée (sauf si l\'effectif ne laisse pas le choix)',
      'Effectif : 45 agents par groupe (A11 à A55, B11 à B55) en plus des 10 gradés',
      'Nouveau logo POLICE MONACO SERVICE (en-tête, accueil, filigrane) et nouvelles icônes d\'application',
      'Code service : seul le clavier numérique s\'affiche',
    ],
  },
  {
    v: '1.0.8', date: '2026-11-29',
    items: [
      'Demandes des agents : RC spécial, ou échange de vacation avec un collègue (ex. A12 ⇄ B12, chacun prend la place de l\'autre les jours choisis)',
      'Cloche en haut : les gradés du groupe concerné reçoivent les demandes, avec un aperçu de ce qui change, et les valident ou les refusent',
      'L\'agent est prévenu par la cloche dès que sa demande est validée ou refusée ; le RC est verrouillé et l\'échange est conservé même après une régénération',
      'Réglages (admin) : partage du jeton GitHub, chiffré avec le code service, pour que tous les téléphones puissent enregistrer sans saisir de jeton',
    ],
  },
  {
    v: '1.0.7', date: '2026-11-29',
    items: [
      'A1 chef de section hors rotation : 09h–17h tous les jours, repos mercredi et jeudi, jamais en dispo ni dans le tirage général (code CS)',
      'Réglages : section « Hors rotation » pour donner un horaire fixe à d\'autres agents',
    ],
  },
  {
    v: '1.0.6', date: '2026-11-29',
    items: [
      'Icônes de l\'appli : celles de CIF 2.0 en attendant les définitives',
    ],
  },
  {
    v: '1.0.5', date: '2026-11-29',
    items: [
      'Correction : le test du jeton GitHub échouait (« HTTP 404 ») à cause d\'une adresse mal formée',
    ],
  },
  {
    v: '1.0.4', date: '2026-11-28',
    items: [
      'Premier lancement : chaque agent choisit son indicatif ; « Mon planning » n\'affiche plus que le sien (modifiable uniquement par un gradé)',
      'L\'onglet « Par agent » (détail par agent) est réservé aux gradés ; les agents gardent le planning hebdomadaire',
      'Priorité des vacations en deux classements séparés, matin et après-midi (PS1 et PS11 sont chacun n°1 de leur créneau)',
    ],
  },
  {
    v: '1.0.3', date: '2026-11-28',
    items: [
      'Nouvelle interface inspirée de CIF 2.0 : thème sombre, logo en filigrane, onglets en bas',
      'Menu ☰ en haut à gauche : connexion, demandes, historique, réglages, code service, recherche de mise à jour, changelog, mode dev',
      'Pages plein écran pour les réglages, les demandes et l\'historique',
      'Données partagées chiffrées (AES-256) avec un code service commun, saisi une fois par téléphone',
      'Installation en appli sur l\'écran d\'accueil (icônes, fonctionnement hors ligne)',
    ],
  },
  {
    v: '1.0.2', date: '2026-11-28',
    items: [
      'Les PS (PS1 à PS4, PS11 à PS14) sont des équipages de 2 : jamais deux gradés ni deux filles dans un même PS',
      'Les gradés ne tiennent que les PS, et CPM / CPAM s\'ils sont habilités ; ACPM / ACPAM et les autres vacations vont aux agents',
      'Priorité par défaut : CPM, PS1, PS4, PS2, PS3 (et CPAM, PS11, PS14, PS12, PS13 l\'après-midi)',
      'Case « F » (fille) pour chaque agent dans Réglages',
      'Chaque jour et pour chaque créneau : 1 DISPO et 1 DISPO2 ; tous les autres sont en repos (2 minimum, davantage si l\'effectif le permet)',
      'Identifiants sans tiret : gradés A1 à A10 / B1 à B10 (par ancienneté), agents A11 à A70 / B11 à B70 ; accès gradés A1 à A10 et B1 à B10 (A01 accepté), code 0000 ; administrateurs A1, A2 et B1',
      'Chefs de groupe (A2 et B1 par défaut, case « Chef ») : CPM / CPAM en priorité dès qu\'ils travaillent',
      'Bandeau « Mise à jour disponible » avec bouton pour recharger la nouvelle version',
      'Contrôle des règles après chaque modification et dans l\'auto-test du mode dev ; rappel possible d\'un agent en repos sur une place vide',
    ],
  },
  {
    v: '1.0.1', date: '2026-11-28',
    items: [
      'Données partagées : les modifications des gradés sont enregistrées dans le dépôt GitHub (branche « data ») et visibles par tous',
      'Groupes de 10 gradés (A01…A10, B01…B10) + 60 agents, gradés classés en tête et habilités CPM / CPAM par défaut',
      'Accès de test A01 à A10 et B01 à B10 (A01 et B01 administrateurs) avec le code 0000, et bouton « Changer mon code »',
      'Priorité des agents réglable par groupe (flèches ↑ ↓ ou rang), avec cases gradé et habilité CP',
      'Priorité des vacations réglable avec des flèches ↑ ↓',
      'Vacations provisoires créées par les gradés (code, horaires, période, réservée CP ou non)',
      'Changelog, numéro de version et mode dev',
    ],
  },
  {
    v: '1.0.0', date: '2026-11-28',
    items: [
      'Première version : génération automatique hebdomadaire avec alternance matin / après-midi des groupes A et B',
      'Toutes les vacations pourvues chaque jour, 2 repos minimum et 3 si l\'effectif le permet',
      'Priorité à l\'ancienneté et aux gradés, avec une part d\'aléatoire réglable',
      'Demandes verrouillées (en violet), modification avec échange automatique, traçabilité qui / quand',
      'Consultation libre, « Mon planning » et export .ics pour Google Agenda',
    ],
  },
];
