# Analyse éditoriale : architecture et audit

## Avant modification

La fiche (`src/pages/DetailPage.tsx`) affichait directement le résultat de `GET /anime/:id/summary`. `server/ai.ts` valide des constats positifs/négatifs et leurs IDs ; `server/local-ai.ts` sélectionne des extraits par similarité multilingue. Cette analyse n’exprimait ni compromis, ni conditions de visionnage, ni niveau de confiance justifié. Les durées et nombres d’épisodes n’étaient pas normalisés. Les liens existaient mais n’ouvraient pas les preuves dans le contexte d’un argument.

## Architecture retenue

- Préserver `/summary`, l’affinité, les routes et l’état actuel des comptes désactivés.
- Ajouter `POST /anime/:id/editorial` : langue, préférence facultative, exclusion des spoilers par défaut.
- Séparer le contrat partagé Zod, la sélection et validation des sources côté serveur, la génération via le service IA existant et le composant éditorial React.
- Dédupliquer avant sélection ; exclure les spoilers identifiés ; borner les extraits fournis au modèle.
- Faire générer des arguments référencés, jamais des citations. Le serveur prépare les citations depuis les textes reçus. Rejeter les IDs absents, les débats sans soutien et les recommandations personnalisées sans préférence.
- Calculer le verdict à partir des arguments contradictoires, de leur importance et des recommandations explicites de la source. Les notes et la popularité ne servent pas de verdict automatique.
- Calculer épisodes × durée uniquement à partir des métadonnées disponibles, sans supposer une durée standard. Distinguer la durée annoncée d’une série terminée.
- Afficher une lecture limitée si l’échantillon est insuffisant ou si seul le modèle local extractif est configuré. Ne pas faire passer une extraction pour une rédaction générative.
- Conserver un cache mémoire borné et un hachage incluant langue, préférence, filtre et sources ; ne pas enregistrer les préférences sur disque.

## Vérifications prévues

Contrôler plusieurs profils d’échantillons, doublons, citations exactes, spoilers identifiés, absence de métadonnées, erreurs IA et non-régression de la route historique. Tester les sources dépliables, la personnalisation, les états de chargement/erreur, le mobile et l’arabe/RTL. Distinguer fixtures et requêtes réelles dans le compte rendu final.

## Règles et limites de la décision

Le verdict est une règle éditoriale explicite, pas une probabilité scientifiquement calibrée. La priorité nécessite une confiance modérée, au moins 60 % de recommandations renseignées à la source, au moins 75 % de favorables parmi celles-ci, une force majeure documentée et aucune réserve majeure. Des forces et risques majeurs accompagnés d’un compromis conduisent à un verdict conditionnel. « Pas prioritaire » exige des préférences explicites et un rapprochement documenté avec un risque majeur. Sans introduction documentée, sans assez d’avis ou en mode extractif, le verdict reste limité. La note globale et la popularité ne participent pas à ce calcul.

La confiance ne peut pas dépasser « modérée » avec cette première page. Elle reste faible en dessous de dix avis, avec moins de trois auteurs identifiables, lorsque plus de la moitié des textes sont tronqués ou en mode local. Plusieurs adaptateurs MyAnimeList sont comptés comme une seule plateforme. L’interface indique le nombre de références citées pour un argument sans le transformer en fréquence dans toute la communauté.

Les citations affichées sont des sous-chaînes des textes effectivement reçus. Le modèle ne fournit pas de champ de citation ; la validation rejette aussi les références inconnues. Cela empêche les fausses références mais ne garantit pas automatiquement la justesse sémantique de toute interprétation générée. Les contextes et liens originaux restent accessibles pour cette vérification.

Les durées sont normalisées depuis les champs réellement disponibles du fournisseur actif Tenrai/Jikan. Sans nombre d’épisodes ou durée lisible, aucun total n’est inventé. Les niveaux d’engagement sont des repères AniWorth : jusqu’à quatre heures, jusqu’à vingt heures, puis engagement long. Ils ne préjugent ni du rythme narratif ni d’un épisode décisif.

## Essais réels et compte OpenAI

Le 16 octobre 2026, les métadonnées, avis et la nouvelle route éditoriale ont répondu HTTP 200 pour Frieren, School Days et Ex-Arm, chacun avec vingt avis exploitables et des extraits vérifiés. Il s’agit de la lecture **locale extractive**, pas de la rédaction générative. Voir [les preuves réseau locales](LIVE_EDITORIAL_LOCAL_VALIDATION.json).

L’appel OpenAI réel a d’abord révélé un problème de contrat JSON : le mot JSON doit aussi être présent dans l’entrée effective. Le client commun a été corrigé conformément à la [documentation OpenAI](https://help.openai.com/en/articles/8555517-function-calling-in-the-openai-api). L’appel suivant a renvoyé **HTTP 429 `credit_balance_exhausted`**. Aucun résultat génératif réel n’a été récupéré ; aucun nouvel appel payant n’a été tenté après ce refus. Voir [le résultat de validation OpenAI](LIVE_EDITORIAL_VALIDATION.json). Les contrôles de références et l’affichage génératif ont été testés avec des fixtures explicitement identifiées.

Pour utiliser la rédaction complète, l’exploitant doit créditer le projet OpenAI, puis choisir un fournisseur génératif dans `.env` (`AI_PROVIDER=openai-compatible`, `AI_MODEL=gpt-6-luna`, clé serveur existante) et redémarrer le serveur. Un serveur Ollama déjà configuré est aussi pris en charge par le service existant. Le fournisseur actuel reste `local` ; aucune facturation, permission ou limite de crédit n’a été modifiée. Le plafond quotidien des traductions est distinct et n’a pas été réinitialisé.

## Vérifications effectuées

- 69 tests réussis avec PostgreSQL réel, dont neuf tests de l’éditorial ; la route de synthèse historique et les anciennes données communautaires restent couvertes.
- 19 parcours Chromium hors réseau réussis sur le build réel avec fixtures explicitement marquées : sources dépliables, exactitude des extraits de test, navigation, préférences, filtre de spoilers, absence de runtime inventé, erreurs traduites, RTL et mobile, graphiques inchangés.
- Un parcours Chromium sur le serveur réel, sans interception, a analysé School Days en mode local, ouvert les sources et vérifié ordinateur/mobile sans erreur JavaScript.
- TypeScript, build et lint vérifiés. La rédaction générative complète a uniquement été vérifiée sur fixtures, faute de crédit OpenAI ; sa qualité sémantique sur plusieurs titres réels reste donc à valider après alimentation du compte.
