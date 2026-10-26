> Historique de la version avec comptes. La nouvelle édition publique retire les comptes/favoris et ajoute les traductions/SEO. Voir [PUBLICATION_GUIDE.md](PUBLICATION_GUIDE.md) et [PUBLIC_UPDATE_STATUS.md](PUBLIC_UPDATE_STATUS.md).

# Déploiement

Architecture : un service Node 24 sert Fastify et les assets Vite ; PostgreSQL 17 séparé. Le frontend utilise le même domaine que l’API. Les secrets ne portent jamais le préfixe VITE_.

1. Installer Node 24, exécuter `npm ci` et `npm run db:generate`.
2. Copier `.env.example` en `.env`, renseigner DATABASE_URL, SESSION_SECRET aléatoire d’au moins 32 caractères, PUBLIC_URL et CORS_ORIGIN exacts en HTTPS. Activer AUTH_ENABLED après migrations. Renseigner CONTACT_EMAIL et faire valider les textes juridiques. Le manifeste Render active AniList, Kitsu, Tenrai, MyAnimeList officiel si `MAL_CLIENT_ID` est fourni, et les avis externes ; l’API publique Jikan est arrêtée et reste désactivée. Conserver `ANILIST_PERMISSION_CONFIRMED=true` et `EXTERNAL_REVIEW_TEXT_ALLOWED=true` uniquement après validation des permissions de réutilisation applicables.
3. `npm run db:migrate`, `npm run ai:prepare` (mode IA local), `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
4. `npm start`. Exposer via un reverse proxy HTTPS ; conserver le port Node privé. Laisser trustProxy=false sauf configuration explicite et testée du proxy/IP (ne pas accepter aveuglément X-Forwarded-For). Régler les quotas en conséquence.
5. Superviser `/health` et `/health/ready`. Vérifier `/api/v1/providers/status`, puis une vraie recherche et un détail avec les credentials autorisés. API interactive : `/api/docs/`, JSON : `/api/docs/json`.
6. Planifier `npm run retention` quotidiennement via le planificateur de l’hébergement. Le Blueprint Render, une fois synchronisé, fournit le Cron Job `aniworth-community-analysis`, qui exécute la purge puis prépare cinq analyses communautaires ; les expirations sont aussi vérifiées à la lecture. Ce script purge physiquement sessions, métadonnées et analyses expirées. Le service web gratuit n’offre ni Shell ni SSH : prévoir un one-off job/Cron Job payant, ou un service payant, pour le premier lot.
7. Sauvegarder PostgreSQL de manière chiffrée et tester la restauration ; documenter la rétention des sauvegardes et journaux. Aucun service d’envoi d’e-mails ni outil publicitaire n’est inclus.

Docker : définir POSTGRES_PASSWORD dans `.env` (secret aléatoire hexadécimal pour éviter toute ambiguïté d’encodage dans l’URL), puis `docker compose --profile production up --build -d`. Les migrations sont appliquées au démarrage avant l’écoute HTTP. Un reverse proxy HTTPS externe reste nécessaire ; PUBLIC_URL/CORS_ORIGIN doivent déjà être en HTTPS. Les ports sont liés uniquement à localhost. Le conteneur tourne sous l’utilisateur node. Le build garde les outils Prisma nécessaires aux migrations.

L’image Docker prépare le modèle IA local à la construction, à sa révision fixe ; Internet est nécessaire pour ce téléchargement. Pour un autre fournisseur, construire avec `--build-arg PREPARE_LOCAL_AI=false` et configurer `AI_PROVIDER` explicitement. Le cache local n’est jamais copié depuis le poste de développement. La construction Docker n’a pas été exécutée dans la validation Windows du 16 octobre 2026 ; le build Node et son démarrage de production ont été testés.

Ne pas exposer le serveur Vite en production. Ne pas utiliser le seed de développement en production. Les tests navigateur déterministes utilisent des réponses interceptées explicitement marquées TEST FIXTURE ; `scripts/check-live-ui.ts` vérifie séparément le réseau réel. Les tests DB créent une base éphémère locale distincte.

SEO : titres/canonicals et Open Graph côté serveur, sitemap des pages éditoriales uniquement. Les fiches anime sont noindex par défaut car leur contenu dépend des données chargées ; pas de catalogue vide massivement indexé. Le serveur inclut un contenu éditorial lisible sans JavaScript. Une stratégie SSR catalogue et une revue des droits sont nécessaires avant de viser son indexation à grande échelle.

Aucun déploiement distant n’est effectué sans accès à l’hébergement et aux services requis. Docker Desktop présent mais moteur indisponible à l’audit initial ; les migrations sont vérifiées séparément sur PostgreSQL local éphémère si les binaires peuvent démarrer.
