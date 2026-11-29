# Prompt de l'appli

Liste des consignes à redonner en un seul prompt pour obtenir la même appli. Ce n'est pas un historique.

---

Crée « L'appli de mes rêves » : une seule appli qui regroupe toutes mes applis, reliées entre elles (par exemple Objectifs accède à ce que je fais dans Méthode des J).

## Format
- Appli web installable (manifest, icône), en HTML, CSS et JavaScript sans bibliothèque ni police externe.
- D'abord pour moi seule, sur téléphone et tablette.
- Fonctionne hors ligne (service worker : réseau d'abord, cache sinon). Les données restent sur l'appareil.
- En français.

## Interface
- Écran principal « Mes sphères » : une zone cliquable par sphère de vie, en grille de cartes carrées avec une icône et le nom.
- Sphères, dans cet ordre : Objectifs, Relations, Garde-robe, Beauté, Méthode des J.
- En ouvrant une sphère, une barre d'onglets propre à la sphère apparaît en bas de l'écran.
  - Objectifs : Objectifs, Planning, Suivi. Le Planning de Méthode des J (vues jour, semaine, mois, année) va dans cet onglet.
  - Relations : Contacts, Tags.
  - Garde-robe : Dressing, Tenues, Journal, Stats, Wishlist.
  - Beauté : Skin care, Maquillage, Routines.
  - Méthode des J : Exercices, Tableau de bord.
- En haut de chaque sphère, un en-tête avec le nom de la sphère et un bouton maison qui ramène à l'écran principal.
- Chaque onglet a une adresse (`#/sphère/onglet`). Le bouton retour du téléphone fait exactement comme le bouton maison : depuis n'importe quel onglet d'une sphère, il ramène à l'écran principal (changer d'onglet n'ajoute pas d'étape dans l'historique), même si l'appli a été ouverte directement sur une sphère.
- Contenu des onglets : vide pour l'instant (« À construire. »).

## Design
- Style girly, à plat : titres manuscrits en Dancing Script (hébergée dans l'appli), texte en Poppins (hébergée dans l'appli), petite étoile ✦ magenta à côté du titre « Mes sphères », fond à pois très léger, formes très arrondies (en-tête de sphère, bouton maison et onglet actif en pilule).
- Palette « La Dolce Vita » : Dolce Pink #FADADD, Bougie Blossom #F78CA8, Miami Magenta #E91E63, Peach Sorbet #FFD1B6, Sunlit #FFE08A, Sea Mist #A7D8DB. Bordeaux #6E1230 pour le texte et l'accentuation. Texte bordeaux sur tous les pastels, jamais blanc. Miami Magenta en petites touches seulement. Répartition 60 % fond Dolce Pink et cartes blanches, 30 % pastels des sphères, 10 % bordeaux et magenta. Couleurs supplémentaires (catégories du Planning, etc.) : nuances plus claires ou plus foncées des 6 couleurs de la palette, jamais de couleur étrangère.
- Fond clair Dolce Pink ; une couleur par sphère : Objectifs Sunlit, Relations Peach Sorbet, Garde-robe Bougie Blossom, Beauté corail (nuance : Miami Magenta 32 % mêlé à Peach Sorbet), Méthode des J Sea Mist. Onglet actif sur la couleur de la sphère.
- À plat : pas d'ombres, pas de relief prononcé ; dégradés très légers interpolés en OKLCH.
- Bordures semi-transparentes ; rayons concentriques (rayon extérieur = rayon intérieur + marge).
- Icônes de la bibliothèque Tabler Icons (contour, licence MIT), hébergées dans l'appli (`icones.js`). Sphères : Objectifs « target-arrow » (cible avec flèche), Relations « users-heart », Garde-robe « hanger-2 », Beauté « perfume », Méthode des J « progress-check » (cercle en pointillés avec coche). Bouton maison « home-heart ». Onglets : target, calendar-week, trending-up, users, tag, hanger, shirt, calendar-heart, chart-bar, heart, droplet-heart, brush, sun-moon, pencil, layout-dashboard.
- Sur les cartes et en-têtes de sphère, l'icône est intégrée comme un grand motif au trait, transparent, qui déborde légèrement du coin (pas de pastille façon autocollant). Bouton maison sans pastille.
- Mode sombre automatique : identique au mode clair, sauf que les fonds blancs (fond de page, cartes blanches, barre d'onglets) deviennent noir AMOLED #000. Les cartes et en-têtes pastel ne changent pas et gardent leur texte bordeaux ; le texte posé sur le noir passe en Dolce Pink.
- Hauteurs en `dvh` ; marges de sécurité (encoche, barre du bas).
- Pas de barre de défilement visible.
- Aucune petite explication inutile (textes en petit ou en grisé sous les titres, les boutons ou les champs).
- Cibles tactiles d'au moins 44 px ; rien ne déborde à 320 px de large.

## Animations (règles d'animation)
- Entrées en ease out ; mouvements en ease in out ; sorties 20 % plus courtes ; pas de ressort.
- Zones de l'écran principal qui entrent décalées de 30 ms.
- Boutons, zones et onglets à 0,97 à l'appui.
- La sphère s'ouvre depuis la zone touchée et s'y referme (View Transitions, nom partagé entre la zone et l'en-tête).
- Changement d'onglet : le contenu glisse dans le sens de la barre ; la barre passe en fondu + flou.
- Ancien et nouvel état mêlés (fondu croisé).
- Animations coupées si le téléphone demande moins de mouvement.
- Sans View Transitions, l'appli change de vue directement.
- Après chaque changement de vue, le focus va sur le titre.
