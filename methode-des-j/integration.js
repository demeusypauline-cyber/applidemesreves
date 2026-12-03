/* Intégration dans L'appli de mes rêves. Ne change aucune fonction de Méthode des J :
   - n'agit que si la page est affichée à l'intérieur de l'appli (iframe) ;
   - remplace la feuille de style par la version aux couleurs de l'appli (visuel seulement) ;
   - laisse le bouton retour à l'appli principale (retour = maison), au lieu de le garder ici. */
(function () {
  if (window.top === window.self) return;
  var html = document.documentElement;
  html.classList.add('integre');
  var lien = document.querySelector('link[href="style.css"]');
  if (lien) lien.setAttribute('href', 'style-reves.css');
  // thème choisi dans Paramètres › Général de l'appli (automatique, clair ou sombre)
  var theme = 'auto'; try { theme = localStorage.getItem('reves-theme') || 'auto'; } catch (e) { /* ignoré */ }
  if (theme === 'clair' || theme === 'sombre') html.classList.add('theme-' + theme);
  // index.html charge alors app-reves.js ou app-reves-sombre.js : mêmes fonctions, couleurs de l'appli selon le thème
  var sombre = theme === 'sombre' || (theme === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  window.MDJ_INTEGRE = sombre ? 'app-reves-sombre.js' : 'app-reves.js';
  var mediaSombre = theme === 'sombre' ? 'all' : theme === 'clair' ? 'not all' : '(prefers-color-scheme: dark)';
  [['style-reves-sombre.css', mediaSombre], ['integre.css', '']].forEach(function (f) {
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = f[0]; if (f[1]) l.media = f[1];
    document.head.appendChild(l);
  });
  try { history.pushState = function () {}; } catch (e) { /* ignoré */ }

  // Tenues de la Garde-robe (prévues ou portées) montrées dans le Planning : date -> nom de la tenue ou des pièces.
  // Lecture seule de la base de l'appli (même origine) ; aucun calcul de Méthode des J n'est touché.
  window.MDJ_TENUES = {};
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
        window.MDJ_TENUES = carte; db.close();
        // redessiner le Planning s'il est affiché et que quelque chose a changé
        var vue = document.getElementById('v-plan'), bouton = document.querySelector('#tabs button[data-view="plan"]');
        if (avant !== JSON.stringify(carte) && vue && !vue.hidden && bouton) bouton.click();
      };
    };
  }
  chargerTenues();
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') chargerTenues(); });
  window.addEventListener('focus', chargerTenues);
  window.addEventListener('message', function (e) { if (e.origin === location.origin && e.data === 'reves-tenues') chargerTenues(); });
})();
