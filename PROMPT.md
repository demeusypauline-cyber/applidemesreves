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
- Écran principal : titre « Bonjour, Pauline ! » (prénom en rose, petite étoile rose), engrenage Paramètres en haut à droite ; une carte pastel par sphère, en liste : icône de la sphère dans un rond blanc, nom, chevron ›.
- Sphères, dans cet ordre : Objectifs, Relations, Garde-robe, Beauté, Méthode des J.
- En ouvrant une sphère, une barre d'onglets propre à la sphère apparaît en bas de l'écran.
  - Objectifs : Objectifs, Planning, Suivi. Le Planning de Méthode des J (vues jour, semaine, mois, année) va dans cet onglet.
  - Relations : Contacts, Tags.
  - Garde-robe : Dressing, Tenues, Stats, Wishlist, Marques (pas d'onglet Journal : la tenue portée chaque jour se note dans Stats).
  - Beauté : Skin care, Maquillage, Routines.
  - Méthode des J : Tableau de bord, À faire, Exos, Matières.
- Paramètres : un seul endroit pour toute l'appli, ouvert par un engrenage en haut à droite de l'écran principal (pas de carte dans la grille). Il fonctionne comme une sphère, avec une zone par onglet : Général (choix du thème : Automatique, Clair, Sombre ; gardé sur l'appareil et appliqué aussi à Méthode des J) et Méthode des J (ses Réglages : Planning, Niveaux, Apparence, Données, Règles). Chaque nouvelle sphère qui a des réglages y ajoute sa zone.
- En haut de chaque sphère, un en-tête avec un bouton retour (flèche ← rose dans un rond rose pâle) qui ramène à l'écran principal, et le nom de la sphère en gras.
- Chaque onglet a une adresse (`#/sphère/onglet`). Le bouton retour du téléphone fait exactement comme le bouton maison : depuis n'importe quel onglet d'une sphère, il ramène à l'écran principal (changer d'onglet n'ajoute pas d'étape dans l'historique), même si l'appli a été ouverte directement sur une sphère.
- Contenu des onglets : vide pour l'instant (« À construire. »), sauf Méthode des J, Objectifs › Planning, toute la Garde-robe (Dressing, Tenues, Stats, Wishlist, Marques).

## Garde-robe
- Dressing (onglet 1) : inventaire, une fiche par objet, gardé sur l'appareil (IndexedDB « reves-garde-robe » : objets + photos). Fichiers `garde-robe/listes.js` (listes reprises de la garde-robe Notion : types, statuts, catégories, couleurs avec pastilles, saisons, occasions, marques), `garde-robe/donnees.js` (base, photo réduite à 900 px en JPEG, sauvegarde), `garde-robe/dressing.js` (écran).
- Écran : champ de recherche (intitulé, marque, offert par, catégorie, couleurs) et bouton Filtres avec le nombre de filtres actifs ; filtres actifs en puces qu'un toucher retire ; grille de cartes blanches (photo carrée ou icône cintre sur fond rose pâle, intitulé, marque, pastilles de couleur) ; bouton + rose rond au-dessus de la barre d'onglets ; dressing vide ou aucun résultat : message et bouton.
- Fiche d'un objet (fenêtre native, fermée par le bouton retour) : photo (ajouter, changer, retirer), intitulé, type (Vêtement, Bijou, Papeterie), catégorie, statut (Shopping, Rupture, Dressing, À rajuster, À vendre, Vinted, Vendu), couleurs, saisons et occasions en puces à cocher, marque (suggestions), taille, prix, prix suggéré, offert par (suggestions), lien ; Supprimer, Annuler, Enregistrer.
- Filtres (fenêtre) : statut, type, catégorie, couleur, saison, occasion, marque, offert par (seulement les valeurs présentes) ; par défaut, statut « Dressing » ; filtres gardés sur l'appareil.
- Tenues (onglet 2, `garde-robe/tenues.js`) : une tenue = un ensemble de pièces du dressing, avec saisons, occasions et statut (Pas commencée, En cours, Faite, comme dans Notion). Rangées avec les objets dans IndexedDB (nature « tenue ») pour que la synchronisation Drive et la sauvegarde les transportent sans changement ; le Dressing ne les montre pas.
- Écran Tenues : même barre que le Dressing (recherche par intitulé, Filtres : statut, saison, occasion, gardés sur l'appareil, puces actives) ; grille de cartes avec une mosaïque des photos des pièces (1 à 4), l'intitulé, le nombre de pièces et le statut en étiquette (rose, jaune pour En cours, menthe pour Faite) ; bouton + rose.
- Fiche d'une tenue (fenêtre) : intitulé, pièces (liste avec photo et × pour retirer, bouton « Choisir les pièces »), bouton « Planifier » (icône calendrier ; ouvre la fenêtre Tenue du jour pour demain avec cette tenue), statut, saisons, occasions ; Supprimer, Annuler, Enregistrer. Choix des pièces (deuxième fenêtre) : recherche et grille des pièces au statut Dressing (plus celles déjà choisies), cochées avec un contour et une coche roses, nombre choisi, Valider. Une pièce supprimée du dressing disparaît des tenues.
- Les écouteurs de chaque écran sont posés sur l'écran lui-même, pas sur le conteneur partagé par les onglets (sinon ils s'accumulent).
- Stats (onglet 3, `garde-robe/stats.js`), calculées sur les pièces au statut Dressing et le journal jusqu'à aujourd'hui (les tenues prévues ne comptent pas) ; l'écran se redessine après chaque changement ou synchronisation :
  - tuile large « Utilisation sur un an » : % de pièces portées au moins une fois sur 365 jours, jauge rose avec un repère à 85 % (objectif), « X sur Y · objectif 85 % » ;
  - tuiles « Valeur du dressing » (somme des prix) et « Coût par utilisation » (valeur ÷ ports des pièces qui ont un prix) ;
  - cartes en barres horizontales roses (une seule teinte, valeur écrite à droite) : Les plus portées (5), Les moins portées (5), Coût par utilisation le plus haut (5), Par catégorie, Par couleur (avec la pastille de la couleur).
- En haut des Stats, un bouton rose « Tenue du jour » (icône t-shirt). Il ouvre une fenêtre : date (aujourd'hui par défaut, une date à venir = « Tenue prévue », titre de la fenêtre changé), tenue (liste des tenues ; en choisir une remplit ses pièces), pièces (même champ que les tenues) ; Supprimer (si ce jour est déjà noté), Annuler, Enregistrer. Une fiche par date (id « port-AAAA-MM-JJ », nature « port »), rangée avec les objets et synchronisée comme eux ; changer la date reprend ce qui est déjà noté ce jour-là. C'est ce journal qui comptera les ports.
- Wishlist (onglet 4, `garde-robe/wishlist.js`) : les objets au statut Shopping (« Envies ») ou Rupture, au choix par un choix segmenté. Tuile avec le nombre et le total des prix. Liste de lignes blanches, la plus ancienne envie en premier : photo (ou cœur), intitulé, marque (sinon catégorie ou type) · « envie depuis … » (jours, mois ou ans depuis la création), prix à droite ; étiquette pêche « +X € sur mon prix » si le prix dépasse le prix suggéré ; bouton lien (icône external-link) vers la boutique si un lien existe. Bouton + : nouvel objet au statut de la vue affichée.
- Toucher une envie ouvre « avant d'acheter » (règles de la fiche « M - Règles de shopping ») : photo, intitulé, prix et mon prix ; « Mes règles » à cocher selon la catégorie (haut : vraiment bien cintré ; col rond, bateau, bardot ou carré ; couleur dans ma palette, ou blanc ou noir — bas : bien ajusté à la taille et aux fesses ; coupe wide leg ou droite — robe : les deux) ; « Je l'achète » reste grisé tant qu'une règle n'est pas cochée ; encadré « Utilisation du dressing sur un an : X % » (menthe si 85 % ou plus, pêche sinon avec « trier ou vendre avant d'acheter »). Je l'achète = statut Dressing (date d'achat gardée) ; En rupture / Plus en rupture ; Modifier (fiche de l'objet) ; Fermer.
- Marques (onglet 5, `garde-robe/marques.js`, icône building-store) : une ligne par marque, celles qui ont une fiche plus celles de mes objets ; nom, « N au dressing · X € dépensés » (objets achetés : Dressing, À rajuster, À vendre, Vinted, Vendu), note sur deux lignes, avis en étiquette (Recommandée rose, En essai lavande, ★★★★ et ★★★★★ jaune). Tri : 5★, 4★, Recommandée, En essai, sans avis, puis nombre au dressing. Recherche et puces de filtre (Toutes, Recommandée, En essai, ★★★★, ★★★★★). Fiche (fenêtre) : nom, avis (Aucun ou un des quatre), pour (Vêtement, Bijou, Papeterie), note, site ; Supprimer, Annuler, Enregistrer ; renommer change aussi la marque de mes objets. Rangées avec les objets (nature « marque », id « marque-<nom simplifié> », pour qu'une même marque ait le même id sur chaque appareil). Reprise de Notion au premier affichage : Lilysilk, Recommandée, Vêtement.
- La fiche d'un objet est dans `garde-robe/fiche-objet.js`, partagée par le Dressing et la Wishlist.
- Outils partagés dans `garde-robe/commun.js` (puces, fenêtres, filtres) et `garde-robe/pieces.js` (photos, mosaïque, champ « Pièces » et fenêtre de choix des pièces).
- Paramètres › Garde-robe : « Synchronisation Drive » (adresse de synchronisation, bouton Synchroniser maintenant, date de la dernière synchronisation) puis « Sauvegarde » — exporter (fichier .json avec objets et photos) et importer (une version plus récente déjà sur l'appareil n'est pas écrasée).
- Synchronisation Drive (`garde-robe/synchro.js` + programme Apps Script `garde-robe/drive-sync.gs`, déployé par Pauline comme application Web) : dossier Drive « L'appli de mes rêves - Garde-robe » avec objets.json et une photo <id>.jpg par objet. Objet par objet, la version modifiée le plus récemment l'emporte ; une suppression laisse une trace datée pour que l'autre appareil supprime aussi ; les photos portent leur date (photoMaj) et ne voyagent que si elles ont changé. Automatique au démarrage, au retour d'Internet ou dans l'appli, et 3 s après chaque changement ; requêtes POST en texte simple (comme Méthode des J). La grille se rafraîchit quand des changements arrivent.

## Méthode des J (intégrée)
- Reprendre entièrement l'appli Méthode des J, version 197 (dépôt GitHub demeusypauline-cyber/Methode-des-J-), copiée dans `methode-des-j/` : ses calculs ne sont jamais modifiés sans indication explicite de Pauline ; le visuel, la disposition et l'affichage peuvent changer.
- Elle s'affiche dans un cadre (iframe) unique, sous l'en-tête de la sphère. Les onglets de la sphère appuient sur ses propres boutons de vue (dash, today, exos, mats) ; ses Réglages (set) sont dans Paramètres › Méthode des J ; Objectifs › Planning affiche sa vue Planning (plan) dans le même cadre, donc les données sont toujours à jour. Quand elle change de vue elle-même (ex. « Ouvrir À faire »), les onglets de la sphère suivent.
- `methode-des-j/integration.js` (chargé seulement dans le cadre) : ajoute la classe `integre`, remplace `style.css` par `style-reves.css` (+ `style-reves-sombre.css` en mode sombre) et `integre.css`, et neutralise son `history.pushState` pour que le bouton retour reste « retour = maison ». En quittant Méthode des J, une fenêtre restée ouverte se ferme. En y revenant, l'appli réappuie sur la vue affichée pour redessiner les graphiques à la bonne taille (sinon, dessinés pendant qu'elle était cachée, ils sont étirés).
- `outils/style-reves.py` met Méthode des J au design de l'appli (DA rose doux) : interface en texte anthracite, texte secondaire gris mauve, action et barres en rose vif #F05A8C, puces et pistes en rose pâle, cartes blanches ; une même ancienne couleur donne toujours la même nouvelle pour un même usage (texte/trait ou remplissage). Données en pastels vifs : niveaux 0 à 5 = rose #F05A8C, pêche #F2906B, jaune #F2B035, lavande #9B87E8, bleu #6A9BD8, menthe #4FB487 (couleur du niveau le plus proche, pas de mélange ; texte foncé sur le jaune, blanc ailleurs) ; charge de révision : en retard rose, prévu lavande, en avance menthe, examen jaune, prévisions en gris rosé ; grille de régularité : dégradé de rose (plus foncé = plus révisé). Donut des succès : mêmes couleurs que les niveaux mais éclaircies (40 % de blanc en clair, 25 % en sombre), chiffres des parts en anthracite. Polices : Poppins partout. Il écrit `style-reves.css`, `style-reves-sombre.css`, `app-reves.js`, `app-reves-sombre.js` (copies de `app.js` où seules des couleurs changent, vérifié par l'outil) et `couleurs.md`. Relancer l'outil si `style.css` ou `app.js` change.
- `integre.css` : fenêtres à fond blanc (sombre : #262029), coins très arrondis et ombre douce ; lignes de menu en cartes arrondies (petite précision en gris mauve) ; choix du niveau en cartes blanches à contour rose léger ; champs à contour rose léger, rose vif quand on écrit ; choix segmentés (Jour / Semaine / Mois / Année…) sur piste rose pâle avec le choix actif rose vif. En-tête du tableau de bord aéré : date en Poppins gras 1,45 rem alignée à gauche, sous la rangée de boutons, sans chevauchement. Barre d'onglets et titre de Méthode des J cachés, boutons Filtres et Menu à droite ; cartes blanches très arrondies à ombre douce rosée ; boutons en pilule : secondaires blancs à contour rose léger et texte rose, principaux et sélectionnés rose vif à texte blanc.
- Planning : les tenues de la Garde-robe (prévues ou portées) s'affichent, en affichage seulement. Dans `app.js`, `plTenue(iso)` lit `window.MDJ_TENUES` (date -> nom de la tenue, ou des pièces) : Jour et détail du Mois = bloc « Tenue : … », Semaine = puce « Tenue : … », grille du Mois = point en anneau rose. `integration.js` remplit `MDJ_TENUES` en lisant la base « reves-garde-robe » (sans la créer), au démarrage, au retour sur la page et quand l'appli le demande (message « reves-tenues », envoyé en ouvrant Objectifs › Planning) ; il redessine le Planning si ça a changé. Couleurs dans `integre.css`.
- Données : mêmes clés qu'avant (`mes-exercices-v1`…), sur l'appareil ; synchronisation Drive inchangée.
- Ses tests d'origine (`methode-des-j/tests/`) doivent tous passer sur la copie.

## Design (DA choisie par Pauline : rose doux, cartes blanches, pastels)
- Cette DA s'applique à TOUTE l'appli, sans exception : chaque écran, chaque fenêtre (menus, formulaires, choix), chaque champ de saisie, chaque choix segmenté, Méthode des J comprise, et tout écran construit plus tard.
- Fond rose très pâle #FDF0F3 ; cartes blanches très arrondies (rayon 22 px) avec une ombre douce rosée ; texte anthracite #2E2A33, texte secondaire gris mauve #9A93A0.
- Rose vif #F05A8C pour l'action et la sélection : boutons pilule, onglet actif, choix sélectionné ; rose pâle #FCE6EC pour les pistes, puces et le rond du bouton retour.
- Une couleur par sphère, montrée en carte pastel (la couleur diluée dans du blanc) avec son icône colorée : Objectifs jaune #F2B035, Relations pêche #F2906B, Garde-robe rose #F05A8C, Beauté lavande #9B87E8, Méthode des J menthe #4FB487, Paramètres gris #A39AA8.
- Police : Poppins (hébergée dans l'appli), titres en gras.
- Barre d'onglets blanche aux coins supérieurs arrondis, ombre rosée ; onglet actif en rose (icône légèrement remplie).
- Choix segmentés (ex. thème) : piste rose pâle, choix actif rose vif plein.
- Icônes de la bibliothèque Tabler Icons (contour, licence MIT), hébergées dans l'appli (`icones.js`). Sphères : Objectifs « target-arrow », Relations « users-heart », Garde-robe « hanger-2 », Beauté « perfume », Méthode des J « progress-check » ; bouton retour « arrow-left » ; onglets : target, calendar-week, trending-up, users, tag, hanger, shirt, chart-bar, heart, droplet-heart, brush, sun-moon, building-store, external-link, pencil, layout-dashboard, list-check, books, settings.
- Thème Automatique (suit le téléphone), Clair ou Sombre, au choix dans Paramètres › Général. Sombre : fond prune très foncé #1B1720, cartes #262029, mêmes roses et pastels.
- Hauteurs en `dvh` ; marges de sécurité (encoche, barre du bas).
- Pas de barre de défilement visible.
- Aucune petite explication inutile (textes en petit ou en grisé sous les titres, les boutons ou les champs).
- Cibles tactiles d'au moins 44 px ; rien ne déborde à 320 px de large.

## Animations (règles d'animation)
- Entrées en ease out ; mouvements en ease in out ; sorties 20 % plus courtes ; pas de ressort.
- Zones de l'écran principal qui entrent décalées de 30 ms.
- Boutons, zones et onglets à 0,97 à l'appui.
- Ouvrir une sphère : elle arrive en glissant doucement depuis la droite (fondu + léger déplacement, 300 ms, ease out) ; la fermer : l'accueil revient depuis la gauche. Seulement transparence et déplacement, pour rester fluide sur téléphone (pas de déformation de la carte touchée, qui saccadait).
- Changement d'onglet : le contenu glisse dans le sens de la barre .
- Ancien et nouvel état mêlés (fondu croisé).
- Animations coupées si le téléphone demande moins de mouvement.
- Sans View Transitions, l'appli change de vue directement.
- Après chaque changement de vue, le focus va sur le titre.
