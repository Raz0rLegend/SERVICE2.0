# Relais de notifications SERVICE 2.0 (préparé, non déployé)

Fait sonner le téléphone d'un agent (« Réponse à ta demande », « Nouveau planning publié »…).
Le relais ne lit jamais les données du service : il garde seulement, par indicatif, l'adresse de notification de chaque téléphone abonné.

## Ce que l'administrateur fait, une seule fois (sur ordinateur)

1. Créer un compte gratuit sur dash.cloudflare.com (un seul compte, celui de l'administrateur ; les agents n'ont rien à créer).
2. Workers & Pages › KV › créer un espace nommé `SUBS`.
3. Workers & Pages › Créer › Worker « service2-relais » › coller le contenu de `worker.js` › Déployer.
4. Réglages du Worker :
   - Liaisons › KV › variable `SUBS` → l'espace créé à l'étape 2 ;
   - Variables › secrets : `VAPID_PUBLIC`, `VAPID_PRIVATE` (donnés par `node vapid.mjs`), `VAPID_SUBJECT` = `mailto:` + une adresse de contact.
5. Donner à Claude l'adresse du Worker (`https://service2-relais.<compte>.workers.dev`) et la clé `VAPID_PUBLIC` : elles vont dans `js/push.js` (jamais la clé privée).

## Ce que fait chaque agent

Menu ☰ › Mon compte › « Notifications sur ce téléphone », puis accepter la question de l'iPhone. L'appli doit être installée sur l'écran d'accueil (iOS 16.4 ou plus).

## Sécurité

- Appels acceptés seulement depuis l'adresse des applis et avec le jeton d'accès (vérifié auprès de GitHub, sans rien lire, puis oublié).
- Texte des notifications fixé dans le relais, sans nom, vacation ni date ; chiffré de bout en bout (Apple et Google ne le lisent pas).
- Pour tout couper : supprimer le Worker. Les applis continuent de fonctionner, sans notifications.
