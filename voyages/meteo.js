// Voyages › Météo : pour chaque jour du voyage, le temps prévu (service gratuit Open-Meteo, sans compte).
// Envoyé au service : seulement le nom de la destination (une fois, pour trouver ses coordonnées) puis ces coordonnées et les dates.
// Prévision jusqu'à 15 jours à l'avance ; au-delà, le temps de la même date l'an dernier, marqué « ~ » (habituel, pas une prévision).
import { echapper, aujourdhui, plus, ecart, nbJours, enregistrer } from './commun.js';

const GEO = 'https://geocoding-api.open-meteo.com/v1/search';
const PREVISION = 'https://api.open-meteo.com/v1/forecast';
const ARCHIVE = 'https://archive-api.open-meteo.com/v1/archive';
const CHAMPS = 'weathercode,temperature_2m_max,temperature_2m_min';

// code météo (norme OMM) -> icône et mot
export function ciel(code) {
  if (code <= 1) return ['soleil', 'Dégagé'];
  if (code <= 48) return ['nuage', 'Nuageux'];
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return ['pluie', 'Pluie'];
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ['neige', 'Neige'];
  if (code >= 95) return ['orage', 'Orage'];
  return ['nuage', 'Nuageux'];
}

const json = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error('météo ' + r.status); return r.json(); };
const jours = (d) => d.time.map((date, i) => ({ date, code: d.weathercode[i], max: d.temperature_2m_max[i], min: d.temperature_2m_min[i] }));

// coordonnées de la destination, gardées dans la fiche du voyage (une seule demande par destination)
export async function coordonnees(v) {
  if (v.coord?.pour === v.destination && v.coord.codePays) return v.coord;
  const r = await json(`${GEO}?name=${encodeURIComponent(v.destination)}&count=1&language=fr`);
  const l = r.results?.[0]; if (!l) return null;
  const coord = { pour: v.destination, lat: l.latitude, lon: l.longitude, ville: l.name, pays: l.country, codePays: l.country_code };
  if (v.id) await enregistrer({ ...v, coord });
  return coord;
}

// une ligne par jour du voyage : { date, code, max, min, habituel }
export async function meteoDuVoyage(v, auj = aujourdhui()) {
  const n = nbJours(v); if (!v.destination || !n) return null;
  const coord = await coordonnees(v); if (!coord) return null;
  const dates = Array.from({ length: n }, (_, i) => plus(v.debut, i));
  const limite = plus(auj, 15);
  const proches = dates.filter((d) => d >= auj && d <= limite), autres = dates.filter((d) => !proches.includes(d));
  const res = new Map();
  const base = `latitude=${coord.lat}&longitude=${coord.lon}&daily=${CHAMPS}&timezone=auto`;
  if (proches.length) for (const j of jours((await json(`${PREVISION}?${base}&start_date=${proches[0]}&end_date=${proches.at(-1)}`)).daily)) res.set(j.date, j);
  if (autres.length) {
    const an = (d) => plus(d, -365);
    const hier = plus(auj, -2);   // l'archive a quelques jours de retard : on reste dans le passé
    const passes = autres.map((d) => ({ d, ref: an(d) })).filter((x) => x.ref <= hier);
    if (passes.length) {
      const a = await json(`${ARCHIVE}?${base}&start_date=${passes[0].ref}&end_date=${passes.at(-1).ref}`);
      const par = new Map(jours(a.daily).map((j) => [j.date, j]));
      for (const { d, ref } of passes) if (par.get(ref)) res.set(d, { ...par.get(ref), date: d, habituel: true });
    }
  }
  return dates.map((d) => res.get(d)).filter(Boolean);
}

export const htmlMeteo = (liste, svg) => liste.map((j) => {
  const [ic, mot] = ciel(j.code);
  const jour = new Date(j.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' });
  return `<li class="vg-jour-meteo"${j.habituel ? ' data-habituel title="Temps habituel à cette date (l’an dernier)"' : ''}><b>${echapper(jour)}</b>${svg(ic)}<span class="vg-temp">${j.habituel ? '~' : ''}${Math.round(j.max)}°<small>${Math.round(j.min)}°</small></span><span class="vg-ciel">${mot}</span></li>`;
}).join('');
