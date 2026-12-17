// Objectifs › Suivi : deux vues, le temps passé par projet (chrono) et la grille de la vie.
// La vue choisie est gardée sur l'appareil.
const CLE = 'reves-suivi-vue';
const VUES = [['projets', 'Projets', 'chrono'], ['vie', 'Ma vie', 'suivi']];

export async function afficherSuivi(conteneur, svg) {
  let vue = 'projets';
  try { vue = localStorage.getItem(CLE) === 'vie' ? 'vie' : 'projets'; } catch { /* vue par défaut */ }
  conteneur.innerHTML = `<div class="su"><div class="gr-puces su-vues" role="group" aria-label="Vue">${VUES.map(([id, nom, icone]) => `<button type="button" class="gr-puce" data-vue="${id}">${svg(icone)}${nom}</button>`).join('')}</div><div id="su-contenu"></div></div>`;
  const contenu = conteneur.querySelector('#su-contenu');
  async function montrer(v) {
    vue = v; try { localStorage.setItem(CLE, v); } catch { /* non gardée */ }
    for (const b of conteneur.querySelectorAll('[data-vue]')) b.setAttribute('aria-pressed', String(b.dataset.vue === v));
    // un conteneur neuf à chaque vue : les écouteurs de l'ancienne vue s'arrêtent (isConnected)
    const zone = document.createElement('div'); contenu.replaceChildren(zone);
    if (v === 'vie') await (await import('./vie.js')).afficherVie(zone, svg);
    else await (await import('./projets.js')).afficherProjets(zone, svg);
  }
  conteneur.querySelector('.su-vues').addEventListener('click', (e) => { const b = e.target.closest('[data-vue]'); if (b && b.dataset.vue !== vue) montrer(b.dataset.vue); });
  await montrer(vue);
}
