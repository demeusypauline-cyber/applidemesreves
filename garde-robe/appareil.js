// Paramètres de l'appareil : lecture et vibrations, ordre et masquage des sphères, données, version. Tout est gardé sur l'appareil.
import { echapper, preparerFenetre, informer } from './commun.js';
import { tousLesObjets, supprimerObjet, exporter, photosOrphelines, oublierPhotos } from './donnees.js';
import { telecharger } from './impression.js';

const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? d; } catch { return d; } };
const garder = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* préférence non gardée */ } };

// ---- Lecture et vibrations
const CLE = 'reves-lecture';
export const lireLecture = () => ({ taille: 1, mouvement: true, contraste: false, vibration: true, ...lire(CLE, {}) });
const vibrer = navigator.vibrate?.bind(navigator);
export function appliquerLecture(r = lireLecture()) {
  const e = document.documentElement; e.style.fontSize = { 2: '112.5%', 3: '125%' }[r.taille] ?? '';
  if (r.mouvement) delete e.dataset.mouvement; else e.dataset.mouvement = 'non';
  if (r.contraste) e.dataset.contraste = 'oui'; else delete e.dataset.contraste;
  if (vibrer) navigator.vibrate = r.vibration ? vibrer : () => false;
}

// ---- Sphères : ordre, groupe, masquage et rappels sur l'accueil
const SPH = 'reves-spheres';
export const GROUPES = [['Moi', ['sante', 'garde-robe', 'beaute', 'sport', 'journal']], ['Mes projets', ['objectifs', 'habitudes', 'methode-des-j']], ['Mon quotidien', ['maison', 'finances', 'voyages']], ['Mes envies', ['relations', 'cinematheque', 'inspiration']]];
export const lireSpheres = () => { const r = lire(SPH, {}); return { ordre: r.ordre ?? null, masquees: r.masquees ?? [], muettes: r.muettes ?? [], recents: r.recents !== false }; };
// Les groupes tels que je les ai rangés ; une sphère nouvelle rejoint son groupe d'origine (ou « Autres »)
export function groupesRanges(spheres) {
  const vues = spheres.filter((s) => !s.cache), par = new Map(vues.map((s) => [s.id, s])), r = lireSpheres(), pris = new Set();
  const l = (Array.isArray(r.ordre) ? r.ordre : GROUPES).map(([nom, ids]) => [nom, ids.filter((id) => par.has(id) && !pris.has(id) && pris.add(id))]);
  for (const s of vues.filter((x) => !pris.has(x.id))) { const nom = GROUPES.find((g) => g[1].includes(s.id))?.[0] ?? 'Autres'; let g = l.find((x) => x[0] === nom); if (!g) l.push(g = [nom, []]); g[1].push(s.id); }
  return l.map(([nom, ids]) => [nom, ids.map((id) => par.get(id))]);
}

// ---- Données d'une sphère
const NATURES = {
  sante: ['sante-jour', 'sante-reglage', 'cycle', 'corps'], 'garde-robe': [undefined, 'tenue', 'port', 'capsule', 'marque', 'couleur'], beaute: ['beaute', 'beaute-jour', 'beaute-peau-config', 'beaute-routine'],
  sport: ['seance', 'seance-sport', 'exo-sport', 'programme-sport', 'sport-perso', 'reglages-sport'], journal: ['page-journal', 'memo', 'liste-perso', 'sujet', 'souvenir', 'reglages-journal'],
  objectifs: ['objectif', 'projet', 'tache', 'vie'], habitudes: ['habitude', 'habitude-jour'], maison: ['tache-maison', 'article', 'repas-jour', 'recette', 'plante', 'objet-maison'], finances: ['depense', 'abonnement', 'epargne', 'enveloppe', 'finance-reglage', 'dette', 'reglement', 'finance-categories', 'revenu', 'offert', 'compte-argent', 'finance-bitcoin', 'virement', 'correction'],
  voyages: ['voyage', 'voyage-type', 'voyage-reglage', 'pays-visites'], relations: ['contact', 'lien', 'envie-liste', 'envie-idee', 'envie-evite', 'envie-inspi'], cinematheque: ['livre', 'film', 'webtoon', 'couverture', 'reglages-loisir'], inspiration: ['idee', 'citation', 'planche', 'planche-element'],
};
export const fichesDe = (objets, id) => objets.filter((o) => !o.supprime && (NATURES[id] ?? []).includes(o.nature ?? undefined));
const taille = (n) => (n > 1e9 ? (n / 1e9).toFixed(1).replace('.', ',') + ' Go' : n > 1e6 ? Math.round(n / 1e6) + ' Mo' : Math.max(1, Math.round(n / 1e3)) + ' Ko');
const s = (n, un) => `${n} ${un}${n > 1 ? 's' : ''}`;
export const derniereSauvegarde = () => lire('reves-derniere-sauvegarde', 0);
export const noterSauvegarde = () => garder('reves-derniere-sauvegarde', Date.now());

const inter = (svg, k, ic, nom, oui) => `<button type="button" class="param-inter" role="switch" aria-checked="${oui}" data-inter="${k}">${svg(ic)}<span>${nom}</span><i></i></button>`;
export function afficherLecture(c, svg) {
  const r = lireLecture();
  c.innerHTML = `<div class="param-tailles" role="radiogroup" aria-label="Taille du texte">${[[1, 'Normale'], [2, 'Grande'], [3, 'Très grande']].map(([n, nom]) => `<button type="button" role="radio" aria-checked="${r.taille === n}" data-taille="${n}" aria-label="Taille du texte : ${nom}" title="${nom}">A</button>`).join('')}</div>
    ${inter(svg, 'mouvement', 'pause', 'Réduire les animations', !r.mouvement)}${inter(svg, 'contraste', 'oeil', 'Contraste renforcé', r.contraste)}${inter(svg, 'vibration', 'vibration', 'Vibrations', r.vibration)}`;
  c.onclick = (e) => {
    const t = e.target.closest('[data-taille]'), i = e.target.closest('[data-inter]'); if (!t && !i) return; const n = lireLecture();
    if (t) n.taille = Number(t.dataset.taille); else n[i.dataset.inter] = !n[i.dataset.inter];
    garder(CLE, n); appliquerLecture(n); const quoi = t ? `[data-taille="${n.taille}"]` : `[data-inter="${i.dataset.inter}"]`; afficherLecture(c, svg); c.querySelector(quoi)?.focus(); if (i?.dataset.inter === 'vibration') navigator.vibrate?.(30);
  };
}

export function afficherSpheres(c, svg, spheres, apres) {
  const r = lireSpheres(), groupes = groupesRanges(spheres);
  c.innerHTML = `${inter(svg, 'recents', 'etoile', 'Ouverts souvent', r.recents)}<ul class="param-spheres">${groupes.map(([nom, l]) => `<li class="param-groupe" data-groupe="${echapper(nom)}"><h3>${echapper(nom)}</h3></li>${l.map((x) => { const m = r.masquees.includes(x.id), z = r.muettes.includes(x.id); return `<li class="param-sphere" data-id="${x.id}"${m ? ' data-masquee' : ''}><button type="button" class="gr-icone gr-icone-discrete param-poignee" aria-label="Déplacer ${x.nom} (flèches haut et bas)">${svg('poignee')}</button>${svg(x.icone ?? x.id)}<span>${x.nom}</span><button type="button" class="gr-icone gr-icone-discrete" data-muet aria-pressed="${!z}" aria-label="Rappels de ${x.nom} sur l’accueil" title="Rappels">${svg(z ? 'clocheBarree' : 'cloche')}</button><button type="button" class="gr-icone gr-icone-discrete" data-oeil aria-pressed="${!m}" aria-label="${x.nom} sur l’accueil" title="Sur l’accueil">${svg(m ? 'oeilBarre' : 'oeil')}</button></li>`; }).join('')}`).join('')}</ul>`;
  const ul = c.querySelector('.param-spheres');
  c.firstElementChild.onclick = () => { const n = lireSpheres(); n.recents = !n.recents; garder(SPH, n); afficherSpheres(c, svg, spheres, apres); c.firstElementChild.focus(); apres(); };
  const ranger = () => { const o = []; for (const li of ul.children) if (li.dataset.groupe) o.push([li.dataset.groupe, []]); else o.at(-1)[1].push(li.dataset.id); garder(SPH, { ...lireSpheres(), ordre: o }); apres(); };
  const permuter = (li, vers) => { const autre = vers < 0 ? li.previousElementSibling : li.nextElementSibling; if (!autre || (vers < 0 && autre === ul.firstElementChild)) return false; if (vers < 0) autre.before(li); else autre.after(li); return true; };
  ul.onclick = (e) => {
    const b = e.target.closest('[data-oeil], [data-muet]'); if (!b) return; const id = b.closest('li').dataset.id, k = 'oeil' in b.dataset ? 'masquees' : 'muettes', n = lireSpheres();
    n[k] = n[k].includes(id) ? n[k].filter((x) => x !== id) : [...n[k], id]; garder(SPH, n); afficherSpheres(c, svg, spheres, apres); c.querySelector(`[data-id="${id}"] [data-${k === 'masquees' ? 'oeil' : 'muet'}]`).focus(); apres();
  };
  ul.onkeydown = (e) => { const p = e.target.closest('.param-poignee'), v = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!p || !v) return; e.preventDefault(); if (permuter(p.closest('li'), v)) { p.focus(); ranger(); } };
  let tire = null;
  ul.onpointerdown = (e) => { const p = e.target.closest('.param-poignee'); if (!p || e.button) return; tire = p.closest('li'); ul.setPointerCapture(e.pointerId); tire.classList.add('param-tiree'); };
  ul.onpointermove = (e) => {
    if (!tire) return; const r2 = tire.getBoundingClientRect();
    if (e.clientY < r2.top) permuter(tire, -1); else if (e.clientY > r2.bottom) permuter(tire, 1);
    if (e.clientY < 90) window.scrollBy(0, -12); else if (e.clientY > innerHeight - 90) window.scrollBy(0, 12);
  };
  ul.onpointerup = ul.onpointercancel = () => { if (!tire) return; tire.classList.remove('param-tiree'); tire = null; ranger(); };
}

export async function afficherDonnees(c, svg, spheres) {
  const [objets, orphelines, place] = await Promise.all([tousLesObjets(), photosOrphelines(), navigator.storage?.estimate?.().catch(() => null)]); if (!c.isConnected) return;
  const d = lire('reves-derniere-sauvegarde', 0), choix = spheres.filter((x) => NATURES[x.id] && fichesDe(objets, x.id).length);
  c.innerHTML = `<dl class="param-faits"><div><dt>Fiches</dt><dd>${objets.filter((o) => !o.supprime).length}</dd></div><div><dt>Place</dt><dd>${place?.usage ? taille(place.usage) : '–'}</dd></div><div><dt>Sauvegarde</dt><dd>${d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : 'Jamais'}</dd></div></dl>
    ${orphelines.length ? `<div class="param-rang"><span>${s(orphelines.length, 'photo')} sans fiche</span><button type="button" class="gr-icone gr-icone-discrete" id="param-photos" aria-label="Effacer les photos sans fiche" title="Effacer les photos sans fiche">${svg('corbeille')}</button></div>` : ''}
    ${choix.length ? `<div class="param-rang"><label class="gr-champ">Effacer une sphère<select id="param-effacer"><option value="">Choisir</option>${choix.map((x) => `<option value="${x.id}">${x.nom}</option>`).join('')}</select></label><button type="button" class="gr-icone gr-icone-discrete" id="param-effacer-ok" aria-label="Effacer cette sphère" title="Effacer cette sphère">${svg('corbeille')}</button></div>` : ''}`;
  c.onclick = async (e) => {
    if (e.target.closest('#param-photos')) { await oublierPhotos(orphelines); informer(`${s(orphelines.length, 'photo')} effacée${orphelines.length > 1 ? 's' : ''}`); return afficherDonnees(c, svg, spheres); }
    if (e.target.closest('#param-effacer-ok')) { const x = spheres.find((y) => y.id === c.querySelector('#param-effacer').value); if (x) confirmer(svg, x, fichesDe(await tousLesObjets(), x.id), () => afficherDonnees(c, svg, spheres)); }
  };
}
// Effacer une sphère : son nom à écrire, et une sauvegarde de toute l'appli est téléchargée juste avant
function confirmer(svg, x, fiches, apres) {
  const d = preparerFenetre('param-dlg-effacer'); d.setAttribute('aria-labelledby', 'param-dlg-t');
  d.innerHTML = `<div class="gr-form"><div class="gr-entete"><h1 id="param-dlg-t">Effacer ${x.nom}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <p class="param-alerte"><b>${s(fiches.length, 'fiche')}</b> sur tous mes appareils</p><label class="gr-champ">Écris « ${x.nom} » pour confirmer<input id="param-mot" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
    <div class="gr-actions"><span></span><span></span><button type="button" class="gr-rond" id="param-oui" aria-label="Effacer ${x.nom}" disabled>${svg('corbeille')}</button></div></div>`;
  const mot = d.querySelector('#param-mot'), oui = d.querySelector('#param-oui');
  mot.oninput = () => { oui.disabled = mot.value.trim().toLowerCase() !== x.nom.toLowerCase(); };
  oui.onclick = async () => {
    oui.disabled = true; let copie;
    try { copie = await exporter(); } catch { informer('Sauvegarde impossible : rien n’est effacé'); return; }
    telecharger(`avant-effacement-${x.id}-${new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)}.json`, copie, 'application/json'); noterSauvegarde();
    for (const o of fiches) await supprimerObjet(o.id);
    d.close(); informer(`${x.nom} : effacé`); apres();
  };
  d.showModal(); mot.focus();
}

export async function afficherVersion(c, svg) {
  const ici = (await globalThis.caches?.keys?.().catch(() => []) ?? []).find((k) => /^v[0-9a-f]{8}$/.test(k)) ?? '';
  if (!c.isConnected) return; c.innerHTML = `<div class="param-rang"><span role="status">Version ${ici.slice(1) || 'en ligne'}</span><button type="button" class="gr-icone gr-icone-discrete" id="param-maj" aria-label="Chercher une mise à jour" title="Chercher une mise à jour">${svg('synchro')}</button></div>`;
  c.querySelector('#param-maj').onclick = async () => {
    const dire = (t) => { c.querySelector('[role=status]').textContent = t; }; dire('…');
    try {
      const la = (await (await fetch('sw.js', { cache: 'no-store' })).text()).match(/VERSION = '(v[0-9a-f]+)'/)?.[1]; if (!la) throw 0;
      if (!ici || la === ici) return dire(`Version ${la.slice(1)} · à jour`);
      dire('Mise à jour…'); await (await navigator.serviceWorker?.getRegistration())?.update();
    } catch { dire('Pas de connexion Internet.'); }
  };
}
