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
  [['style-reves-sombre.css', '(prefers-color-scheme: dark)'], ['integre.css', '']].forEach(function (f) {
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = f[0]; if (f[1]) l.media = f[1];
    document.head.appendChild(l);
  });
  try { history.pushState = function () {}; } catch (e) { /* ignoré */ }
})();
