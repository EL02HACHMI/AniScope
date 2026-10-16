# AniWorth

Application FR / EN / AR pour choisir son prochain anime : catalogue, recherche, synopsis, vrais avis attribués, graphiques et indice d’affinité expliqué par une IA locale. React / Vite / TypeScript, Fastify et PostgreSQL / Prisma.

## Démarrer

Node.js 24 et npm sont nécessaires. Depuis la racine du projet :

```sh
npm ci
npm run db:generate
npm run dev
```

Ouvrir **http://127.0.0.1:5173/**. API sur le port 3001. Aucune clé fournisseur nécessaire avec les réglages par défaut.

Le premier lancement prépare PostgreSQL et télécharge le modèle IA multilingue (environ 140 Mo ; Internet nécessaire). Les lancements suivants réutilisent ces fichiers. Les comptes, préférences, avis AniWorth et favoris sont conservés dans `.local/postgres/`. Les secrets aléatoires restent dans `.local/runtime.json`, exclu de Git. Aucun anime ni avis de démonstration n’est inséré. [Lanceur local](docs/LOCAL_RUNTIME.md).

Un `.env` est facultatif. Les variables explicites restent prioritaires : une base configurée est utilisée et un `AUTH_ENABLED=false` reste respecté. `.env.example` est une référence de configuration serveur ; adapter ses valeurs avant de le copier.

## Fonctionnalités

- Recherche avec suggestions, catalogue, filtres et pagination ; fiches avec affiche, introduction, notes et recommandations.
- Avis MyAnimeList via **Tenrai**, avec extrait, auteur public, date et lien original ; histogramme des notes, catégories de recommandation des auteurs et activité des avis.
- Analyse sémantique locale et pourcentage d’affinité selon les goûts saisis, avec références aux avis utilisés.
- Inscription, connexion, préférences, favoris, publication/modification/suppression d’avis, signalement et modération.
- FR / EN / AR avec arabe de droite à gauche, polices Sora et Changa locales, palette orange et rouge.

Les textes des fournisseurs restent dans leur langue d’origine. Interface et explications suivent la langue choisie : `/?lang=fr`, `/?lang=en`, `/?lang=ar`.

## Sources et limites

L’API publique Jikan a été arrêtée le 1er octobre 2026 : [annonce du mainteneur](https://github.com/jikan-me/jikan-rest/issues/613). Elle est désactivée par défaut. **Tenrai** utilise un schéma compatible et fournit le catalogue et les avis sans authentification : [documentation](https://api.tenrai.org/documentation), [conditions](https://tenrai.org/terms). L’adaptateur valide les réponses avec Zod, déduplique les avis, limite les appels à une requête toutes les 600 ms et utilise un cache mémoire borné. Les refus sont respectés ; aucune donnée de remplacement n’est inventée.

Tenrai permet l’usage de son API dans des applications sous réserve des droits des tiers. Cela ne transfère aucun droit sur les affiches ou avis MyAnimeList. AniWorth conserve l’attribution, affiche des extraits et ne persiste pas les textes externes. L’exploitant reste responsable des autorisations nécessaires à son usage. Aucun partenariat avec les fournisseurs n’est revendiqué.

**Les avis Anime Slayer ne sont pas intégrés** : aucune autorisation d’import n’a été confirmée. L’[audit séparé](docs/ANIME_SLAYER_AUDIT.md) conserve les preuves et limites. MyAnimeList officiel et AniList restent des adaptateurs facultatifs soumis à leurs conditions.

## IA locale

`AI_PROVIDER=local` est le mode par défaut. Le modèle `Xenova/paraphrase-multilingual-MiniLM-L12-v2`, à une révision fixe, calcule des représentations sémantiques sur CPU. Il sélectionne des extraits représentatifs et compare les goûts au synopsis et aux avis. **Ce modèle n’est pas un générateur de conversation.** Les catégories des auteurs restent distinctes de l’IA.

Le pourcentage est un indice subjectif sans calibration statistique, pas une probabilité garantie d’aimer ou regarder un anime. Cinq avis exploitables au minimum sont nécessaires. Les goûts sont traités sur ce serveur, sans API IA externe ; le cache sémantique est temporaire en mémoire.

```sh
npm run ai:prepare
```

Les modes `disabled`, `ollama` et `openai-compatible` sont aussi disponibles, configurés uniquement côté serveur. [Méthode et API d’affinité](docs/AFFINITY.md).

## Vérifier

```sh
npm run lint
npm run typecheck
npm run test:db
npx playwright install chromium
npm run test:e2e
npm run build
npm run test:production
```

`test:db` démarre une vraie base éphémère distincte, applique les migrations et exécute aussi les tests unitaires. `npm test` seul ignore explicitement les tests DB sans `TEST_DATABASE_URL`. Les tests Playwright déterministes utilisent des fixtures identifiées et ne prouvent pas la disponibilité des fournisseurs.

Pour contrôler les données réelles, avec `npm run dev` démarré :

```sh
npm run dev:check
npx tsx scripts/check-live-ui.ts
```

Le premier crée puis supprime son compte et son avis techniques temporaires. Le second utilise Chromium sans interception réseau : catalogue, avis, graphiques, IA et arabe mobile ; captures dans `.local/release/`. Il dépend du réseau et du modèle préparé. [Résultats séparant fixtures et appels réels](docs/RELEASE_VALIDATION.md).

## Production

Configurer PostgreSQL, `AUTH_ENABLED=true`, `SESSION_SECRET` aléatoire de 32 caractères minimum, `PUBLIC_URL` et `CORS_ORIGIN` en HTTPS. Puis :

```sh
npm run db:generate
npm run db:migrate
npm run ai:prepare
npm run build
npm start
```

Le serveur sert frontend et API sur le même domaine. La production ne crée pas de base embarquée. [Déploiement et Docker](docs/DEPLOYMENT.md). Le dépôt public ne constitue pas un hébergement du site.

API interactive : `/api/docs/` ; OpenAPI : `/api/docs/json` ; santé : `/health/ready` ; sources : `/api/v1/providers/status`.
