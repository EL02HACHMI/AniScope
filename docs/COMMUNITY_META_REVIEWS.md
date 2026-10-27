# Analyses de la communauté

La fiche affiche une analyse publique préparée à partir des vrais avis fournis par les adaptateurs du catalogue. Elle complète le verdict et les outils personnalisés existants. Le site conserve React/Vite, Fastify et son fournisseur IA configuré ; aucun changement de framework n'est nécessaire.

## Contenu publié

- Un consensus original de 150 à 200 mots sur les réactions présentes dans la sélection.
- Jusqu'à quatre points forts et quatre réserves, sans ajouter de points pour remplir une liste.
- Les préférences auxquelles l'anime peut convenir et les raisons documentées de passer son tour.
- Une comparaison facultative avec un vrai titre fourni par le catalogue, accompagnée des genres réellement communs. Une proximité de genre ne démontre pas une intrigue, une animation ou une émotion identique.
- Un titre de 60 caractères maximum et une description de 155 caractères maximum, avec la vraie note lorsqu'elle est disponible et une invitation à lire le verdict.

Chaque argument, y compris les accroches SEO, contient un identifiant d'avis et une courte citation exacte de l'extrait transmis au modèle. La validation refuse les citations inventées et les références à des avis absents. Les citations peuvent rester dans leur langue source ; la rédaction respecte la politique anglaise du site. Ces contrôles vérifient la provenance, sans prouver automatiquement que toute interprétation est correcte.

La sélection est dédupliquée par avis, auteur et texte, exclut les spoilers signalés ou déclarés, puis répartit les places entre les catégories disponibles. Les comptes affichés décrivent cette sélection, jamais l'ensemble de la communauté. Les votants de la note globale restent distincts des avis écrits. Si les données sont insuffisantes, aucun faux article n'est publié.

## Préparation, stockage et cache

```sh
# Appliquer les migrations (déjà fait au démarrage Render).
npm run db:migrate

# Aperçu du catalogue et du cache : aucun appel IA.
npm run community:prepare -- --limit 5

# Préparation explicite : utilise le fournisseur et le budget configurés.
npm run community:prepare -- --ids tenrai:5114 --limit 1 --generate

# Relire les avis avant de décider si une nouvelle génération est nécessaire.
npm run community:prepare -- --ids tenrai:5114 --limit 1 --generate --refresh
```

Le mode de génération nécessite `AI_PROVIDER=openai-compatible` ou `ollama`, `AI_MODEL` et les identifiants serveur appropriés. Le mode local extractif ne prétend pas rédiger ce contenu. Les clés ne sont jamais envoyées au navigateur. Le fournisseur existant renvoie du JSON, validé avec Zod avant publication ; la présentation est construite avec des éléments React et HTML échappés plutôt qu'avec du Markdown non vérifié. [Documentation officielle OpenAI sur les sorties structurées et le mode JSON](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses).

En production, les résultats sont enregistrés dans la table PostgreSQL `CommunityAnalysisCache` et conservés 30 jours par défaut, réglables avec `COMMUNITY_ANALYSIS_RETENTION_DAYS` de 1 à 30. Cette persistance est nécessaire sur Render, où le système de fichiers des services gratuits est éphémère. `DATABASE_URL` doit être défini et `npm run db:migrate` doit avoir appliqué la migration ; c'est déjà le cas dans la commande de démarrage Render. Sans `DATABASE_URL`, le générateur utilise le fichier atomique `.local/community-analysis/` pour les tests et le développement local. Si une base est configurée mais que l'écriture échoue, la préparation échoue et le dernier rapport validé reste en place, au lieu de faire croire à une persistance inexistante. La lecture peut retomber sur le fichier local si la base est momentanément indisponible.

Une panne de génération ne remplace pas le dernier résultat validé. `npm run retention` supprime les lignes PostgreSQL expirées et les fichiers locaux expirés.

Une sortie mal structurée ou une citation non conforme peut déclencher **une seule correction**, avec les mêmes données source et un retour de validation. Cette seconde demande consomme le budget IA normal. Aucun article n'est conservé tant que toutes les validations ne passent pas. Un refus d'authentification, une limite fournisseur ou une déclaration explicite de données insuffisantes arrête la préparation immédiatement.

Pour un compte Groq limité à 8 000 tokens par minute, la configuration locale utilise `AI_MAX_REVIEWS=8`, `AI_MAX_OUTPUT_TOKENS=3500` et `COMMUNITY_ANALYSIS_RETRY_DELAY_MS=45000` pour espacer la correction éventuelle. Le délai ne concerne que la préparation, puisque les visites lisent le cache. Ces valeurs sont réglables selon les limites réelles du compte. Le modèle textuel doit être actif dans `/models` ; les modèles GPT OSS de Groq utilisent le paramètre documenté `reasoning_effort=low`. [Limites Groq](https://console.groq.com/docs/rate-limits) · [Paramètres de raisonnement](https://console.groq.com/docs/reasoning).

Le cache tient compte de la version du contrat et des métadonnées utilisées, notamment de la valeur et de l'échelle des notes. Le nombre de votes est volontairement exclu : il change en continu sans modifier les faits du rapport. La commande compare aussi les extraits et les candidats reçus avant de réutiliser un résultat. `--refresh` relit les données, mais ne force pas un nouvel appel si elles sont identiques. Les requêtes identiques en cours partagent un seul appel IA.

## Planification sur Render

Le fichier `render.yaml` déclare un Render Cron Job quotidien, `aniworth-community-analysis`. Il réutilise les variables d'environnement du service web (base de données, fournisseur IA, sources) et exécute chaque jour :

```sh
npm run db:migrate
npm run retention
npm run community:prepare -- --limit 5 --generate
```

Le job démarre avec `npm ci --include=dev && npm run db:generate`. Aucune visite publique ne déclenche de génération payante : la route de lecture et le rendu HTML ne consultent que le cache. Pour produire un lot immédiatement, lancer la même commande depuis un one-off job Render ou depuis le Cron Job. Le service web gratuit ne propose ni Shell ni SSH : le premier lot peut aussi être lancé depuis un poste avec l'URL PostgreSQL externe (voir la section suivante), sans job Render payant. Les rapports préparés deviennent visibles sans redéploiement, après le délai de cache mémoire de 60 secondes au maximum.

Si le Cron Job est créé manuellement dans le dashboard Render plutôt que par le Blueprint, lui donner les mêmes variables `DATABASE_URL`, `SESSION_SECRET`, `PUBLIC_URL`, `CORS_ORIGIN`, `AI_*` et `*_ENABLED` que le service web, puis vérifier les logs du premier lancement.

## Lecture et référencement

`GET /api/v1/anime/:id/community-analysis` renvoie `{status: "ready", report}` ou `{status: "not_prepared", report: null}`. Cette route ne consulte pas les avis et ne demande jamais une génération. Aucun point d'entrée public ne permet de dépenser le budget de préparation.

Le rendu HTML serveur inclut le consensus, les listes, les profils et les preuves d'un rapport valide. Le navigateur reçoit le même objet au démarrage. Les titres et descriptions de la fiche anglaise utilisent les métadonnées préparées ; les URL canoniques existantes restent stables. Les données `Article` sont présentes uniquement lorsqu'un rapport est visible.

La qualité, les liens internes et la valeur ajoutée peuvent améliorer le référencement. Un nombre de mots, un texte inédit ou l'utilisation d'une IA ne garantissent ni l'indexation ni un classement Google. Aucun résultat de détecteur d'IA n'est promis.

## Vérification

Les suites `community-analysis*.test.ts` et `community-analysis-ui.test.tsx` couvrent la préparation, les citations, les comparaisons, le cache sur disque et PostgreSQL, les limites SEO, le rendu serveur et les états de la fiche. `npm run test:db -- tests/community-analysis-database.test.ts` vérifie la migration et la persistance réelle sur une base PostgreSQL éphémère. Tous leurs enregistrements sont des données de test identifiées ; aucun article de test ne doit être placé dans le cache public.

## Préparation depuis un poste avec la base Render externe

Le service web gratuit n'a pas de Shell. Pour un lot initial sans job Render payant, lancer la préparation depuis la machine de l'opérateur avec l'URL PostgreSQL externe (ajouter `?sslmode=require`) et un délai de base plus long. Le mode `--live` lit la fiche et les avis publics afin de produire le même `contextHash` et le même identifiant canonique que la page ; sans lui, un poste qui n'a pas les mêmes fournisseurs que la production peut écrire un rapport que la fiche refusera comme périmé.

```powershell
$env:PUBLIC_URL='https://aniworth.com'
$env:DATABASE_URL='postgresql://.../aniworthdb?sslmode=require'
$env:COMMUNITY_ANALYSIS_DATABASE_TIMEOUT_MS='30000'
$env:JIKAN_ENABLED='false'
npm run community:prepare -- --live --limit 5 --generate
```

`PUBLIC_URL` doit être une URL HTTPS publique. `--live` utilise les routes publiques en lecture seule ; aucune visite ne déclenche de génération. `COMMUNITY_ANALYSIS_DATABASE_TIMEOUT_MS` reste à `1500` par défaut pour le service web ; la valeur `30000` ne concerne que ce type de tâche d'opérateur. Les rapports sont visibles sans redéploiement après le délai de cache mémoire de 60 secondes au maximum.

Le Cron Job Render peut continuer à utiliser les fournisseurs locaux du service : le script résout désormais l'identité canonique de la fiche avant d'écrire. Le mode `--live` est recommandé pour un poste externe dont la configuration de fournisseurs diffère de la production.

## Génération à la demande (facultative)

Par défaut, aucune visite publique ne déclenche de génération : les rapports sont
préparés par l’exploitant (lots ou Cron). Pour que le regard AniWorth soit créé et
enregistré dès qu’un visiteur consulte un anime qui n’en a pas encore, activer l’option :

```dotenv
COMMUNITY_ANALYSIS_ON_DEMAND=true
COMMUNITY_ANALYSIS_ON_DEMAND_DAILY_LIMIT=30
```

Lorsque cette option est active, la consultation d’une fiche sans rapport valide
planifie une génération en arrière-plan, bornée :
- un seul vol en cours par anime (pas de doublons payants sur une même fiche) ;
- un budget quotidien (30 par défaut) ; au-delà, les nouvelles requêtes attendent le lendemain ;
- un délai de refroidissement de six heures après un échec pour le même titre.

La génération exige un fournisseur génératif (`AI_PROVIDER=openai-compatible` ou
`ollama`) et une clé serveur. La page se charge immédiatement avec l’état « non
préparé » ; le rapport devient visible au prochain rechargement ou nouvel affichage
après ≤ 60 s (cache mémoire). Les lectures publiques restent sans effet quand
l’option est désactivée.
