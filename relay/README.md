# Relais de notifications SERVICE 2.0

Fait sonner le téléphone d'un agent, dans SERVICE 2.0 (« Réponse à ta demande », « Nouveau planning publié », « Ton service a été modifié », « Nouvelle campagne »…) comme dans CIF 2.0
(« Mission du jour dans 15 minutes », « Nouvelle diffusion de recherche »…). Chaque notification arrive dans la bonne appli, une seule fois.
Le relais ne lit jamais les données du service et ne voit ni le jeton GitHub ni le code maître : il garde seulement,
par indicatif, l'adresse de notification de chaque téléphone abonné.

## Marche à suivre (administrateur, une seule fois, environ 20 minutes)

### A. Dans SERVICE 2.0 (téléphone ou ordinateur), mode développeur › carte « Notifications (relais) »
1. « Générer les clés VAPID » : la clé publique se met dans le champ, la clé privée s'affiche une seule fois.
   Garde cet écran ouvert jusqu'à l'étape B6.
2. « Générer la clé du relais » : elle s'affiche une seule fois. Garde-la aussi pour B6.

### B. Sur dash.cloudflare.com (ordinateur)
1. Créer un compte gratuit (adresse mail + mot de passe), activer la double authentification.
2. Menu Compute (Workers) › Workers & Pages › Create › Worker › « Hello World » › nom : `service2-relais` › Deploy.
3. Edit code : tout effacer, coller le contenu de `relay/worker.js`, Deploy.
4. Menu Storage & Databases › Workers KV › Create : nom `SUBS`.
5. Retour au Worker › Settings › Bindings › Add › KV namespace : variable `SUBS`, espace `SUBS`.
6. Settings › Variables and Secrets › Add, type « Secret », quatre fois :
   - `RELAY_KEY` = la clé du relais (A2)
   - `VAPID_PUBLIC` = la clé publique (A1)
   - `VAPID_PRIVATE` = la clé privée (A1)
   - `VAPID_SUBJECT` = `mailto:` suivi d'une adresse de contact
   Deploy.
7. Settings › Triggers › Cron Triggers › Add : `* * * * *` (toutes les minutes ; sert aux rappels de mission et aux abusifs à 48 h).
8. Noter l'adresse du Worker, en haut de sa page : `https://service2-relais.<ton-compte>.workers.dev`.

### C. Retour dans SERVICE 2.0, carte « Notifications (relais) »
1. Coller l'adresse du Worker dans « Adresse du relais ».
2. « Enregistrer » (les réglages partent chiffrés dans les données partagées ; la clé privée n'est gardée nulle part).
3. Effacer le presse-papiers.

### D. Essai
1. SERVICE 2.0 : menu ☰ › Mon compte › « Notifications sur ce téléphone » › accepter. CIF 2.0 : menu ☰ › Réglages › SERVICE 2.0 › « Notifications sur ce téléphone ». L'appli doit être installée sur l'écran d'accueil (iPhone : iOS 16.4 ou plus).
2. Une notification « Les notifications fonctionnent sur ce téléphone » doit arriver.
3. Sinon : la carte « Notifications (relais) » › « Tester sur ce téléphone » affiche l'erreur (401 = clé du relais différente, 403 = adresse de l'appli refusée).

## Changer la clé ou tout couper
- Nouvelle clé : carte « Notifications (relais) » › « Nouvelle clé du relais » › la recopier dans le secret `RELAY_KEY` › Enregistrer.
- Tout couper : supprimer le Worker sur Cloudflare. Les applis continuent de fonctionner, sans notifications.

## Sécurité
- Appels acceptés seulement depuis l'adresse des applis et avec la clé du relais, rangée chiffrée dans les données partagées.
- Texte des notifications fixé dans le relais, sans nom, vacation ni date ; chiffré de bout en bout (Apple et Google ne le lisent pas).
