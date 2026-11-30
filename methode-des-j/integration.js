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
})();
