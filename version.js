/* Version et changelog — à mettre à jour à chaque publication */
window.APP_VERSION = '1.0.1';
window.CHANGELOG = [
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
