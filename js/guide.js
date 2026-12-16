/* v2.3.7 — Guide de démarrage de SERVICE 2.0 (module commun onboard.js, même présentation que dans CIF 2.0) */
'use strict';
Onboard.setup({
  key: 'planningOp.guide', name: 'SERVICE 2.0', logo: 'IMG_3730.png',
  /* première ouverture = téléphone pas encore relié (ni code service ni QR code d'accès) */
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
        { icon: 'cal', t: 'Opérationnel', d: 'Qui tient quelle vacation : **jour par jour** (glisse le doigt pour changer de jour) ou la semaine entière. Ton indicatif est **en or**.' },
        { icon: 'user', t: 'Mon planning', d: 'Ton **prochain service**, ta semaine, et **tes demandes** : RC ou échange, bourse, souhaits de repos.' },
        { icon: 'menu', t: 'Menu ☰', d: 'Feuille de service, campagnes, diffusions de recherche, ton code et Face ID.' },
      ] },
    { icon: 'key', title: 'Trois clés pour entrer', numbered: true,
      lead: 'À saisir **une seule fois** sur ce téléphone.',
      rows: [
        { t: 'Code service', d: 'Commun au service. Donné **de vive voix** par l\'administrateur.' },
        { t: 'QR code d\'accès', d: 'Un gradé l\'affiche sur son téléphone : tu le **scannes**.' },
        { t: 'Code personnel', d: '6 chiffres minimum, **choisi par toi**, gardé sur ce téléphone. Face ID possible ensuite.' },
      ],
      note: 'Jamais de code ni de photo du QR par message.' },
    { icon: 'help', title: 'Les bons réflexes',
      rows: [
        { icon: 'refresh', t: 'Bandeau bleu en haut', d: 'Une nouvelle version est prête : **touche-le**.' },
        { icon: 'lock', t: 'Cadenas', d: 'Verrouille l\'appli. Elle se verrouille aussi seule au bout d\'un moment.' },
        { icon: 'bell', t: 'Cloche', d: 'Les réponses à tes demandes.' },
        { icon: 'help', t: 'Une question ?', d: 'L\'administrateur (A29). Ce guide se revoit dans menu ☰ › Application.' },
      ] },
  ],
});
ACTIONS.guide = () => { if (typeof closeMenu === 'function') closeMenu(); Onboard.show(); };
