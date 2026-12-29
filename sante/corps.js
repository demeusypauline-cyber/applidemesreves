// Santé › Agenda : poids et taille, sur une seule ligne (taille, poids, bouton journal). Une fiche par jour
// (id « corps-AAAA-MM-JJ », nature « corps »), rangée avec les objets de la garde-robe : synchronisation Drive
// et sauvegarde communes. Rien n'est envoyé ailleurs. Pas de bouton Enregistrer : la date est toujours celle
// d'aujourd'hui et chaque changement s'enregistre tout seul ; le journal permet de corriger une ancienne entrée.
import { annulable, echapper, informer, preparerFenetre } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet } from '../garde-robe/donnees.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const aujourdhui = () => iso(new Date());
const nombre = (v, min = 0, max = Infinity) => { const n = Number(String(v).replace(/\s/g, '').replace(',', '.')); return String(v).trim() !== '' && Number.isFinite(n) && n >= min && n <= max && n > 0 ? n : null; };
// poids entre 1,5 et 300 kg, taille entre 30 et 250 cm : une taille saisie « 1,7 » (en mètres) est refusée plutôt que comptée comme 1,7 cm
const kilos = (v) => nombre(v, 1.5, 300), centimetres = (v) => nombre(v, 30, 250);   // les mesures d'enfance (carnet de santé) sont acceptées
const fr = (n, d = 1) => n.toLocaleString('fr-FR', { maximumFractionDigits: d });
const dateCourte = (date) => new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

const age18 = (n) => !n || Date.now() - new Date(n + 'T12:00:00') >= 18 * 365.25 * 864e5;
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
export async function ouvrirJournal(svg, redessiner, apres) {
  const dlg = preparerFenetre('co-dlg-journal');
  dlg._ctx = { redessiner, apres, svg };   // les écouteurs ne sont posés qu'une fois : ils lisent toujours le contexte le plus récent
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
    if (!date || !poids) { li.querySelector('input[type=date]').value = j.date; li.querySelector('.co-kg').value = fr(j.poids); return; }   // illisible : l'ancienne valeur revient
    if (date !== j.date) {
      if (tous.some((o) => o.id === 'corps-' + date)) { li.querySelector('input[type=date]').value = j.date; informer('Il y a déjà une pesée ce jour-là'); return; }
      await supprimerObjet(j.id);
    }
    await enregistrerObjet({ ...j, id: 'corps-' + date, date, poids, taille, modifie: Date.now() });
    await apres?.(); await redessiner?.();
  });
  dlg.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-suppr]'); if (!b) return;
    const { redessiner, apres, svg } = dlg._ctx, id = b.closest('li').dataset.id, j = (await lireCorps()).find((o) => o.id === id), montrer = async () => { if (dlg.open) await dessiner(); await apres?.(); await redessiner?.(); };
    await supprimerObjet(id); await montrer(); if (j) annulable('Pesée supprimée', svg, async () => { await enregistrerObjet({ ...j, modifie: Date.now() }); await montrer(); });
  });
}

// Ajouter ou corriger une mesure à n'importe quelle date : poids, taille ; la date de naissance sert aux courbes selon l'âge
export async function ouvrirMesure(svg, apres) {
  const tout = await lireCorps(), pr = profilCorps(tout), dlg = preparerFenetre('co-dlg-mesure');
  dlg.innerHTML = `<form class="gr-form" id="co-mesure" autocomplete="off"><div class="gr-entete"><h1>Poids et taille</h1><button type="button" class="gr-icone gr-icone-discrete" id="co-voir-journal" aria-label="Voir mes pesées" title="Voir mes pesées">${svg('journal')}</button><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Date de naissance<input type="date" name="naissance" value="${pr.naissance ?? ''}" max="${aujourdhui()}"></label>
    <div class="sa-periode" role="group" aria-label="Saisir par"><button type="button" class="gr-puce" data-par="date" aria-pressed="true">Date</button><button type="button" class="gr-puce" data-par="age" aria-pressed="false">Âge</button></div>
    <label class="gr-champ" id="co-l-date">Date<input type="date" name="date" value="${aujourdhui()}" max="${aujourdhui()}"></label>
    <div class="gr-champ" id="co-l-age" hidden><span>Âge</span><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><input name="ans" inputmode="numeric" placeholder="ans" aria-label="Âge en années"><input name="mois" inputmode="numeric" placeholder="mois" aria-label="Mois en plus"></div></div>
    <label class="gr-champ">Poids (kg)<input name="poids" inputmode="decimal" placeholder="kg"></label>
    <label class="gr-champ">Taille (cm)<input name="taille" inputmode="numeric" placeholder="cm"></label>
    <div class="gr-deux"><label class="gr-champ">Zone visée, de<input name="zoneMin" inputmode="decimal" placeholder="kg" value="${pr.zoneMin ? fr(pr.zoneMin) : ''}"></label><label class="gr-champ">à<input name="zoneMax" inputmode="decimal" placeholder="kg" value="${pr.zoneMax ? fr(pr.zoneMax) : ''}"></label></div>
    <p class="gr-message" id="co-erreur"></p></form>`;
  const f = dlg.querySelector('#co-mesure');
  let par = 'date';   // la date et l'âge disent la même chose : l'un se déduit de l'autre avec la date de naissance
  const ajouterMois = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setMonth(x.getMonth() + n); return iso(x); };
  const dateDepuisAge = () => (f.naissance.value && (f.ans.value !== '' || f.mois.value !== '') ? ajouterMois(f.naissance.value, (Number(f.ans.value) || 0) * 12 + (Number(f.mois.value) || 0)) : '');
  const ageDepuisDate = () => { if (!f.naissance.value || !f.date.value) return; const a = new Date(f.naissance.value + 'T12:00:00'), b = new Date(f.date.value + 'T12:00:00'); let n = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0); n = Math.max(0, n); f.ans.value = Math.floor(n / 12); f.mois.value = n % 12; };
  const dateChoisie = () => (par === 'age' ? dateDepuisAge() : f.date.value);
  const remplir = () => { const du = tout.find((o) => o.id === 'corps-' + dateChoisie()); f.poids.value = du?.poids ?? ''; f.taille.value = du?.taille ?? ''; };
  dlg.querySelectorAll('[data-par]').forEach((b) => b.addEventListener('click', () => {
    const v = b.dataset.par; if (v === par) return;
    if (v === 'age') ageDepuisDate(); else { const d = dateDepuisAge(); if (d) f.date.value = d; }
    par = v; dlg.querySelectorAll('[data-par]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.par === par)));
    dlg.querySelector('#co-l-date').hidden = par === 'age'; dlg.querySelector('#co-l-age').hidden = par !== 'age'; remplir();
  }));
  f.date.addEventListener('change', remplir); f.ans.addEventListener('change', remplir); f.mois.addEventListener('change', remplir); remplir();
  f.addEventListener('submit', (e) => e.preventDefault());
  dlg.querySelector('#co-voir-journal').addEventListener('click', () => { dlg.close(); ouvrirJournal(svg, async () => {}, apres); });
  dlg.querySelector('[data-fermer]').addEventListener('click', async (ev) => {
    ev.stopPropagation();
    const erreur = dlg.querySelector('#co-erreur'), date = dateChoisie(), poids = kilos(f.poids.value), taille = centimetres(f.taille.value), naissance = f.naissance.value || null;
    if (par === 'age' && !f.naissance.value) { erreur.textContent = 'Indique ta date de naissance pour saisir un âge.'; return; }
    if (!date) { erreur.textContent = par === 'age' ? 'Indique un âge.' : 'Choisis une date.'; return; }
    if (date > aujourdhui() || (naissance && date < naissance)) { erreur.textContent = 'Cette date est avant la naissance ou dans le futur.'; return; }
    if (f.poids.value.trim() && !poids) { erreur.textContent = 'Poids entre 1,5 et 300 kg.'; return; }
    if (f.taille.value.trim() && !taille) { erreur.textContent = 'Taille entre 30 et 250 cm, en centimètres.'; return; }
    const t = Date.now(), tous = await lireCorps(), p = profilCorps(tous), du = tous.find((o) => o.id === 'corps-' + date);
    const zoneMin = kilos(f.zoneMin.value), zoneMax = kilos(f.zoneMax.value), plancher = Math.ceil(18.5 * ((taille ?? p.taille ?? [...tout].filter((o) => o.taille >= 100 && o.date).sort((a, b) => b.date.localeCompare(a.date))[0]?.taille ?? 0) / 100) ** 2);   // la zone ne descend pas sous un IMC de 18,5
    if (!!zoneMin !== !!zoneMax || (zoneMin && zoneMin >= zoneMax)) { erreur.textContent = 'Indique un minimum et un maximum.'; return; }
    if (zoneMin && zoneMin < plancher && age18(naissance ?? p.naissance)) { erreur.textContent = `La zone commence à ${plancher} kg pour ta taille.`; return; }
    if ((naissance ?? null) !== (p.naissance ?? null) || zoneMin !== (p.zoneMin ?? null) || zoneMax !== (p.zoneMax ?? null)) await enregistrerObjet({ ...p, naissance, zoneMin, zoneMax, cree: p.cree ?? t, modifie: t });
    if (poids || taille) await enregistrerObjet({ ...(du ?? {}), id: 'corps-' + date, nature: 'corps', date, poids: poids ?? du?.poids ?? null, taille: taille ?? du?.taille ?? null, cree: du?.cree ?? t, modifie: t });
    dlg.close(); await apres?.();
  });
  dlg.showModal();
}
