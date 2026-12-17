// Santé › Agenda : poids et taille, sur une seule ligne (taille, poids, bouton journal). Une fiche par jour
// (id « corps-AAAA-MM-JJ », nature « corps »), rangée avec les objets de la garde-robe : synchronisation Drive
// et sauvegarde communes. Rien n'est envoyé ailleurs. Pas de bouton Enregistrer : la date est toujours celle
// d'aujourd'hui et chaque changement s'enregistre tout seul ; le journal permet de corriger une ancienne entrée.
import { echapper, preparerFenetre } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet } from '../garde-robe/donnees.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const aujourdhui = () => iso(new Date());
const nombre = (v, min = 0, max = Infinity) => { const n = Number(String(v).replace(',', '.')); return String(v).trim() !== '' && Number.isFinite(n) && n >= min && n <= max && n > 0 ? n : null; };
// poids entre 20 et 300 kg, taille entre 100 et 250 cm : une taille saisie « 1,7 » (en mètres) est refusée plutôt que comptée comme 1,7 cm
const kilos = (v) => nombre(v, 20, 300), centimetres = (v) => nombre(v, 100, 250);
const fr = (n, d = 1) => n.toLocaleString('fr-FR', { maximumFractionDigits: d });
const dateCourte = (date) => new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export const imc = (kg, cm) => (kg && cm ? kg / ((cm / 100) ** 2) : null);
export const lireCorps = async () => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'corps');
export const profilCorps = (tout) => tout.find((o) => o.id === 'corps-profil') ?? { id: 'corps-profil', nature: 'corps', taille: null };

export async function afficherLigneCorps(zone, svg, apres) {
  async function dessiner() {
    const tout = await lireCorps(), profil = profilCorps(tout);
    const auj = tout.find((o) => o.id === 'corps-' + aujourdhui());
    zone.innerHTML = `<form class="sa-corps" id="co-form" autocomplete="off">
      <label class="sa-champ"><span>Taille</span><input name="taille" inputmode="numeric" aria-label="Taille en centimètres" placeholder="cm" value="${profil.taille ?? ''}"></label>
      <label class="sa-champ"><span>Poids</span><input name="poids" inputmode="decimal" aria-label="Poids en kilos" placeholder="kg" value="${auj?.poids ?? ''}"></label>
      <button type="button" class="gr-icone sa-journal" id="co-journal" aria-label="Voir mes pesées" title="Voir mes pesées">${svg('journal')}</button>
    </form>`;
    const f = zone.querySelector('#co-form');
    f.addEventListener('submit', (e) => e.preventDefault());
    f.addEventListener('change', async (e) => {
      const t = Date.now(), tous = await lireCorps(), pr = profilCorps(tous), du = tous.find((o) => o.id === 'corps-' + aujourdhui());
      if (e.target.name === 'taille') {
        const taille = centimetres(f.taille.value);
        await enregistrerObjet({ ...pr, taille, cree: pr.cree ?? t, modifie: t });
      } else {
        const poids = kilos(f.poids.value);
        if (poids) await enregistrerObjet({ ...(du ?? {}), id: 'corps-' + aujourdhui(), nature: 'corps', date: aujourdhui(), poids, taille: pr.taille ?? du?.taille ?? null, cree: du?.cree ?? t, modifie: t });
        else if (du) await supprimerObjet(du.id);
      }
      await apres?.();
    });
    zone.querySelector('#co-journal').addEventListener('click', () => ouvrirJournal(svg, dessiner, apres));
  }
  await dessiner();
}

// Journal des pesées : toutes les entrées, modifiables (date, poids) ou supprimables
async function ouvrirJournal(svg, redessiner, apres) {
  const dlg = preparerFenetre('co-dlg-journal');
  dlg._ctx = { redessiner, apres };   // les écouteurs ne sont posés qu'une fois : ils lisent toujours le contexte le plus récent
  const dessiner = async () => {
    const toutes = await lireCorps(), tailleProfil = profilCorps(toutes).taille, jours = toutes.filter((o) => o.id !== 'corps-profil' && o.poids).sort((a, b) => (a.date < b.date ? 1 : -1));
    dlg.innerHTML = `<div class="gr-form"><div class="gr-entete"><h1>Mes pesées</h1><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      ${jours.length ? `<ul class="co-liste">${jours.map((j) => `<li data-id="${j.id}"><input type="date" value="${j.date}" aria-label="Date"><input class="co-cm" inputmode="numeric" value="${j.taille ?? tailleProfil ?? ''}" placeholder="cm" aria-label="Taille en centimètres"><input class="co-kg" inputmode="decimal" value="${fr(j.poids)}" aria-label="Poids en kilos"><button type="button" class="gr-icone gr-icone-discrete" data-suppr aria-label="Supprimer cette pesée">${svg('corbeille')}</button></li>`).join('')}</ul>` : '<p class="gr-vide">Aucune pesée.</p>'}</div>`;
  };
  if (!dlg.dataset.pret) { dlg.dataset.pret = '1'; brancher(dlg, dessiner); }
  await dessiner();
  dlg.showModal();
}
function brancher(dlg, dessiner) {
  dlg.addEventListener('change', async (e) => {
    const { redessiner, apres } = dlg._ctx;
    const li = e.target.closest('li[data-id]'); if (!li) return;
    const tous = await lireCorps(), j = tous.find((o) => o.id === li.dataset.id); if (!j) return;
    const date = li.querySelector('input[type=date]').value, poids = kilos(li.querySelector('.co-kg').value), taille = centimetres(li.querySelector('.co-cm').value);
    if (!date || !poids) return;
    if (date !== j.date) {
      if (tous.some((o) => o.id === 'corps-' + date)) { li.querySelector('input[type=date]').value = j.date; return; }
      await supprimerObjet(j.id);
    }
    await enregistrerObjet({ ...j, id: 'corps-' + date, date, poids, taille, modifie: Date.now() });
    await apres?.(); await redessiner?.();
  });
  dlg.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-suppr]'); if (!b) return;
    const { redessiner, apres } = dlg._ctx;
    await supprimerObjet(b.closest('li').dataset.id); await dessiner(); await apres?.(); await redessiner?.();
  });
}
