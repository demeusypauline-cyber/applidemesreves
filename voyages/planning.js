// Voyages › Planning : tout ce qui est prévu, jour par jour (une heure facultative, un texte, une case « fait »).
import { echapper, voyages, enregistrer, nouvelId, dateLongue, plus, nbJours, choixVoyage, voyageActifId, garderVoyageActif, vide } from './commun.js';
import { annulable, preparerFenetre, suivreSynchro } from '../garde-robe/commun.js';

export async function afficherPlanning(conteneur, svg, { voyageId = null } = {}) {
  let choix = voyageId ?? voyageActifId();
  async function dessiner() {
    const liste = await voyages();
    if (!liste.length) { conteneur.innerHTML = vide('Ajoute d’abord un voyage dans l’onglet Voyages.'); return; }
    const v = liste.find((x) => x.id === choix) ?? (voyageId ? null : liste[0]); if (!v) { conteneur.innerHTML = vide('Voyage introuvable.'); return; } choix = v.id;
    const prevus = nbJours(v) ? Array.from({ length: Math.min(nbJours(v), 120) }, (_, i) => plus(v.debut, i)) : [];
    // les dates du voyage ont changé : ce qui était prévu un autre jour reste visible, à déplacer
    const jours = [...new Set([...prevus, ...Object.keys(v.planning ?? {}).filter((d) => v.planning[d]?.length)])].sort();
    conteneur.innerHTML = `<div class="panneau vg">${voyageId ? '' : choixVoyage(liste, v)}
      ${jours.length ? jours.map((d) => { const i = prevus.indexOf(d);
        const l = [...(v.planning?.[d] ?? [])].sort((a, b) => (a.heure || '99') < (b.heure || '99') ? -1 : 1);
        return `<section class="vg-jour" data-jour="${d}"><h2 class="vg-titre">${i < 0 ? 'Hors dates' : `Jour ${i + 1}`} · ${dateLongue(d)}</h2>
          <ul class="vg-items">${l.map((x) => `<li class="vg-item" data-id="${x.id}"><button type="button" class="gr-icone gr-icone-discrete vg-poignee" data-poignee aria-label="Déplacer ${echapper(x.texte)} : glisser, ou flèches haut et bas">${svg('deplacer')}</button><label><input type="checkbox" data-fait="${x.id}" ${x.fait ? 'checked' : ''}>${x.heure ? `<small>${echapper(x.heure)}</small>` : ''}<span class="vg-nom">${echapper(x.texte)}</span></label><button type="button" class="gr-icone gr-icone-discrete" data-modifier="${x.id}" aria-label="Modifier ${echapper(x.texte)}">${svg('crayon')}</button></li>`).join('')}</ul>
          <form class="vg-ajout" data-ajout="${d}"><label class="sr" for="vg-h-${d}">Heure</label><input id="vg-h-${d}" type="time" name="heure"><label class="sr" for="vg-t-${d}">Prévu</label><input id="vg-t-${d}" name="texte" autocomplete="off" placeholder="Ce qui est prévu"><button type="submit" class="gr-rond" aria-label="Ajouter">${svg('plus')}</button></form></section>`; }).join('')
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
  // modifier ce qui est prévu : texte, jour, heure ; la corbeille est dans la fenêtre
  conteneur.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-modifier]'); if (!b) return;
    const v = await actuel(), d = b.closest('[data-jour]').dataset.jour, x = v.planning[d].find((y) => y.id === b.dataset.modifier), dlg = preparerFenetre('vg-dlg-prevu');
    dlg.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1>Prévu</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <label class="gr-champ">Quoi<input name="texte" autocomplete="off" value="${echapper(x.texte)}"></label>
      <div class="gr-deux"><label class="gr-champ">Jour<input name="jour" type="date" value="${d}"></label><label class="gr-champ">Heure<input name="heure" type="time" value="${echapper(x.heure ?? '')}"></label></div>
      <div class="gr-actions"><button type="button" class="gr-icone gr-icone-discrete" data-retirer aria-label="Retirer">${svg('corbeille')}</button><span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
    const f = dlg.querySelector('form'), sans = async () => { const n = await actuel(); return { n, reste: { ...n.planning, [d]: (n.planning?.[d] ?? []).filter((y) => y.id !== x.id) } }; };
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const jour = f.jour.value || d, neuf = { ...x, texte: f.texte.value.trim() || x.texte, heure: f.heure.value || '' };
      const { n, reste } = await sans(), y = n.planning?.[d]?.find((z) => z.id === x.id); await enregistrer({ ...n, planning: { ...reste, [jour]: [...(reste[jour] ?? []), { ...neuf, fait: y?.fait ?? x.fait }] } });
      if (dlg.open) dlg.close(); dessiner();
    });
    f.querySelector('[data-retirer]').addEventListener('click', async () => {
      const { n, reste } = await sans(); await enregistrer({ ...n, planning: reste }); dlg.close(); await dessiner();
      annulable(`${x.texte} retiré`, svg, async () => { const m = await actuel(); await enregistrer({ ...m, planning: { ...m.planning, [d]: [...(m.planning?.[d] ?? []), x] } }); dessiner(); });
    });
    dlg.showModal();
  });
  // déplacer une activité vers un autre jour : glisser la poignée, ou flèches au clavier
  async function versJour(id, de, vers) { if (!vers || de === vers) return; const v = await actuel(), x = v.planning[de].find((y) => y.id === id); await enregistrer({ ...v, planning: { ...v.planning, [de]: v.planning[de].filter((y) => y.id !== id), [vers]: [...(v.planning[vers] ?? []), x] } }); await dessiner(); }
  let prise = null; const jourDe = (el) => el?.closest?.('[data-jour]')?.dataset.jour;
  conteneur.addEventListener('pointerdown', (e) => { const p = e.target.closest('[data-poignee]'); if (!p) return; const li = p.closest('[data-id]'); prise = { li, de: jourDe(li), y: e.clientY }; p.setPointerCapture(e.pointerId); li.classList.add('vg-pris'); e.preventDefault(); });
  conteneur.addEventListener('pointermove', (e) => {
    if (!prise) return; prise.li.style.translate = `0 ${e.clientY - prise.y}px`; prise.li.style.pointerEvents = 'none';
    const s = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.vg-jour'); prise.vers = jourDe(s); conteneur.querySelectorAll('.vg-cible').forEach((x) => x.classList.remove('vg-cible')); if (prise.vers !== prise.de) s?.classList.add('vg-cible');
    const b = e.clientY < 90 ? -14 : e.clientY > innerHeight - 90 ? 14 : 0; if (b) { scrollBy(0, b); prise.y -= b; }
  });
  const lacher = (e) => { if (!prise) return; const { li, de, vers } = prise; prise = null; li.style.translate = ''; li.style.pointerEvents = ''; li.classList.remove('vg-pris'); conteneur.querySelectorAll('.vg-cible').forEach((x) => x.classList.remove('vg-cible')); if (e.type === 'pointerup') versJour(li.dataset.id, de, vers); };
  conteneur.addEventListener('pointerup', lacher); conteneur.addEventListener('pointercancel', lacher);
  conteneur.addEventListener('keydown', async (e) => {
    const p = e.target.closest?.('[data-poignee]'); if (!p || !['ArrowUp', 'ArrowDown'].includes(e.key)) return; e.preventDefault();
    const id = p.closest('[data-id]').dataset.id, jours = [...conteneur.querySelectorAll('.vg-jour')].map(jourDe), de = jourDe(p); await versJour(id, de, jours[jours.indexOf(de) + (e.key === 'ArrowUp' ? -1 : 1)]); conteneur.querySelector(`[data-id="${id}"] [data-poignee]`)?.focus();
  });
  await dessiner(); suivreSynchro(conteneur, dessiner);
}
