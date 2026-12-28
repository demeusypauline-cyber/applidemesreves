// Le temps qu'il fait aujourd'hui chez moi, pour proposer des tenues adaptées. Service gratuit Open-Meteo, sans compte :
// on lui envoie le nom de ma ville (une fois), puis ses coordonnées. La ville reste sur cet appareil. Sans ville, rien n'est demandé.
import { preparerFenetre, echapper } from './commun.js';
import { coordonnees, ciel } from '../voyages/meteo.js';

const CLE = 'reves-ville', TEMPS = 'reves-temps-du-jour';
const lire = (cle) => { try { return JSON.parse(localStorage.getItem(cle)); } catch { return null; } };
const garder = (cle, v) => { try { if (v) localStorage.setItem(cle, JSON.stringify(v)); else localStorage.removeItem(cle); } catch { /* non gardé */ } };
export const maVille = () => lire(CLE);
const jour = () => new Date().toLocaleDateString('sv-SE');

// { max, min, code } du jour, gardé trois heures ; null sans ville ou sans réseau
export async function tempsDuJour() {
  const v = maVille(); if (!v) return null;
  const g = lire(TEMPS); if (g && g.ville === v.nom && g.date === jour() && Date.now() - g.pris < 108e5) return g;
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${v.lat}&longitude=${v.lon}&daily=weathercode,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error(r.status);
    const d = (await r.json()).daily, t = { ville: v.nom, date: jour(), pris: Date.now(), max: d.temperature_2m_max[0], min: d.temperature_2m_min[0], code: d.weathercode[0] };
    garder(TEMPS, t); return t;
  } catch { return g?.date === jour() && g.ville === v.nom ? g : null; }
}
// La saison des habits qui vont avec la température : un 25° d'avril appelle l'été, un 6° d'octobre l'hiver
export const saisonSelonTemps = (temps, mois = new Date().getMonth()) => (temps.max >= 24 ? 'Été' : temps.max < 10 ? 'Hiver' : mois >= 1 && mois <= 6 ? 'Printemps' : 'Automne');
export const icone = (temps) => ciel(temps.code);

export function ouvrirVille(svg, apres) {
  const dlg = preparerFenetre('gr-dlg-ville'); dlg.setAttribute('aria-labelledby', 'gr-dlg-ville-t');
  dlg.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1 id="gr-dlg-ville-t">Ma ville</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Ville<input name="ville" autocomplete="off" value="${echapper(maVille()?.nom ?? '')}"></label><p class="gr-message" role="status"></p>
    <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const f = dlg.querySelector('form'), etat = f.querySelector('[role=status]');
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const nom = f.ville.value.trim();
    if (nom === (maVille()?.nom ?? '')) return dlg.close();
    if (!nom) { garder(CLE, null); garder(TEMPS, null); dlg.close(); return apres(); }
    try { const c = await coordonnees({ destination: nom }); if (!c) { etat.textContent = 'Ville introuvable'; return; } garder(CLE, { nom: c.ville, lat: c.lat, lon: c.lon }); dlg.close(); apres(); }
    catch { etat.textContent = 'Pas de connexion'; }
  });
  dlg.showModal();
}
