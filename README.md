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

## Données partagées
Le planning est enregistré dans `planning.json` sur la branche `data` (pas de redéploiement du site à chaque modification). Lecture libre ; écriture avec un jeton GitHub saisi dans Réglages sur l'appareil du gradé. Chaque modification est un commit qui indique le gradé.

## Limites (phase de test)
Dépôt public : les données (identifiants anonymisés A-x / B-x) sont lisibles par tous. La connexion par code n'est pas une vraie sécurité. Prochaine étape : hébergement sécurisé avec authentification.

## Versions
Numéro et changelog dans `version.js` (affichés dans l'appli en touchant le numéro de version).

## Fichiers
- `index.html`, `styles.css`, `app.js` : interface
- `engine.js` : règles et génération
- `version.js` : version et changelog
- `tests/test-engine.js` : `node tests/test-engine.js`

---
© 2025-2027 Kevin F. Tous droits réservés (voir LICENSE).
