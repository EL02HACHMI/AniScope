# Thème dynamique des fiches

`DynamicThemeProvider` adapte les couleurs de chaque fiche à l'affiche reçue du catalogue. Il conserve un contexte local à la fiche et ne modifie pas le thème des autres pages. Les fonds du héros, les accents, les boutons et les bordures utilisent les mêmes variables CSS.

## Utilisation

```tsx
<DynamicThemeProvider anime={anime}>
  {({ themeStyle }) => (
    <article className="cinema-page" style={themeStyle}>
      {/* Contenu de la fiche */}
    </article>
  )}
</DynamicThemeProvider>
```

`useDynamicTheme()` donne accès à la palette et à son état `extracted` ou `fallback`. Un enfant ordinaire est également accepté ; l'enveloppe applique les variables à ses descendants. Les réponses sont liées à l'URL de l'affiche, pour éviter de réutiliser les couleurs d'un autre anime pendant la navigation.

La palette comporte `primary`, `accent`, `background`, `surface`, `text`, `muted` et `accentText`. Les couleurs extraites sont ajustées pour respecter un contraste de 4,5:1 sur les surfaces de lecture. Une surface opaque sous le texte du héros protège la lisibilité indépendamment de la luminosité de l'image. Le flou et les dégradés restent dans l'habillage visuel. Si l'image ou le service est indisponible, le thème sombre violet/cyan est immédiatement utilisable.

## Extraction et limites

`GET /api/v1/anime/:id/theme` utilise exclusivement l'affiche de l'anime retourné par le catalogue. Le client ne peut fournir ni URL arbitraire ni palette à enregistrer. Les téléchargements sont limités aux CDN connus des adaptateurs, en HTTPS, sans redirection, avec un délai de cinq secondes et une limite de cinq mégaoctets. Seuls des formats raster reconnus sont décodés.

L'extraction utilise `sharp`, déjà présent dans le projet et déclaré comme dépendance directe. Une petite image sRGB de 48 pixels est quantifiée pour choisir une couleur dominante et un accent distinct. Cette méthode évite d'ajouter un second moteur d'image et borne le travail sur les grandes affiches. Elle conserve le résultat attendu du prompt sans imposer Next.js ou une nouvelle bibliothèque de couleurs.

## Cache PostgreSQL et mode catalogue

La migration `202610260001_anime_theme_cache` ajoute `AnimeThemeCache`, avec la clé de l'affiche, la palette, `generatedAt` et `expiresAt`.

```sh
npm run db:generate
# Sur la base configurée, au moment de déployer la migration :
npm run db:migrate
```

Quand `DATABASE_URL` est configuré, les palettes sont conservées dans PostgreSQL pendant 30 jours. Sans base, ou lorsqu'elle est indisponible, `.local/anime-themes/` fournit le cache persistant. Les écritures utilisent un remplacement atomique ; un volume `.local` est déjà prévu dans `compose.public.yaml`. Les échecs d'extraction ont un cache court de cinq minutes pour éviter de répéter les mêmes téléchargements.

Le rendu HTML serveur lit uniquement les palettes déjà préparées. Il ne télécharge pas d'image lors d'un manque dans le cache. Une palette valide est transmise au navigateur avec les mêmes variables ; sinon le navigateur affiche le thème de secours pendant sa première lecture. `npm run retention` purge les palettes expirées sur disque et en base.

## Vérification

Les tests `anime-theme.test.ts`, `anime-theme-api.test.ts`, `anime-theme-seo.test.ts` et `dynamic-theme.test.tsx` couvrent la palette, le contraste, le cache, les échecs de source, la validation des requêtes et l'isolation entre fiches. Aucun compte ni paiement externe n'est nécessaire pour l'extraction des couleurs.
