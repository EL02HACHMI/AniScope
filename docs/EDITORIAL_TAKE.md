# AniWorth's take

La prise courte apparaît sous le verdict dans le héros de la fiche. Sa voix est
celle d'un **critique exigeant mais juste**, en anglais : une idée directrice,
un détail concret et une recommandation assumée. Elle reste explicitement
étiquetée « Editorial opinion ».

## Génération et calcul

- Le champ `take` est produit dans l'appel d'évaluation existant, avant les sept
  critères et le résumé pour éviter de simplement reformuler ce dernier.
  Aucun appel de réécriture ni de correction supplémentaire.
- Le contrat public est `editorialTake?: { text, citedReviewIds } | null`.
  Le draft IA est `take: { text, evidenceIds } | null`. Le serveur déduit les
  reviews citées à partir des identifiants d'extraits sélectionnés.
- Le calcul des critères et du Worth It Score conserve ses règles. La prose et
  les citations éditoriales ne sont pas des entrées de ces calculs. Un test
  compare exactement les résultats avec et sans la prise pour le même draft.
- Le changement de prompt peut faire varier les jugements du modèle comme toute
  nouvelle génération ; l'absence d'effet sur les formules ne garantit pas des
  générations identiques.
- Le budget `AI_DAILY_LIMIT`, la concurrence unique et la température 0 restent
  ceux de `requestAI`. Le texte supplémentaire consomme des tokens dans le même
  appel, sous la limite `AI_MAX_OUTPUT_TOKENS`.

Le cache IA dure six heures et inclut la version du prompt, le fournisseur, le
modèle et les entrées exactes de génération. Les drafts contenant une prise valide
sont également conservés dans `.local/evaluations/`, partagé par le CLI et le
serveur sur le même système de fichiers. Les routes AniList et canonique peuvent
réutiliser le même draft lorsque leurs échantillons sont identiques. Chaque lecture
revalide le draft et ses références face aux reviews courantes.

Le cache de la réponse publique dure trente minutes. Après l'import d'un aperçu,
redémarrer le serveur pour vider une réponse déjà calculée sans prise, puis
recharger la page. Le cache partagé reste disponible jusqu'à son expiration
initiale ; `npm run retention` supprime ses fichiers expirés. Sur un hébergement
à stockage éphémère, ces fichiers ne survivent pas nécessairement au déploiement.

### Mise en service retenue : à la demande

Aucun lot n'est pré-généré. Chaque fiche produit sa prise lors de sa première
évaluation, dans l'appel déjà nécessaire au verdict : il n'y a pas de requête
supplémentaire ni de temps d'attente ajouté pour le visiteur au-delà de cette
évaluation. La couverture progresse donc avec les visites.

Deux plafonds s'appliquent, et le plus bas gagne : `AI_DAILY_LIMIT` (30 appels
par jour par défaut, une seule génération à la fois) et le quota du fournisseur
(avec Groq gratuit, environ 6 200 tokens par fiche pour 8 000 tokens/minute et
200 000/jour, soit une trentaine de fiches par jour). Au-delà, la fiche affiche
le verdict déterministe sans prise, sans erreur visible. Le résultat déterministe
reste ensuite en cache public pendant trente minutes : une nouvelle tentative
n'a lieu qu'après ce délai.

Pour élargir la couverture, augmenter `AI_DAILY_LIMIT` si le fournisseur le
permet, ou pré-générer un lot hors ligne avec `--interval-ms` puis importer les
rapports via `--reuse-report`. Une fiche sans prise valide reste normale : elle
n'est pas un échec de publication.

## Conditions de publication

L'évaluation doit être autorisée à utiliser l'IA, avec un modèle configuré et au
moins trois reviews utilisables dans l'échantillon. Le résumé des critères exige
au moins deux critères IA validés. La prise possède ses propres extraits vérifiés :
elle peut donc accompagner le score de base si les affinements IA des critères
ont été rejetés, sans remplacer ce score.

La prise passe ensuite ses propres contrôles :

1. Texte de 60 à 700 caractères, anglais selon le détecteur commun de l'application.
2. Présence d'un jugement assumé avec « we », absence des noms de fournisseurs et
   des formulations éditoriales interdites.
3. Un à cinq identifiants d'extraits issus de `editorialEvidence`, préparés par le
   serveur. Le modèle sélectionne leurs IDs ; il ne recopie aucune citation.
4. Chaque ID sélectionné doit appartenir à la liste fournie pour cet échantillon.
   Une référence inconnue rejette la prise entière, même si les autres sont valides.
5. Les `citedReviewIds` publics sont déduits et dédupliqués côté serveur : plusieurs
   extraits d'une même review ne gonflent pas le nombre de reviews affiché.
6. Aucune séquence de douze mots consécutifs recopiée des extraits sélectionnés :
   la prise doit être une interprétation originale, pas un collage de citations.
7. Pas de guillemets dans la prose éditoriale : les réserves sont reformulées
   avec notre vocabulaire, plutôt que présentées comme des citations de reviews.

`editorialEvidenceFor` extrait des phrases pertinentes via les critères existants,
dans les 3 000 premiers caractères de chaque review. La sélection est répartie
entre les reviews et les critères, avec un budget cible de 24 extraits. Chaque
passage doit être retrouvé dans le texte fourni après normalisation Unicode,
des espaces, de la casse et de la ponctuation typographique. Son ID lisible, par
exemple `r2-characters`, identifie la position de la review et le critère dans cet
échantillon précis ; il ne sert pas d'identifiant global. Le schéma limite les IDs
à cette liste et autorise `take: null` ; sans extrait disponible, seul `null` est
autorisé. Le modèle ne peut pas fournir ses propres citations ou IDs de reviews.
Les blocs de spoilers `~!…!~` sont écartés des extraits éditoriaux. Le prompt demande
de parler de mise en scène, de rythme ou de relations, sans raconter les événements
ni les transformations des personnages, même quand les sources les décrivent.

Un champ `take` mal formé ne rejette pas les critères valides. Si la génération
échoue ou si la prise est rejetée, l'interface n'affiche pas ce bloc. Le verdict
et les autres informations disponibles restent rendus.

La présence d'un extrait dans une review vérifie sa provenance, pas à elle seule
la justesse de chaque interprétation. La relecture des textes face aux sources
fait donc partie du réglage de la voix, notamment pour les spoilers, les
généralisations et les recommandations trop enthousiastes.

## Régler la voix, étape par étape

### 1. Générer un aperçu

Utiliser le fournisseur déjà configuré dans `.env` :

```powershell
$env:AI_DEBUG = "true"
npm run editorial:preview -- anilist:16498 --output=editorial-review.json
```

Plusieurs IDs peuvent être fournis ; ils sont traités séquentiellement. La
commande utilise de vrais avis et jusqu'à un appel IA par fiche éligible. Elle
affiche le **verdict des reviews sur 10**, distinct du Worth It Score public sur
100. Le rapport contient le draft IA (y compris les prises rejetées), le résultat
validé, les extraits serveur dans `editorialEvidence` et les textes réellement
fournis au modèle avec leurs IDs et leurs URLs. Pour relire une prise, rapprocher
`draft.take.evidenceIds` de `editorialEvidence`, puis vérifier les affirmations
face aux passages sélectionnés, sans nouvel appel.
La version du prompt, les limites configurées et les éventuelles erreurs de
chargement des fiches sont également conservées dans le rapport.

Une prise absente donne un code de sortie non nul. `AI_DEBUG=true` indique si le
blocage vient du fournisseur, des critères ou de la validation éditoriale. En cas
de HTTP 429, respecter la limite du fournisseur avant de relancer ; le script ne
fait pas de retry automatique. Conserver le rapport localement plutôt que de
versionner les textes complets de reviews.

Pour un lot sur un fournisseur limité en tokens par minute, ajouter
`--interval-ms=65000` pour espacer les fiches. Le délai est facultatif, entre
0 et 600 000 ms ; il ne déclenche aucun appel supplémentaire.

Pour rendre disponible au site un rapport réel déjà généré, sans nouvel appel IA :

```powershell
npm run editorial:preview -- anilist:20623 --reuse-report=editorial-review-v15-parasyte.json
```

L'import exige le prompt et le modèle courants, un rapport de moins de six heures,
les mêmes IDs et textes de reviews dans le même ordre, ainsi qu'une prise qui passe
les contrôles. L'empreinte complète est aussi comparée lorsqu'elle figure dans le
rapport. Un refus d'import ne lance aucune génération de remplacement. L'import
conserve la date initiale et ne prolonge pas la rétention.

### 2. Relire cinq profils différents

Pour chaque texte, vérifier :

- Une opinion identifiable dès le début, plutôt qu'une liste de qualités.
- Un détail spécifique confirmé dans les reviews citées.
- Aucun événement inventé, spoiler, faux consensus ou expérience personnelle prétendue.
- Une critique proportionnée : pas de défaut fabriqué pour équilibrer un éloge.
- Une conclusion utile au spectateur, sans répéter le verdict ni contredire son sens.
- Une formulation distincte des quatre autres prises.

### 3. Ajuster une règle à la fois

Le guide de voix et ses exemples se trouvent dans `server/evaluation.ts`.
Modifier le guide selon les défauts observés, puis incrémenter `PROMPT_VERSION`.
Les exemples servent au registre, pas de banque de faits à recopier.
Commencer par le prompt et des exemples relus ; réserver un éventuel fine-tuning
à une incohérence persistante sur un corpus plus large.

### Bilan de calibration du 2 novembre 2026

Les essais utilisent `openai/gpt-oss-120b`, huit reviews maximum et un plafond
de sortie de 3 500 tokens. Attack on Titan et Steins;Gate ont été relus et leur
voix courte **v14 a été approuvée par l'utilisateur**. Le prompt courant **v15**
renforce deux règles constatées pendant la relecture : aucune promesse de payoff
sans passage explicite, et aucune citation entre guillemets dans la prise.

| Fiche | Version | Relecture éditoriale |
| --- | --- | --- |
| Attack on Titan | v14 | Voix approuvée. L'observation visuelle s'appuie sur la fluidité et les détails ; la référence aux personnages est superflue. |
| Steins;Gate | v14 | Voix approuvée. Les passages décrivent des personnages distincts et l'empathie qu'ils suscitent. |
| Fullmetal Alchemist: Brotherhood | v15 | Une prise a passé les contrôles. La progression vers la fin est désormais explicite dans `r4-pacingImmersion`, contrairement à l'essai v14. Le texte reste surtout centré sur le début lent ; la mention de worldbuilding dépasse la précision des deux passages retenus. |
| Death Note | v15 | Les deux essais, y compris l'essai différé, ont renvoyé `take: null`, sans erreur fournisseur ni rejet local. Aucune prise v15 à publier. L'ancien texte v14 avec guillemets est maintenant refusé par le validateur. |
| Parasyte -the maxim- | v15 | L'essai différé a réussi. La réserve visuelle s'appuie sur `r2-visualDirection`, qui critique particulièrement l'animation après les premiers épisodes ; `r6-characters` loue l'écriture des personnages. Le compromis est cohérent avec ces passages. « Flawless artwork » reste une formulation trop absolue pour une voix mesurée. |

Les sept scores IA des drafts FMAB, Parasyte et des deux drafts Death Note v15
sont à `null` : les résultats déterministes sont conservés, y compris lorsqu'une
prise valide accompagne FMAB ou Parasyte. Une absence volontaire de prise et un
refus du fournisseur ne sont donc pas comptés comme une validation éditoriale.

Les essais différés sont terminés. La calibration des cinq fiches reste
**partielle** : Death Note n'a pas de prise v15, et les réserves de relecture sur
FMAB et Parasyte restent documentées ci-dessus. Les références sont vérifiées
automatiquement ; la fidélité des interprétations est relue séparément. Les rapports
bruts restent locaux (`editorial-review-v14.json`, `editorial-review-v15-remaining.json`,
`editorial-review-v15-parasyte.json` et `editorial-review-v15-death-note.json`), hors du dépôt.

### Vérification du raccordement au site le 3 novembre 2026

La première visite locale de Parasyte renvoyait une évaluation sans `editorialTake` :
les rapports CLI n'étaient pas partagés avec le serveur web. Le cache de drafts
partagé corrige ce défaut. L'aperçu réel Parasyte v15 a été revalidé et importé ;
l'API canonique et le navigateur affichent maintenant la même prise sous **Watch**,
avec deux reviews citées et un Worth It Score de **81/100**. Aucune réponse de test
n'est injectée dans ce parcours. Les autres fiches exigent leur propre prise valide.

### 4. Vérifier avant publication

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e:offline
```

Les tests ciblés sont `tests/evaluation-ai.test.ts`,
`tests/detail-page.test.tsx` et `tests/e2e/journey.spec.ts`. Ils couvrent les
citations, le repli en cas de prise invalide, l'indépendance du score, le cache,
l'affichage conditionnel et la lisibilité du héros sur mobile et bureau.
