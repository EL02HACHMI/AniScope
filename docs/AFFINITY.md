# Affinité personnelle expliquée par IA

La fiche anime propose un questionnaire libre (10–800 caractères) décrivant les goûts et les éléments à éviter. Le bouton « Estimer mon affinité » déclenche volontairement une analyse. Aucun compte n'est requis. L'accueil conserve uniquement sa recherche et son fond anime.

## Interprétation

Le nombre de 0 à 100 est un **indice subjectif proposé par le modèle**, sans calibration statistique. Il ne mesure ni la probabilité de visionnage ni la probabilité d'aimer l'anime. Il ne reprend pas la note moyenne du public. Aucun historique de visionnage n'est supposé. Le texte confronte les goûts déclarés aux avis disponibles, précise les limites et affiche des raisons favorables et des réserves, avec les avis sources.

Le modèle reçoit le titre, les genres, le format, le synopsis limité à 3 000 caractères, les préférences et jusqu'à AI_MAX_REVIEWS avis de la première page disponible, limités à 3 000 caractères chacun. Seuls les avis comportant au moins 30 caractères sont retenus. AI_MIN_REVIEWS (5 par défaut) sont nécessaires. L'échantillon est limité et potentiellement biaisé. Les autorisations et restrictions d'accès des fournisseurs continuent de s'appliquer.

## API

`POST /api/v1/anime/:id/affinity`

```json
{"language":"fr","preferences":"J’aime les aventures et les personnages travaillés, mais pas les combats répétitifs."}
```

`language` : fr/en/ar (fr par défaut). Réponse : `percentage`, `explanation`, `reasons[]`, `cautions[]`, `model`, `analyzedAt`, `sampleSize`, `evidence[]`. Chaque raison/réserve contient `text` et `reviewIds`. Les références sont validées contre l'échantillon ; un ID inconnu ou une sortie hors schéma est refusé. Les liens et auteurs viennent du serveur, jamais du modèle. Le contrôle des IDs ne garantit pas à lui seul la justesse sémantique de l'explication.

Erreurs : 400 paramètres invalides ; 503 AI_DISABLED ; 422 INSUFFICIENT_SAMPLE ; 429 limite atteinte ; 502 sortie/provider IA invalide. Le budget journalier et le verrou de concurrence sont communs à la synthèse des avis et à l'affinité. Cette route est également limitée à 10 requêtes/heure/IP. Aucun score de remplacement n'est fourni.

En mode `local` par défaut, les textes restent sur le serveur AniWorth. Des représentations sémantiques des goûts sont temporairement mises en cache en mémoire pendant 10 minutes, sans enregistrement dans le compte ou en base. En mode `ollama` ou `openai-compatible`, les préférences sont envoyées à l’endpoint configuré après soumission ; la conservation de ce fournisseur dépend de sa configuration. Le formulaire décrit le mode actif. Le résultat reste dans l’état de la page. Un changement de goûts, de langue ou de fiche efface l’estimation ; une réponse tardive ne remplace pas une estimation portant sur de nouveaux goûts.

## Configuration actuelle

`AI_PROVIDER=local` utilise `Xenova/paraphrase-multilingual-MiniLM-L12-v2` à la révision `2c4055b12046f11709e9df2c122e59ffbdc2f900`, quantifié q8 sur CPU. Le modèle doit être préparé avec `npm run ai:prepare` ; le lanceur de développement le fait automatiquement au premier démarrage. Il s’agit d’une comparaison sémantique et d’une synthèse extractive, sans génération libre de type LLM.

L’indice local combine 40 % de similarité avec les métadonnées et 60 % avec les extraits d’avis, puis retire jusqu’à 35 points selon les éléments explicitement évités. La formule, les références et les limites sont affichées dans le résultat. Les négations FR/EN/AR sont traitées par des règles linguistiques limitées ; elles ne constituent pas une compréhension parfaite des préférences.

Sans modèle préparé ni source d’avis fonctionnelle, le bouton reste désactivé ou une erreur explicite est affichée. Les tests déterministes sont identifiés TEST FIXTURE. Une validation réelle avec le modèle et 20 avis Tenrai est conservée dans [LIVE_UI_VALIDATION.json](LIVE_UI_VALIDATION.json).

En développement uniquement, les deux noms de boucle locale localhost/127.0.0.1 sont acceptés sur le port configuré pour permettre l'utilisation du serveur Vite. En production, l'origine configurée reste exacte.
