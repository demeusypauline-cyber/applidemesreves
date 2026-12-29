// Voyages › Valise : la valise-type (modifiable) et la valise de chaque voyage (copie de la valise-type, modifiable pour ce voyage seulement).
// Les quantités s'ajustent à la durée et à ce qu'il y a sur place ; chaque objet se coche à chaque contrôle (départ, retour, un autre hôtel…).
import { echapper, voyages, valiseType, enregistrer, enregistrerObjet, tousLesObjets, nouvelId, quantite, nbJours, choixVoyage, voyageActifId, garderVoyageActif, vide, CATEGORIES, SUR_PLACE } from './commun.js';
import { preparerFenetre, annulable, suivreSynchro } from '../garde-robe/commun.js';
import { meteoDuVoyage, htmlMeteo, coordonnees } from './meteo.js';
import { suggerer } from './suggestions.js';
import { capsulesVisibles } from '../garde-robe/capsules.js';

// Poids estimé de la valise en kilos : poids noté de chaque objet (grammes) × quantité ; null si rien n'est pesé
export function poidsValise(items, quant) { const l = items.filter((i) => i.poids > 0); return l.length ? Math.round(l.reduce((t, i) => t + i.poids * (quant(i) ?? 0), 0) / 100) / 10 : null; }

// la météo ne se redemande pas à chaque case cochée : gardée une demi-heure par voyage
const cacheMeteo = new Map();
// et gardée sur l'appareil : sans réseau en voyage, la dernière météo connue s'affiche quand même
const CLE_METEO = 'reves-meteo-voyage';
const gardee = (cle) => { try { const g = JSON.parse(localStorage.getItem(CLE_METEO)); return g?.cle === cle ? g.liste : null; } catch { return null; } };
function chargerMeteo(v, conteneur, svg) {
  if (!v.destination || !nbJours(v)) return;
  const cle = [v.id, v.destination, v.debut, v.fin].join('|');
  if (!cacheMeteo.has(cle) || Date.now() - cacheMeteo.get(cle).t > 18e5) cacheMeteo.set(cle, { t: Date.now(), p: meteoDuVoyage(v) });
  cacheMeteo.get(cle).p.then((liste) => { if (liste?.length) try { localStorage.setItem(CLE_METEO, JSON.stringify({ cle, liste })); } catch { /* non gardée */ } return liste; }, (e) => { const g = gardee(cle); if (!g) throw e; cacheMeteo.delete(cle); return g; }).then((liste) => {
    const zone = conteneur.querySelector('#vg-meteo');
    if (zone) zone.innerHTML = liste?.length ? `<h2 class="vg-titre">${svg('soleil')}Météo</h2><ul class="vg-meteo-liste">${htmlMeteo(liste, svg)}</ul>` : '';
  }).catch(() => cacheMeteo.delete(cle));   // pas de réseau : rien d'affiché, on réessaiera
}

// options : { voyageId } = la valise de ce voyage (page d'un voyage) ; { type: true } = la valise-type seule (onglet Valise-type)
export async function afficherValise(conteneur, svg, { voyageId = null, type: seulementType = false } = {}) {
  const verrou = seulementType || !!voyageId;
  let choix = seulementType ? 'type' : voyageId ?? voyageActifId();   // id d'un voyage ou « type »
  let controle = 'depart';
  async function dessiner() {
    const liste = await voyages(), type = await valiseType();
    if (!verrou && choix !== 'type' && !liste.some((v) => v.id === choix)) choix = liste[0]?.id ?? 'type';
    const v = choix === 'type' ? null : liste.find((x) => x.id === choix);
    if (v && !v.controles.some((c) => c.id === controle)) controle = v.controles[0].id;
    const items = v ? v.valise : type.items;
    const quant = (i) => (v ? quantite(i, v) : null);
    const visibles = items.filter((i) => !v || quant(i) !== null);
    const faits = v ? visibles.filter((i) => i.coches?.[controle]).length : 0;
    const parCat = CATEGORIES.map((c) => [c, visibles.filter((i) => (i.categorie ?? 'Autre') === c)]).filter(([, l]) => l.length);
    conteneur.innerHTML = `<div class="panneau vg">
      ${verrou ? '' : `<div class="gr-puces vg-choix" role="radiogroup" aria-label="Valise">
        <label class="gr-puce"><input type="radio" name="vg-valise" value="type" ${!v ? 'checked' : ''}>Valise-type</label>
        ${liste.map((x) => `<label class="gr-puce"><input type="radio" name="vg-valise" value="${x.id}" ${v?.id === x.id ? 'checked' : ''}>${echapper(x.destination || 'Sans nom')}</label>`).join('')}</div>`}
      ${v ? `${nbJours(v) && !v.surPlace?.lavelinge ? '' : `<p class="vg-info">${[!nbJours(v) && 'Dates pas encore fixées', v.surPlace?.lavelinge && 'Lave-linge sur place'].filter(Boolean).join(' · ')}</p>`}
        <section class="vg-meteo" id="vg-meteo" aria-label="Météo"></section>
        <div class="gr-puces vg-controles" role="radiogroup" aria-label="Contrôle">${v.controles.map((c) => `<label class="gr-puce"><input type="radio" name="vg-controle" value="${c.id}" ${c.id === controle ? 'checked' : ''}>${echapper(c.nom)}</label>`).join('')}</div>
        <form class="vg-ajout-controle" id="vg-ctrl"><label class="sr" for="vg-ctrl-nom">Nouveau contrôle</label><input id="vg-ctrl-nom" name="nom" placeholder="Hôtel 2…" autocomplete="off"><button type="submit" class="gr-rond" aria-label="Ajouter un contrôle">${svg('plus')}</button></form>
        <p class="vg-progres" id="vg-progres"${visibles.length ? "" : " hidden"}><b>${faits} / ${visibles.length}</b> cochés pour « ${echapper(v.controles.find((c) => c.id === controle).nom)} »${poidsValise(visibles, quant) !== null ? `<span class="vg-poids" title="Poids estimé">${svg('poids')}${poidsValise(visibles, quant).toLocaleString('fr-FR')} kg</span>` : ''}</p>`
        : ''}
      ${parCat.map(([c, l]) => `<h2 class="vg-titre">${c}</h2><ul class="vg-items">${l.map((i) => `<li class="vg-item"><label>${v ? `<input type="checkbox" data-coche="${i.id}" ${i.coches?.[controle] ? 'checked' : ''}>` : ''}<span class="vg-nom">${echapper(i.nom)}</span>${v ? `<b class="vg-qte">× ${quant(i)}</b>` : `<small>${i.mode === 'jour' ? `${i.n} par jour${i.plus ? ` + ${i.plus}` : ''}` : `× ${i.n}`}${i.sans ? ' · sauf si fourni' : ''}</small>`}</label><button type="button" class="gr-icone gr-icone-discrete" data-modifier="${i.id}" aria-label="Modifier ${echapper(i.nom)}">${svg('crayon')}</button></li>`).join('')}</ul>`).join('')}
      <div class="gr-actions"><button type="button" class="gr-pilule gr-pilule-claire" id="vg-ajouter-objet">${svg('plus')}<span>Objet</span></button>${v ? `<button type="button" class="gr-pilule gr-pilule-claire" id="vg-depuis">${svg('garderobe')}<span>Dressing et trousse</span></button><button type="button" class="gr-pilule gr-pilule-claire" id="vg-suggestions">${svg('soleil')}<span>Selon le voyage</span></button>` : '<span></span>'}</div></div>`;
    if (v) chargerMeteo(v, conteneur, svg);
  }
  const courant = async () => {
    const liste = await voyages(), type = await valiseType(), v = choix === 'type' ? null : liste.find((x) => x.id === choix);
    return { v, type, sauver: (items) => (v ? enregistrer({ ...v, valise: items }) : enregistrerObjet({ ...type, items, modifie: Date.now() })), items: v ? v.valise : type.items };
  };
  conteneur.addEventListener('change', async (ev) => {
    const t = ev.target;
    if (t.name === 'vg-valise') { choix = t.value; if (choix !== 'type') garderVoyageActif(choix); return dessiner(); }
    if (t.name === 'vg-controle') { controle = t.value; return dessiner(); }
    if (t.dataset.coche) {
      const { v, sauver, items } = await courant();
      await sauver(items.map((i) => (i.id === t.dataset.coche ? { ...i, coches: { ...(i.coches ?? {}), [controle]: t.checked } } : i)));
      return dessiner();
    }
  });
  conteneur.addEventListener('submit', async (ev) => {
    if (ev.target.id !== 'vg-ctrl') return;
    ev.preventDefault();
    const nom = ev.target.nom.value.trim(); if (!nom) return;
    const { v } = await courant(); if (!v) return;
    const c = { id: nouvelId(), nom };
    await enregistrer({ ...v, controles: [...v.controles, c] }); controle = c.id; dessiner();
  });
  conteneur.addEventListener('click', async (ev) => {
    if (ev.target.closest('#vg-ajouter-objet')) return editer(null);
    if (ev.target.closest('#vg-depuis')) return depuis();
    if (ev.target.closest('#vg-suggestions')) return propositions();
    const m = ev.target.closest('[data-modifier]'); if (m) editer(m.dataset.modifier);
  });
  async function editer(id) {
    const { v, sauver, items } = await courant();
    const o = id ? items.find((i) => i.id === id) : { id: nouvelId(), nom: '', categorie: 'Vêtements', mode: 'fixe', n: 1, plus: 0, coches: {} };
    if (!o) return dessiner();   // retiré ailleurs entre-temps : la liste se remet à jour
    const dlg = preparerFenetre('vg-dlg-objet');
    dlg.setAttribute('aria-labelledby', 'vg-titre-objet');
    const puces = (nom, valeurs, courante) => `<div class="gr-puces">${valeurs.map(([val, lib]) => `<label class="gr-puce"><input type="radio" name="${nom}" value="${val}" ${val === courante ? 'checked' : ''}>${lib}</label>`).join('')}</div>`;
    dlg.innerHTML = `<form method="dialog" class="gr-form">
      <div class="gr-entete"><h1 id="vg-titre-objet">${id ? echapper(o.nom) : 'Nouvel objet'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <label class="gr-champ">Nom<input name="nom" required autocomplete="off" value="${echapper(o.nom)}"></label>
      <fieldset class="gr-groupe"><legend>Rayon</legend>${puces('categorie', CATEGORIES.map((c) => [c, c]), o.categorie ?? 'Autre')}</fieldset>
      <fieldset class="gr-groupe"><legend>Quantité</legend>${puces('mode', [['fixe', 'Fixe'], ['jour', 'Par jour']], o.mode)}</fieldset>
      <div class="gr-deux"><label class="gr-champ">Nombre<input name="n" inputmode="decimal" value="${o.n ?? 1}"></label><label class="gr-champ">En plus<input name="plus" inputmode="numeric" value="${o.plus ?? 0}"></label></div>
      <label class="gr-champ">Poids d’un seul (g)<input name="poids" inputmode="numeric" autocomplete="off" value="${o.poids ?? ''}"></label>
      <fieldset class="gr-groupe"><legend>Retiré si fourni sur place</legend>${puces('sans', [['', 'Jamais'], ...SUR_PLACE.filter(([k]) => k !== 'lavelinge')], o.sans ?? '')}</fieldset>
      <div class="gr-actions">${id ? `<button type="button" class="gr-icone gr-icone-discrete" id="vg-retirer" aria-label="Retirer">${svg('corbeille')}</button>` : '<span></span>'}<span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
    const f = dlg.querySelector('form');
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const n = { ...o, nom: f.nom.value.trim(), categorie: f.categorie.value, mode: f.mode.value, n: Number(String(f.n.value).replace(',', '.')) || 1, plus: Math.max(0, Math.floor(Number(f.plus.value) || 0)), sans: f.sans.value || null, poids: Math.max(0, Math.round(Number(f.poids.value.replace(/\s/g, '').replace(',', '.')) || 0)) || null };
      await sauver(id ? items.map((i) => (i.id === id ? n : i)) : [...items, n]);
      dlg.close(); dessiner();
    });
    dlg.querySelector('#vg-retirer')?.addEventListener('click', async () => { await sauver(items.filter((i) => i.id !== id)); dlg.close(); await dessiner(); annulable(`${o.nom} retiré`, svg, async () => { const c = await courant(); await c.sauver([...c.items.slice(0, items.indexOf(o)), o, ...c.items.slice(items.indexOf(o))]); dessiner(); }); });
    dlg.showModal();
  }
  // Ajouter des pièces du dressing et des produits de la trousse de voyage (ou mini) à la valise du voyage
  // ce qu'il faut ajouter selon mes activités, la saison et le pays : des cases à cocher, rien d'ajouté sans mon accord
  async function propositions() {
    const { v, sauver, items } = await courant(); if (!v) return;
    let coord = v.coord ?? null;
    try { if (v.destination) coord = (await coordonnees(v)) ?? coord; } catch { /* pas de réseau : sans le pays */ }
    const l = suggerer(v, coord, items);
    const dlg = preparerFenetre('vg-dlg-sugg');
    dlg.setAttribute('aria-labelledby', 'vg-titre-sugg');
    dlg.innerHTML = `<form method="dialog" class="gr-form">
      <div class="gr-entete"><h1 id="vg-titre-sugg">Selon le voyage</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      ${l.length ? `<div class="gr-puces vg-sugg">${l.map((x, i) => `<label class="gr-puce"><input type="checkbox" name="sugg" value="${i}" checked><span>${echapper(x.nom)}${x.n > 1 ? ` × ${x.n}` : ''}</span><small>${x.raisons.map(echapper).join(' · ')}</small></label>`).join('')}</div>`
        : `<p class="vide">${v.activites?.length ? 'Rien à ajouter : tout est déjà dans la valise.' : 'Coche des activités dans le voyage (crayon) pour avoir des propositions.'}</p>`}
      <div class="gr-actions"><span></span><span></span>${l.length ? `<button type="submit" class="gr-rond" aria-label="Ajouter">${svg('coche')}</button>` : ''}</div></form>`;
    dlg.querySelector('form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const pris = new Set([...dlg.querySelectorAll('[name=sugg]:checked')].map((c) => Number(c.value)));
      const neufs = l.filter((_, i) => pris.has(i)).map((x) => ({ id: nouvelId(), nom: x.nom, categorie: x.categorie, mode: 'fixe', n: x.n, raisons: x.raisons, coches: {} }));
      if (neufs.length) await sauver([...items, ...neufs]);
      dlg.close(); dessiner();
    });
    dlg.showModal();
  }
  async function depuis() {
    const { v, sauver, items } = await courant(); if (!v) return;
    const tous = (await tousLesObjets()).filter((o) => !o.supprime);
    const pieces = tous.filter((o) => !o.nature && (o.type ?? 'Vêtement') === 'Vêtement' && ['Dressing', 'À rajuster'].includes(o.statut)).map((o) => ({ cle: o.id, nom: o.intitule, categorie: 'Vêtements' }));
    const produits = tous.filter((o) => o.nature === 'beaute' && (o.lieu === 'Trousse de voyage' || o.mini)).map((o) => ({ cle: o.id, nom: o.nom ?? o.intitule, categorie: 'Toilette' }));
    const deja = new Set(items.map((i) => i.source).filter(Boolean)), capsules = (await capsulesVisibles()).filter((c) => pieces.some((p) => c.pieces.includes(p.cle)));
    const dlg = preparerFenetre('vg-dlg-depuis');
    dlg.setAttribute('aria-labelledby', 'vg-titre-depuis');
    const bloc = (titre, l) => l.length ? `<fieldset class="gr-groupe"><legend>${titre}</legend><div class="gr-puces">${l.map((x) => `<label class="gr-puce"><input type="checkbox" name="pris" value="${x.cle}" ${deja.has(x.cle) ? 'checked disabled' : ''}>${echapper(x.nom ?? '')}</label>`).join('')}</div></fieldset>` : '';
    dlg.innerHTML = `<form method="dialog" class="gr-form">
      <div class="gr-entete"><h1 id="vg-titre-depuis">Dressing et trousse</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      ${capsules.length ? `<fieldset class="gr-groupe"><legend>Mes capsules</legend><div class="gr-puces">${capsules.map((c) => `<button type="button" class="gr-puce" data-capsule="${c.id}" aria-pressed="false"><span>${echapper(c.nom)}</span></button>`).join('')}</div></fieldset>` : ''}
      ${bloc('Mon dressing', pieces)}${bloc('Ma trousse de voyage', produits)}
      ${pieces.length + produits.length ? '' : '<p class="vide">Rien à ajouter pour l’instant.</p>'}
      <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-rond" aria-label="Ajouter">${svg('coche')}</button></div></form>`;
    dlg.querySelectorAll('[data-capsule]').forEach((b) => { b.onclick = () => { const oui = b.getAttribute('aria-pressed') !== 'true', c = capsules.find((x) => x.id === b.dataset.capsule); b.setAttribute('aria-pressed', String(oui)); dlg.querySelectorAll('[name=pris]:not(:disabled)').forEach((x) => { if (c.pieces.includes(x.value)) x.checked = oui; }); }; });
    dlg.querySelector('form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const ids = new Set([...dlg.querySelectorAll('[name=pris]:checked:not(:disabled)')].map((c) => c.value));
      const neufs = [...pieces, ...produits].filter((x) => ids.has(x.cle)).map((x) => ({ id: nouvelId(), nom: x.nom, categorie: x.categorie, mode: 'fixe', n: 1, source: x.cle, coches: {} }));
      if (neufs.length) await sauver([...items, ...neufs]);
      dlg.close(); dessiner();
    });
    dlg.showModal();
  }
  await dessiner(); suivreSynchro(conteneur, dessiner);
}
