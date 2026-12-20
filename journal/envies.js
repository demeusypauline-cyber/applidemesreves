// Journal › Idées et Souvenirs.
// Idées : un bouton « Générer » tire au hasard une idée (activité, rendez-vous, sortie…) parmi mes listes (Journal › Listes).
//   Pour dire « c'est fait », je mets une seule photo : l'idée se coche dans sa liste et un souvenir est rangé dans le livre.
// Souvenirs : un livre par année, une page par mois (calendrier). Chaque jour montre sa photo en polaroid ;
//   les pages de journal écrites apparaissent aussi, en petit polaroid de texte. Je tourne les pages avec les flèches ou en glissant.
// Un souvenir = un objet (nature « souvenir ») + sa photo, rangés avec les objets de la garde-robe : synchronisation et sauvegarde communes.
import { echapper, preparerFenetre, supprimerAnnulable } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, nouvelId, ecrirePhoto, lirePhoto, reduirePhoto } from '../garde-robe/donnees.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const aujourdhui = () => iso(new Date());
const visibles = async (nature) => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === nature);
const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const JOURS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const CLE_CHOIX = 'idees-listes-exclues';

// ---------------- Idées ----------------
export async function afficherIdees(conteneur, svg) {
  const exclues = new Set(JSON.parse(localStorage.getItem(CLE_CHOIX) || '[]'));   // listes que je ne veux pas dans le tirage
  let listes = await visibles('liste-perso'), idee = null, dernier = null, message = '';
  conteneur.innerHTML = '<div class="gr jo id-ecran"></div>';
  const ecran = conteneur.querySelector('.id-ecran');
  const reste = (l) => (l.elements ?? []).filter((x) => !x.fait);
  const candidates = () => listes.filter((l) => !exclues.has(l.id)).flatMap((l) => reste(l).map((x) => ({ liste: l, element: x })));
  function dessiner() {
    const total = candidates().length;
    ecran.innerHTML = `<div class="id-listes" role="group" aria-label="Listes du tirage">${listes.filter((l) => reste(l).length).map((l) => `<button type="button" class="gr-puce" data-liste="${l.id}" aria-pressed="${!exclues.has(l.id)}">${echapper(l.nom)} <small>${reste(l).length}</small></button>`).join('')}</div>
      ${!listes.some((l) => reste(l).length) ? `<div class="gr-vide"><p>Aucune idée pour l’instant.</p><a class="gr-pilule" href="#/journal/listes">${svg('afaire')}<span>Mes listes</span></a></div>` : `
      <section class="id-carte gr-stat" aria-live="polite">${idee ? `<small>${echapper(idee.liste.nom)}</small><b>${echapper(idee.element.texte)}</b>
        <div class="id-actions"><button type="button" class="gr-icone" data-autre aria-label="Une autre idée" title="Une autre idée">${svg('synchro')}</button>
        <label class="gr-icone id-fait" aria-label="C’est fait : ajouter une photo" title="C’est fait : ajouter une photo">${svg('photo')}<input type="file" accept="image/*" id="id-photo" hidden></label></div>`
        : `<p class="id-vide">${message || 'Je m’ennuie…'}</p>`}</section>
      <button type="button" class="gr-pilule id-generer" data-generer ${total ? '' : 'disabled'}>${svg('de')}<span>Générer</span></button>`}`;
  }
  const tirer = () => {
    const c = candidates().filter((x) => x.element.id !== dernier);
    const choix = c.length ? c : candidates();
    if (!choix.length) { idee = null; message = 'Plus aucune idée dans les listes choisies.'; return dessiner(); }
    idee = choix[Math.floor(Math.random() * choix.length)]; dernier = idee.element.id; dessiner();
  };
  ecran.addEventListener('click', (e) => {
    if (e.target.closest('[data-generer], [data-autre]')) return tirer();
    const b = e.target.closest('[data-liste]'); if (!b) return;
    const id = b.dataset.liste; if (exclues.has(id)) exclues.delete(id); else exclues.add(id);
    localStorage.setItem(CLE_CHOIX, JSON.stringify([...exclues])); if (idee && exclues.has(idee.liste.id)) idee = null; dessiner();
  });
  ecran.addEventListener('change', async (e) => {
    if (e.target.id !== 'id-photo' || !idee) return;
    const fichier = e.target.files[0]; if (!fichier) return;
    const { liste, element } = idee, t = Date.now(), id = 'souvenir-' + nouvelId();
    const photo = await reduirePhoto(fichier, 700);
    await ecrirePhoto(id, photo);
    await enregistrerObjet({ id, nature: 'souvenir', date: aujourdhui(), titre: element.texte, liste: liste.nom, photoMaj: t, cree: t, modifie: t });
    const maj = { ...liste, elements: liste.elements.map((x) => (x.id === element.id ? { ...x, fait: true } : x)), modifie: t };
    await enregistrerObjet(maj);
    listes = listes.map((l) => (l.id === maj.id ? maj : l)); idee = null; message = 'Ajouté au livre des souvenirs.'; dessiner();
  });
  dessiner();
}

// ---------------- Souvenirs : le livre ----------------
const polaroid = (s, url, rot) => `<span class="sv-pola" style="--r:${rot}deg">${url ? `<img src="${url}" alt="" loading="lazy">` : '<i></i>'}</span>`;
const rotation = (date) => ((Number(date.slice(8)) * 7) % 7) - 3;

export async function afficherSouvenirs(conteneur, svg) {
  const auj = aujourdhui();
  let an = Number(auj.slice(0, 4)), mois = Number(auj.slice(5, 7)) - 1;
  let souvenirs = await visibles('souvenir'), pages = await visibles('page-journal');
  const urls = new Map();
  conteneur.innerHTML = `<div class="gr jo sv-ecran"><div class="sv-livre gr-stat"><div class="sv-entete"><button type="button" class="gr-icone gr-icone-discrete" data-tourner="-1" aria-label="Page précédente">${svg('monter')}</button>
    <h2 id="sv-titre"></h2><button type="button" class="gr-icone gr-icone-discrete" data-tourner="1" aria-label="Page suivante">${svg('monter')}</button></div><div class="sv-page" id="sv-page"></div><p class="sv-annee" id="sv-annee"></p></div></div>`;
  const ecran = conteneur.querySelector('.sv-ecran'), page = ecran.querySelector('#sv-page');
  const photo = async (s) => { if (urls.has(s.id)) return urls.get(s.id); const b = await lirePhoto(s.id).catch(() => null); const u = b ? URL.createObjectURL(b) : ''; urls.set(s.id, u); return u; };
  const ecrite = (p) => p.texte?.trim() || (p.lumieres ?? []).some((x) => x?.trim());
  async function dessiner(sens = 0) {
    ecran.querySelector('#sv-titre').textContent = MOIS[mois];
    ecran.querySelector('#sv-annee').textContent = `Livre ${an}`;
    const premier = new Date(an, mois, 1), n = new Date(an, mois + 1, 0).getDate(), decalage = (premier.getDay() + 6) % 7;
    const pre = `${an}-${String(mois + 1).padStart(2, '0')}-`;
    const cases = [];
    for (let i = 0; i < decalage; i++) cases.push('<span class="sv-jour sv-vide"></span>');
    for (let j = 1; j <= n; j++) {
      const date = pre + String(j).padStart(2, '0'), s = souvenirs.filter((x) => x.date === date).sort((a, b) => b.cree - a.cree)[0], p = pages.find((x) => x.date === date && ecrite(x));
      const contenu = s ? polaroid(s, null, rotation(date)).replace('<i></i>', `<img data-souvenir="${s.id}" alt="">`) : p ? `<span class="sv-pola sv-texte" style="--r:${rotation(date)}deg"><small>${echapper((p.texte || p.lumieres.find((x) => x?.trim()) || '').trim().slice(0, 40))}</small></span>` : '';
      cases.push(`<button type="button" class="sv-jour${date === auj ? ' sv-auj' : ''}${contenu ? ' sv-plein' : ''}" data-date="${date}" aria-label="${j} ${MOIS[mois]}${s || p ? ', souvenir' : ''}"><b>${j}</b>${contenu}</button>`);
    }
    page.innerHTML = `<div class="sv-semaine">${JOURS.map((x) => `<span>${x}</span>`).join('')}</div><div class="sv-grille">${cases.join('')}</div>`;
    page.classList.remove('sv-tourne-g', 'sv-tourne-d'); void page.offsetWidth;
    if (sens) page.classList.add(sens > 0 ? 'sv-tourne-g' : 'sv-tourne-d');
    for (const im of page.querySelectorAll('img[data-souvenir]')) { const s = souvenirs.find((x) => x.id === im.dataset.souvenir); photo(s).then((u) => { if (u && im.isConnected) im.src = u; }); }
  }
  const tourner = (sens) => { mois += sens; if (mois < 0) { mois = 11; an--; } else if (mois > 11) { mois = 0; an++; } dessiner(sens); };
  const recharger = async () => { souvenirs = await visibles('souvenir'); pages = await visibles('page-journal'); dessiner(); };
  ecran.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tourner]'); if (t) return tourner(Number(t.dataset.tourner));
    const j = e.target.closest('[data-date]'); if (j) ouvrirJour(svg, j.dataset.date, souvenirs.filter((x) => x.date === j.dataset.date), pages.find((x) => x.date === j.dataset.date && ecrite(x)), photo, recharger);
  });
  let depart = null;   // glisser pour tourner la page
  page.addEventListener('pointerdown', (e) => { depart = { x: e.clientX, y: e.clientY }; });
  page.addEventListener('pointerup', (e) => { if (!depart) return; const dx = e.clientX - depart.x, dy = e.clientY - depart.y; depart = null; if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) tourner(dx < 0 ? 1 : -1); });
  await dessiner();
}

function ouvrirJour(svg, date, liste, pageJournal, photo, apres) {
  if (!liste.length && !pageJournal) return;
  const dlg = preparerFenetre('sv-dlg-jour');
  dlg.setAttribute('aria-labelledby', 'sv-titre-jour');
  dlg.innerHTML = `<div class="gr-form"><div class="gr-entete"><h1 id="sv-titre-jour">${new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h1><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    ${liste.map((s) => `<figure class="sv-grand"><span class="sv-pola sv-pola-grand"><img data-souvenir="${s.id}" alt="${echapper(s.titre)}"></span><figcaption><b>${echapper(s.titre)}</b><small>${echapper(s.liste ?? '')}</small></figcaption>
      <button type="button" class="gr-icone gr-icone-discrete" data-suppr="${s.id}" aria-label="Retirer ce souvenir">${svg('corbeille')}</button></figure>`).join('')}
    ${pageJournal ? `<section class="sv-journal"><h2>${svg('journal')}<span class="sr">Journal</span></h2>${(pageJournal.texte ?? '').trim().split(/\n{2,}/).map((p) => `<p>${echapper(p).replace(/\n/g, '<br>')}</p>`).join('')}${(pageJournal.lumieres ?? []).filter((x) => x?.trim()).map((x) => `<p>${svg('etoile')} ${echapper(x)}</p>`).join('')}</section>` : ''}</div>`;
  dlg.querySelectorAll('img[data-souvenir]').forEach((im) => photo(liste.find((x) => x.id === im.dataset.souvenir)).then((u) => { if (u) im.src = u; }));
  dlg.onclick = async (e) => { const b = e.target.closest('[data-suppr]'); if (!b) return; dlg.close(); await supprimerAnnulable(liste.find((x) => x.id === b.dataset.suppr), 'Souvenir', svg); apres(); };
  dlg.showModal();
}
