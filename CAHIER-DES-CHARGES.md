# Cahier des charges : terminer « L'appli de mes rêves » en une passe

Ce document contient d'abord un **plan de réflexion**, puis le **cahier des charges exécutable** (lots indépendants, un lot = un commit, chacun avec ses critères d'acceptation vérifiables). Il complète PROMPT.md (qui décrit l'appli existante) sans le remplacer. Écrit à partir de l'audit du 16 décembre 2026 ; les constats cités viennent de la lecture du code et de tests Playwright, et les points marqués « à vérifier » ne sont pas confirmés. Pauline a **carte blanche totale**, y compris pour créer de nouvelles sphères (section 7), toujours sans changer la palette.

---

## 0. Règles intangibles (à relire avant chaque lot)

0. **Palette rose du 30 décembre 2026 (refaite le soir)** : elle remplace la palette ci-dessous (voir « Design en vigueur » dans PROMPT.md).
1. **Palette fermée (ancienne)** : crème #FFF8F4, blush #F8D8E6, framboise #D5306D, wine #72263D, rose doux #EF92C1, jaune beurre #F5E8AA, noir, blanc. Pas de dégradé, d'ombre ni de mélange (`color-mix`, transparence qui mélange, flou), sauf exceptions déjà validées : couleurs des vêtements, photos, étiquettes de saison, pastilles de genre, cœurs de statut relation, bleu larme / jaune éclair en Santé, gris du « libre » des barres de budget et cases d'année vides, dégradé de la courbe « couchée selon l'heure », gris des prévisions de Méthode des J, dégradé de remplissage des courbes de Méthode des J (déjà permis sur les graphiques).
2. **Fond clair gris #F0EDEE conservé** (décision de Pauline). Sombre : fond noir, cartes wine, texte crème. La `meta theme-color` suit : #F0EDEE en clair, #000000 en sombre.
3. **Calculs de Méthode des J inchangés** : seul l'affichage évolue. Tout lot qui touche methode-des-j/ commence par figer les valeurs calculées dans des tests (lot M0).
4. **Aucune donnée privée ni secret dans le dépôt public** ; **données de santé jamais dans le dépôt** (ni code, ni tests, ni captures, ni historique). Les jeux de test utilisent des données inventées génériques.
5. **Icônes plutôt que texte** sur les boutons (avec `aria-label` et `title`). Un seul bouton « + » rond framboise par écran.
6. **Fenêtres** : toutes de la même taille standard (34 rem × 46 rem max, plein écran seulement sur téléphone étroit), fermées **uniquement** par le × en haut, qui **enregistre**. Pas de fermeture par Échap ni clic extérieur.
7. **Grilles** : jamais de trou (la dernière tuile s'élargit si le nombre est impair). **Titres sur une seule ligne** (réduction de corps ou points de suspension, jamais deux lignes). **Pas de phrases explicatives en gris**.
8. **Téléphone ET tablette** (390×844, 820×1180, 1180×820), clair ET sombre, sans débordement horizontal ni vide inutile.
9. Un élément présent à plusieurs endroits garde la même DA (même composant).
10. Importer une sauvegarde : seulement « Ajouter à ma garde-robe », jamais « Remplacer tout ».
11. Hors ligne d'abord, JavaScript en modules ES sans build, pas de bibliothèque ni police externe.

---

## 1. Plan de réflexion

### 1.1 Ce que doit être l'appli
Un compagnon quotidien, rapide et beau, pour une seule personne : on l'ouvre 10 fois par jour pour un geste de 2 secondes (se coucher, noter sa tenue, cocher une routine), et une fois par semaine pour réfléchir (stats, objectifs, bilan). Chaque sphère doit répondre à : **que puis-je faire en un toucher ? que puis-je comprendre en un coup d'œil ? que dois-je ne plus avoir à penser ?**

### 1.2 Principes d'inspiration (ce qu'on retient, sans copier)
- **Apple Santé / Fitness** : un anneau ou un chiffre héros par écran, tendances sur 7/30/365 jours, couleur par domaine.
- **Oura** : un score de la journée lisible, des explications au toucher (jamais en texte gris permanent), contributeurs classés.
- **Things 3** : états vides soignés, une action principale évidente, animation de complétion satisfaisante, glisser pour reporter.
- **Linear** : densité maîtrisée, raccourcis, transitions de 150 à 250 ms, cohérence absolue des composants.
- **Notion / Bear** : saisie sans friction, recherche globale instantanée, liens entre objets.
- **Streaks / Duolingo** : séries, jalons, petits retours positifs (jamais culpabilisants), barre de progression.
- **Daylio / Clue** : saisie de l'humeur en un toucher, corrélations simples (sommeil vs forme), cycle en vue calendrier + courbe.
- **Arc** : navigation rapide, épinglage.

### 1.3 Axes transversaux (décidés une fois)
- **Un système de design** : jetons (couleurs, rayons, espacements 4/8/12/16/24/32, tailles de texte, durées) uniques ; composants : carte, tuile, pastille, pilule, champ, fenêtre, liste, état vide, graphique. Toute nouvelle fonctionnalité ou sphère réutilise ces composants.
- **Ergonomie tactile** : zones ≥ 44×44 px, actions fréquentes à portée du pouce (bas d'écran), pas plus de 2 touchers pour une action quotidienne, retour immédiat (animation + vibration légère), annulation possible (« Annuler » dans un toast pendant 5 s) au lieu de confirmations bloquantes.
- **Animations** : voir lot T3.
- **Graphiques** : un type de graphe par question (tendance → courbe ; comparaison → barres ; répartition → anneau ≤ 6 parts ; régularité → grille type année ; distribution → barres par tranche ; relation entre deux mesures → nuage de points avec tendance). Axes lisibles, valeur au toucher, état vide, couleur uniquement de la palette, texte alternatif.
- **Performance** : listes longues paginées (> 200 éléments), vignettes, `loading="lazy"`, aucun calcul lourd sur le fil principal à l'ouverture.
- **Accessibilité** : navigation clavier complète, focus visible, rôles et noms accessibles, contrastes WCAG AA, tailles de texte relatives, respect de `prefers-reduced-motion` et du zoom système.
- **Sécurité** : lots S1 à S5. **Tests** : chaque lot ajoute ou met à jour un test ; tests/tout.js enchaîne tout.

### 1.4 Ordre global
1. Fondations (lots F) : tests, nettoyage thème, composants, service worker.
2. Sécurité (lots S).
3. Correctifs de l'audit, puis sphères existantes par ordre de valeur quotidienne.
4. **Nouvelles sphères** (section 7), après que le cadre commun (F3, F4, T1, S4) existe.
5. Finition transversale (lots T) et passe de design finale.

---

## 2. Décisions par défaut (ne jamais attendre Pauline)

1. **Fond clair** : gris #F0EDEE conservé ; cartes blanches ; la crème sert d'aplat de carte et de texte en sombre.
2. **« Remplacer tout »** : supprimé partout. Pour changer de téléphone : synchro Drive (fusionnante) ou « Ajouter à ma garde-robe ». Aucun import ne supprime jamais rien.
3. **Courbe de l'oubli de Méthode des J** : le rendu **clair** fait foi (sans contrainte de pente en vue « Tous », `sg = sel < 0 ? 10 : 7`) ; le sombre s'aligne, couleurs exceptées. Calcul identique dans les deux thèmes.
4. **Données personnelles dans le code public** : la liste de produits Skincare (beaute/inventaire.js) et le catalogue de séries / webtoons (loisir/collection.js) quittent le dépôt ; elles sont importées une fois depuis un fichier local de l'appareil ou viennent de la synchro. Le code ne contient que des exemples génériques inventés. L'historique git n'est réécrit que si Pauline le demande.
5. **× avec champ obligatoire vide** : le × n'enregistre pas et ne ferme pas ; le champ est entouré en framboise avec le focus et une vibration courte. Une fiche totalement vide se ferme sans rien créer.
6. **Fenêtre fertile** : conservée, présentée comme une estimation (icône d'information au toucher, jamais de texte gris permanent) ; masquable en un toucher.
7. **Appareils** : téléphone moderne (iOS Safari, Android Chrome) et tablette ; tests automatiques sous Chromium (Pixel 7 et iPad) ; comportement Safari vérifié à la main par Pauline sur les lots à risque (notifications, vibration, installation).
8. **Tenue du jour** : le linge n'est modifié que pour **aujourd'hui**.
9. **Boutons texte restants** (« Enregistrer », « Supprimer », « Fermer ») : remplacés par des icônes (coche, corbeille, ×). Un libellé court reste seulement si l'icône est ambiguë.
10. **Confirmation** : plus de `confirm()` bloquant ; suppression = disparition immédiate + toast « Annuler » (5 s). Exception : suppression d'une sphère entière de données (Paramètres) avec mot de confirmation.
11. **Thème automatique** : suit le système ; le choix manuel est gardé.
12. **Langue** : français uniquement, formats `fr-FR`, 24 h, virgule décimale.
13. **Synchro** : clé secrète obligatoire (lot S1) ; sans clé, la synchro est désactivée.
14. **Export** : chiffré par mot de passe (AES-GCM, Web Crypto) ; l'export non chiffré reste possible, avec une icône d'avertissement.
15. **Santé et bien-être** : stockage séparé et chiffré avant synchro (lot S4) ; jamais ailleurs que le Drive de Pauline.
16. **Nouvelles sphères** : toutes celles de la section 7 sont créées, dans l'ordre indiqué, sauf si Pauline en retire une ; l'accueil se réorganise en groupes (décision section 7.1).
17. **Données financières** : traitées comme sensibles (même stockage chiffré que la santé).
18. **Aucune API externe nouvelle** sans nécessité : météo (Open-Meteo) est déjà utilisée ; toute autre fonctionnalité fonctionne hors ligne et sans compte.

---

## 3. Fondations

### Lot F1 : filet de tests (en premier)
- **tests/tout.js** : lance tous les tests de tests/ et ceux de methode-des-j/tests/ (en servant methode-des-j sur son port), s'arrête au premier échec, affiche « Tout est bon » seulement si tout passe.
- Stabiliser **tests/objectifs.js** (échec intermittent constaté : attentes sur sélecteurs, pas de `waitForTimeout`).
- **tests/crawl.js** (adapté de l'audit) : toutes les routes `#/sphère/onglet` en 390×844, 820×1180, 1180×820, clair et sombre ; échoue sur : débordement horizontal, erreur de console, bouton / lien / champ sans nom accessible, titre sur plus d'une ligne, grille avec trou (hors calendriers 7 colonnes), fenêtre de taille non standard, cible tactile < 44 px (hors exceptions listées).
- **tests/sw.js** : compare tous les `import` (statiques et dynamiques) aux entrées de FICHIERS de sw.js et vérifie que chaque fichier listé existe.
- Faire viser aux tests de methode-des-j/tests/ les fichiers `app-reves.js` et `app-reves-sombre.js` (variable `window.MDJ_INTEGRE`), pas seulement app.js.
**Acceptation** : `node tests/tout.js` passe deux fois de suite ; le crawl échoue sur un titre volontairement trop long (faute injectée puis retirée).

### Lot F2 : thème propre
- Un **seul jeu de variables** (`--fond`, `--surface`, `--texte`, `--texte-2`, `--trait`, `--accent`) clair et sombre, à partir de la palette. Supprimer les anciennes variables (#201820, #2B222B, #432936, #3B3125…), les `color-mix` et les `backdrop-filter`. Retirer les `!important` devenus inutiles, zone par zone, crawl relancé à chaque étape.
- `meta theme-color` : #F0EDEE (clair), #000000 (sombre), dans index.html et app.js.
- **tests/palette-stricte.js** : toutes les couleurs calculées (texte, fond, bordure, `fill`, `stroke`) de chaque écran du crawl appartiennent à la palette ou à tests/exceptions-couleurs.json.
**Acceptation** : test vert ; design-system.css plus court d'au moins 25 % ; aucun `color-mix` ; rendu clair identique aux captures de référence prises avant le lot.

### Lot F3 : un seul composant de fenêtre
- garde-robe/fenetre.js : `ouvrirFenetre({ titre, icone, contenu, onEnregistrer, onSupprimer })`. En-tête avec ×, corps défilant. Le × appelle `onEnregistrer` ; en cas d'échec de validation il ne ferme pas et marque le champ (décision 5) ; si l'enregistrement échoue, la fenêtre reste ouverte avec une icône d'erreur.
- Migrer toutes les fenêtres (garde-robe, « Modifier la nuit » de Santé, « Date importante » de Relations, Importer, tenue du jour…) ; supprimer `preparerFenetre` quand plus personne ne l'appelle.
- Méthode des J : ses 8 `<dialog>` prennent la taille standard (integre.css).
**Acceptation** : tests/fenetres.js ouvre chaque fenêtre de l'appli (liste dans le test), modifie un champ, touche ×, vérifie l'enregistrement ; avec un champ obligatoire vide la fenêtre reste ouverte ; toutes ont la même taille.

### Lot F4 : grille commune sans trou
- `.grille-tuiles` : colonnes adaptatives ; la dernière tuile s'élargit quand le nombre est impair ; exception documentée pour les calendriers 7 colonnes.
- Remplacer `.lo-cartes` (Séries « En cours », Journal › À explorer) et les autres grilles de tuiles.
**Acceptation** : le crawl ne signale aucun trou ; test avec 1, 2, 3, 7, 9 éléments aux trois tailles.

### Lot F5 : service worker fiable
- outils/generer-sw.mjs lit tous les `import` et écrit FICHIERS ; la version devient un hachage du contenu.
- Ajouter : garde-robe/semainier.js, sport/calisthenie.js, tous les fichiers réellement chargés de methode-des-j/ (app-reves.js, app-reves-sombre.js, integration.js, style-reves.css, style-reves-sombre.css, integre.css, index.html, manifeste, icônes), dans les deux service workers.
- Stratégie : pré-cache à l'installation, stale-while-revalidate pour le code, réseau d'abord pour les données Drive, page de secours hors ligne ; mise à jour signalée par une icône qui recharge au toucher.
**Acceptation** : tests/sw.js et test hors ligne (`context.setOffline(true)`, ouverture de chaque route sans visite préalable) sans erreur.

### Lot F6 : schéma des données
- Documenter et tester le schéma de chaque `nature` d'objet (id, champs requis, bornes) : garde-robe/schema.js `valider(objet)`, utilisé à l'import, à la synchro et à l'écriture.
**Acceptation** : un objet invalide est refusé avec un message court et jamais écrit.

### Lot F7 : socle des sphères (nécessaire à la section 7)
- Registre unique des sphères (id, nom, icône, couleur d'aplat, groupe, onglets, route, module à charger) dans sphères.js ; app.js le lit ; plus de tableau codé en dur.
- Gabarit de sphère : en-tête (retour, titre sur une ligne, action), onglets du bas, zone de contenu, bouton « + » rond ; états vide / chargement / erreur.
- Accueil en **groupes** (section 7.1) et réorganisation par glisser dans Paramètres (P5).
**Acceptation** : ajouter une sphère de test dans le registre suffit à la faire apparaître sur l'accueil, avec ses onglets et son état vide, sans toucher à app.js (test).

---

## 4. Sécurité

### Lot S1 : clé de synchronisation
- drive-sync.gs : exiger un paramètre `cle` (propriété du script `CLE`, saisie une fois dans l'éditeur Apps Script), comparée en temps constant dans doGet et doPost ; 403 sinon.
- synchro.js : champ « clé » dans Paramètres, stocké dans localStorage (jamais dans le dépôt).
**Acceptation** : faux serveur de test : sans clé, aucune synchro ; mauvaise clé, erreur ; bonne clé, fusion normale. Aucune clé ni URL réelle dans le dépôt (test de motifs).

### Lot S2 : import validé et CSP
- `importer()` valide chaque objet via `valider()` ; un fichier avec un objet invalide n'importe **rien** (atomique). Photos acceptées seulement si `data:image/(jpeg|png|webp);base64,`.
- **Content-Security-Policy** en `<meta>` dans index.html et methode-des-j/index.html : `default-src 'self'; img-src 'self' data: blob:; connect-src` limité aux hôtes réellement utilisés (Apps Script, Open-Meteo) ; `frame-src 'self'` ; réduire `unsafe-inline` dès que possible.
- Échapper `href` dans relations/contacts.js (ligne 246) ; schémas autorisés `tel:`, `mailto:`, `https:`.
- Test statique : chaque interpolation `${…}` d'un gabarit HTML contenant une valeur utilisateur passe par `echapper` (liste blanche pour numériques et constantes).
**Acceptation** : un contact avec `"><img src=x onerror=alert(1)>` dans chaque champ ne déclenche aucun script ; un fichier piégé est refusé en entier.

### Lot S3 : export chiffré
- AES-GCM 256, clé dérivée par PBKDF2 (≥ 600 000 itérations, sel aléatoire), format `garde-robe-2` ; l'ancien `garde-robe-1` reste lisible à l'import (en ajout seulement).
**Acceptation** : aller-retour identique ; mauvais mot de passe refusé ; aucun texte utilisateur lisible dans le fichier.

### Lot S4 : isolement des données sensibles
- Magasin IndexedDB séparé `sensibles` (santé : sante-jour, cycle, corps, suivi de peau ; finances ; bien-être) ; synchro Drive dans un fichier à part chiffré côté appareil (même dérivation que S3, phrase secrète gardée en mémoire de session).
- Migration automatique et réversible des objets existants (test sur données inventées).
- Test de dépôt : aucune donnée de santé dans les fichiers suivis par git (motifs de dates associées à `sommeil`, `poids`, `regles` hors jeux de test marqués `// INVENTE`).
**Acceptation** : Santé fonctionne comme avant après migration ; le fichier Drive est illisible sans la phrase.

### Lot S5 : messages et liens
- `rel="noopener noreferrer"` partout ; vérification de `e.source` en plus de `e.origin` pour tous les `postMessage` (application et iframe).
**Acceptation** : un message d'une origine ou fenêtre inattendue est ignoré (test).

---

## 5. Transversal

### Lot T1 : système de design et états
- Page de référence cachée `#/parametres/design` : chaque composant dans ses états (normal, survol, focus, appuyé, désactivé, chargement, vide, erreur), clair et sombre.
- **États vides** : une icône dessinée dans la palette, un mot au plus, et l'action évidente. **Squelettes** en aplats (battement d'opacité entre deux couleurs de palette, jamais de dégradé animé).

### Lot T2 : hiérarchie et densité
- Chaque écran a **un élément héros** (grand chiffre, anneau ou carte du jour) puis des listes. Titres uniformes (Inter très gras, une ligne).
- Tablette : deux colonnes (liste + détail) pour Dressing, Contacts, Journal, Cinémathèque ; jamais de colonne vide.

### Lot T3 : animations
- Durées : micro-interactions 120-180 ms ; transitions d'écran et fenêtres 220-280 ms ; apparition de graphiques 400-600 ms ; jamais plus de 600 ms.
- Courbes : entrée `cubic-bezier(.2,.8,.2,1)`, sortie `cubic-bezier(.4,0,1,1)`, ressort léger (`cubic-bezier(.34,1.56,.64,1)`) seulement pour les validations.
- N'animer que `transform` et `opacity`.
- **`prefers-reduced-motion: reduce`** : animations non essentielles à 0 ms (test).
- Retours : coche qui se dessine, cœur qui pulse une fois, « + » qui pivote en ×, carte qui s'enfonce (échelle 0,98), liste qui réordonne en glissant, compteur qui s'incrémente, anneau qui se remplit. Vibration légère (10 ms) sur les validations, désactivable.
- Navigation : glissement entre onglets dans le sens de la barre, retour par balayage depuis le bord, View Transitions API si disponible.
**Acceptation** : tests/animations.js vérifie les durées maximales, l'absence d'animation de `width/height/top/left`, et le mode `reduced-motion`.

### Lot T4 : accessibilité
- Ordre de tabulation logique, focus visible (anneau framboise 2 px), `aria-live` poli pour les toasts, `role="dialog"` + `aria-modal` + piège de focus, focus rendu au déclencheur.
- Interrupteur à glisser de l'accueil : garder le nœud et mettre à jour ses attributs (le focus ne se perd plus).
- Graphiques : `role="img"` + `aria-label` de la tendance + bouton icône « données » ouvrant la table équivalente.
- Contrastes AA vérifiés par tests/contraste-icones.js étendu à tout le crawl.

### Lot T5 : performance
- Préchargement de la sphère la plus utilisée à l'inactivité. `suiviBesoin` du sommeil : cache par dernière date modifiée. Photos : vignettes 320 px + `decoding="async"`.
- Budget : accueil < 1 s (Pixel 7 simulé, réseau lent), mesuré par un test.

---

## 6. Sphères existantes

Pour chaque sphère : **état actuel**, **manque**, **fonctionnalités par valeur**, **acceptation**, **lots**.

### 6.1 Accueil

**État actuel** : en-tête « Mes Rêves », cartes de sphères en 3 colonnes (dernière élargie), zone « Aujourd'hui » avec interrupteur à glisser coucher / lever (testé), raccourcis contextuels (routine matin / soir, tenue du jour, actualiser le cycle), bande des 7 jours du cycle, budget du jour de Méthode des J. Défauts : le focus clavier se perd après activation de l'interrupteur ; « Actualiser mon cycle » ne se déclenche pas en cas de retard.

**Fonctionnalités**
1. **Carte « Aujourd'hui »** hiérarchisée : sommeil de la nuit (durée en grand), humeur / énergie du jour (un toucher), prochaine action, budget du jour ; chaque ligne mène à sa sphère.
2. **Recherche globale** (loupe dans l'en-tête, `/` au clavier) : vêtements, contacts, objectifs, voyages, journal, cinémathèque, finances, etc. ; résultats groupés par sphère ; hors ligne ; 5 dernières recherches.
3. **Épinglés et récents** : 4 raccourcis personnalisables (appui long).
4. **Bilan du jour** après 21 h : ce qui est fait, un toucher pour noter la journée.
5. **Série** discrète (jours avec au moins une action quotidienne), « en pause » et jamais punitive.
6. **Groupes de sphères** (section 7.1).

**Acceptation** : accueil testé avec données inventées ; la recherche trouve un vêtement, un contact, un objectif ; l'interrupteur garde le focus ; règles en retard → raccourci cycle visible ; aucun débordement aux trois tailles.
**Lots** : A1 interrupteur + raccourci cycle en retard ; A2 carte Aujourd'hui ; A3 recherche globale ; A4 épinglés et récents ; A5 bilan et série ; A6 groupes (après F7).

### 6.2 Santé (Agenda : cycle, sommeil, humeur, forme, corps)

**État actuel** : agenda unique à modes ; calcul du cycle (6 derniers cycles, durée moyenne, prévisions, ovulation à 14 jours avant les règles, fenêtre fertile) ; modèle de sommeil (besoin par médiane des nuits spontanées sur 28 jours, dette sur 14 jours, récupération) ; stats ; poids, taille, IMC. Défauts vérifiés : × de « Modifier la nuit » n'enregistre pas ; retard de règles non géré ; une règle dont seul le premier jour est noté fausse la durée moyenne ; IMC sans bornes ; coucher = lever donne 0 h ; heure d'été ignorée ; code mort (`afficherReglagesSommeil`, `parDefaut`, `ouvrirForme`).

**Fonctionnalités**
1. **Retard de règles** : garder la date prévue, afficher « retard de N jours » (icône d'horloge + chiffre), déclencher le raccourci d'accueil ; après 60 jours, « cycle à recalculer ».
2. **Durée de règles robuste** : une période ouverte (moins de durée habituelle + 2 jours) ne compte pas dans la moyenne ; défaut 5.
3. **Score de la nuit** (0-100) : durée vs besoin, régularité sur 7 jours, réveil spontané ; anneau héros ; toucher = contributeurs en barres.
4. **Corrélations** (forme / humeur vs durée de nuit, cycle vs humeur) : 3 cartes au plus, avec ≥ 14 jours, nuage de points + droite de tendance.
5. **Heure d'été** : durée calculée à partir d'horodatages complets ; test sur les nuits des changements d'heure.
6. **Bornes de saisie** : taille 100-250 cm, poids 20-300 kg, nuit 0,5-20 h ; bordure framboise + vibration, pas de phrase.
7. **Poids** : courbe avec moyenne mobile 7 jours, zone cible optionnelle (blush), min / max.
8. **Rappel doux** de coucher (notification locale si autorisée), désactivé par défaut.
9. **Export pour un médecin** (PDF / CSV, généré sur l'appareil).
10. **Nettoyage** : supprimer le code mort (les horaires par défaut par jour sont abandonnés, les heures réelles suffisent).

**Acceptation** (données inventées) : règles 14 oct. et 11 nov., aujourd'hui 16 déc. → « retard » affiché avec date prévue conservée ; règle d'un seul jour sans effet sur la moyenne ; IMC refuse une taille de 1,7 cm ; nuit autour du changement d'heure d'octobre = durée correcte ; × de « Modifier la nuit » enregistre ; score toujours entre 0 et 100 (aucune donnée, une nuit, nuit future).
**Lots** : SA1 correctifs (× nuit, bornes, 0 h) ; SA2 cycle ; SA3 sommeil (heure d'été, cache, code mort) ; SA4 score ; SA5 corrélations ; SA6 poids ; SA7 export ; SA8 rappels.

### 6.3 Garde-robe

**État actuel** : Dressing en encadrés photo, fiches, Tenues (listes, semainier), Stats (dans une tenue, matières, marques), Wishlist, Vente, linge (propre / déjà porté / au lavage), tenue du jour, colorimétrie, synchro Drive. Défauts : une tenue d'une date passée salit du linge propre ; corbeille sans annulation ; `semainier.js` absent du pré-cache.

**Fonctionnalités**
1. Linge modifié seulement pour aujourd'hui (décision 8).
2. **Coût par port** (prix ÷ ports) en pastille ; tri « les moins rentabilisés » ; objectif de ports.
3. **Pièces dormantes** (non portées depuis N mois) avec action « vendre » qui pré-remplit une fiche Vente.
4. **Suggestions de tenue** selon la météo et les pièces non portées ; 3 vignettes, un toucher applique.
5. **Capsule** (sélection par saison ou voyage, liée à la valise de Voyages).
6. **Annuler partout** (toast).
7. **Filtres mémorisés** (catégorie, couleur, saison, marque) et compteur de résultats.
8. **Stats** : ports par mois (barres), couleurs portées (anneau aux vraies couleurs, exception validée), budget habillement par mois.

**Acceptation** : tenue d'une date passée = linge inchangé ; coût par port (prix 60, 12 ports → 5 €) ; suggestions déterministes avec météo simulée ; annulation restaure l'objet ; aucun trou de grille.
**Lots** : G1 linge + annuler ; G2 coût par port ; G3 dormantes + vente ; G4 suggestions ; G5 capsule ; G6 stats ; G7 filtres.

### 6.4 Objectifs (Objectifs, Planning, Suivi : projets, tâches, arbre, grille de la vie)

**État actuel** : objectifs avec arbre et tâches, projets avec temps, Planning de Méthode des J intégré, grille de la vie (52 cases par ligne, évènements, types de temps), bulles et mini-grilles. Calculs de la grille vérifiés sur les cas courants.

**Fonctionnalités**
1. **Assistant SMART** : quatre champs en icônes (cible chiffrée, échéance, mesure, raison) ; anneau à 4 segments ; sans blocage.
2. **Jalons et progression** (barre, animation de complétion).
3. **Tâches** : récurrence, glisser pour reporter, priorité par couleur de palette, vue « Aujourd'hui » synchronisée avec l'accueil.
4. **Revue hebdomadaire** : ce qui avance, ce qui stagne (14 jours sans action), choix continuer / reporter / abandonner en 3 icônes.
5. **Liens inter-sphères** : routine, exercice de Méthode des J, projet sport, voyage, habitude (section 7) ; progression déduite si possible.
6. **Grille de la vie** : vue année, contrôle du 29 février, export image.

**Acceptation** : objectif SMART complet = 4/4 ; la revue signale un objectif inactif depuis 14 jours (horloge simulée) ; tâche récurrente recréée ; grille correcte pour une naissance un 29 février (données inventées).
**Lots** : O1 SMART ; O2 jalons ; O3 tâches ; O4 revue ; O5 liens ; O6 grille.

### 6.5 Beauté (Skin care, Maquillage, Parfums, Routines)

**État actuel** : inventaire par rayon, routines matin / soir par jour (semainier), journal de routine, parfums, photos. Données de produits personnels dans beaute/inventaire.js (à sortir du dépôt, décision 4).

**Fonctionnalités**
1. **Sortie des produits personnels du code** (import depuis fichier local).
2. **Péremption (PAO)** : date d'ouverture + durée ; pastille framboise à moins de 30 jours ; liste « à finir bientôt » ; « terminé » ajoute à la wishlist.
3. **Compatibilités d'actifs** : icône d'avertissement (sans phrase) pour une combinaison déconseillée dans une même routine ; règles dans un fichier de données modifiable.
4. **Routine guidée** : un produit à la fois, balayage, coche satisfaisante, minuteur de pose.
5. **Suivi de peau** : photo datée optionnelle, état en 5 visages, graphe avec produits ajoutés / retirés en marqueurs ; stockage sensible (S4).
6. **Dépenses beauté** (barres mensuelles) et coût par usage.
7. **Parfums** : familles olfactives (anneau), « porté aujourd'hui ».

**Acceptation** : produit ouvert depuis 11 mois, PAO 12 → dans « à finir bientôt » ; aucun nom de marque personnel dans le dépôt (test avec liste de mots interdits fournie hors dépôt par variable d'environnement) ; routine guidée utilisable au clavier.
**Lots** : B1 sortie des données ; B2 PAO ; B3 compatibilités ; B4 routine guidée ; B5 suivi de peau (après S4) ; B6 dépenses ; B7 parfums.

### 6.6 Relations (Contacts, Tags, Cadeaux, Mon arbre, Agenda)

**État actuel** : contacts enrichis, tags, cadeaux, arbre, agenda d'anniversaires et dates. Défauts : `href` non échappé (relations/contacts.js:246), double gestion du × dans « Date importante ».

**Fonctionnalités**
1. **Rappel de contact** : dernier contact, fréquence souhaitée, liste « à contacter » ; icônes qui ouvrent téléphone / message.
2. **Anniversaires proches** sur l'accueil (J-7) avec idée de cadeau en un toucher.
3. **Historique d'interactions** (date, canal, note courte) en frise.
4. **Import vCard (.vcf)** en ajout, sans doublon (nom + date de naissance), avec aperçu.
5. **Budget de cadeaux** par personne et par occasion (idée, acheté, offert).
6. **Arbre** : zoom et déplacement au doigt, palette uniquement.
7. **Verrouillage facultatif** de la sphère (Web Crypto) ; notes sensibles chiffrées.

**Acceptation** : import d'un .vcf inventé (3 contacts dont 1 doublon) = 2 ajoutés ; liste « à contacter » correcte avec horloge simulée ; injection HTML neutralisée dans chaque champ.
**Lots** : R1 correctifs ; R2 rappels ; R3 historique ; R4 vCard ; R5 budget ; R6 arbre ; R7 verrouillage.

### 6.7 Sport (Mes sports, badminton avec classement, calisthénie)

**État actuel** : séances, matchs de double avec classement Elo (K = 24, moyenne d'équipe, facteur de marge borné, somme nulle), calisthénie avec tests. Défaut : joueurs sensibles à la casse (« Alice » ≠ « alice »).

**Fonctionnalités**
1. Normalisation des noms (casse, accents, espaces) avec suggestions et fusion des doublons.
2. **Records personnels** avec trophée et graphe de progression.
3. **Séance en cours** plein écran, gros boutons, minuteur de repos (vibration), programmes réutilisables.
4. **Charge d'entraînement** (durée × intensité perçue) par semaine, icône d'alerte quand elle double.
5. **Liens Santé et Objectifs** (forme du lendemain, sommeil récupéré, progression déduite).
6. **Courbes Elo** par joueur et par période.

**Acceptation** : un seul joueur pour « Alice » / « alice » ; somme des variations Elo nulle ; record battu = animation ; séance utilisable à une main.
**Lots** : SP1 casse ; SP2 records ; SP3 séance en cours ; SP4 charge ; SP5 liens ; SP6 courbes.

### 6.8 Cinémathèque

**État actuel** : livres, webtoons, films, séries, animés ; volumes, saisons, épisodes, +1 épisode, listes En cours / À voir / Vu / Abandonné, compteurs, Explorer. Défauts : dernière carte seule dans les grilles ; catalogue personnel dans le code public.

**Fonctionnalités**
1. Grille sans trou (F4) ; sortie du catalogue personnel (décision 4).
2. **Carte « Reprendre »** : dernier élément consulté, +1 d'un toucher ; fin de saison → saison suivante.
3. **Statistiques** : vus par mois (barres), genres (anneau), notes moyennes, temps total ; objectif annuel avec anneau.
4. Avis en étoiles + une ligne, tri par note.
5. Calendrier de sorties (saisi ou importé).
6. Tirage au sort dans « À voir » avec filtres.
7. Saison entière vue en un toucher.

**Acceptation** : import d'un fichier inventé sans doublon ; « +1 ép. » passe à la saison suivante en fin de saison ; « Vus en 2026 » bascule à la fin de l'année (horloge simulée) ; aucun trou de 1 à 9 éléments.
**Lots** : C1 grille ; C2 sortie des données ; C3 Reprendre ; C4 statistiques ; C5 avis ; C6 sorties ; C7 tirage.

### 6.9 Voyages

**État actuel** : voyages passés / à venir, valise-type, valise selon le voyage, planning, météo, suggestions, journal de voyage.

**Fonctionnalités**
1. **Budget de voyage** (postes, total vs prévu, barre de répartition, taux de change saisi).
2. **Checklist avant départ** avec compte à rebours.
3. **Itinéraire par jour** (activités, durées, lieux, glisser-déposer).
4. **Mode hors ligne voyage** (téléchargement explicite des données et photos).
5. **Valise** : poids estimé, « emballé », liaison avec la capsule de Garde-robe.
6. **Météo** sur les dates du voyage, repli sur climatologie.
7. **Journal imprimable** (photos, humeur par jour en lecture seule depuis Santé).
8. **Carte des pays visités** en aplats de palette, compteur.

**Acceptation** : budget de 3 postes = total et barre exacts ; un voyage s'ouvre sans réseau après téléchargement ; la valise liste les pièces de la capsule.
**Lots** : V1 budget ; V2 checklist ; V3 itinéraire ; V4 hors ligne ; V5 valise + capsule ; V6 météo ; V7 journal imprimable ; V8 carte.

### 6.10 Journal (Journal, Mémos, Listes, À explorer)

**État actuel** : pages, mémos épinglés, listes (Bucket list sans doublon), « À explorer » en cartes.

**Fonctionnalités**
1. **Saisie rapide** (champ en bas, dictée native du clavier).
2. **« Il y a un an »** : l'entrée du même jour des années passées.
3. **Modèles** (gratitude, bilan de semaine) et question du jour modifiable.
4. Étiquettes et humeur liées à Santé (lecture seule) ; recherche plein texte via l'accueil.
5. **Verrouillage** facultatif et chiffrement des pages.
6. **Mémos** : rappel daté, couleur de palette, listes avec cases.
7. **À explorer** : grille sans trou, statut, transformer une idée en fiche (Cinémathèque, Voyages, Inspiration).
8. Export d'une période.

**Acceptation** : « Il y a un an » avec une entrée à J−365 (horloge simulée) ; page verrouillée illisible dans IndexedDB brut ; recherche d'un mot dans un mémo et une page.
**Lots** : J1 grille ; J2 saisie rapide ; J3 il y a un an ; J4 modèles ; J5 verrouillage ; J6 idée → fiche ; J7 export.

### 6.11 Paramètres

**État actuel** : liste défilante : Général (thème), Garde-robe (synchro, export, import), Méthode des J.

**Fonctionnalités**
1. **Sécurité** : clé de synchro, phrase secrète, verrouillage des sphères.
2. **Données** : taille utilisée, dernière sauvegarde, export chiffré, import en ajout, nettoyage des photos orphelines, suppression d'une sphère avec mot de confirmation.
3. **Notifications et vibration** par sphère.
4. **Accessibilité** : taille du texte (3 niveaux), réduction des animations, contraste renforcé (bordures plus épaisses, dans la palette).
5. **Thème** en trois icônes ; **ordre et masquage des sphères** par glisser.
6. **À propos** : version (hachage du service worker), vérifier les mises à jour.

**Acceptation** : chaque réglage persiste après rechargement ; « réduire les animations » met toutes les durées à 0 ; le mot de confirmation est exigé.
**Lots** : P1 sécurité ; P2 données ; P3 notifications ; P4 accessibilité ; P5 ordre des sphères.

### 6.12 Méthode des J (révision espacée intégrée)

**État actuel** : tableau de bord (courbe de l'oubli, graphes, donut, grille de régularité, charge à venir), À faire, Exos, Matières, Planning, chronos en arrière-plan, import / export, versions. Trois fichiers de ~2 060 lignes qui **divergent** : app.js (original autonome), app-reves.js (clair), app-reves-sombre.js (sombre). Écarts constatés : `sg` (app-reves.js:1088 contre app-reves-sombre.js:1086), contrainte `pava` (app-reves-sombre.js:1093), légende du donut (app-reves-sombre.js:817-818 contre app-reves.js:816-820), rayons et textes du donut, graduations `tk` (app-reves-sombre.js:598, app.js:597, absentes de app-reves.js). Fenêtres de tailles différentes. Aucun test ne couvre les deux fichiers de thème.

**Règle** : calculs inchangés, seul l'affichage évolue.
**Lots**
- **M0 figer les calculs** : test qui charge chacun des trois fichiers avec le même jeu inventé et compare via `window.__t` les valeurs (niveaux effectifs, points de la courbe, budget du jour, charge à venir, régularité). Les trois doivent donner les mêmes nombres, couleurs exceptées.
- **M1 aligner le sombre sur le clair** (décision 3) : `sg`, absence de `pava` en vue « Tous », légende du donut, rayons, polices, libellés ; graduations `tk` partout (décision par défaut). M0 reste vert.
- **M2 fichier unique, tables de couleurs (refonte maîtrisée)** : seulement après M0 et M1 verts ; fusionner les trois fichiers en un seul dont les couleurs viennent d'un objet `THEME` (clair, sombre, autonome) ; supprimer app-reves.js et app-reves-sombre.js ; mettre à jour integration.js et les caches. Garde-fou : M0 comparé avant / après sur 3 jeux de données ; revue du diff : aucune ligne de calcul modifiée.
- **M3 fenêtres** à la taille standard et × qui enregistre.
- **M4 affichage** (hors calculs) : un chiffre héros « budget du jour », graphes plus lisibles (axes, repères, valeur au toucher), états vides, animations T3.
- **M5 tests** intégrés à tests/tout.js.
**Acceptation** : M0 vert sur les 3 fichiers avant M1 puis sur le fichier unique après M2 ; crawl vert en clair et sombre ; aucune formule modifiée.

---

## 7. Nouvelles sphères proposées

### 7.1 Principe : accueil en groupes
Avec 6 sphères nouvelles, l'accueil passe de 10 à 16 cartes. Pour rester lisible et sans trou : **quatre groupes** repliables (chevron), chacun avec un titre sur une ligne, l'ordre et le masquage réglables dans Paramètres (P5).
- **Moi** : Santé, Bien-être, Beauté, Garde-robe.
- **Mes projets** : Objectifs, Habitudes, Méthode des J, Sport.
- **Mon quotidien** : Maison, Finances, Voyages.
- **Mes envies** : Relations, Cinémathèque, Inspiration, Journal.
Chaque groupe est une grille sans trou (dernière carte élargie). Une sphère masquée disparaît de l'accueil mais reste accessible par la recherche. Les sphères nouvelles réutilisent les couleurs d'aplat de la palette en alternant (jaune beurre, blush, framboise, rose doux, wine) sans jamais mettre deux cartes voisines de même couleur.

### 7.2 Habitudes (icône : flamme ; aplat framboise, texte blanc)
**Rôle** : cocher en 1 toucher ses petites actions quotidiennes et voir la régularité, à la Streaks.
**Onglets** : Aujourd'hui, Séries, Stats.
- Aujourd'hui : liste d'habitudes (icône + nom), cocher d'un toucher, animation de coche et vibration ; habitudes quantitatives (verres d'eau : +1) ; ordre par moment (matin, journée, soir).
- Séries : série en cours et record par habitude, calendrier annuel en grille type « cases d'année » (gris pour vide), jours de repos autorisés (une série ne se casse pas sur un jour de repos prévu).
- Stats : taux de réussite par semaine (barres), meilleure heure, corrélation avec humeur / forme (nuage de points).
**Liens** : une habitude peut venir de Beauté (routine), Sport (séance), Santé (se coucher avant X h) ou Objectifs (une habitude alimente la progression d'un objectif) ; la ligne « Habitudes » apparaît sur la carte Aujourd'hui de l'accueil.
**Données (sur l'appareil)** : `habitude` (id, nom, icône, fréquence, jours de repos, cible, moment, couleur de palette), `habitude-jour` (id `hab-AAAA-MM-JJ`, faits, quantités). Sensibles : non, sauf liaison avec la santé (stockage S4 pour celles-ci).
**Acceptation** : une série de 5 jours est calculée avec jours de repos (données inventées) ; cocher / décocher est annulable ; l'habitude quantitative atteint sa cible avec l'animation.
**Lots** : H1 modèle + Aujourd'hui ; H2 séries et calendrier ; H3 stats ; H4 liens (Beauté, Sport, Objectifs, accueil).

### 7.3 Finances (icône : portefeuille ; aplat jaune beurre)
**Rôle** : suivre le budget mensuel, les abonnements et les objectifs d'épargne, sans connexion bancaire (saisie manuelle ou import CSV local).
**Onglets** : Budget, Dépenses, Abonnements, Épargne.
- Budget : enveloppes par catégorie avec barre « dépensé / prévu » (le « libre » en gris, exception validée), reste à vivre du mois en grand chiffre.
- Dépenses : saisie en 3 touchers (montant, catégorie par icône, date par défaut aujourd'hui), liste groupée par jour, glisser pour supprimer avec « Annuler ».
- Abonnements : liste avec prochaine échéance, coût mensuel et annuel total, alerte J-3 par pastille.
- Épargne : objectifs (projet, voyage, achat) avec anneau de progression, versement en un toucher, date d'atteinte estimée.
**Liens** : Voyages (budget d'un voyage), Garde-robe (prix d'achat, wishlist), Beauté (dépenses), Cadeaux de Relations, Objectifs (objectif d'épargne) ; les dépenses de ces sphères s'agrègent en lecture seule dans le budget.
**Données** : `depense`, `enveloppe`, `abonnement`, `epargne` ; **sensibles** : stockage S4 chiffré, jamais dans le dépôt ni en clair sur Drive ; option d'affichage « masquer les montants » (flou interdit : remplacement par des points) ; verrouillage facultatif.
**Acceptation** : reste à vivre exact (revenus − dépenses − abonnements à venir, jeu inventé) ; barre de budget à la bonne proportion ; import CSV de test inventé sans doublon ; montants masqués par un interrupteur.
**Lots** : FI1 modèle + dépenses ; FI2 budget et enveloppes ; FI3 abonnements ; FI4 épargne ; FI5 import CSV ; FI6 agrégation des autres sphères.

### 7.4 Maison (icône : maison ; aplat blush)
**Rôle** : organiser le quotidien domestique : tâches ménagères récurrentes, courses, repas, plantes.
**Onglets** : Ménage, Courses, Repas, Plantes.
- Ménage : tâches par pièce avec fréquence, « à faire aujourd'hui », glisser pour reporter ; barre de progression de la semaine.
- Courses : listes par magasin avec cases, ajout en 1 toucher depuis un historique, rayons dans l'ordre du magasin (réordonnable), liste partageable en texte.
- Repas : planning de la semaine (grille 7 jours × midi / soir), recettes simples (ingrédients, temps), génération de la liste de courses depuis le planning.
- Plantes : arrosage avec prochaine date, pastille bleue d'un seul bleu autorisé (bleu larme) ou framboise quand c'est en retard, photo.
**Liens** : Courses ↔ Finances (total estimé), Repas ↔ Santé (hors périmètre médical : aucune donnée nutritionnelle de santé), tâches ↔ carte Aujourd'hui de l'accueil, Voyages (arrosage avant départ).
**Données** : `tache-maison`, `liste-courses`, `article`, `recette`, `repas-jour`, `plante`. Non sensibles.
**Acceptation** : tâche tous les 7 jours réapparaît à J+7 après complétion ; la liste de courses générée dédoublonne et additionne les quantités (jeu inventé) ; plante en retard visible sur l'accueil.
**Lots** : MA1 ménage ; MA2 courses ; MA3 repas et recettes ; MA4 génération de la liste ; MA5 plantes.

### 7.5 Bien-être (icône : lotus ; aplat rose doux)
**Rôle** : prendre soin de l'esprit : respiration, méditation guidée par minuteur, gratitude, énergie du moment.
**Onglets** : Respirer, Méditer, Gratitude.
- Respirer : exercices (cohérence cardiaque 5-5, carré 4-4-4-4, 4-7-8) avec un cercle qui grandit et rétrécit (animation `transform` seulement), retour haptique, durée au choix ; respecte `reduced-motion` (le cercle devient un compteur).
- Méditer : minuteur avec cloche douce (audio local court, désactivable), historique, série.
- Gratitude : trois lignes par jour, tirage d'un souvenir heureux au hasard.
- Un score « énergie mentale » facultatif relié à l'humeur de Santé (lecture seule).
**Liens** : Santé (humeur, sommeil : proposer « respirer » le soir après un mauvais score), Habitudes (comptent comme habitude), Journal (gratitude exportable).
**Données** : `seance-bien-etre`, `gratitude` ; sensibles (stockage S4).
**Acceptation** : l'animation respecte les durées choisies (±100 ms) ; avec `reduced-motion` aucun mouvement ; une séance terminée s'inscrit dans les stats et dans la série d'habitudes liée.
**Lots** : BE1 respiration ; BE2 méditation ; BE3 gratitude ; BE4 liens Santé / Habitudes.

### 7.6 Inspiration (icône : étincelle ; aplat wine, texte blanc)
**Rôle** : rassembler ses envies et ses idées visuelles (mood boards), au croisement de Notion, Pinterest et d'un carnet d'idées.
**Onglets** : Tableaux, Idées, Citations.
- Tableaux : planches de photos et de couleurs (de la palette ou colorimétrie de Garde-robe), mise en page en mosaïque sans trou, ajout de photos depuis l'appareil, titre sur une ligne.
- Idées : cartes d'idées avec étiquettes (déco, projet, cadeau, tenue, voyage) ; **transformer une idée** en objet d'une autre sphère en un toucher (objectif, voyage, article de wishlist, fiche cinémathèque).
- Citations : collection de phrases, favori, une citation du jour sur l'accueil (facultatif).
**Liens** : toutes les sphères par la transformation d'une idée ; Garde-robe (palette de couleurs), Voyages (inspiration de destination), Journal (À explorer fusionne ici : « À explorer » reste dans Journal comme alias qui ouvre Idées filtrées).
**Données** : `planche`, `idee`, `citation` + photos en IndexedDB (vignettes 320 px). Non sensibles.
**Acceptation** : une idée devient un objectif, un voyage ou une wishlist avec les champs repris (test) ; la mosaïque n'a aucun trou de 1 à 9 images ; ajout de photo hors ligne.
**Lots** : IN1 tableaux ; IN2 idées et étiquettes ; IN3 transformation vers les autres sphères ; IN4 citations.

### 7.7 Documents (icône : dossier ; aplat jaune beurre) : facultatif, seulement si Pauline le valide
**Rôle** : garder sur l'appareil des références administratives courantes avec leurs dates d'échéance (pièce d'identité, assurance, garantie, rendez-vous).
**Onglets** : Échéances, Garanties, Contacts utiles.
**Données** : sensibles, **jamais dans le dépôt**, chiffrées (S4) ; pas de numéros complets stockés (4 derniers caractères seulement).
**Lots** : DO1 échéances avec pastille d'alerte ; DO2 garanties liées à Garde-robe et Maison.
*(Décision par défaut : non créée tant que Pauline ne la demande pas.)*

### 7.8 Ordre de réalisation des nouvelles sphères
Après F3, F4, F7, T1, S4 (cadre commun prêt) :
1. **Habitudes** (valeur quotidienne la plus forte, aucune donnée sensible) : H1 à H4.
2. **Maison** : MA1 à MA5.
3. **Finances** (après S4) : FI1 à FI6.
4. **Bien-être** (après S4 et Habitudes) : BE1 à BE4.
5. **Inspiration** : IN1 à IN4.
6. **Documents** seulement sur demande.
Chaque sphère livre d'abord son **squelette dans le registre** (F7) : icône, onglets, états vides, route, test du crawl, **puis** ses fonctionnalités par lot. Chaque sphère met aussi à jour : la recherche globale (A3), la carte Aujourd'hui (A2), le service worker généré (F5), le schéma des données (F6) et PROMPT.md.

---

## 8. Ordre de réalisation global (un lot = un commit)

Pour chaque lot : (1) écrire le test qui échoue, (2) coder, (3) `node tests/tout.js`, (4) commit « lot XX : … », (5) mettre à jour PROMPT.md si une consigne durable change.

1. **Fondations** : F1, F2, F3, F4, F5, F6, F7.
2. **Sécurité** : S1, S2, S3, S5, puis S4.
3. **Correctifs de l'audit** : A1, SA1, G1, R1, SP1, C1, J1.
4. **Santé** : SA2 à SA8.
5. **Accueil** : A2, A3, A4, A5, A6.
6. **Garde-robe** : G2 à G7.
7. **Objectifs** : O1 à O6.
8. **Beauté** : B1 à B7 (B5 après S4).
9. **Relations** : R2 à R7.
10. **Journal** : J2 à J7.
11. **Sport** : SP2 à SP6.
12. **Cinémathèque** : C2 à C7.
13. **Voyages** : V1 à V8.
14. **Paramètres** : P1 à P5.
15. **Nouvelles sphères** (section 7.8).
16. **Méthode des J** : M0, M1, M3, M4, M5, puis M2 si M0 est solide.
17. **Finition** : T1 à T5, passe de design finale, passe d'accessibilité, passe de performance.

Si un lot échoue deux fois : l'isoler, noter le blocage dans PROMPT.md (section « Décisions »), passer au suivant.

---

## 9. Définition de parfait (checklist finale)

**Règles**
- [ ] `palette-stricte` passe sur tous les écrans, clair et sombre ; aucun dégradé, ombre ni mélange hors exceptions validées.
- [ ] Fond clair #F0EDEE ; sombre : fond noir, cartes wine, texte crème ; `theme-color` cohérent.
- [ ] Aucun libellé texte sur un bouton quand une icône suffit ; tout bouton a un nom accessible ; un seul « + » rond framboise par écran.
- [ ] Toutes les fenêtres : même taille, fermées par × seulement, × enregistre, champ invalide signalé sans fermer.
- [ ] Aucun trou dans aucune grille, aucun titre sur deux lignes, aucune phrase explicative grise.
- [ ] 390×844, 820×1180, 1180×820 : aucun débordement horizontal, aucun vide inutile.

**Fonctionnel**
- [ ] Tous les lots livrés et testés ; `node tests/tout.js` = « Tout est bon » trois fois de suite.
- [ ] Chaque sphère, existante ou nouvelle, remplit ses critères d'acceptation ; ajouter une sphère au registre suffit à l'afficher (test F7).
- [ ] Méthode des J : les trois thèmes donnent les mêmes valeurs calculées ; aucune formule modifiée.
- [ ] Cas limites testés : aucune donnée, une donnée, données futures, changement d'heure, 29 février, retard de règles, doublons, casse différente, import piégé.

**Sécurité et vie privée**
- [ ] Aucun secret, URL de synchro, donnée de santé, donnée financière ni donnée personnelle dans le dépôt (test de motifs) ; produits et catalogues personnels sortis du code.
- [ ] Clé de synchro obligatoire ; export chiffré ; import validé et atomique, jamais de remplacement total.
- [ ] CSP en place ; aucun `innerHTML` avec valeur non échappée (test statique) ; liens externes sûrs ; `postMessage` vérifié (origine et fenêtre).
- [ ] Données de santé, de bien-être et de finances isolées et chiffrées côté appareil avant synchro.

**Hors ligne et performance**
- [ ] Toutes les routes s'ouvrent hors ligne après installation ; pré-cache généré, pas écrit à la main.
- [ ] Accueil affiché en moins de 1 s (Pixel 7 simulé, réseau lent) ; listes longues fluides ; sommeil sans recalcul depuis le premier jour.

**Ergonomie, design, accessibilité**
- [ ] Actions quotidiennes en 2 touchers maximum ; suppression annulable ; états vides soignés ; squelettes en aplats.
- [ ] Un élément héros par écran ; graphiques de type adapté, axes lisibles, valeur au toucher, texte alternatif et table de données.
- [ ] Animations dans les bornes, seulement `transform` et `opacity`, `prefers-reduced-motion` respecté (testé).
- [ ] Clavier complet, focus visible, focus rendu après une fenêtre, contrastes AA, cibles ≥ 44 px.
- [ ] Recherche globale, carte Aujourd'hui, épinglés et accueil en groupes fonctionnent hors ligne.

**Livraison**
- [ ] PROMPT.md à jour (consignes durables uniquement) ; version du service worker générée ; un commit par lot ; poussé sur la branche de travail.
- [ ] Liste finale des écarts connus remise à Pauline (chacun avec sa raison), s'il en reste.

### État au 28 décembre 2026 (vérifié en navigateur simulé, téléphone et tablette, clair et sombre)

**Fait** : toutes les sphères de l'accueil et leurs liens (Finances, Maison, Habitudes, Inspiration compris) ; Paramètres P2 à P5 (données, rappels par sphère, vibrations, lecture, ordre et masquage) ; recherche `/` et cinq dernières recherches ; série discrète ; bilan après 21 h. 57 tests, `crawl.js` aux trois tailles dans les deux thèmes, gestes au hasard.

**Remplacé par une décision de Pauline** (ne pas refaire sans demande) : phrase secrète, verrouillage et chiffrement de la santé ; sphère Bien-être ; onglets Hobbies et Cadeaux ; étiquettes du Journal ; épinglés à la main et « Ouverts souvent » (retirés de l’accueil) ; un produit fini va dans les courses ; contacts en page.

**Écarts connus**
- Tablette : pas de vue liste + détail côte à côte ; les fiches gardent la fenêtre de taille unique.
- Graphiques : texte alternatif, mais pas de bouton ouvrant la table des données.
- Un seul style de fenêtre à l'écran, mais deux fonctions dans le code (`preparerFenetre`, `fenetre`).
- Pas de retour par balayage depuis le bord ajouté par l'appli : celui du téléphone sert.
- Rappel de coucher : notification locale seulement ; un vrai rappel appli fermée demande un serveur.
- Rien n'a été vérifié sur les vrais appareils (Safari, Android, installation, vibrations).

### État au 29 décembre 2026 (nuit)
**Fait en plus** : Finances façon Cashew (dettes, abonnements partagés, ticket scanné, dépense écrite en une phrase) ; synchro à l'ouverture et à la fermeture ; écrans qui se redessinent seuls ; deux appareils qui écrivent en même temps ne s'écrasent plus ; clair et sombre identiques, contrôlés par un test ; toutes les sphères relues. Le 29 au matin : sous-onglets, filtres et recherche gardés à la réouverture ; Paramètres › Lecture appliqué à Méthode des J ; coche « rendu » pour un livre emprunté.
