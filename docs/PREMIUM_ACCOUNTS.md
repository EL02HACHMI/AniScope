# Comptes Premium et Stripe

La consultation du catalogue reste publique. Un compte est demandé avant l’achat unique de Premium ; les contributions ponctuelles restent ouvertes sans compte. Premium donne aussi accès à un nombre illimité de sessions Roulette ; sans Premium, un navigateur peut lancer une session gratuite tous les sept jours. Le quota est signé côté serveur et stocké dans un cookie `HttpOnly` propre au navigateur. Effacer les cookies du site réinitialise cette limite par appareil. Les favoris et la communauté ne sont pas réactivés : conserver `CATALOG_ONLY=true`.

## Configuration sur Render

L'environnement local inspecté le 20 octobre 2026 n'a ni clé Stripe, ni base PostgreSQL, ni secret de session suffisant. Les variables du compte Render n'ont pas été consultées ou modifiées. Les étapes ci-dessous sont nécessaires **avant** d'annoncer les paiements opérationnels.

1. Fournir une base PostgreSQL persistante et sa connexion dans `DATABASE_URL` (jamais une base locale éphémère de test). Utiliser les paramètres TLS recommandés par votre hébergeur PostgreSQL.
2. Définir `AUTH_ENABLED=true`, `CATALOG_ONLY=true`, et un `SESSION_SECRET` aléatoire d'au moins 32 caractères. Le Blueprint Render génère ce secret pour les nouveaux services ; sur un service existant, le générer une seule fois, le stocker dans les secrets, puis le conserver. Sa rotation révoque les sessions et invalide les quotas Roulette en cours.
3. Conserver `NODE_ENV=production`, `PUBLIC_URL=https://aniworth.com` et `CORS_ORIGIN=https://aniworth.com` (ou leur domaine public exact). HTTPS est obligatoire pour les cookies de production. Ne pas ajouter les domaines de Stripe à la liste des origines d'écriture.
4. Configurer `STRIPE_SECRET_KEY`, `STRIPE_PREMIUM_PRICE_ID` (un prix unique en EUR) et `STRIPE_WEBHOOK_SECRET`, tous issus du même mode Stripe. Ne jamais utiliser de variables `VITE_*` pour ces secrets. La clé publique n'est pas nécessaire pour la redirection vers Checkout hébergé.
5. Sur le service existant, définir la commande de démarrage **`npm run db:migrate && npm start`**, comme dans `render.yaml`. La migration ajoute le statut d’achat Premium permanent, l'identifiant client Stripe unique et la table de Checkout en cours, sans effacer les utilisateurs. Sauvegarder la base existante avant migration.
6. Dans Stripe, configurer un webhook actif pour **`https://aniworth.com/api/v1/billing/webhook`**, événements `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` et `charge.refunded`. Copier le secret de signature de cet endpoint dans `STRIPE_WEBHOOK_SECRET` (le secret de `stripe listen` local est différent). Le webhook de remboursement retire l’accès associé au paiement remboursé.
7. Garder la configuration **par défaut** du Customer Portal pour les anciens abonnements : factures, moyens de paiement et résiliation. Le portail est ouvert uniquement pour le client Stripe du compte connecté.
8. Exécuter `npm run stripe:check` dans un environnement serveur contenant ces variables. Le script fait uniquement des GET : clé/mode, produit et prix, webhook exact, portail. Aucun paiement, Checkout, client ou abonnement n'est créé. Les prix des dons sont facultatifs pour Premium ; s'ils sont configurés, ils doivent être cohérents.

Le prix n'est pas codé dans l'interface : le montant réel de l’achat unique et la devise sont affichés par Stripe avant confirmation. Le contrôle attend un prix non récurrent en EUR (`STRIPE_CURRENCY=eur`). Un test de configuration réussi ne prouve pas un paiement réussi.

## Vérification avant ouverture aux clients

Utiliser d'abord une configuration Stripe de test et un environnement séparé, sans remplacer les secrets de production.

- Créer un compte sur `/account`, se déconnecter et se reconnecter ; vérifier que l'échec de connexion est explicite et que le catalogue reste accessible sans compte.
- Depuis `/premium`, terminer un Checkout à paiement unique avec un moyen de paiement de test Stripe. Vérifier la livraison HTTP 200 du webhook et l’accès permanent sur le compte.
- Fermer la page avant le retour de Checkout, puis se reconnecter sur un autre navigateur : le Premium doit être retrouvé grâce au client Stripe persisté et à la vérification Stripe, sans cookie de paiement.
- Rejouer le webhook : l’achat reste idempotent et aucun nouvel accès n’est créé. Deux clics simultanés réutilisent le même Checkout en cours.
- Revenir avec le `session_id` d'un autre compte : refus. Un paramètre `stripe=success` ou un cookie inventé n'accorde aucun droit.
- Vérifier qu’un achat unique reste actif sur un autre navigateur après reconnexion. Les abonnements historiques restent vérifiés auprès de Stripe et peuvent être résiliés dans le portail.
- Simuler une panne Stripe en environnement de test : l'API refuse temporairement les droits ; elle ne réutilise pas une autorisation publique mise en cache.

Ne passer au mode live qu'après cette recette. Aucun débit réel n'a été déclenché par le travail de développement décrit ici.

## Architecture et garanties

- Mots de passe hachés bcrypt (coût 12), minimum 12 caractères, maximum 72 octets UTF-8. Identifiants de session aléatoires, seuls leurs HMAC sont persistés. Cookie HttpOnly, Secure en production, SameSite=Lax pour permettre le retour depuis Stripe ; expiration 7 jours et révocation à la déconnexion.
- Vérification d'origine sur les écritures et limites de tentatives. Le serveur ne fait pas confiance à un `userId`, un client Stripe, un prix ou un statut Premium envoyé par le navigateur.
- `User.stripeCustomerId` est unique. Le serveur crée/réutilise ce client et transmet son propre identifiant utilisateur à Checkout. Aucune association par simple égalité d'adresse email Stripe.
- Une ligne `BillingCheckout` unique par utilisateur et des clés d'idempotence Stripe empêchent les doublons pendant les retries/concurrences. Une tentative dont la réponse est incertaine reste bloquée jusqu'à résolution/expiration, plutôt que de lancer un second paiement.
- Le webhook vérifie la signature sur le corps brut. Une signature invalide renvoie 400. La validation Checkout est idempotente ; aucune augmentation de crédits ni copie d'un droit permanent n'est faite à la réception d'un événement. L'ordre des événements n'écrase donc pas l'état actif actuel de Stripe.
- Un paiement Premium unique vérifie la session Stripe complète, le compte connecté, son client enregistré et le statut payé avant de persister l’accès permanent. L’identifiant du paiement relie les remboursements à l’accès à retirer. Les anciens abonnements sont encore vérifiés auprès de Stripe. Données d'authentification, statut d'accès, portail, Checkout et analyses personnelles : `private, no-store`.
- La santé `/health/ready` vérifie PostgreSQL quand l'authentification est active, même en mode catalogue. `npm run retention` supprime les sessions et Checkouts en cours expirés.

## Anciens abonnements

Le bouton de récupération apparaît si le navigateur possède un ancien cookie Premium signé valide. Après connexion, la récupération vérifie réellement l'abonnement Stripe et associe le client au compte, avec contrainte d'unicité. L'ancien retour Checkout peut aussi être récupéré uniquement avec le secret du navigateur qui l'avait lancé.

Une adresse email ou un identifiant de session Checkout seul ne constitue pas une preuve. Si le navigateur d'origine/cookie a disparu, si un autre compte est déjà associé ou si un nouveau profil de facturation a déjà été créé, contacter le support avant de payer de nouveau. Aucun transfert automatique entre comptes n'est effectué.

## Limites opérationnelles

La récupération de mot de passe par email et la vérification d'adresse email ne sont pas implémentées : aucun fournisseur d'email transactionnel n'est configuré. Ne pas prétendre qu'un email de récupération a été envoyé. Prévoir une procédure support vérifiée avant l'ouverture commerciale. La suppression silencieuse d'un compte associé à Stripe est refusée pour ne pas abandonner un abonnement facturé.

La configuration actuelle garde `trustProxy=false`. Sur Render, vérifier que les limites par IP conviennent derrière le proxy ; ne pas faire confiance à des en-têtes `X-Forwarded-For` arbitraires. Le rate limit est local à chaque instance ; une limite distribuée sera nécessaire si le service est répliqué.

Références : [Checkout et fulfillment](https://docs.stripe.com/checkout/fulfillment), [signatures et webhooks](https://docs.stripe.com/webhooks), [cycle des abonnements](https://docs.stripe.com/billing/subscriptions/webhooks).

## Résultats de validation

VALIDATION_PENDING
