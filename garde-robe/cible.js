// Aller droit à une fiche : la recherche de l'accueil et les transactions liées à une autre sphère notent la fiche voulue (data-cible), la page l'ouvre en arrivant.
const CLE = 'reves-cible';
document.addEventListener('click', (e) => { const a = e.target.closest?.('a[data-cible]'); if (a) try { sessionStorage.setItem(CLE, JSON.stringify({ id: a.dataset.cible, t: Date.now() })); } catch { /* la page s'ouvre seule */ } }, true);
// La fiche demandée si elle est dans cette liste (une seule fois, et dans les dix secondes)
export function ficheDemandee(liste) {
  try {
    const d = JSON.parse(sessionStorage.getItem(CLE) ?? 'null'); if (!d) return null;
    if (Date.now() - d.t > 10000) { sessionStorage.removeItem(CLE); return null; }
    const o = liste.find((x) => x.id === d.id); if (o) sessionStorage.removeItem(CLE); return o ?? null;
  } catch { return null; }
}
