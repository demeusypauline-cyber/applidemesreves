// Journal › Idées et Souvenirs.
// Idées : un bouton « Générer » tire au hasard une idée (activité, rendez-vous, sortie…) parmi mes listes (Journal › Listes).
//   Pour dire « c'est fait », je mets une seule photo : l'idée se coche dans sa liste et un souvenir est rangé dans le livre.
// Souvenirs : un livre par année, une page par mois (calendrier). Chaque jour montre sa photo en polaroid ;
//   les pages de journal écrites apparaissent aussi, en petit polaroid de texte. Je tourne les pages avec les flèches ou en glissant.
// Un souvenir = un objet (nature « souvenir ») + sa photo, rangés avec les objets de la garde-robe : synchronisation et sauvegarde communes.
import { echapper, preparerFenetre, supprimerAnnulable, suivreSynchro } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, nouvelId, ecrirePhoto, lirePhoto, reduirePhoto } from '../garde-robe/donnees.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const aujourdhui = () => iso(new Date());
const visibles = async (nature) => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === nature);
const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const JOURS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const CLE_CHOIX = 'idees-listes-exclues', CLE_PAGE = 'souvenirs-page', CLE_IDEE = 'idees-courante';

// ---------------- Idées ----------------
export async function afficherIdees(conteneur, svg) {
  const exclues = new Set(JSON.parse(localStorage.getItem(CLE_CHOIX) || '[]'));   // listes que je ne veux pas dans le tirage
  let listes = await visibles('liste-perso'), idee = null, dernier = null, message = '';
  conteneur.innerHTML = '<div class="gr jo id-ecran"></div>';
  const reste = (l) => (l.elements ?? []).filter((x) => !x.fait);
  try { const id = localStorage.getItem(CLE_IDEE); if (id) for (const l of listes) { const e = reste(l).find((x) => x.id === id); if (e) { idee = { liste: l, element: e }; dernier = id; } } } catch { /* pas d'idée gardée */ }
  const ecran = conteneur.querySelector('.id-ecran');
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
    idee = choix[Math.floor(Math.random() * choix.length)]; dernier = idee.element.id; try { localStorage.setItem(CLE_IDEE, idee.element.id); } catch { /* idée non gardée */ } dessiner();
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
    const { element } = idee, liste = (await visibles('liste-perso')).find((l) => l.id === idee.liste.id) ?? idee.liste, t = Date.now(), id = 'souvenir-' + nouvelId();
    const photo = await reduirePhoto(fichier, 700);
    await ecrirePhoto(id, photo);
    await enregistrerObjet({ id, nature: 'souvenir', date: aujourdhui(), titre: element.texte, liste: liste.nom, photoMaj: t, cree: t, modifie: t });
    const maj = { ...liste, elements: liste.elements.map((x) => (x.id === element.id ? { ...x, fait: true } : x)), modifie: t };
    await enregistrerObjet(maj);
    listes = listes.map((l) => (l.id === maj.id ? maj : l)); idee = null; message = 'Ajouté au livre des souvenirs.'; try { localStorage.removeItem(CLE_IDEE); } catch { /* rien à retirer */ } dessiner();
  });
  dessiner();
  suivreSynchro(conteneur, async () => { listes = await visibles('liste-perso'); if (idee) { const l = listes.find((x) => x.id === idee.liste.id), e = l && reste(l).find((x) => x.id === idee.element.id); idee = e ? { liste: l, element: e } : null; } dessiner(); });
}

// ---------------- Souvenirs : le livre ----------------
const polaroid = (s, url, rot) => `<span class="sv-pola" style="--r:${rot}deg">${url ? `<img src="${url}" alt="" loading="lazy">` : '<i></i>'}</span>`;
const rotation = (date) => ((Number(date.slice(8)) * 7) % 7) - 3;

export async function afficherSouvenirs(conteneur, svg) {
  const auj = aujourdhui();
  let an = Number(auj.slice(0, 4)), mois = Number(auj.slice(5, 7)) - 1;   // mois = -1 : la couverture du livre de l'année
  try { const g = JSON.parse(localStorage.getItem(CLE_PAGE) || 'null'); if (g && Number.isInteger(g.an) && Number.isInteger(g.mois) && g.mois >= -1 && g.mois <= 11) { an = g.an; mois = g.mois; } } catch { /* page de départ : ce mois-ci */ }   // je reviens exactement à la page où j'étais
  let souvenirs = await visibles('souvenir'), pages = await visibles('page-journal');
  const urls = new Map();
  conteneur.innerHTML = `<div class="gr jo sv-ecran"><div class="sv-livre" id="sv-livre"></div>
    <div class="sv-pied"><button type="button" class="gr-icone" data-tourner="-1" aria-label="Page précédente">${svg('monter')}</button><span id="sv-num"></span><button type="button" class="gr-icone" data-tourner="1" aria-label="Page suivante">${svg('monter')}</button></div><a class="gr-pilule sv-annee" href="#/annee/bilan">${svg('etoile')}<span>Mon année</span></a></div>`;
  const ecran = conteneur.querySelector('.sv-ecran'), livre = ecran.querySelector('#sv-livre');
  const photo = async (s) => { if (urls.has(s.id)) return urls.get(s.id); const b = await lirePhoto(s.id).catch(() => null); const u = b ? URL.createObjectURL(b) : ''; urls.set(s.id, u); return u; };
  const ecrite = (p) => p.texte?.trim() || (p.lumieres ?? []).some((x) => x?.trim());
  const charger = (racine) => racine.querySelectorAll('img[data-souvenir]').forEach((im) => { const s = souvenirs.find((x) => x.id === im.dataset.souvenir); if (s) photo(s).then((u) => { if (u && im.isConnected) im.src = u; }); });
  // un livre ouvert : la page de gauche porte la première moitié du mois, celle de droite la seconde
  function pagesDe(a, m) {
    if (m < 0) {
      const n = souvenirs.filter((x) => x.date.startsWith(a + '-')).length;
      return { couverture: `<div class="sv-couv"><span class="sv-couv-ico">${svg('livre')}</span><h2>${a}</h2><p>${n} souvenir${n > 1 ? 's' : ''}</p></div>` };
    }
    const nb = new Date(a, m + 1, 0).getDate(), coupe = Math.ceil(nb / 2), pre = `${a}-${String(m + 1).padStart(2, '0')}-`;
    const jour = (j) => {
      const date = pre + String(j).padStart(2, '0'), s = souvenirs.filter((x) => x.date === date).sort((x, y) => y.cree - x.cree)[0], p = pages.find((x) => x.date === date && ecrite(x));
      const cont = s ? `<span class="sv-pola" style="--r:${rotation(date)}deg"><img data-souvenir="${s.id}" alt=""></span>` : p ? `<span class="sv-pola sv-texte" style="--r:${rotation(date)}deg"><small>${echapper((p.texte || p.lumieres.find((x) => x?.trim()) || '').trim().slice(0, 30))}</small></span>` : '';
      const lettre = JOURS[(new Date(a, m, j).getDay() + 6) % 7];
      return `<button type="button" class="sv-jour${date === auj ? ' sv-auj' : ''}${cont ? ' sv-plein' : ''}" data-date="${date}" aria-label="${j} ${MOIS[m]}${cont ? ', souvenir' : ''}"><b>${j}<i>${lettre}</i></b>${cont}</button>`;
    };
    const grille = (de, a2) => `<div class="sv-grille">${Array.from({ length: a2 - de + 1 }, (_, i) => jour(de + i)).join('')}</div>`;
    return { gauche: `<h2 class="sv-mois">${MOIS[m]}</h2>${grille(1, coupe)}`, droite: `<h2 class="sv-mois sv-annee-titre">${a}</h2>${grille(coupe + 1, nb)}` };
  }
  const numero = () => (mois < 0 ? 'Livre ' + an : `${mois + 1} / 12 · ${an}`);
  const montage = (c) => (c.couverture ? `<div class="sv-ferme"><div class="sv-feuille">${c.couverture}</div></div>` : `<div class="sv-ouvert"><div class="sv-feuille sv-gauche">${c.gauche}</div><div class="sv-feuille sv-droite">${c.droite}</div><span class="sv-reliure" aria-hidden="true"></span></div>`);
  function afficher() { try { localStorage.setItem(CLE_PAGE, JSON.stringify({ an, mois })); } catch { /* page non gardée */ } livre.innerHTML = montage(pagesDe(an, mois)); ecran.querySelector('#sv-num').textContent = numero(); charger(livre); }
  let enCours = false;
  const decaler = (sens) => { mois += sens; if (mois < -1) { mois = 11; an--; } else if (mois > 11) { mois = -1; an++; } };
  // la page qui se tourne : la droite (vers la gauche) pour avancer, la gauche (vers la droite) pour reculer ; elle repose sur le nouveau livre déjà affiché
  function fantomeDe(sens) {
    const vieille = livre.querySelector(sens > 0 ? '.sv-droite, .sv-ferme .sv-feuille' : '.sv-gauche, .sv-ferme .sv-feuille');
    const fantome = vieille.cloneNode(true), r = vieille.getBoundingClientRect(), l = livre.getBoundingClientRect();
    decaler(sens); afficher();
    fantome.classList.add('sv-fantome');
    Object.assign(fantome.style, { inset: 'auto', insetBlockStart: (r.top - l.top) + 'px', insetInlineStart: (r.left - l.left) + 'px', inlineSize: r.width + 'px', blockSize: r.height + 'px' });
    livre.append(fantome); return { fantome, largeur: r.width };
  }
  function tourner(sens) {
    if (enCours) return; enCours = true;
    const { fantome } = fantomeDe(sens);
    fantome.classList.add(sens > 0 ? 'sv-part' : 'sv-revient');
    const fin = () => { fantome.remove(); enCours = false; };
    fantome.addEventListener('animationend', fin, { once: true }); setTimeout(() => { if (enCours) fin(); }, 700);
  }
  // glisser le doigt : la page suit le doigt ; au-delà du quart de sa largeur elle se tourne, sinon elle revient
  let doigt = null, glisse = false;
  livre.addEventListener('pointerdown', (e) => { if (!enCours) doigt = { x: e.clientX, y: e.clientY, id: e.pointerId, page: null }; });
  livre.addEventListener('pointermove', (e) => {
    if (!doigt) return;
    const dx = e.clientX - doigt.x, dy = e.clientY - doigt.y;
    if (!doigt.page) {
      if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy)) return;
      const sens = dx < 0 ? 1 : -1; enCours = true; glisse = true;
      try { livre.setPointerCapture(doigt.id); } catch { /* pas de capture */ }
      doigt.page = { sens, ...fantomeDe(sens) }; doigt.page.fantome.style.animation = 'none'; doigt.page.fantome.style.transition = 'none';
    }
    const { sens, fantome, largeur } = doigt.page, p = Math.min(1, Math.max(0, (sens > 0 ? -dx : dx) / largeur));
    doigt.page.p = p; fantome.style.transform = `rotateY(${sens > 0 ? -p * 100 : p * 100}deg)`; fantome.style.opacity = String(1 - p * p * 0.8);
  });
  const lacher = () => {
    const d = doigt; doigt = null; if (!d?.page) return;
    const { sens, fantome, p } = d.page, suite = p > 0.25;
    fantome.style.transition = 'transform .22s ease-out, opacity .22s ease-out';
    fantome.style.transform = suite ? `rotateY(${sens > 0 ? -100 : 100}deg)` : 'rotateY(0deg)'; fantome.style.opacity = suite ? '0' : '1';
    setTimeout(() => { fantome.remove(); if (!suite) { decaler(-sens); afficher(); } enCours = false; setTimeout(() => { glisse = false; }, 50); }, 240);
  };
  livre.addEventListener('pointerup', lacher); livre.addEventListener('pointercancel', lacher);
  livre.addEventListener('click', (e) => { if (glisse) { e.stopPropagation(); e.preventDefault(); } }, true);
  const recharger = async () => { souvenirs = await visibles('souvenir'); pages = await visibles('page-journal'); afficher(); };
  ecran.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tourner]'); if (t) return tourner(Number(t.dataset.tourner));
    if (e.target.closest('.sv-couv')) return tourner(1);
    const j = e.target.closest('[data-date]'); if (j) ouvrirJour(svg, j.dataset.date, souvenirs.filter((x) => x.date === j.dataset.date), pages.find((x) => x.date === j.dataset.date && ecrite(x)), photo, recharger);
  });
  afficher(); suivreSynchro(conteneur, () => { if (!enCours) return recharger(); });
}

async function ouvrirJour(svg, date, liste, pageJournal, photo, apres) {
  if (!liste.length && !pageJournal) return;
  const gens = (await visibles('contact')).map((c) => ({ id: c.id, nom: [c.prenom, c.nom].filter(Boolean).join(' ') })).filter((c) => c.nom).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')), nomDe = new Map(gens.map((c) => [c.id, c.nom]));
  const avec = (s) => (s.avec ?? []).filter((id) => nomDe.has(id)).map((id) => `<button type="button" class="gr-puce" data-sans="${id}" data-de="${s.id}" aria-label="Retirer ${echapper(nomDe.get(id))}">${echapper(nomDe.get(id))}${svg('fermer')}</button>`).join('');
  const dlg = preparerFenetre('sv-dlg-jour');
  dlg.setAttribute('aria-labelledby', 'sv-titre-jour');
  dlg.innerHTML = `<div class="gr-form"><div class="gr-entete"><h1 id="sv-titre-jour">${new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</h1><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    ${liste.map((s) => `<figure class="sv-grand"><span class="sv-pola sv-pola-grand"><img data-souvenir="${s.id}" alt="${echapper(s.titre)}"></span><figcaption><b>${echapper(s.titre)}</b><small>${echapper(s.liste ?? '')}</small></figcaption>
      <button type="button" class="gr-icone gr-icone-discrete" data-suppr="${s.id}" aria-label="Retirer ce souvenir">${svg('corbeille')}</button></figure>${gens.length ? `<div class="sv-avec"><label class="gr-champ">Avec<select data-avec="${s.id}" data-recherche><option value=""></option>${gens.map((c) => `<option value="${c.id}">${echapper(c.nom)}</option>`).join('')}</select></label><div class="gr-puces" data-gens="${s.id}">${avec(s)}</div></div>` : ''}`).join('')}
    ${pageJournal ? `<section class="sv-journal"><h2>${svg('journal')}<span class="sr">Journal</span></h2>${(pageJournal.texte ?? '').trim().split(/\n{2,}/).map((p) => `<p>${echapper(p).replace(/\n/g, '<br>')}</p>`).join('')}${(pageJournal.lumieres ?? []).filter((x) => x?.trim()).map((x) => `<p>${svg('etoile')} ${echapper(x)}</p>`).join('')}</section>` : ''}</div>`;
  dlg.querySelectorAll('img[data-souvenir]').forEach((im) => photo(liste.find((x) => x.id === im.dataset.souvenir)).then((u) => { if (u) im.src = u; }));
  // les personnes de ce souvenir : on les retrouve sur leur fiche contact
  const changer = async (id, f) => { const s = liste.find((x) => x.id === id); s.avec = f(s.avec ?? []); s.modifie = Date.now(); await enregistrerObjet(s); dlg.querySelector(`[data-gens="${CSS.escape(id)}"]`).innerHTML = avec(s); };
  dlg.onchange = (e) => { const x = e.target.closest('[data-avec]'); if (!x?.value) return; const v = x.value; changer(x.dataset.avec, (l) => [...new Set([...l, v])]); x.value = ''; };
  dlg.onclick = async (e) => { const r = e.target.closest('[data-sans]'); if (r) return changer(r.dataset.de, (l) => l.filter((x) => x !== r.dataset.sans)); const b = e.target.closest('[data-suppr]'); if (!b) return; dlg.close(); await supprimerAnnulable(liste.find((x) => x.id === b.dataset.suppr), 'Souvenir', svg); apres(); };
  dlg.showModal();
}
