# Fonds de l’accueil

Trois illustrations originales créées avec l’outil intégré imagegen, puis encodées en WebP sans recadrage. Les originaux sont archivés dans `design/` et les dérivés responsive consommés par l’interface sont dans `src/assets/` (générés par `scripts/optimize-assets.py`). Elles sont servies localement, sans requête vers une banque d’images.

| Fichier dans `design/` | Direction du prompt de création |
| --- | --- |
| `home-adventure.webp` | Illustration anime cinématographique 16:9, voyageur à écharpe rouge sur une crête, soleil orange, montagnes et braises ; centre sombre et dégagé pour la recherche. |
| `home-night-city.webp` | Illustration anime cinématographique 16:9, ville japonaise futuriste nocturne sous la pluie, aventurière en veste rouge sur un toit, indigo et accents orange ; centre calme et sombre. |
| `home-fantasy.webp` | Illustration anime fantastique 16:9, îles flottantes, sanctuaire et érable rouge, épéiste et dragon céleste à l’aube ; espace central bleu dégagé. |

Contraintes communes : composition paysage plein cadre, rendu peint avec personnages en cel shading, aucun texte, logo ou filigrane. Les personnages ne sont pas présentés comme appartenant à une série existante.

Défilement toutes les huit secondes, fondu de 1,8 seconde et mouvement lent par CSS. Les boutons permettent de choisir une image ou de mettre en pause. Le défilement attend le chargement des images ; il s’arrête lorsque l’onglet est masqué ou si `prefers-reduced-motion` est activé. Dans ce dernier cas, la sélection manuelle reste disponible sans animation.
