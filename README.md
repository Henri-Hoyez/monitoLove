# MonitoLove

Suivi quotidien personnel, auto-hébergé. L'accueil sépare les moments horodatés, le check-in et les activités que vous nommez vous-même. Chaque activité a une famille : celles qui coûtent, celles qui aident, ou la régulation de l'humeur. L'historique montre 7 ou 30 jours, avec les idées suicidaires en triangles sur le graphique, et s'exporte en CSV ou PDF. Les paramètres créent la clé utilisée par Home Assistant.

L'interface est en français, sombre, et reste factuelle. La page Règles crée les conditions instantanées ou de tendance. L'accueil prépare une proposition pour le lendemain, et la validation l'écrit dans l'agenda Apple lorsqu'il est relié. Le soir, la même préparation part seule et une notification prévient quand une proposition est prête.

## Lancer en local

Prérequis : Node.js 22, Docker.

```sh
cp .env.example .env
# Remplacer SESSION_SECRET, ENCRYPTION_KEY et SEED_PASSWORD.
openssl rand -base64 32

docker compose up -d db
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev
```

Ouvrir [http://localhost:3000](http://localhost:3000). Le premier seed crée le compte `SEED_EMAIL` et deux règles d'exemple. Un seed suivant ne change ni le mot de passe ni les règles déjà présentes. L'adresse doit être une adresse complète, par exemple `vous@exemple.fr`.

Pour tout lancer dans Docker, y compris l'application :

```sh
docker compose up --build
```

L'application écoute sur le port 3000. Le service `scheduler` appelle l'application chaque minute. Le rappel du matin, le rappel du soir et l'évaluation partent à l'heure choisie dans Paramètres. En local, sans Docker pour l'application : `npm run scheduler`.

`COOKIE_SECURE` reste `false` tant que le site est servi en HTTP. Le passer à `true` seulement derrière HTTPS, sinon le navigateur ignore le cookie de session.

## Agenda Apple

Dans Paramètres, l'identifiant Apple et le mot de passe d'application sont enregistrés. Le mot de passe est chiffré avec `ENCRYPTION_KEY`, qui doit faire 32 octets en base64. Cherchez ensuite les calendriers et choisissez celui où les horaires validés seront écrits.

Préparer demain lit les rendez-vous de tous les calendriers du compte et ne pose rien par-dessus. Le travail se place entre 8 h et 18 h, les temps avec quelqu'un entre 18 h 30 et minuit. Ces deux plages se règlent dans Paramètres. Un rendez-vous dont le titre contient un mot de travail (par défaut meeting, réunion, call) compte déjà comme du travail s'il tombe dans la plage du travail. Un nouveau bloc de travail est entouré des minutes de temps calme. Valider écrit uniquement dans le calendrier choisi. Sans ce lien, la proposition reste dans MonitoLove et le dit.

## Compte

Un seul compte. Le mot de passe est hashé avec bcrypt. La session est un JWT dans un cookie `HttpOnly`, valable 30 jours. Il n'y a pas d'inscription.

Les données restent dans PostgreSQL, volume Docker `pgdata`, ou dans la base locale selon la façon de lancer.

## Remplacer l'icône

L'icône actuelle est une étoile temporaire. Tous les fichiers sont dans `public/icons/` :

| Fichier | Rôle |
| --- | --- |
| `icon.svg` | Source vectorielle |
| `apple-touch-icon.png` | 180×180, écran d'accueil iPhone |
| `icon-192x192.png` | Manifeste PWA |
| `icon-512x512.png` | Manifeste PWA |
| `favicon.ico` | Onglet du navigateur |

Pour poser une icône définitive, remplacer ces fichiers en gardant les mêmes noms et les mêmes tailles. Le fond des PNG doit être opaque : iOS n'aime pas la transparence sur l'écran d'accueil.

Si la nouvelle source est un SVG au même emplacement, régénérer les PNG et le favicon :

```sh
npm run icons
```

Aucune autre modification n'est nécessaire : `src/app/layout.tsx` et `public/manifest.json` pointent déjà vers ces chemins. Après remplacement, retirer l'ancienne icône de l'écran d'accueil iPhone puis l'ajouter de nouveau.

## iPhone

Le manifeste, le service worker et les balises Apple sont en place (`apple-mobile-web-app-capable`, barre de statut, icône). Pour l'installer : Safari, partager, « Sur l'écran d'accueil », puis ouvrir MonitoLove depuis cette icône. Les notifications iPhone ne partent que depuis cette icône, pas depuis un onglet Safari. Le site doit être servi en HTTPS, sauf sur l'ordinateur de développement.

## Notifications

Dans Paramètres, les heures du rappel du matin, du rappel du soir et de l'évaluation se règlent. Une heure de rappel vide coupe ce rappel. Le rappel part si l'énergie, l'état psychique, l'état physique ou le sommeil du jour manque. L'évaluation prépare la proposition de demain une fois par jour et envoie une notification si une proposition est créée. « Lancer l'évaluation » fait la même vérification tout de suite.

Les clés `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` et `VAPID_SUBJECT` viennent de `npx web-push generate-vapid-keys`. `CRON_SECRET` protège `POST /api/cron`. Sans ces valeurs, l'évaluation manuelle fonctionne encore, et les notifications restent éteintes.
