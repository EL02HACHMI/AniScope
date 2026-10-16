# Audit technique — Avis Anime Slayer pour AniWorth

Date : 16 octobre 2026 (Europe/Paris). Statut : accès aux avis et droits de réutilisation **non confirmés** ; aucun adaptateur Anime Slayer créé ou activé.

## 1. Périmètre et preuve locale

APK fourni : `C:\Users\Utilisateur\Downloads\Anime_Slayer_V1.5.5.apk`, 13 788 550 octets. SHA-256 : `19194389f5048345a2829be669690ccbe9290165246de61be281a9cd6015cf7f`. L’inventaire ZIP contient 1 384 entrées, `classes.dex`, `classes2.dex` et `META-INF/CERT.RSA`. Le manifeste indique package `com.anslayer`, versionName `1.5.5`, versionCode `41`, compileSdkVersion `31`.

Ces métadonnées identifient le fichier examiné ; elles ne prouvent ni sa provenance officielle, ni son intégrité par rapport à une publication de l’éditeur. La signature de l’éditeur n’a pas été authentifiée. Preuve reproductible enregistrée dans [ANIME_SLAYER_APK_EVIDENCE.json](ANIME_SLAYER_APK_EVIDENCE.json).

### JADX et observation Android

JADX, Java et adb ne sont pas disponibles sur PATH. Android Studio et le SDK Android n’ont pas été trouvés aux emplacements Windows usuels vérifiés. Aucun appareil/processus Android n’est disponible pour une observation normale avec Network Inspector. Pas d’émulation, d’exécution de l’APK, d’installation d’un certificat, de proxy d’interception ou de modification du binaire.

Le site App-Mo renvoie vers anslayer.com pour AnimeSlayer. Les [conditions publiées](https://anslayer.com/terms.html) interdisent l’extraction du code et décrivent une utilisation personnelle non commerciale. La [politique de confidentialité](https://anslayer.com/privacy.html) n’accorde pas de licence de réutilisation des commentaires. L’applicabilité précise de ces conditions à l’APK local et une éventuelle exception légale ne sont pas établies par cet audit. En l’absence d’une autorisation confirmée, la décompilation JADX n’a donc pas été engagée. Aucune extraction de classes, modèles, chaînes DEX, secrets ou endpoints privés n’a été effectuée pendant cet audit.

La [documentation Android Network Inspector](https://developer.android.com/studio/debug/network-profiler) décrit une observation sur appareil/processus sélectionné et des limites selon les bibliothèques réseau. Ici cette étape n’a pas pu être réalisée. L’absence de capture n’est pas une preuve de l’absence d’un service de commentaires.

## 2. Sources et requêtes effectivement observées

Les codes ci-dessous proviennent de requêtes HTTP réellement exécutées, sans authentification, sans cookie utilisateur et sans relance après un refus. Horodatages UTC, type MIME et empreintes des réponses : [ANIME_SLAYER_NETWORK_EVIDENCE.json](ANIME_SLAYER_NETWORK_EVIDENCE.json). Les pages publiques ne sont pas des endpoints d’avis.

| URL | Méthode / paramètres | HTTP réel | Format observé | Authentification / preuve d’avis |
|---|---|---|---|---|
| https://app-mo.com/ | GET, aucun | 200 | HTML de présentation | Pas d’authentification envoyée ; lien vers anslayer.com, aucune réponse d’avis |
| https://anslayer.com/terms.html | GET, aucun | 200 | HTML des conditions | Pas d’authentification envoyée ; aucune API/structure JSON d’avis établie |
| https://anslayer.com/privacy.html | GET, aucun | 200 | HTML de confidentialité | Pas d’authentification envoyée ; aucune autorisation d’import d’avis établie |
| http://127.0.0.1:5173/api/v1/config | GET, aucun | 200 | JSON, authEnabled=false, aiEnabled=false | Configuration publique AniWorth, pas des avis Anime Slayer |
| http://127.0.0.1:5173/api/v1/providers/status | GET, aucun | 200 | JSON providers[] ; AniList et MAL désactivés/effectivement non configurés | Diagnostics AniWorth, pas une preuve d’accès au catalogue distant |
| http://127.0.0.1:5173/api/v1/search?q=attack%20on%20titan&limit=3 | GET, q=attack on titan, limit=3 | 200 | JSON items=[], avertissement d’absence de source autorisée | Aucun anime ni avis récupéré |

### Matrice des données Anime Slayer

| Catégorie | URL/méthode | Paramètres / JSON | HTTP réel | Authentification | Preuve / limite |
|---|---|---|---|---|---|
| Avis écrits portant sur un anime | Non identifié | Non observés | Non exécuté | Inconnue | Aucun texte d’utilisateur récupéré ; aucun droit de republication ou d’analyse IA confirmé |
| Notes globales / votes | Non identifié | Non observés | Non exécuté | Inconnue | Ne pas confondre une moyenne avec des avis écrits |
| Commentaires d’épisodes | Non identifié | Non observés | Non exécuté | Inconnue | Aucun écran/modèle confirmé ; ne pas attribuer un commentaire d’épisode à un avis global |
| Catalogue / synopsis | Non identifié | Non observés | Non exécuté | Inconnue | Le nom du package et les pages marketing ne constituent pas une API de catalogue |

Aucun endpoint n’est supposé à partir d’un nom de domaine. Pas de réutilisation de jeton incorporé à l’application, de contournement d’authentification, de signature, de certificat ou de protection réseau. Aucune donnée personnelle d’utilisateur n’est conservée dans ces preuves.

## 3. Validation des droits et décision d’intégration

Aucune API documentée de commentaires Anime Slayer ni autorisation explicite de consultation automatisée, republication, conservation ou analyse IA n’a été établie dans les sources consultées. Cela ne démontre pas qu’aucune API/autorisation n’existe : la vérification reste incomplète.

**Décision : pas d’adaptateur Anime Slayer à ce stade.** Les conditions de l’étape 4 ne sont pas remplies. Les commutateurs fournisseurs, permissions, secrets et configuration d’authentification restent inchangés.

Pour poursuivre, obtenir auprès de l’éditeur : confirmation de l’identité/package et de la version autorisée ; accord d’audit/décompilation le cas échéant ; documentation de l’API ; credentials dédiés ; catégories d’avis concernées ; droit d’affichage des textes et pseudonymes ; usage IA et transferts à un fournisseur ; attribution ; quotas, conservation et procédure de suppression. Aucune demande n’a été envoyée à l’éditeur par cet audit.

## 4. Alternatives concrètes

- Configurer MyAnimeList avec un Client ID valide pour la recherche, le synopsis, les scores et les recommandations déjà pris en charge. Cet adaptateur ne fournit pas de textes d’avis via les endpoints actuels.
- Utiliser AniList seulement après confirmation des permissions adaptées à ce produit, et résoudre avec le fournisseur le refus réseau déjà constaté ; aucune tentative de contournement.
- Étudier une API publique autorisée comme nouvelle source, avec vérification des conditions, provenance et limites, puis décision explicite avant activation. Une API accessible sans clé ne donne pas automatiquement un droit de republier tous ses textes.
- Import manuel de données dont le titulaire autorise effectivement la réutilisation, avec source, date, licence et suppression ; aucun import d’un export douteux.
- Avis déposés directement dans la communauté AniWorth, avec PostgreSQL et authentification configurés ; aucun faux avis de démonstration en production.

## 5. Vérification séparée

1. **Tests unitaires :** les tests existants valident les adaptateurs AniList/MAL, l’analyse, les preuves et les erreurs sur fixtures. Ils ne testent pas un adaptateur Anime Slayer inexistant. Le bilan de la présente livraison est consigné séparément dans VALIDATION.md.
2. **Données de démonstration :** uniquement les fixtures de test explicites ; aucune donnée Anime Slayer de démonstration affichée comme réelle.
3. **Réseau réellement exécuté :** les six GET du tableau ci-dessus ; aucune requête à un endpoint privé/de commentaires Anime Slayer. Les anciennes tentatives AniList/MAL décrites dans API_CHECK.md sont historiques, pas de nouvelles captures Anime Slayer.
4. **Avis réellement récupérés depuis Anime Slayer : 0.** Aucun avis publié, importé ou utilisé pour entraîner/analyser un modèle.
5. **Autorisations restantes :** provenance de l’APK, audit poussé si autorisé, accès API et licence de réutilisation des avis, y compris analyse IA, attribution et conservation.

## 6. Pourquoi la recherche AniWorth est vide

La requête exacte « attack on titan » ne peut interroger aucun catalogue utilisable. AniList est désactivé en attente de permission et MyAnimeList n’a pas de MAL_CLIENT_ID. Il ne s’agit pas d’un titre introuvable. L’IA et la base communautaire ne sont pas configurées non plus. Aucun changement de couleur, de police ou de code de correspondance des titres ne peut remplacer ces accès manquants. L’interface doit signaler un blocage de configuration, et non inciter à réessayer d’autres noms d’anime.

## 7. Vérifications complémentaires après le rapport initial

Le fichier SEARCH_RUNTIME_CHECK.json confirme sur le serveur actif : « attack on titan », « Naruto » et « One Piece » renvoient HTTP 200, items vide et `availability: not_configured`. Ce champ ajouté distingue désormais un catalogue non configuré d'une recherche réellement exécutée sans correspondance. Ces appels restent locaux et ne récupèrent aucun anime distant.

Une alternative indépendante, Jikan, a été étudiée séparément, sans activation dans AniWorth. La documentation OpenAPI officielle liée depuis https://docs.api.jikan.moe/ documente GET /anime et ses paramètres q/limit/sfw. Une seule requête publique de catalogue a été tentée : https://api.jikan.moe/v4/anime?q=attack%20on%20titan&limit=3&sfw=true. Résultat : URLError, aucun statut HTTP ni corps de réponse observé, aucun résultat récupéré. Le détail sous-jacent de cette erreur n'a pas été conservé par la sonde ; cette limite est explicitée dans PUBLIC_CATALOG_PROBE.json. Aucun nouvel essai ni contournement. Ce résultat ne permet pas de conclure à une panne générale de Jikan. Aucun avis demandé, aucun lien avec les commentaires Anime Slayer établi. La licence du code Jikan ne doit pas être assimilée à un droit général de réutilisation des textes de tiers.
