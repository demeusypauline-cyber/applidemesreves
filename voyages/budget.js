// Voyages › Budget : les postes de dépense du voyage, le total face au budget prévu. Saisie manuelle.
// Données : voyage.postes = [{id, nom, montant, date}] (la date le range dans les dépenses du mois de Finances) · voyage.budget = prévu (€)
// Monnaie sur place (voyage.monnaie, voyage.taux = combien pour 1 €) : le montant est converti en euros à la saisie, l'original est gardé (poste.local)
import { echapper, voyages, enregistrer, nouvelId, vide, aujourdhui } from './commun.js';
import { annulable } from '../garde-robe/commun.js';

const nombre = (v) => { const n = Number(String(v ?? '').replace(/[\s€]/g, '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : 0; };
export const totalPostes = (v) => (v.postes ?? []).reduce((t, p) => t + nombre(p.montant), 0);
// Reste du budget prévu (négatif = dépassé) ; null si aucun budget n'est fixé.
export const resteBudget = (v) => (nombre(v.budget) > 0 ? nombre(v.budget) - totalPostes(v) : null);
const euros = (n) => (Math.round(n * 100) / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

export const enEuros = (montant, v) => (v.taux > 0 ? Math.round((montant / v.taux) * 100) / 100 : montant);

export async function afficherBudgetVoyage(conteneur, svg, { voyageId }) {
  async function dessiner() {
    const v = (await voyages()).find((x) => x.id === voyageId); if (!v) { conteneur.innerHTML = vide('Voyage introuvable.'); return; }
    const postes = v.postes ?? [], total = totalPostes(v), reste = resteBudget(v), maxi = Math.max(1, ...postes.map((p) => nombre(p.montant)));
    conteneur.innerHTML = `<div class="panneau vg vg-budget"><section class="fi-reste"><p>${reste === null ? 'Total' : reste < 0 ? 'Budget dépassé de' : 'Il reste'}</p><b class="${reste !== null && reste < 0 ? 'fi-negatif' : ''}">${euros(reste === null ? total : Math.abs(reste))}</b>${reste === null ? '' : `<small>${euros(total)} sur ${euros(nombre(v.budget))}</small>`}</section>
      ${postes.length ? `<ul class="fi-liste">${postes.map((p) => `<li><div class="fi-env"><span class="fi-env-t"><b>${echapper(p.nom)}</b><small>${p.local ? `${p.local.toLocaleString('fr-FR')} ${echapper(v.monnaie ?? '')} · ` : ''}${euros(nombre(p.montant))}</small></span><span class="fi-piste"><span class="fi-rempli" style="inline-size:${Math.round((nombre(p.montant) / maxi) * 100)}%"></span></span></div><button type="button" class="gr-icone gr-icone-discrete" data-retirer="${p.id}" aria-label="Retirer ${echapper(p.nom)}">${svg('corbeille')}</button></li>`).join('')}</ul>` : ''}
      <form class="vg-ajout" id="vg-poste"><label class="sr" for="vg-pn">Poste</label><input id="vg-pn" name="nom" autocomplete="off" placeholder="Transport, logement…" required><label class="sr" for="vg-pm">Montant</label><input id="vg-pm" name="montant" inputmode="decimal" autocomplete="off" placeholder="${v.taux && v.monnaie ? echapper(v.monnaie) : '€'}" required>${v.taux && v.monnaie ? `<button type="button" class="gr-icone gr-icone-discrete vg-monnaie" data-monnaie aria-label="Changer de monnaie : ${echapper(v.monnaie)} ou euros" aria-pressed="true">${echapper(v.monnaie)}</button>` : ''}<button type="submit" class="gr-rond" aria-label="Ajouter le poste">${svg('plus')}</button></form></div>`;
    conteneur.querySelector('#vg-poste').onsubmit = async (e) => {
      e.preventDefault(); const nom = e.target.nom.value.trim(), saisi = nombre(e.target.montant.value), surPlace = e.target.querySelector('[data-monnaie]')?.getAttribute('aria-pressed') === 'true', montant = surPlace ? enEuros(saisi, v) : saisi; if (!nom || !montant) return;
      await enregistrer({ ...v, postes: [...postes, { id: nouvelId(), nom, montant, ...(surPlace ? { local: saisi } : {}), date: aujourdhui() }] }); dessiner();
    };
    const m = conteneur.querySelector('[data-monnaie]'); if (m) m.onclick = () => { const oui = m.getAttribute('aria-pressed') !== 'true'; m.setAttribute('aria-pressed', String(oui)); m.textContent = oui ? v.monnaie : '€'; conteneur.querySelector('#vg-pm').placeholder = m.textContent; };
    conteneur.querySelectorAll('[data-retirer]').forEach((b) => { b.onclick = async () => { await enregistrer({ ...v, postes: postes.filter((p) => p.id !== b.dataset.retirer) }); await dessiner(); annulable(`${postes.find((p) => p.id === b.dataset.retirer).nom} retiré`, svg, async () => { await enregistrer({ ...v, postes }); dessiner(); }); }; });
  }
  await dessiner();
}
