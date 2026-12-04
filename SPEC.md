# SPÉCIFICATION COMPLÈTE : Application de Suivi Quotidien & Prévention de Rechute (Self-Hosted PWA)

## 1. Contexte & Philosophie du produit
Tu es un architecte Full-Stack Senior. Tu dois concevoir et développer une application web (PWA) auto-hébergée, destinée à une personne souffrant de dépression pour l'aider à suivre ses métriques quotidiennes et à réagir aux signaux faibles d'une rechute grâce à un moteur de règles défini avec son praticien (psy).

**Principes directeurs absolus :**
- **Zéro friction :** Saisie ultra-rapide sur mobile (iPhone) et PC, complétée par une API pour Home Assistant.
- **Design apaisant & bienveillant :** Interface minimaliste, couleurs douces, mode sombre natif, aucune injonction culpabilisante, **aucune pop-up d'urgence anxiogène**.
- **Approche par tendances & prévisibilité :** Les règles ne modifient pas l'agenda brutalement dans le dos de l'utilisateur. Le système analyse les données (instantanées ou sur plusieurs jours), génère une proposition d'aménagement pour le lendemain et envoie une notification pour que l'utilisateur sache à quoi s'attendre et valide en un clic.

---

## 2. Identité Visuelle & Icône de l'Application (Focus Apple / iOS)
- **Icône temporaire :** Crée une icône vectorielle propre (`SVG`) et génère les fichiers PNG correspondants représentant une **petite étoile jaune douce et arrondie, style kawaii/mignon avec un petit visage souriant et des joues roses** sur un fond doux uni (pour un rendu propre et non transparent sur l'écran d'accueil iOS).
- **Facilité de remplacement :** Centralise toutes les icônes dans `public/icons/` (`apple-touch-icon.png` en 180x180, `icon-192x192.png`, `icon-512x512.png`, `favicon.ico`) et documente clairement dans le `README.md` quels fichiers remplacer lorsque l'utilisateur voudra mettre son icône définitive.
- **Configuration Apple :** Configure correctement les métadonnées Next.js (`apple-touch-icon`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`, `manifest.json`) pour que l'application se comporte comme une vraie app native une fois ajoutée à l'écran d'accueil d'un iPhone.

---

## 3. Stack Technique Imposée
- **Framework :** Next.js (App Router, TypeScript strict)
- **UI / Styling :** Tailwind CSS + `shadcn/ui` + `lucide-react`
- **Base de données & ORM :** PostgreSQL + Prisma ORM
- **Authentification :** Authentification simple mono-utilisateur (email/mot de passe hashé avec `bcryptjs` + session JWT en cookie HTTPOnly) + gestion de clés API (Bearer Token) pour Home Assistant.
- **Calendrier :** Intégration **Apple Calendar (iCloud)** via le protocole CalDAV (librairie `tsdav`).
- **Notifications :** PWA complète (`manifest.json`, Service Worker) + Web Push API (`web-push`) compatible **iOS Safari** (mode Standalone).
- **Déploiement :** `Dockerfile` multi-stage + `docker-compose.yml` (App Next.js + PostgreSQL + gestionnaire de tâches planifiées / cron).

---

## 4. Modèle de Données (Prisma Schema)
Crée un schéma PostgreSQL propre comprenant au minimum :

1. **`UserConfig`** :
   - Identifiants de connexion, fuseau horaire.
   - `apiKeyHash` (pour Home Assistant).
   - Configuration CalDAV iCloud (URL, username, app-specific password chiffré en AES-256).
   - Préférences d'agenda : durée par défaut des temps calmes/transitions entre deux blocs (ex: 15 min), mots-clés permettant d'identifier qu'un événement existant est du travail (ex: "meeting", "réunion", "call").

2. **`DailyLog`** (une entrée par jour, modifiable tout au long de la journée) :
   - `date` (unique, format YYYY-MM-DD)
   - Sommeil : `wakeTime` (DateTime?), `sleepTime` (DateTime?), `sleepQuality` (Int 1-10?)
   - État : `energyLevel` (Int 1-10?), `mentalState` (Int 1-10?), `physicalState` (Int 1-10?)
   - Activités (en minutes) : `workMinutes`, `socialMinutes`, `sportMinutes`
   - `notes` (Text?)

3. **`TimestampedEvent`** (événements ponctuels horodatés à la minute près) :
   - `type` : Enum (`SUICIDAL_IDEATION`, `IMPORTANT_MOMENT`, `SPORT`, `SOCIAL`, `OTHER`)
   - `occurredAt` : DateTime (par défaut `now()`, modifiable)
   - `context` : Text? (contexte ou note rapide)
   - `intensity` : Int? (1-10, optionnel)

4. **`Rule`** (Moteur de règles co-construit avec le psy) :
   - `name`, `description`, `isActive` (Boolean)
   - **Condition :**
     - `evaluationType` : Enum (`INSTANT`, `TREND_CONSECUTIVE`, `TREND_AVERAGE`)
     - `metric` : Enum (`SUICIDAL_IDEATION`, `ENERGY`, `MENTAL_STATE`, `SLEEP_QUALITY`, `WORK_MINUTES`)
     - `operator` : Enum (`LT`, `LTE`, `GT`, `GTE`, `EQ`, `EXISTS`)
     - `threshold` : Float
     - `windowDays` : Int (ex: 1 pour instantané, 5 pour une tendance sur 5 jours)
   - **Action :**
     - `actionType` : Enum (`REDUCE_WORK`, `INCREASE_WORK`, `ADD_SOCIAL_SLOT`, `ADD_CALM_SLOT`, `NOTIFY_ONLY`)
     - `actionParams` : JSON (ex: `{ "deltaMinutes": -60 }` ou `{ "slotDuration": 60, "title": "Voir un proche" }`)

5. **`ScheduleProposal`** (Propositions d'agenda générées pour le lendemain) :
   - `targetDate` (YYYY-MM-DD)
   - `triggeredRules` (relation ou JSON des règles déclenchées)
   - `summaryMessage` (Text : explication douce et claire de la proposition)
   - `proposedEvents` (JSON : créneaux à ajouter/modifier, incluant les temps de transition)
   - `status` : Enum (`PENDING`, `APPROVED`, `REJECTED`, `APPLIED`)

6. **`PushSubscription`** : Stockage des abonnements Web Push (endpoint, p256dh, auth).

---

## 5. Fonctionnalités Détaillées

### A. Interface "Zéro Friction" (Mobile-First / Apple)
- **Écran d'accueil :**
  - Boutons d'action rapide bien visibles en haut de page :
    - **[+ Idée suicidaire]** : ouvre une modale ultra-rapide qui pré-remplit l'heure exacte actuelle, avec un champ optionnel "Contexte" et un bouton "Enregistrer". (Doit prendre moins de 3 secondes, sans message anxiogène).
    - **[+ Moment important]** : même principe horodaté.
    - **[Check-in rapide]** : sliders fluides pour Énergie, État psychique, État physique, Qualité du sommeil.
  - Carte affichant la **Proposition d'agenda pour demain** (si en attente) avec boutons "Valider et synchroniser avec Apple Calendar" ou "Ignorer".
- **Page Historique & Tendances :** Graphiques simples (Recharts) sur 7/30 jours + vue chronologique des idées suicidaires (avec heure exacte et contexte) exportable en PDF/CSV pour les séances avec le psy.
- **Page Règles (Espace Psy / Patient) :** CRUD complet pour créer, éditer, activer/désactiver les règles instantanées ou de tendance.

### B. API Home Assistant (`/api/v1/ha/...`)
- Authentification par header `Authorization: Bearer <API_KEY>`.
- Endpoints dédiés pour limiter la friction :
  - `POST /api/v1/ha/wake-up` : enregistre l'heure actuelle comme `wakeTime` du jour.
  - `POST /api/v1/ha/sleep` : enregistre `sleepTime`.
  - `POST /api/v1/ha/metric` : permet d'envoyer n'importe quelle métrique ou événement horodaté depuis une automatisation Home Assistant.
- Inclure une documentation rapide des appels `curl` / `rest_command` Home Assistant dans la page Paramètres.

### C. Moteur de Règles & Planificateur Intelligent (Apple Calendar)
- Un job planifié (exécutable manuellement pour tester, et automatiquement chaque soir à une heure configurable) :
  1. Évalue toutes les `Rule` actives sur les données récentes (`DailyLog` et `TimestampedEvent`).
     - *Ex 1 (Instantané) :* Si au moins 1 `SUICIDAL_IDEATION` aujourd'hui -> proposer un créneau "Voir un proche" demain.
     - *Ex 2 (Tendance) :* Si `ENERGY` >= 7 en moyenne sur les 5 derniers jours -> autoriser une augmentation progressive du temps de travail.
  2. Lit les événements existants sur **Apple Calendar (CalDAV)** pour le lendemain.
  3. Identifie les créneaux déjà pris (ne **jamais** chevaucher un événement existant ; considérer les réunions/meetings comme du temps de travail déjà comptabilisé).
  4. Calcule les nouveaux blocs proposés en insérant automatiquement des **temps calmes / de transition** avant et après les blocs intenses.
  5. Crée une `ScheduleProposal` en statut `PENDING` et envoie une **notification Web Push** à l'utilisateur.
  6. Quand l'utilisateur clique sur "Valider", écrit les événements dans Apple Calendar via CalDAV.

### D. Notifications Web Push (iOS & Desktop)
- Rappels configurables (ex: matin et soir) pour saisir ses métriques si le `DailyLog` du jour est incomplet.
- Notification lors de la génération d'une nouvelle `ScheduleProposal`.
- Bouton "Activer les notifications" dans les paramètres avec instructions claires pour iOS (ajout à l'écran d'accueil).

---

## 6. Plan d'Exécution par Phases
Ne génère pas tout en une seule fois. Procède étape par étape et attends ma validation entre chaque phase :

- **Phase 1 : Infrastructure, Base de données & Icônes**
  - Initialisation Next.js + Tailwind + shadcn/ui + Prisma + PostgreSQL.
  - Création du `docker-compose.yml`, `Dockerfile`, `.env.example`.
  - Génération de l'icône étoile kawaii temporaire et configuration des métadonnées PWA/iOS.
  - Schéma Prisma complet + script de seed (incluant 2 règles d'exemple).
  - Système d'authentification mono-utilisateur.
- **Phase 2 : UI Zéro Friction & API Home Assistant**
  - Dashboard mobile-first, modales d'ajout rapide (Idées suicidaires horodatées, Check-in, Activités).
  - Endpoints REST `/api/v1/ha/*` + page Paramètres (génération de clé API).
  - Page Historique / Graphiques / Export pour le psy.
- **Phase 3 : Moteur de Règles (Instantané & Tendances)**
  - UI de gestion des règles.
  - Service TypeScript pur et testé évaluant les règles (`INSTANT`, `TREND_CONSECUTIVE`, `TREND_AVERAGE`).
- **Phase 4 : Intégration Apple Calendar (CalDAV) & Planificateur**
  - Connexion `tsdav` sécurisée, lecture des événements, détection des créneaux libres, insertion des temps de transition, création et validation des `ScheduleProposal`.
- **Phase 5 : PWA, Web Push (iOS) & Automatisation**
  - `manifest.json`, Service Worker (`sw.js`), envoi de Web Push, et mise en place du Cron pour les rappels et l'évaluation quotidienne.
