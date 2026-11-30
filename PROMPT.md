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
  - Méthode des J : Tableau de bord, À faire, Exos, Matières.
- Paramètres : un seul endroit pour toute l'appli, ouvert par un engrenage en haut à droite de l'écran principal (pas de carte dans la grille). Il fonctionne comme une sphère, avec une zone par onglet : Général (choix du thème : Automatique, Clair, Sombre ; gardé sur l'appareil et appliqué aussi à Méthode des J) et Méthode des J (ses Réglages : Planning, Niveaux, Apparence, Données, Règles). Chaque nouvelle sphère qui a des réglages y ajoute sa zone.
- En haut de chaque sphère, un en-tête avec le nom de la sphère et un bouton maison qui ramène à l'écran principal.
- Chaque onglet a une adresse (`#/sphère/onglet`). Le bouton retour du téléphone fait exactement comme le bouton maison : depuis n'importe quel onglet d'une sphère, il ramène à l'écran principal (changer d'onglet n'ajoute pas d'étape dans l'historique), même si l'appli a été ouverte directement sur une sphère.
- Contenu des onglets : vide pour l'instant (« À construire. »), sauf Méthode des J et Objectifs › Planning.

## Méthode des J (intégrée)
- Reprendre entièrement l'appli Méthode des J, version 197 (dépôt GitHub demeusypauline-cyber/Methode-des-J-), copiée telle quelle dans `methode-des-j/` : son code (`app.js`) n'est jamais modifié ; seuls le visuel et la disposition changent.
- Elle s'affiche dans un cadre (iframe) unique, sous l'en-tête de la sphère. Les onglets de la sphère appuient sur ses propres boutons de vue (dash, today, exos, mats) ; ses Réglages (set) sont dans Paramètres › Méthode des J ; Objectifs › Planning affiche sa vue Planning (plan) dans le même cadre, donc les données sont toujours à jour. Quand elle change de vue elle-même (ex. « Ouvrir À faire »), les onglets de la sphère suivent.
- `methode-des-j/integration.js` (chargé seulement dans le cadre) : ajoute la classe `integre`, remplace `style.css` par `style-reves.css` (+ `style-reves-sombre.css` en mode sombre) et `integre.css`, et neutralise son `history.pushState` pour que le bouton retour reste « retour = maison ». En quittant Méthode des J, une fenêtre restée ouverte se ferme. En y revenant, l'appli réappuie sur la vue affichée pour redessiner les graphiques à la bonne taille (sinon, dessinés pendant qu'elle était cachée, ils sont étirés).
- `outils/style-reves.py` met Méthode des J aux couleurs de l'appli avec UNE SEULE table de correspondance : chaque couleur de l'ancien design donne toujours la même nouvelle couleur, partout (feuille de style, couleurs posées par le code, dégradé des niveaux). Règles des couleurs (choix de Pauline, piste « Calme ») : la couleur sert seulement à l'information. Interface (anciens roses et gris : fonds, cartes, contours, lignes, boutons) : cartes blanches unies sans dégradé (noires en sombre), fond de page Dolce Pink pâle, textes et traits en bordeaux (plus ou moins léger selon l'ancienne couleur ; rose clair en sombre), remplissages d'accent en Bougie Blossom ; le bordeaux ne sert qu'aux textes et aux traits. Données : niveaux 0 à 5 = Sea Mist, Sunlit, Peach Sorbet, Dolce Pink, Bougie Blossom, Raspberry Rose (texte des pastilles bordeaux, blanc sur le Raspberry Rose) ; charge de révision : en retard Sea Mist (bleu, comme le niveau 0), prévu (normal) et en avance Bougie Blossom, vagues de l'examen Raspberry Rose, prévisions en nuances de gris ; grille de régularité : même échelle selon le temps révisé dans la journée (1 min Sea Mist, 30 min Sunlit, 1 h Peach Sorbet, 2 h Dolce Pink, 5 h Bougie Blossom, 24 h Raspberry Rose, dégradé entre deux paliers ; jours sans révision et jours à venir neutres) ; autres anciennes teintes (verts, jaunes, oranges, rouges d'alerte) : couleurs de la palette par clarté. Une même ancienne couleur donne toujours la même nouvelle pour un même usage. Le code qui dessine les graphiques existe en deux versions générées (`app-reves.js` clair, `app-reves-sombre.js` sombre) ; Méthode des J se recharge quand on change de thème. Boutons harmonisés en deux styles (`integre.css`) : secondaires = fond blanc (noir en sombre), contour bordeaux fin, texte bordeaux ; principaux et sélectionnés = Bougie Blossom uni, texte bordeaux ; « Supprimer » garde sa couleur d'alerte. Il écrit `style-reves.css`, `style-reves-sombre.css` (fonds clairs → noir AMOLED, textes foncés → clairs), `app-reves.js` (copie de `app.js` où seules des couleurs changent, vérifié par l'outil) et `couleurs.md` (la table). Polices : Chancery → Dancing Script ; ombres portées supprimées. Dans l'appli, Méthode des J charge `app-reves.js` ; seule, elle charge `app.js` d'origine. Relancer l'outil si `style.css` ou `app.js` change.
- `integre.css` : barre d'onglets et titre de Méthode des J cachés, boutons Filtres et Menu à droite sur fond transparent, fond à pois, formes plus arrondies.
- Données : mêmes clés qu'avant (`mes-exercices-v1`…), sur l'appareil ; synchronisation Drive inchangée.
- Ses tests d'origine (`methode-des-j/tests/`) doivent tous passer sur la copie.

## Design
- Style girly, à plat : titres manuscrits en Dancing Script (hébergée dans l'appli), texte en Poppins (hébergée dans l'appli), petite étoile ✦ magenta à côté du titre « Mes sphères », fond à pois très léger, formes très arrondies (en-tête de sphère, bouton maison et onglet actif en pilule).
- Palette « La Dolce Vita » : Dolce Pink #FADADD, Bougie Blossom #F78CA8, Raspberry Rose #E25472, Peach Sorbet #FFD1B6, Sunlit #FFE08A, Sea Mist #A7D8DB. Bordeaux #6E1230 pour le texte et l'accentuation. Texte bordeaux sur tous les pastels, jamais blanc. Raspberry Rose en petites touches seulement. Répartition 60 % fond Dolce Pink et cartes blanches, 30 % pastels des sphères, 10 % bordeaux et magenta. Couleurs supplémentaires (catégories du Planning, etc.) : nuances plus claires ou plus foncées des 6 couleurs de la palette, jamais de couleur étrangère.
- Fond clair Dolce Pink ; une couleur par sphère : Objectifs Sunlit, Relations Peach Sorbet, Garde-robe Bougie Blossom, Beauté corail (nuance : Raspberry Rose 32 % mêlé à Peach Sorbet), Méthode des J Sea Mist. Onglet actif sur la couleur de la sphère.
- À plat : pas d'ombres, pas de relief prononcé ; dégradés très légers interpolés en OKLCH.
- Bordures semi-transparentes ; rayons concentriques (rayon extérieur = rayon intérieur + marge).
- Icônes de la bibliothèque Tabler Icons (contour, licence MIT), hébergées dans l'appli (`icones.js`). Sphères : Objectifs « target-arrow » (cible avec flèche), Relations « users-heart », Garde-robe « hanger-2 », Beauté « perfume », Méthode des J « progress-check » (cercle en pointillés avec coche). Bouton maison « home-heart ». Onglets : target, calendar-week, trending-up, users, tag, hanger, shirt, calendar-heart, chart-bar, heart, droplet-heart, brush, sun-moon, pencil, layout-dashboard.
- Sur les cartes et en-têtes de sphère, l'icône est intégrée comme un grand motif au trait, transparent, qui déborde légèrement du coin (pas de pastille façon autocollant). Bouton maison sans pastille.
- Thème Automatique (suit le téléphone), Clair ou Sombre, au choix dans Paramètres › Général. Mode sombre : identique au mode clair, sauf que les fonds blancs (fond de page, cartes blanches, barre d'onglets) deviennent noir AMOLED #000. Les cartes et en-têtes pastel ne changent pas et gardent leur texte bordeaux ; le texte posé sur le noir passe en Dolce Pink.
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
