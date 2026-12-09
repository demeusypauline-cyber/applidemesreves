// Voyages › Planning : tout ce qui est prévu, jour par jour (une heure facultative, un texte, une case « fait »).
import { echapper, voyages, enregistrer, nouvelId, dateLongue, plus, nbJours, choixVoyage, voyageActifId, garderVoyageActif, vide } from './commun.js';

export async function afficherPlanning(conteneur, svg, { voyageId = null } = {}) {
  let choix = voyageId ?? voyageActifId();
  async function dessiner() {
    const liste = await voyages();
    if (!liste.length) { conteneur.innerHTML = vide('Ajoute d’abord un voyage dans l’onglet Voyages.'); return; }
    const v = liste.find((x) => x.id === choix) ?? (voyageId ? null : liste[0]); if (!v) { conteneur.innerHTML = vide('Voyage introuvable.'); return; } choix = v.id;
    const jours = nbJours(v) ? Array.from({ length: Math.min(nbJours(v), 120) }, (_, i) => plus(v.debut, i)) : [];
    conteneur.innerHTML = `<div class="panneau vg">${voyageId ? '' : choixVoyage(liste, v)}
      ${jours.length ? jours.map((d, i) => {
        const l = [...(v.planning?.[d] ?? [])].sort((a, b) => (a.heure || '99') < (b.heure || '99') ? -1 : 1);
        return `<section class="vg-jour" data-jour="${d}"><h2 class="vg-titre">Jour ${i + 1} · ${dateLongue(d)}</h2>
          <ul class="vg-items">${l.map((x) => `<li class="vg-item"><label><input type="checkbox" data-fait="${x.id}" ${x.fait ? 'checked' : ''}>${x.heure ? `<small>${echapper(x.heure)}</small>` : ''}<span class="vg-nom">${echapper(x.texte)}</span></label><button type="button" class="gr-icone gr-icone-discrete" data-retirer="${x.id}" aria-label="Retirer ${echapper(x.texte)}">${svg('corbeille')}</button></li>`).join('')}</ul>
          <form class="vg-ajout" data-ajout="${d}"><label class="sr" for="vg-h-${d}">Heure</label><input id="vg-h-${d}" type="time" name="heure"><label class="sr" for="vg-t-${d}">Prévu</label><input id="vg-t-${d}" name="texte" autocomplete="off" placeholder="Ce qui est prévu"><button type="submit" class="gr-icone gr-icone-discrete" aria-label="Ajouter">${svg('plus')}</button></form></section>`; }).join('')
        : '<p class="vide">Fixe les dates du voyage pour le planifier jour par jour.</p>'}</div>`;
  }
  const actuel = async () => (await voyages()).find((x) => x.id === choix);
  conteneur.addEventListener('change', async (ev) => {
    const t = ev.target;
    if (t.name === 'voyage-actif') { choix = t.value; garderVoyageActif(choix); return dessiner(); }
    if (t.dataset.fait) {
      const v = await actuel(), d = t.closest('[data-jour]').dataset.jour;
      await enregistrer({ ...v, planning: { ...v.planning, [d]: v.planning[d].map((x) => (x.id === t.dataset.fait ? { ...x, fait: t.checked } : x)) } });
    }
  });
  conteneur.addEventListener('submit', async (ev) => {
    const d = ev.target.dataset.ajout; if (!d) return;
    ev.preventDefault();
    const texte = ev.target.texte.value.trim(); if (!texte) return;
    const v = await actuel();
    await enregistrer({ ...v, planning: { ...v.planning, [d]: [...(v.planning?.[d] ?? []), { id: nouvelId(), heure: ev.target.heure.value || '', texte, fait: false }] } });
    dessiner();
  });
  conteneur.addEventListener('click', async (ev) => {
    const r = ev.target.closest('[data-retirer]'); if (!r) return;
    const v = await actuel(), d = r.closest('[data-jour]').dataset.jour;
    await enregistrer({ ...v, planning: { ...v.planning, [d]: v.planning[d].filter((x) => x.id !== r.dataset.retirer) } });
    dessiner();
  });
  await dessiner();
}
