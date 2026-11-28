# SERVICE 2.0 — Planning opérationnel

Ébauche d'application web (GitHub Pages, mobile et ordinateur) qui génère automatiquement le planning de service des groupes A et B.

## Fonctionnement
- **Rotation** : le groupe A est du matin la semaine de référence (Réglages), puis alternance chaque semaine avec le groupe B.
- **Vacations** : toutes les vacations du créneau sont pourvues chaque jour ; CPM / CPAM uniquement par des agents habilités.
- **Repos** : 2 minimum par agent, 3 si l'effectif le permet (en gardant la dispo et un habilité CP).
- **Priorité** : les plus anciens et les gradés sont servis en premier sur les vacations les plus recherchées, avec une part d'aléatoire réglable.
- **Demandes verrouillées** : une demande (ex. A-35, week-end) est verrouillée, affichée en violet, et respectée à chaque génération.
- **Traçabilité** : chaque modification indique qui et quand (point bleu sur la case + historique).
- **Consultation** : accès libre en lecture, « Mon planning » et export .ics pour Google Agenda.

## Limites de cette version
Les données sont enregistrées dans le navigateur de chaque appareil (pas de partage entre utilisateurs) et la connexion des gradés n'est pas une vraie sécurité. Prochaine étape : base de données sécurisée avec authentification.

Aucune donnée de planning n'est stockée dans ce dépôt.

## Fichiers
- `index.html`, `styles.css`, `app.js` : interface
- `engine.js` : règles et génération
- `tests/test-engine.js` : `node tests/test-engine.js`
