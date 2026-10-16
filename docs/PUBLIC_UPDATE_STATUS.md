# État de la nouvelle édition publique

Mise à jour du 16 octobre 2026, après le commit public `f59bd22`. Ce rapport concerne le retrait des comptes/favoris, la nouvelle fiche, les traductions et le SEO. Les validations de l’ancienne édition restent des preuves historiques distinctes.

## Réalisé dans le code

- Navigation, formulaires de compte, favoris et publication d’avis retirés de l’interface ; `/account` redirige vers l’accueil. Les anciens endpoints privés répondent 410 en mode public (`CATALOG_ONLY=true`). Les données locales existantes ne sont pas supprimées.
- Démarrage public sans PostgreSQL, permettant un hébergement Node moins coûteux.
- Fiche simplifiée : introduction, score sourcé, deux graphiques distincts, avis accessibles progressivement, affinité et suggestions. Menus natifs harmonisés, avec alignement RTL et focus clavier préservé.
- Les genres du filtre viennent du fournisseur actif lorsqu’il les expose ; une taxonomie de secours sert en cas de panne. Une sélection issue d’un lien de genre reste visible dans le menu.
- Traductions OpenAI via Responses, avec validation Zod et contrôle des identifiants et genres. Les chiffres des graphiques restent issus de la source. Originaux accessibles et badge de traduction ; aucune traduction n’est présentée comme un avis rédigé par un arabophone.
- Cache des traductions et compteur quotidien stockés dans `.local/`, exclus de Git. Limite de vingt nouveaux appels par jour, concurrence bornée ; purge des fichiers expirés avec `retention`.
- HTML de fiche côté serveur, données initiales pour le client, canonical/hreflang, Open Graph, données structurées sans faux AggregateRating, sitemap alimenté par un catalogue réel. Les variantes non traduites ne sont pas déclarées indexables ; l’index de langues expire avec les traductions.
- Configurations Render et VPS/Caddy préparées ; [guide complet](PUBLICATION_GUIDE.md) avec tarifs sourcés et étapes à réaliser par l’exploitant.

## Séparation des vérifications

1. **Tests locaux** : 54 réussis sans base, puis 60 réussis avec PostgreSQL réel, y compris les six tests historiques de données et d’autorisations. Schémas, données sources, références IA, traduction, absence de clé dans les réponses et retrait des endpoints couverts. Le test de persistance IA utilise désormais le format Responses ; un délai de démarrage d’un worker local a disparu à la relance complète.
2. **Navigateur hors réseau** : 16 parcours réussis sur Chromium et le vrai build local, avec toutes les requêtes interceptées. Ils couvrent les traductions arabes sur fixtures identifiées, l’original accessible, le RTL/mobile, les menus, l’absence de comptes, la stabilité des graphiques après analyse IA et les nouveaux fonds animés. Les deux tests de fond ont également été revérifiés après ajustement du cadrage, avec contrôle des opacités réellement affichées.
3. **Lint, TypeScript, build** : vérifiés localement. `test:html` vérifie aussi les routes Fastify par injection HTTP sans socket : vrai HTML de fiche sur fixtures, contenu avant JavaScript, canonical/langue/JSON-LD, 404 réelle, noindex pour arabe non traduit, robots/sitemap et readiness. Cela ne constitue pas un test d’hébergement distant.
4. **Réseau réel de cette mise à jour** : le smoke test du build de production a réussi par HTTP réel (pages publiques, métadonnées EN/AR, robots, sitemap, readiness et 404). Le serveur de développement a répondu avec le catalogue et les avis de `tenrai:52299`, les comptes désactivés et 76 genres. La tentative de traduction arabe a renvoyé HTTP 429 : le compteur local contient vingt tentatives pour la journée du 16 octobre 2026 et aucun résultat traduit validé en cache. Ce plafond n’a pas été réinitialisé ni augmenté. Une vérification sans génération de `GET https://api.openai.com/v1/models/gpt-6-luna` a renvoyé HTTP 200 : la clé permet l’accès au modèle, ce qui ne prouve pas une traduction réussie. L’accueil, un nouvel asset WebP et la readiness ont également répondu HTTP 200. La traduction réelle OpenAI et sa qualité ne sont donc pas confirmées ; le build Docker et le déploiement distant restent à vérifier.
5. **Preuves réseau antérieures** : le catalogue Tenrai, vingt avis Attack on Titan, les graphiques et l’IA sémantique locale ont déjà été récupérés en réel ; voir les fichiers LIVE_* et l’ancien rapport. Ils ne prouvent pas la traduction OpenAI ajoutée ici.

Une vraie clé trouvée dans `.env.example` a été déplacée dans `.env` ignoré par Git. Elle n’était pas dans le dernier commit publié au moment du contrôle. Aucune valeur de clé ne doit figurer dans un rapport, une capture ou un commit.

## Avant une ouverture au public

Choisir et configurer l’hébergement et le domaine ; fournir les coordonnées de l’éditeur et les autorisations de contenu ; valider les traductions réelles avec le budget du projet OpenAI ; vérifier la version déployée et ses en-têtes/cache ; soumettre le sitemap à Google/Bing. Aucun classement n’est garanti. La dernière étape reste une vraie validation en ligne, distincte des fixtures.
