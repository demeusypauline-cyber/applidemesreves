/* Intégration dans L'appli de mes rêves. Ne change aucune fonction de Méthode des J :
   - n'agit que si la page est affichée à l'intérieur de l'appli (iframe) ;
   - remplace la feuille de style par la version aux couleurs de l'appli (visuel seulement) ;
   - laisse le bouton retour à l'appli principale (retour = maison), au lieu de le garder ici. */
(function () {
  if (window.top === window.self) return;
  var html = document.documentElement;
  html.classList.add('integre');
  // Paramètres › Lecture de l'appli : taille du texte, animations, contraste (affichage seulement)
  function lecture() {
    var r = {}; try { r = JSON.parse(localStorage.getItem('reves-lecture') || '{}') || {}; } catch (e) { /* réglages par défaut */ }
    html.style.fontSize = { 2: '112.5%', 3: '125%' }[r.taille] || '';
    if (r.mouvement === false) html.dataset.mouvement = 'non'; else delete html.dataset.mouvement;
    if (r.contraste) html.dataset.contraste = 'oui'; else delete html.dataset.contraste;
  }
  lecture(); window.addEventListener('storage', function (e) { if (e.key === 'reves-lecture') lecture(); });
  var lien = document.querySelector('link[href="style.css"]');
  if (lien) lien.setAttribute('href', 'style-reves.css');
  // thème choisi dans Paramètres › Général de l'appli (automatique, clair ou sombre)
  var theme = 'auto'; try { theme = localStorage.getItem('reves-theme') || 'auto'; } catch (e) { /* ignoré */ }
  if (theme === 'clair' || theme === 'sombre') html.classList.add('theme-' + theme);
  // index.html charge alors app-reves.js ou app-reves-sombre.js : mêmes fonctions, couleurs de l'appli selon le thème
  var sombre = theme === 'sombre' || (theme === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  window.MDJ_INTEGRE = sombre ? 'app-reves-sombre.js' : 'app-reves.js';
  var mediaSombre = theme === 'sombre' ? 'all' : theme === 'clair' ? 'not all' : '(prefers-color-scheme: dark)';
  [['style-reves-sombre.css', mediaSombre], ['integre.css', ''], ['spotify.css', '']].forEach(function (f) {
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = f[0]; if (f[1]) l.media = f[1];
    document.head.appendChild(l);
  });
  // mêmes listes déroulantes que le reste de l'appli (affichage seulement)
  var ld = document.createElement('script'); ld.type = 'module'; ld.src = '../liste-deroulante.js'; document.head.appendChild(ld);
  try { history.pushState = function () {}; } catch (e) { /* ignoré */ }

  // Tenues de la Garde-robe (prévues ou portées) montrées dans le Planning : date -> nom de la tenue ou des pièces.
  // Lecture seule de la base de l'appli (même origine) ; aucun calcul de Méthode des J n'est touché.
  window.MDJ_TENUES = {}; window.MDJ_TENUES_IMG = {}; var urlsTenues = {};
  function chargerTenues() {
    var r; try { r = indexedDB.open('reves-garde-robe', 1); } catch (e) { return; }
    r.onupgradeneeded = function () { r.transaction.abort(); };   // la base n'existe pas encore : ne rien créer
    r.onsuccess = function () {
      var db = r.result, tx; try { tx = db.transaction('objets', 'readonly'); } catch (e) { db.close(); return; }
      var q = tx.objectStore('objets').getAll();
      q.onsuccess = function () {
        var tous = q.result || [], parId = {}, carte = {};
        tous.forEach(function (o) { if (!o.supprime) parId[o.id] = o; });
        tous.forEach(function (o) {
          if (o.supprime || o.nature !== 'port' || !o.date) return;
          var t = o.tenue && parId[o.tenue];
          var noms = (o.pieces || []).map(function (id) { return parId[id] && parId[id].intitule; }).filter(Boolean);
          var texte = t ? t.intitule : noms.join(', ');
          if (texte) carte[o.date] = texte;
        });
        var avant = JSON.stringify(window.MDJ_TENUES);
        window.MDJ_TENUES = carte;
        // photos des pièces de chaque tenue (petits ronds dans le Planning)
        var ids = {}, dates = {};
        tous.forEach(function (o) {
          if (o.supprime || o.nature !== 'port' || !o.date || !carte[o.date]) return;
          var t = o.tenue && parId[o.tenue], liste = (o.pieces && o.pieces.length ? o.pieces : (t && t.pieces) || []);
          dates[o.date] = liste.filter(function (id) { return parId[id]; });
          dates[o.date].forEach(function (id) { ids[id] = null; });
        });
        var cles = Object.keys(ids), restant = cles.length;
        var finir = function () {
          var img = {};
          Object.keys(dates).forEach(function (d) { var l = dates[d].filter(function (id) { return ids[id]; }).map(function (id) { return { nom: parId[id].intitule, url: ids[id] }; }); if (l.length) img[d] = l; });
          var avantImg = JSON.stringify(window.MDJ_TENUES_IMG || {}), apresImg = JSON.stringify(img);
          window.MDJ_TENUES_IMG = img; db.close();
          var vue = document.getElementById('v-plan'), bouton = document.querySelector('#tabs button[data-view="plan"]');
          if ((avant !== JSON.stringify(carte) || avantImg !== apresImg) && vue && !vue.hidden && bouton) bouton.click();
        };
        if (!restant) return finir();
        var phs = db.transaction('photos', 'readonly').objectStore('photos');
        cles.forEach(function (id) {
          var g = phs.get(id);
          g.onsuccess = function () { ids[id] = g.result ? (urlsTenues[id] = urlsTenues[id] || URL.createObjectURL(g.result)) : null; if (--restant === 0) finir(); };
          g.onerror = function () { if (--restant === 0) finir(); };
        });
        return;
      };
    };
  }
  chargerTenues();
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') chargerTenues(); });
  window.addEventListener('focus', chargerTenues);
  window.addEventListener('message', function (e) { if (e.origin === location.origin && e.source === window.parent && e.data === 'reves-tenues') chargerTenues(); });
})();
