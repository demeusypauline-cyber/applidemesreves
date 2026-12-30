// Garde-robe › Tenues : une tenue = un ensemble de pièces du dressing, avec ses saisons et les listes où je la range (Soirées, Fac…).
// L'écran est le compositeur (trois lignes qui défilent) ; le bouton « Mes tenues » ouvre la liste des tenues enregistrées.
import { TEINTES_SAISON, SAISONS, STATUTS_TENUE, ENVIES, statutTenue, estAccessoire, estCollant, TYPE_DE, COULEURS } from './listes.js';
import { saisonDuJour } from './propositions.js';
import { echapper, puces, preparerFenetre, lireFiltres, garderFiltres, passeFiltres, plat, supprimerAnnulable } from './commun.js';
import { objetsVisibles, tenuesVisibles, enregistrerObjet, nouvelId } from './donnees.js';
import { lireVie, dateCourte, PRESENTE } from './vie.js';
import { creerSemainier } from './semainier.js';
import { journalVisible } from './donnees.js';
import { cachePhotos, silhouette, ranger, htmlChampPieces, champPieces, choisirPieces } from './pieces.js';
import { LIGNES, ligneDe, estVeste, melanger } from './melange.js';

const CLE_FILTRES = 'reves-tenues-filtres';
const GROUPES = [['statut', 'À acheter ou dressing'], ['saisons', 'Saison'], ['listes', 'Liste']];
const listesDe = (tenues) => [...new Set(tenues.flatMap((t) => t.listes ?? []))].sort((a, b) => a.localeCompare(b, 'fr'));

export async function afficherTenues(conteneur, svg) {
  let tenues = await tenuesVisibles();
  let objets = await objetsVisibles();
  let parId = new Map(objets.map((o) => [o.id, o]));
  let filtres = lireFiltres(CLE_FILTRES, {});
  let recherche = '';

  conteneur.innerHTML = `<div class="gr gr-ecran-tenue"><div id="gr-compositeur"></div></div>`;
  const ecran = conteneur.querySelector('.gr');
  const zone = ecran.querySelector('#gr-compositeur');
  const dlgListe = zone;   // « Mes tenues » est une page : elle remplace le compositeur dans la zone
  const dlgFiltres = preparerFenetre('gr-dlg-filtres');
  const semainier = creerSemainier({ svg, photo: (id) => photo(id), ecran });

  const { photo, vider } = cachePhotos();
  const ctx = () => ({ objets, photo, svg });
  // pièces encore présentes dans le dressing
  const piecesDe = (t) => (t.pieces ?? []).map((id) => parId.get(id)).filter(Boolean);

  // ---------- Mes tenues (fenêtre) : recherche, filtres, grille ; toucher une tenue la charge dans le compositeur ----------
  function ouvrirListe() {
    dlgListe.innerHTML = `
      <div class="gr-form gr-page-tenues" id="gr-liste-tenues">
        <div class="gr-entete"><button type="button" class="gr-icone gr-icone-discrete" id="gr-retour-tenues" aria-label="Retour">${svg('maison')}</button><h1 id="gr-titre-tenues">Mes tenues</h1><span></span></div>
        <div class="gr-barre">
          <label class="gr-recherche">${svg('recherche')}<input type="search" id="gr-recherche-tenue" aria-label="Rechercher une tenue" placeholder="Rechercher" enterkeyhint="search" value="${echapper(recherche)}"></label>
          <button type="button" class="gr-bouton-filtres" id="gr-ouvrir-filtres" aria-label="Filtres">${svg('filtre')}<b id="gr-nb-filtres"></b></button>
        </div>
        <div class="gr-actifs" id="gr-actifs"></div>
        <ul class="gr-grille" id="gr-grille"></ul>
      </div>`;
    dlgListe.querySelector('#gr-recherche-tenue').addEventListener('input', (e) => { recherche = e.target.value.trim(); dessinerGrille(); });
    dlgListe.querySelector('#gr-ouvrir-filtres').addEventListener('click', ouvrirFiltres);
    dlgListe.querySelector('.gr-form').addEventListener('click', (e) => {
      const carte = e.target.closest('.gr-carte');
      if (e.target.closest('#gr-retour-tenues')) return composer();
      if (carte) return composer(tenues.find((t) => t.id === carte.dataset.id));
      if (e.target.closest('[data-tout]')) { filtres = {}; garderFiltres(CLE_FILTRES, filtres); return dessinerGrille(); }
      const actif = e.target.closest('.gr-actif');
      if (actif) {
        const { cle, valeur } = actif.dataset;
        filtres[cle] = (filtres[cle] ?? []).filter((v) => v !== valeur);
        if (!filtres[cle].length) delete filtres[cle];
        garderFiltres(CLE_FILTRES, filtres); dessinerGrille();
      }
    });
    dessinerGrille();
  }

  async function dessinerGrille() {
    const grille = dlgListe.querySelector('#gr-grille');
    if (!grille?.isConnected) return;
    const liste = tenues.filter((t) => passeFiltres({ ...t, statut: statutTenue(piecesDe(t)) }, filtres) && (!recherche || plat(t.intitule).includes(plat(recherche))))
      .sort((a, b) => (b.cree ?? 0) - (a.cree ?? 0));
    if (!tenues.length) {
      grille.innerHTML = `<li class="gr-vide"><p>Aucune tenue pour l’instant.</p></li>`;
    } else if (!liste.length) {
      grille.innerHTML = `<li class="gr-vide"><p>Aucune tenue avec ces filtres.</p><button type="button" class="gr-pilule gr-pilule-claire" data-tout>Tout afficher</button></li>`;
    } else {
      const vie = await lireVie();
      const cartes = await Promise.all(liste.map(async (t) => {
        const pieces = piecesDe(t);
        // incomplète : une pièce supprimée, ou plus au dressing (vendue, à vendre…) ; la tenue garde sa trace
        const parties = (t.pieces ?? []).length - pieces.filter((p) => PRESENTE.includes(p.statut) || ENVIES.includes(p.statut)).length;
        const statut = statutTenue(pieces);
        const v = vie.tenues.get(t.id);
        return `<li><button type="button" class="gr-carte" data-id="${t.id}">
          ${await silhouette(ctx(), pieces)}
          <span class="gr-infos"><b>${echapper(t.intitule)}</b><span>${[`${pieces.length} pièce${pieces.length > 1 ? 's' : ''}`, v ? `${v.n}× · ${dateCourte(v.derniere)}` : ''].filter(Boolean).join(' · ')}</span>
          ${parties ? `<span class="gr-incomplete" aria-label="${parties} pièce${parties > 1 ? 's' : ''} plus au dressing">${svg('rupture')}${parties}</span>` : ''}
          <span class="gr-pastilles"><span class="gr-etiquette" data-statut="${STATUTS_TENUE.indexOf(statut) + 1}">${statut}</span>${(t.saisons ?? []).map((sa) => `<span class="gr-etiquette" data-teinte style="--teinte:${TEINTES_SAISON[sa] ?? 'var(--p-blush)'}">${echapper(sa)}</span>`).join('')}</span></span>
        </button></li>`;
      }));
      // une rangée qui défile par liste (une tenue peut être dans plusieurs), puis « Sans liste »
      const noms = [...listesDe(liste), ''];
      grille.innerHTML = noms.map((nom) => {
        const idx = liste.map((t, i) => [t, i]).filter(([t]) => (nom ? (t.listes ?? []).includes(nom) : !(t.listes ?? []).length));
        return idx.length ? `<li class="gr-rangee"><div class="gr-titre-groupe"><h2>${echapper(nom || 'Sans liste')}</h2><span>${idx.length}</span></div><ul class="gr-defile">${idx.map(([, i]) => cartes[i]).join('')}</ul></li>` : '';
      }).join('');
    }
    const actifs = Object.entries(filtres).flatMap(([cle, vals]) => (vals ?? []).map((v) => [cle, v]));
    dlgListe.querySelector('#gr-nb-filtres').textContent = actifs.length || '';
    dlgListe.querySelector('#gr-actifs').innerHTML = actifs.map(([cle, v]) =>
      `<button type="button" class="gr-actif" data-cle="${cle}" data-valeur="${echapper(v)}"${cle === 'saisons' && TEINTES_SAISON[v] ? ` data-teinte style="--teinte:${TEINTES_SAISON[v]}"` : ''} aria-label="Retirer le filtre ${echapper(v)}">${echapper(v)}<span aria-hidden="true">×</span></button>`).join('');
  }

  // ---------- compositeur, directement sur l'écran : trois lignes qui défilent (haut, bas, chaussures), puis les accessoires ----------
  // tenue : tenue enregistrée à modifier (sinon nouvelle) ; depart : ids de pièces (ex. choisies dans le Dressing)
  function composer(tenue = null, depart = null) {
    const t = tenue ?? { id: nouvelId(), nature: 'tenue', pieces: depart ?? [], saisons: [], listes: [] };
    const nouvelle = !tenue;
    const { principaux, accessoires } = ranger((t.pieces ?? []).map((id) => parId.get(id)).filter(Boolean));
    { const i = accessoires.findIndex(estVeste); if (i >= 0) [principaux.veste] = accessoires.splice(i, 1); }
    zone.innerHTML = `
      <div id="gr-semainier-tenues"></div>
      <form class="gr-form gr-compositeur">
        <div class="gr-entete"><h1 id="gr-titre-tenue">${nouvelle ? 'Nouvelle tenue' : echapper(t.intitule || 'Tenue')}</h1><span></span>
          ${nouvelle ? '' : `<button type="button" class="gr-icone gr-icone-discrete" id="gr-planifier" aria-label="Planifier">${svg('planning')}</button>
          <button type="button" class="gr-icone gr-icone-discrete" id="gr-supprimer" aria-label="Supprimer">${svg('corbeille')}</button>
          <button type="button" class="gr-rond" id="gr-nouvelle" aria-label="Nouvelle tenue">${svg('plus')}</button>`}
          <button type="button" class="gr-bouton-filtres" id="gr-mes-tenues" aria-label="Mes tenues" title="Mes tenues">${svg('armoire')}<b>${tenues.length || ''}</b></button></div>
        <div class="gr-atelier">
          <div class="gr-compo">${LIGNES.map(([r, nom]) => `<section class="gr-compo-rangee" data-role="${r}" aria-label="${nom}"><div class="gr-compo-tete"><h2>${nom}</h2><button type="button" class="gr-cadenas" data-cadenas aria-pressed="false" aria-label="Garder : ${nom.toLowerCase()}">${svg('cadenasOuvert')}${svg('cadenas')}</button></div>
            <div class="gr-compo-ligne"><ul class="gr-carrousel"></ul><button type="button" class="gr-pas" data-pas="-1" aria-label="${nom} : pièce d’avant">${svg('gauche')}</button><button type="button" class="gr-pas" data-pas="1" aria-label="${nom} : pièce d’après">${svg('droite')}</button></div></section>`).join('')}</div>
          <section class="gr-plan" aria-label="Aperçu"><button type="button" class="gr-plan-details" aria-pressed="false" aria-label="Détails">${svg('details')}</button><div class="gr-plan-corps"></div>
            <div class="gr-plan-pied"><span class="gr-plan-couleurs"></span><button type="submit" class="gr-plan-garder" aria-label="Garder cette tenue">${svg('envie')}</button><button type="button" class="gr-rond" id="gr-melanger" aria-label="Mélanger">${svg('melanger')}</button></div></section>
        </div>
        ${htmlChampPieces(svg, 'Accessoires')}
        <label class="gr-champ">Nom<input name="intitule" autocomplete="off" value="${echapper(t.intitule)}" placeholder="Tenue ${tenues.length + (nouvelle ? 1 : 0)}"></label>
        <fieldset class="gr-groupe"><legend>Saisons</legend>${puces('saisons', SAISONS, t.saisons)}</fieldset>
        <fieldset class="gr-groupe"><legend>Listes</legend>${listesDe(tenues).length || (t.listes ?? []).length ? puces('listes', [...new Set([...listesDe(tenues), ...(t.listes ?? [])])], t.listes ?? []) : ''}
          <label class="gr-champ"><span class="sr">Nouvelle liste</span><input name="nouvelleListe" autocomplete="off" placeholder="Nouvelle liste (ex. Soirées, Fac)"></label></fieldset>
        <div class="gr-actions"><span></span><button type="submit" class="gr-rond" aria-label="Valider">${svg('coche')}</button></div>
      </form>`;
    const form = zone.querySelector('form');
    montrerSemainier();
    // une ligne par habit principal : pièces au Dressing (plus celle déjà choisie) ; Bas et Chaussures commencent par « Aucun »
    const choisis = {}; let champ = null;
    const poser = {};
    for (const [r] of LIGNES) {
      const ul = form.querySelector(`[data-role="${r}"] .gr-carrousel`);
      const possibles = objets.filter((o) => ligneDe(o) === r && (o.statut === 'Dressing' || ENVIES.includes(o.statut) || o.id === principaux[r]?.id))
        .sort((a, b) => (a.categorie ?? '').localeCompare(b.categorie ?? '', 'fr') || (a.intitule ?? '').localeCompare(b.intitule ?? '', 'fr'));
      const cases = [...(r === 'haut' ? [] : [null]), ...possibles];
      Promise.all(cases.map(async (o) => {
        if (!o) return `<li data-id=""><span class="gr-case"><span class="gr-photo gr-aucun">${r === 'veste' ? 'Aucune' : 'Aucun'}</span><b></b></span></li>`;
        const u = await photo(o.id);
        return `<li data-id="${o.id}"><span class="gr-case"><span class="gr-photo">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('garderobe')}</span><b>${echapper(o.intitule)}</b>${ENVIES.includes(o.statut) ? `<i class="gr-a-acheter" aria-label="À acheter">${svg('envie')}</i>` : ''}</span></li>`;
      })).then((html) => {
        ul.innerHTML = html.join('') || '<li class="gr-compo-vide">Rien au dressing</li>';
        // placer la ligne sur la pièce choisie (sinon : la première pièce ; une robe en haut laisse le bas sur « Aucun »)
        const robe = TYPE_DE[principaux.haut?.categorie] === 'robe';
        const id = principaux[r]?.id ?? (r === 'veste' || (r === 'bas' && robe) ? '' : (cases.find(Boolean)?.id ?? ''));
        const li = ul.querySelector(`li[data-id="${id}"]`) ?? ul.firstElementChild;
        if (li) { ul.scrollLeft = li.offsetLeft - (ul.clientWidth - li.offsetWidth) / 2; marquer(ul); }
      });
      let attente = null;
      ul.addEventListener('scroll', () => { clearTimeout(attente); attente = setTimeout(() => marquer(ul), 60); }, { passive: true });
      ul.addEventListener('click', (e) => { const li = e.target.closest('li[data-id]'); if (!li) return;
        if (li.getAttribute('aria-current') !== 'true') return aller(ul, li);
        choisirPieces(ctx(), li.dataset.id ? [li.dataset.id] : [], ([id]) => poser[r](id), (o) => possibles.includes(o), true); });   // toucher la pièce du milieu : toutes celles de la ligne, en grille
      choisis[r] = () => ul.querySelector('li[aria-current="true"]')?.dataset.id || '';
      poser[r] = (id) => { const li = ul.querySelector(`li[data-id="${id}"]`); if (li) aller(ul, li); };
      const rangee = ul.closest('.gr-compo-rangee');
      rangee.addEventListener('click', (e) => {
        const c = e.target.closest('[data-cadenas]'), b = e.target.closest('[data-pas]');
        if (c) return c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true');
        if (!b) return; const l = [...ul.querySelectorAll('li[data-id]')]; if (l.length < 2) return;
        aller(ul, l[(l.findIndex((x) => x.getAttribute('aria-current') === 'true') + +b.dataset.pas + l.length) % l.length]);
      });
    }
    // amener une pièce au milieu : en douceur si elle est tout près, d'un coup sinon
    function aller(ul, li) {
      const x = li.offsetLeft - (ul.clientWidth - li.offsetWidth) / 2, loin = Math.abs(x - ul.scrollLeft) > li.offsetWidth * 4;
      ul.scrollTo({ left: x, behavior: loin || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      ul.querySelectorAll('li[aria-current]').forEach((l) => l.removeAttribute('aria-current')); li.setAttribute('aria-current', 'true'); apercu();
    }
    // la carte au centre de la ligne est la pièce choisie
    function marquer(ul) {
      const milieu = ul.scrollLeft + ul.clientWidth / 2;
      let proche = null, ecart = Infinity;
      for (const li of ul.querySelectorAll('li[data-id]')) { const d = Math.abs(li.offsetLeft + li.offsetWidth / 2 - milieu); if (d < ecart) { ecart = d; proche = li; } }
      ul.querySelectorAll('li[aria-current]').forEach((li) => li.removeAttribute('aria-current'));
      proche?.setAttribute('aria-current', 'true'); apercu();
    }
    // l'aperçu : la tenue posée à plat, ses couleurs, ou le détail des pièces
    const plan = form.querySelector('.gr-plan'); let tour = 0, vie = null;
    async function apercu() {
      const n = ++tour; await null; if (n !== tour || !form.isConnected) return;
      const o = Object.fromEntries(LIGNES.map(([r]) => [r, parId.get(choisis[r]?.())])), acc = (champ?.ids() ?? []).map((id) => parId.get(id)).filter(Boolean), pieces = [...LIGNES.map(([r]) => o[r]), ...acc].filter(Boolean);
      const details = plan.querySelector('.gr-plan-details').getAttribute('aria-pressed') === 'true'; vie ??= await lireVie();
      const image = async (p, cls) => { if (!p) return ''; const u = await photo(p.id); return `<span class="gr-plan-${cls}">${u ? `<img src="${u}" alt="${echapper(p.intitule)}">` : svg('garderobe')}</span>`; };
      const rang = async (cls, l) => { const h = (await Promise.all(l.map(([p, c]) => image(p, c)))).join(''); return h ? `<div class="gr-plan-${cls}">${h}</div>` : ''; };
      const html = details ? `<ul class="gr-plan-liste">${pieces.map((p) => { const v = vie.pieces.get(p.id); return `<li><b>${echapper(p.intitule)}</b><span>${[p.marque, v ? `${v.n}× · ${dateCourte(v.derniere)}` : 'Jamais portée'].filter(Boolean).map(echapper).join(' · ')}</span></li>`; }).join('')}</ul>`
        : `<div class="gr-plan-pose">${await rang(o.bas ? 'r1' : 'r1 gr-plan-robe', [[o.haut, 'haut'], [o.veste, 'veste']])}${await rang('r2', [[o.bas, 'bas']])}${await rang('r3', [[o.chaussures, 'chaussures'], ...acc.slice(0, 2).map((p) => [p, 'acc'])])}</div>`;
      if (n !== tour) return;
      plan.querySelector('.gr-plan-corps').innerHTML = html;
      plan.querySelector('.gr-plan-couleurs').innerHTML = [...new Set(pieces.flatMap((p) => (p.couleurs ?? []).slice(0, 2)))].filter((c) => COULEURS[c]).slice(0, 5).map((c) => `<i class="gr-pastille" title="${echapper(c)}" style="--c:${COULEURS[c]}"></i>`).join('');
    }
    plan.querySelector('.gr-plan-details').addEventListener('click', (e) => { const b = e.currentTarget; b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); apercu(); });
    form.addEventListener('gr-pieces-changees', apercu);
    plan.querySelector('#gr-melanger').addEventListener('click', async () => {
      vie ??= await lireVie(); const avant = Object.fromEntries(LIGNES.map(([r]) => [r, choisis[r]()]));
      const fixes = Object.fromEntries(LIGNES.filter(([r]) => form.querySelector(`[data-role="${r}"] [data-cadenas]`).getAttribute('aria-pressed') === 'true').map(([r]) => [r, avant[r]]));
      const t2 = melanger({ objets, vie, saison: saisonDuJour(), fixes, avant }); for (const [r] of LIGNES) if (!(r in fixes)) poser[r](t2[r]);
    });

    champ = champPieces(ctx(), form, parId, accessoires.map((p) => p.id), estAccessoire);
    // collants : avec une jupe ou une robe, en automne et en hiver (ou si l'Hiver est coché), on les propose d'un toucher
    const suggererCollants = () => {
      const zoneC = form.querySelector('#gr-collants');
      const bas = parId.get(choisis.bas?.()), haut = parId.get(choisis.haut?.());
      const jupe = ['Jupe', 'Jupe-short'].includes(bas?.categorie) || TYPE_DE[haut?.categorie] === 'robe';
      const froid = ['Hiver', 'Automne'].includes(saisonDuJour()) || form.querySelector('input[name="saisons"][value="Hiver"]')?.checked;
      const deja = new Set(champ.ids());
      const liste = jupe && froid ? objets.filter((o) => estCollant(o) && (o.statut === 'Dressing' || ENVIES.includes(o.statut)) && !deja.has(o.id)) : [];
      zoneC.hidden = !liste.length;
      zoneC.innerHTML = liste.map((o) => `<button type="button" class="gr-puce" data-collant="${o.id}">${svg('plus')}${echapper(o.intitule)}</button>`).join('');
    };
    {
      form.addEventListener('click', (e) => { const b = e.target.closest('[data-collant]'); if (b) champ.changer([...champ.ids(), b.dataset.collant]); });
      form.addEventListener('gr-pieces-changees', suggererCollants);
      form.addEventListener('change', suggererCollants);
      form.querySelector('.gr-compo').addEventListener('scroll', () => setTimeout(suggererCollants, 120), { capture: true, passive: true });
      suggererCollants();
    }
    form.querySelector('#gr-planifier')?.addEventListener('click', async () => {
      const demain = new Date(Date.now() + 864e5); demain.setMinutes(demain.getMinutes() - demain.getTimezoneOffset());
      (await import('./tenue-du-jour.js')).ouvrirTenueDuJour(svg, { date: demain.toISOString().slice(0, 10), tenue: t.id });
    });
    form.querySelector('#gr-mes-tenues').addEventListener('click', ouvrirListe);
    form.querySelector('#gr-nouvelle')?.addEventListener('click', () => composer());
    form.querySelector('#gr-supprimer')?.addEventListener('click', async () => {
      await supprimerAnnulable(t, t.intitule || 'Tenue', svg); tenues = tenues.filter((x) => x.id !== t.id);
      composer();
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = new FormData(e.target);
      const principauxChoisis = LIGNES.map(([r]) => choisis[r]()).filter(Boolean);
      const pieces = [...new Set([...principauxChoisis, ...champ.ids()])];
      const fiche = {
        ...t, intitule: d.get('intitule').trim() || e.target.intitule.placeholder, pieces,
        saisons: d.getAll('saisons'), listes: [...new Set([...d.getAll('listes'), ...String(d.get('nouvelleListe') ?? '').split(',').map((x) => x.trim()).filter(Boolean)])], cree: t.cree ?? Date.now(), modifie: Date.now(),
      };
      delete fiche.statut;   // plus de statut choisi : « À acheter » ou « Dressing » se déduit des pièces
      await enregistrerObjet(fiche);
      tenues = [...tenues.filter((x) => x.id !== t.id), fiche];
      composer();   // enregistrée : le compositeur repart sur une nouvelle tenue, le compteur de « Mes tenues » augmente
      const bouton = zone.querySelector('#gr-mes-tenues'); bouton.classList.add('gr-pulse'); setTimeout(() => bouton.classList.remove('gr-pulse'), 600);
    });
  }

  // Tenues du jour : le semainier de la semaine, sous le compositeur (il se remet à jour dès que le journal change)
  async function montrerSemainier() {
    const cible = zone.querySelector('#gr-semainier-tenues'); if (!cible) return;
    const html = await semainier(await journalVisible(), parId);
    if (cible.isConnected) cible.innerHTML = html;
  }
  window.addEventListener('gr-modifie', function suivre() { if (!ecran.isConnected) return window.removeEventListener('gr-modifie', suivre); clearTimeout(montrerSemainier.t); montrerSemainier.t = setTimeout(montrerSemainier, 200); });

  // ---------- filtres ----------
  function ouvrirFiltres() {
    const valeurs = { statut: STATUTS_TENUE, saisons: SAISONS, listes: listesDe(tenues) };
    dlgFiltres.setAttribute('aria-labelledby', 'gr-titre-filtres');
    dlgFiltres.innerHTML = `
      <form method="dialog" class="gr-form">
        <div class="gr-entete"><h1 id="gr-titre-filtres">Filtres</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
        ${GROUPES.map(([cle, titre]) => `<fieldset class="gr-groupe"><legend>${titre}</legend>${puces(cle, valeurs[cle], filtres[cle] ?? [])}</fieldset>`).join('')}
        <div class="gr-actions">
          <button type="button" class="gr-lien" id="gr-effacer">Tout effacer</button>
          <span></span>
          <button type="submit" class="gr-pilule">Afficher</button>
        </div>
      </form>`;
    dlgFiltres.querySelector('#gr-effacer').addEventListener('click', () => dlgFiltres.querySelectorAll('input').forEach((i) => { i.checked = false; }));
    dlgFiltres.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const d = new FormData(e.target);
      filtres = Object.fromEntries(GROUPES.map(([cle]) => [cle, d.getAll(cle)]).filter(([, v]) => v.length));
      garderFiltres(CLE_FILTRES, filtres); dlgFiltres.close(); dessinerGrille();
    });
    dlgFiltres.showModal();
  }

  const rafraichir = async () => {
    if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', rafraichir);
    tenues = await tenuesVisibles(); objets = await objetsVisibles(); parId = new Map(objets.map((o) => [o.id, o]));
    vider(); dessinerGrille();
    const b = zone.querySelector('#gr-mes-tenues b'); if (b) b.textContent = tenues.length || '';
  };
  window.addEventListener('gr-synchronise', rafraichir);
  // pièces choisies dans le Dressing (« Créer une tenue ») : le compositeur démarre déjà rempli
  let brouillon = null;
  try { brouillon = JSON.parse(sessionStorage.getItem('reves-tenue-brouillon')); sessionStorage.removeItem('reves-tenue-brouillon'); } catch { /* ignoré */ }
  composer(null, Array.isArray(brouillon) && brouillon.length ? brouillon : null);
}
