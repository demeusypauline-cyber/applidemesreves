// Sport › Calisthénie › Séance guidée : un exercice à la fois, gros boutons, repos minuté (vibration), puis la séance s'enregistre.
// Natures : « programme-sport » {nom, repos (secondes), exercices [{id, series, valeur}]} · la séance finie : « seance-sport » (sport : calisthénie, durée, intensité, détail)
import { echapper, preparerFenetre, supprimerAnnulable, informer } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, nouvelId } from '../garde-robe/donnees.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const INTENSITES = ['Douce', 'Modérée', 'Soutenue', 'Intense', 'Maximale'];
export const champIntensite = (n) => `<fieldset class="gr-groupe"><legend>Intensité</legend><div class="gr-puces">${INTENSITES.map((t, i) => `<label class="gr-puce"><input type="radio" name="intensite" value="${i + 1}"${n === i + 1 ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`;
// Le déroulé : chaque série de chaque exercice, dans l'ordre
export const etapes = (programme) => (programme.exercices ?? []).flatMap((x) => Array.from({ length: Math.max(1, x.series) }, (_, i) => ({ id: x.id, serie: i + 1, sur: Math.max(1, x.series), valeur: x.valeur })));
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export async function ouvrirProgrammes(svg, exos, apres) {
  const dlg = preparerFenetre('sp-dlg-programmes'); dlg.setAttribute('aria-labelledby', 'sp-dlg-programmes-t');
  const montrer = async () => {
    const tous = (await tousLesObjets()).filter((o) => !o.supprime), faites = tous.filter((o) => o.nature === 'seance-sport' && o.sport === 'sport-calisthenie').sort((a, b) => b.date.localeCompare(a.date) || (b.cree ?? 0) - (a.cree ?? 0)).slice(0, 10);
    const l = tous.filter((o) => o.nature === 'programme-sport').sort((a, b) => (a.cree ?? 0) - (b.cree ?? 0));
    if (!l.length && !faites.length) return false;
    dlg.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1 id="sp-dlg-programmes-t">Séances</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <ul class="hb-liste">${l.map((p) => `<li class="hb-ligne"><button type="button" class="gr-rond" data-lancer="${p.id}" aria-label="Commencer ${echapper(p.nom)}">${svg('lecture')}</button><span class="hb-nom">${echapper(p.nom)}<small>${p.exercices.length} exercice${p.exercices.length > 1 ? 's' : ''}</small></span><button type="button" class="gr-icone gr-icone-discrete" data-regler="${p.id}" aria-label="Modifier ${echapper(p.nom)}">${svg('crayon')}</button></li>`).join('')}</ul>
      ${faites.length ? `<fieldset class="gr-groupe"><legend>Dernières</legend><ul class="hb-liste">${faites.map((x) => `<li class="hb-ligne"><span class="hb-nom">${new Date(x.date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}<small>${echapper([x.note, x.duree ? x.duree + ' min' : '', x.intensite ? INTENSITES[x.intensite - 1] : ''].filter(Boolean).join(' · '))}</small></span><button type="button" class="gr-icone gr-icone-discrete" data-faite="${x.id}" aria-label="Modifier la séance">${svg('crayon')}</button></li>`).join('')}</ul></fieldset>` : ''}
      <div class="gr-actions"><span></span><span></span><button type="button" class="gr-rond" data-nouveau aria-label="Nouvelle séance">${svg('plus')}</button></div></form>`;
    dlg.onclick = (e) => {
      const a = e.target.closest('[data-lancer]'), b = e.target.closest('[data-regler]'), c = e.target.closest('[data-faite]');
      if (c) { dlg.close(); return corriger(svg, faites.find((x) => x.id === c.dataset.faite), () => ouvrirProgrammes(svg, exos, apres)); }
      if (a) { dlg.close(); return derouler(svg, l.find((p) => p.id === a.dataset.lancer), exos, apres); }
      if (b || e.target.closest('[data-nouveau]')) { dlg.close(); ouvrirProgramme(svg, b ? l.find((p) => p.id === b.dataset.regler) : null, exos, () => ouvrirProgrammes(svg, exos, apres)); }
    };
  };
  if (await montrer() === false) return ouvrirProgramme(svg, null, exos, () => ouvrirProgrammes(svg, exos, apres)); // rien encore : je crée directement la première
  dlg.showModal();
}

// Une séance déjà faite : je corrige sa date, sa durée, son intensité, ou je la supprime
function corriger(svg, x, apres) {
  const dlg = preparerFenetre('sp-dlg-faite'); dlg.setAttribute('aria-labelledby', 'sp-dlg-faite-t');
  dlg.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1 id="sp-dlg-faite-t">${echapper(x.note || 'Séance')}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <div class="gr-deux"><label class="gr-champ">Date<input name="date" type="date" required max="${iso(new Date())}" value="${x.date}"></label><label class="gr-champ">Durée (min)<input name="duree" type="number" min="1" max="999" inputmode="numeric" value="${x.duree ?? ''}"></label></div>
    ${champIntensite(x.intensite)}<div class="gr-actions"><button type="button" class="gr-icone gr-icone-discrete" data-supprimer aria-label="Supprimer">${svg('corbeille')}</button><span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const f = dlg.querySelector('form');
  f.addEventListener('submit', async (e) => { e.preventDefault(); await enregistrerObjet({ ...x, date: f.date.value, duree: Number(f.duree.value) || null, intensite: Number(f.intensite.value) || null, modifie: Date.now() }); dlg.close(); apres(); });
  f.querySelector('[data-supprimer]').addEventListener('click', async () => { dlg.close(); await supprimerAnnulable(x, 'Séance', svg); });
  dlg.showModal();
}

function ouvrirProgramme(svg, p, exos, apres) {
  const o = p ?? { id: nouvelId(), nature: 'programme-sport', cree: Date.now(), repos: 60, exercices: [] }, dlg = preparerFenetre('sp-dlg-programme'); dlg.setAttribute('aria-labelledby', 'sp-dlg-programme-t');
  let l = o.exercices.filter((x) => exos.some((e) => e.id === x.id)).map((x) => ({ ...x }));
  dlg.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1 id="sp-dlg-programme-t">${p ? 'Séance' : 'Nouvelle séance'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Nom<input name="nom" required autocomplete="off" value="${echapper(o.nom ?? '')}"></label><label class="gr-champ">Repos (secondes)<input name="repos" type="number" min="0" max="600" inputmode="numeric" value="${o.repos}"></label>
    <div id="sp-prog"></div><label class="gr-champ">Ajouter un exercice<select name="exo" data-recherche><option value=""></option>${exos.map((e) => `<option value="${e.id}">${echapper(e.nom)}</option>`).join('')}</select></label>
    <div class="gr-actions">${p ? `<button type="button" class="gr-icone gr-icone-discrete" data-supprimer aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const f = dlg.querySelector('form'), zone = f.querySelector('#sp-prog');
  const lire = () => { zone.querySelectorAll('[data-rang]').forEach((li) => { const x = l[li.dataset.rang]; x.series = Math.max(1, Math.min(20, Number(li.querySelector('[data-s]').value) || 1)); x.valeur = Math.max(1, Number(li.querySelector('[data-v]').value) || 1); }); };
  const montrer = () => { zone.innerHTML = l.map((x, i) => { const e = exos.find((y) => y.id === x.id); return `<div class="sp-prog-ligne" data-rang="${i}"><b>${echapper(e.nom)}</b><button type="button" class="gr-icone gr-icone-discrete" data-oter="${i}" aria-label="Retirer ${echapper(e.nom)}">${svg('fermer')}</button>
    <label class="gr-champ">Séries<input data-s type="number" min="1" max="20" inputmode="numeric" value="${x.series}"></label><label class="gr-champ">${e.unite === 'secondes' ? 'Secondes' : 'Répétitions'}<input data-v type="number" min="1" inputmode="numeric" value="${x.valeur}"></label></div>`; }).join(''); };
  montrer();
  f.exo.addEventListener('change', () => { if (!f.exo.value) return; lire(); l.push({ id: f.exo.value, series: 3, valeur: 10 }); f.exo.value = ''; f.exo.dispatchEvent(new Event('input', { bubbles: true })); montrer(); });
  zone.onclick = (e) => { const b = e.target.closest('[data-oter]'); if (!b) return; lire(); l.splice(Number(b.dataset.oter), 1); montrer(); };
  f.addEventListener('submit', async (e) => { e.preventDefault(); lire(); if (!f.nom.value.trim()) return; if (!l.length) return informer('Ajoute un exercice'); await enregistrerObjet({ ...o, nom: f.nom.value.trim(), repos: Math.max(0, Number(f.repos.value) || 0), exercices: l, modifie: Date.now() }); dlg.close(); apres(); });
  f.querySelector('[data-supprimer]')?.addEventListener('click', async () => { dlg.close(); await supprimerAnnulable(p, p.nom, svg); });
  dlg.showModal();
}

function derouler(svg, programme, exos, apres) {
  const l = etapes(programme).filter((x) => exos.some((e) => e.id === x.id)), debut = Date.now(), dlg = preparerFenetre('sp-dlg-seance'); if (!l.length) return informer('Ajoute un exercice'); dlg.setAttribute('aria-labelledby', 'sp-dlg-seance-t');
  let i = 0, fin = 0, tic = null, veille = null; navigator.wakeLock?.request('screen').then((v) => { veille = v; }).catch(() => {});
  const arreter = () => { clearInterval(tic); tic = null; };
  const minuteur = (secondes, bout) => { arreter(); fin = Date.now() + secondes * 1000; const maj = () => { const r = Math.max(0, Math.ceil((fin - Date.now()) / 1000)), z = dlg.querySelector('#sp-chiffre'); if (z) z.textContent = mmss(r); if (!r) { arreter(); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); bout(); } }; maj(); if (Date.now() < fin) tic = setInterval(maj, 250); };
  const cadre = (titre, sous, chiffre, boutons) => { dlg.innerHTML = `<form method="dialog" class="gr-form sp-guide"><div class="gr-entete"><h1 id="sp-dlg-seance-t">${titre}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Arrêter la séance">${svg('fermer')}</button></div>
    <span class="fi-piste" role="img" aria-label="Série ${Math.min(i + 1, l.length)} sur ${l.length}"><span class="fi-rempli" style="inline-size:${Math.round(i / l.length * 100)}%"></span></span><p class="sp-guide-sous">${sous}</p><b id="sp-chiffre" class="sp-chiffre" aria-live="off">${chiffre}</b><div class="sp-guide-boutons">${boutons}</div></form>`; };
  const exercice = () => {
    if (i >= l.length) return terminer();
    const x = l[i], e = exos.find((y) => y.id === x.id), temps = e.unite === 'secondes';
    cadre(echapper(e.nom), `Série ${x.serie} / ${x.sur}`, temps ? mmss(x.valeur) : x.valeur, `${temps ? `<button type="button" class="gr-rond" data-go="partir" aria-label="Lancer le minuteur">${svg('lecture')}</button>` : ''}<button type="button" class="gr-rond sp-gros" data-go="fait" aria-label="Série faite">${svg('coche')}</button>`);
  };
  const repos = () => { if (i >= l.length || !programme.repos) return exercice(); const e = exos.find((y) => y.id === l[i].id); cadre('Repos', `Ensuite : ${echapper(e.nom)}`, mmss(programme.repos), `<button type="button" class="gr-rond sp-gros" data-go="passer" aria-label="Passer le repos">${svg('lecture')}</button>`); minuteur(programme.repos, exercice); };
  const terminer = () => {
    const minutes = Math.max(1, Math.round((Date.now() - debut) / 6e4)); arreter(); if (navigator.vibrate) navigator.vibrate(30);
    dlg.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1 id="sp-dlg-seance-t">Séance finie</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <label class="gr-champ">Durée (min)<input name="duree" type="number" min="1" max="999" inputmode="numeric" value="${minutes}"></label>${champIntensite(3)}<div class="gr-actions"><button type="button" class="gr-icone gr-icone-discrete" data-jeter aria-label="Ne pas garder">${svg('corbeille')}</button><span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
    const f = dlg.querySelector('form'); f.addEventListener('submit', async (e) => { e.preventDefault(); await enregistrerObjet({ id: nouvelId(), nature: 'seance-sport', sport: 'sport-calisthenie', date: iso(new Date()), duree: Number(f.duree.value) || minutes, intensite: Number(f.intensite.value) || null, note: programme.nom, programme: programme.id, cree: Date.now(), modifie: Date.now() }); dlg.close(); informer('Séance enregistrée'); apres(); });
  };
  // arrêtée en route : ce qui est fait se garde quand même
  const enRoute = (e) => { if (!e.target.closest('[data-fermer]') || !i || !dlg.querySelector('.sp-guide')) return; e.stopImmediatePropagation(); terminer(); };
  dlg.addEventListener('click', enRoute, true);
  dlg.onclick = (e) => { if (e.target.closest('[data-jeter]')) return dlg.close(); const g = e.target.closest('[data-go]')?.dataset.go; if (!g) return; if (navigator.vibrate) navigator.vibrate(10); if (g === 'partir') return minuteur(l[i].valeur, () => { i++; repos(); }); arreter(); if (g === 'passer') return exercice(); i++; repos(); };
  dlg.addEventListener('close', () => { arreter(); veille?.release().catch(() => {}); dlg.onclick = null; dlg.removeEventListener('click', enRoute, true); }, { once: true });
  exercice(); dlg.showModal();
}
