// Voyages › Pays visités : la carte du monde, remplie par mes voyages déjà faits (et ceux que je coche à la main), et un compteur.
// Nature « pays-visites » {id: 'pays-visites', codes: ['JP', …]} : les pays ajoutés à la main.
import { voyages, tousLesObjets, enregistrerObjet, echapper } from './commun.js';
import { etat } from './voyages.js';
import { coordonnees } from './meteo.js';
import { PAYS } from './monde.js';

const noms = new Intl.DisplayNames(['fr'], { type: 'region' });
const REGIONS = 'AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GL GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NC NE NG NI NL NO NP NR NZ OM PA PE PF PG PH PK PL PR PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW'.split(' ');
export const nomPays = (c) => noms.of(c) ?? c;
export const paysDesVoyages = (liste, auj) => [...new Set(liste.filter((v) => ['fait', 'cours'].includes(etat(v, auj)) && v.coord?.codePays && v.coord.pour === v.destination).map((v) => v.coord.codePays))];

export async function afficherPays(zone, svg) {
  const liste = await voyages();
  // les voyages faits dont le pays n'est pas encore connu : demandé une fois, en silence
  for (const v of liste.filter((x) => ['fait', 'cours'].includes(etat(x)) && x.destination && !(x.coord?.pour === x.destination && x.coord.codePays)).slice(0, 10)) await coordonnees(v).catch(() => {});
  const fiche = (await tousLesObjets()).find((o) => o.id === 'pays-visites' && !o.supprime) ?? { id: 'pays-visites', nature: 'pays-visites', codes: [], cree: Date.now() };
  const auto = paysDesVoyages(await voyages()), tous = new Set([...auto, ...fiche.codes]), nommer = (a, b) => nomPays(a).localeCompare(nomPays(b), 'fr');
  const basculer = async (c) => { if (auto.includes(c)) return; await enregistrerObjet({ ...fiche, codes: fiche.codes.includes(c) ? fiche.codes.filter((x) => x !== c) : [...fiche.codes, c], modifie: Date.now() }); afficherPays(zone, svg); };
  if (!zone.isConnected) return;
  zone.innerHTML = `<section class="vg-monde"><b class="vg-nb-pays">${tous.size}<small> pays visité${tous.size > 1 ? 's' : ''}</small></b>
    <svg viewBox="0 0 720 310" role="img" aria-label="Carte des pays visités : ${[...tous].map(nomPays).join(', ') || 'aucun'}">${Object.entries(PAYS).map(([c, d]) => `<path d="${d}"${c.length === 2 ? ` data-pays="${c}"` : ''}${tous.has(c) ? ' class="vg-vu"' : ''}/>`).join('')}</svg>
    ${tous.size ? `<ul class="vg-pays-liste">${[...tous].sort(nommer).map((c) => `<li>${echapper(nomPays(c))}${auto.includes(c) ? '' : `<button type="button" class="gr-icone gr-icone-discrete" data-oter-pays="${c}" aria-label="Retirer ${echapper(nomPays(c))}">${svg('fermer')}</button>`}</li>`).join('')}</ul>` : ''}
    <label class="gr-champ">Ajouter un pays<select id="vg-pays" data-recherche><option value=""></option>${REGIONS.filter((c) => !tous.has(c)).sort(nommer).map((c) => `<option value="${c}">${echapper(nomPays(c))}</option>`).join('')}</select></label></section>`;
  zone.onclick = (e) => { const c = e.target.closest('[data-oter-pays]')?.dataset.oterPays ?? e.target.dataset?.pays; if (c) basculer(c); };
  zone.querySelector('#vg-pays').onchange = (e) => { if (e.target.value) basculer(e.target.value); };
}
