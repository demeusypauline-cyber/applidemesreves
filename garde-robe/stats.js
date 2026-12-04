// Garde-robe › Stats, calculées à partir du journal des tenues (bouton « Tenue du jour » du Dressing).
import { echapper } from './commun.js';
import { objetsVisibles, journalVisible, tenuesVisibles } from './donnees.js';
import { aujourdhui, ouvrirTenueDuJour } from './tenue-du-jour.js';
import { cachePhotos } from './pieces.js';


const euros = (n) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: n < 100 ? 2 : 0 });

// Compte les ports de chaque pièce (journal jusqu'à aujourd'hui ; « depuis » limite à une date)
function compterPorts(journal, depuis = '') {
  const n = new Map(); const fin = aujourdhui();
  for (const j of journal) if (j.date <= fin && j.date >= depuis) for (const id of j.pieces ?? []) n.set(id, (n.get(id) ?? 0) + 1);
  return n;
}

// Anneau des couleurs : familles à l'intérieur (Rose, Vert…), leurs nuances à l'extérieur, dans le même ordre.
// Chaque part est une couronne pleine avec un fin contour (le blanc reste visible) et un petit espace entre les parts.
function anneau(familles, nbPieces) {
  const total = familles.reduce((t, f) => t + f.n, 0);
  const C = 60, ecart = familles.length > 1 ? 0.012 : 0;   // espace entre parts (en tours)
  const point = (r, t) => [C + r * Math.sin(t * 2 * Math.PI), C - r * Math.cos(t * 2 * Math.PI)].map((v) => v.toFixed(2)).join(' ');
  const part = (r1, r2, t0, t1, hex, titre, famille) => {
    const a = t0 + ecart / 2, b = Math.max(a + 0.001, t1 - ecart / 2), grand = b - a > 0.5 ? 1 : 0;
    const d = b - a >= 0.999
      ? `M${point(r2, 0)} A${r2} ${r2} 0 1 1 ${point(r2, 0.4999)} A${r2} ${r2} 0 1 1 ${point(r2, 0)} M${point(r1, 0)} A${r1} ${r1} 0 1 0 ${point(r1, 0.4999)} A${r1} ${r1} 0 1 0 ${point(r1, 0)}Z`
      : `M${point(r2, a)} A${r2} ${r2} 0 ${grand} 1 ${point(r2, b)} L${point(r1, b)} A${r1} ${r1} 0 ${grand} 0 ${point(r1, a)}Z`;
    return `<path d="${d}" fill="${hex}" fill-rule="evenodd" data-famille="${echapper(famille)}"><title>${echapper(titre)}</title></path>`;
  };
  let t = 0; const parts = [];
  for (const f of familles) {
    const t0 = t; parts.push(part(26, 40, t0, t0 + f.n / total, f.hex, `${f.nom} : ${f.n}`, f.nom));
    for (const n of f.nuances) { parts.push(part(43, 56, t, t + n.n / total, n.hex, `${n.nom} : ${n.n}`, f.nom)); t += n.n / total; }
  }
  const pc = (n) => `${Math.round((n / total) * 100)} %`;
  return `<div class="gr-anneau">
    <svg viewBox="0 0 120 120" role="img" aria-label="Répartition des couleurs du dressing">${parts.join('')}
      <text x="60" y="59" text-anchor="middle" class="gr-anneau-nombre">${nbPieces}</text><text x="60" y="71" text-anchor="middle" class="gr-anneau-unite">pièces</text></svg>
    <ul class="gr-legende">${familles.map((f) => `<li><button type="button" class="gr-legende-famille" data-famille="${echapper(f.nom)}" aria-pressed="false">
      <i class="gr-pastille" style="--c:${f.hex}"></i><b>${echapper(f.nom)}</b><span>${pc(f.n)}</span></button>
      <span class="gr-legende-nuances">${f.nuances.map((n) => `<span><i class="gr-pastille" style="--c:${n.hex}"></i>${echapper(n.nom)} ${n.n}</span>`).join('')}</span></li>`).join('')}</ul>
  </div>`;
}

// Date lisible : Aujourd'hui, Hier, Demain, sinon « jeu. 3 déc. »
function quand(iso) {
  const j = aujourdhui(), d = new Date(iso + 'T12:00'), ecart = Math.round((d - new Date(j + 'T12:00')) / 864e5);
  if (ecart === 0) return 'Aujourd’hui'; if (ecart === -1) return 'Hier'; if (ecart === 1) return 'Demain';
  return d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
}

// Liste en barres (une seule teinte, longueur = valeur ; valeur écrite à droite)
function barres(lignes, max) {
  return `<ul class="gr-barres">${lignes.map((l) => `<li><span class="gr-barre-nom">${l.pastille ? `<i class="gr-pastille" style="--c:${l.pastille}"></i>` : ''}${echapper(l.nom)}</span>
    <span class="gr-barre-piste"><i style="inline-size:${max ? Math.max(2, (l.valeur / max) * 100) : 0}%${l.teinte ? `;background:${l.teinte}` : ''}"></i></span><b>${echapper(l.texte ?? l.valeur)}</b></li>`).join('')}</ul>`;
}

// Deux barres par ligne (ex. part des pièces possédées / part des ports pour chaque occasion), en %
function barresDoubles(lignes, legende) {
  const max = Math.max(1, ...lignes.flatMap((l) => [l.a, l.b]));
  const piste = (v, cls) => `<span class="gr-barre-piste ${cls}"><i style="inline-size:${v ? Math.max(2, (v / max) * 100) : 0}%"></i></span>`;
  return `<p class="gr-legende-double"><span><i class="gr-pastille gr-c-a"></i>${legende[0]}</span><span><i class="gr-pastille gr-c-b"></i>${legende[1]}</span></p>
    <ul class="gr-barres gr-barres-doubles">${lignes.map((l) => `<li><span class="gr-barre-nom">${echapper(l.nom)}</span>
      <span class="gr-pistes">${piste(l.a, 'gr-c-a')}${piste(l.b, 'gr-c-b')}</span><b>${l.a} %<br>${l.b} %</b></li>`).join('')}</ul>`;
}

export async function afficherStats(conteneur, svg) {
  conteneur.innerHTML = `<div class="gr gr-stats"><div class="gr" id="gr-stats"></div><section class="gr-stat gr-marques" id="gr-marques"></section></div>`;
  const ecran = conteneur.querySelector('#gr-stats');
  // les marques sont une carte de Stats (plus d'onglet Marques)
  import('./marques.js').then((m) => m.afficherMarques(conteneur.querySelector('#gr-marques'), svg));
  const { photo, vider } = cachePhotos();
  // Journal : les tenues du jour notées (et prévues), de la plus récente à la plus ancienne ; un toucher rouvre la fenêtre
  async function journalHtml(journal, parId, tenues) {
    const fin = aujourdhui();
    const prevues = journal.filter((j) => j.date > fin).sort((a, b) => a.date.localeCompare(b.date));
    const passees = journal.filter((j) => j.date <= fin).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14);
    const ligne = async (j) => {
      const pieces = (j.pieces ?? []).map((id) => parId.get(id)).filter(Boolean);
      const ronds = await Promise.all(pieces.slice(0, 5).map(async (p) => { const u = await photo(p.id); return `<span class="gr-rond">${u ? `<img src="${u}" alt="" loading="lazy">` : svg('garderobe')}</span>`; }));
      const nom = tenues.get(j.tenue)?.intitule;
      return `<li><button type="button" class="gr-ligne gr-ligne-jour" data-date="${j.date}">
        <span class="gr-infos"><b>${quand(j.date)}</b><span>${[nom, `${pieces.length} pièce${pieces.length > 1 ? 's' : ''}`].filter(Boolean).map(echapper).join(' · ')}</span></span>
        <span class="gr-ronds">${ronds.join('')}${pieces.length > 5 ? `<span class="gr-rond gr-rond-plus">+${pieces.length - 5}</span>` : ''}</span></button></li>`;
    };
    const aujourdhuiNote = journal.some((j) => j.date === fin);
    return `<section class="gr-stat gr-journal"><div class="gr-marques-tete"><h2>Tenues du jour</h2>
        <button type="button" class="gr-icone gr-icone-discrete" id="gr-noter-jour" aria-label="Tenue du jour">${svg('jour')}</button></div>
      ${prevues.length ? `<h3 class="gr-jour-titre">Prévues</h3><ul class="gr-liste">${(await Promise.all(prevues.map(ligne))).join('')}</ul>` : ''}
      ${!aujourdhuiNote ? `<button type="button" class="gr-pilule gr-pilule-claire" data-date="${fin}">${svg('jour')}<span>Noter la tenue d’aujourd’hui</span></button>` : ''}
      ${passees.length ? `<ul class="gr-liste">${(await Promise.all(passees.map(ligne))).join('')}</ul>` : ''}
    </section>`;
  }
  ecran.addEventListener('click', (e) => {
    const b = e.target.closest('[data-date], #gr-noter-jour'); if (!b) return;
    ouvrirTenueDuJour(svg, b.dataset.date ? { date: b.dataset.date } : {});
  });

  async function dessiner() {
    vider();
    const { COULEURS, FAMILLES, familleDe, SAISONS, OCCASIONS, TEINTES_SAISON } = await import('./listes.js');
    const [objets, journal, listeTenues] = await Promise.all([objetsVisibles(), journalVisible(), tenuesVisibles()]);
    const journalCarte = await journalHtml(journal, new Map(objets.map((o) => [o.id, o])), new Map(listeTenues.map((t) => [t.id, t])));
    const dressing = objets.filter((o) => o.statut === 'Dressing');
    const ports = compterPorts(journal);
    const ilYaUnAn = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
    const portsAn = compterPorts(journal, ilYaUnAn);
    const utilisees = dressing.filter((o) => portsAn.get(o.id)).length;
    const taux = dressing.length ? Math.round((utilisees / dressing.length) * 100) : 0;
    const avecPrix = dressing.filter((o) => o.prix != null);
    const valeur = avecPrix.reduce((t, o) => t + o.prix, 0);
    const portsPayes = avecPrix.reduce((t, o) => t + (ports.get(o.id) ?? 0), 0);
    const parPorts = dressing.map((o) => ({ o, n: ports.get(o.id) ?? 0 }));
    const plus = parPorts.filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 5);
    const moins = [...parPorts].sort((a, b) => a.n - b.n || (a.o.intitule ?? '').localeCompare(b.o.intitule ?? '', 'fr')).slice(0, 5);
    const cout = avecPrix.filter((o) => ports.get(o.id)).map((o) => ({ o, c: o.prix / ports.get(o.id) })).sort((a, b) => b.c - a.c).slice(0, 5);
    const compte = (cle) => { const m = new Map(); for (const o of dressing) for (const v of [].concat(o[cle] ?? [])) if (v) m.set(v, (m.get(v) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
    const cats = compte('categorie'), coul = compte('couleurs');
    // couleurs : familles (avec leurs nuances), de la plus présente à la moins présente
    const familles = Object.entries(FAMILLES).map(([nom, hex]) => {
      const nuances = coul.filter(([c]) => familleDe(c) === nom).map(([c, n]) => ({ nom: c, hex: COULEURS[c] ?? hex, n }));
      return { nom, hex, n: nuances.reduce((t, x) => t + x.n, 0), nuances };
    }).filter((f) => f.n).sort((a, b) => b.n - a.n);
    const maxN = Math.max(1, ...parPorts.map((x) => x.n));
    // repris des statistiques Notion : saisons, occasions (possédé / porté), dressing gardé / sorti, aspect financier
    const saisons = SAISONS.map((s) => ({ nom: s, valeur: dressing.filter((o) => o.saisons?.includes(s)).length, teinte: TEINTES_SAISON[s] })).filter((x) => x.valeur);
    const totalOcc = dressing.reduce((t, o) => t + (o.occasions?.length ?? 0), 0);
    const portsOcc = new Map(); let totalPortsOcc = 0;
    for (const o of dressing) for (const oc of o.occasions ?? []) { const n = ports.get(o.id) ?? 0; portsOcc.set(oc, (portsOcc.get(oc) ?? 0) + n); totalPortsOcc += n; }
    const pct = (n, t) => (t ? Math.round((n / t) * 100) : 0);
    const occasions = OCCASIONS.map((oc) => ({ nom: oc, a: pct(dressing.filter((o) => o.occasions?.includes(oc)).length, totalOcc), b: pct(portsOcc.get(oc) ?? 0, totalPortsOcc) })).filter((x) => x.a || x.b);
    const portesCat = new Map(); for (const o of dressing) if (ports.get(o.id)) portesCat.set(o.categorie, (portesCat.get(o.categorie) ?? 0) + 1);
    const vetements = objets.filter((o) => (o.type ?? 'Vêtement') === 'Vêtement');
    const gardes = vetements.filter((o) => ['Dressing', 'À rajuster'].includes(o.statut)).length;
    const sortis = vetements.filter((o) => ['À vendre', 'Vinted', 'Vendu'].includes(o.statut)).length;
    const somme = (statuts) => objets.filter((o) => statuts.includes(o.statut) && o.prix != null).reduce((t, o) => t + o.prix, 0);
    const valeurs = [{ nom: 'Dressing', valeur: somme(['Dressing', 'À rajuster']) }, { nom: 'À vendre', valeur: somme(['À vendre', 'Vinted']) }, { nom: 'Vendu', valeur: somme(['Vendu']) }]
      .filter((x) => x.valeur).map((x) => ({ ...x, texte: euros(x.valeur) }));
    const cheres = [...avecPrix].sort((a, b) => b.prix - a.prix).slice(0, 5);
    const carte = (titre, contenu) => `<section class="gr-stat"><h2>${titre}</h2>${contenu}</section>`;

    ecran.innerHTML = `${journalCarte}
      <div class="gr-tuiles">
        <section class="gr-tuile gr-tuile-large"><h2>Utilisation sur un an</h2><b>${taux} %</b>
          <span class="gr-jauge" role="meter" aria-valuenow="${taux}" aria-valuemin="0" aria-valuemax="100" aria-label="Utilisation sur un an"><i style="inline-size:${taux}%"></i><s style="inset-inline-start:85%"></s></span>
          <span>${utilisees} sur ${dressing.length} · objectif 85 %</span></section>
        <section class="gr-tuile"><h2>Valeur du dressing</h2><b>${euros(valeur)}</b></section>
        <section class="gr-tuile"><h2>Coût par utilisation</h2><b>${portsPayes ? euros(valeur / portsPayes) : '—'}</b></section>
        <section class="gr-tuile"><h2>Prix moyen</h2><b>${avecPrix.length ? euros(valeur / avecPrix.length) : '—'}</b></section>
        <section class="gr-tuile"><h2>Gardés</h2><b>${pct(gardes, gardes + sortis)} %</b><span>${sortis} sorti${sortis > 1 ? 's' : ''}</span></section>
      </div>
      ${plus.length ? carte('Les plus portées', barres(plus.map((x) => ({ nom: x.o.intitule, valeur: x.n })), maxN)) : ''}
      ${moins.length ? carte('Les moins portées', barres(moins.map((x) => ({ nom: x.o.intitule, valeur: x.n })), maxN)) : ''}
      ${cout.length ? carte('Coût par utilisation le plus haut', barres(cout.map((x) => ({ nom: x.o.intitule, valeur: x.c, texte: euros(x.c) })), cout[0].c)) : ''}
      ${occasions.length ? carte('Par occasion', barresDoubles(occasions, ['Possédé', 'Porté'])) : ''}
      ${cats.length ? carte('Par catégorie', barres(cats.map(([nom, n]) => ({ nom, valeur: n, texte: `${portesCat.get(nom) ?? 0} / ${n}` })), cats[0][1])) : ''}
      ${saisons.length ? carte('Par saison', barres(saisons, Math.max(...saisons.map((x) => x.valeur)))) : ''}
      ${valeurs.length ? carte('Valeur', barres(valeurs, Math.max(...valeurs.map((x) => x.valeur)))) : ''}
      ${cheres.length ? carte('Les plus chères', barres(cheres.map((o) => ({ nom: o.intitule, valeur: o.prix, texte: euros(o.prix) })), cheres[0].prix)) : ''}
      ${familles.length ? carte('Par couleur', anneau(familles, dressing.filter((o) => o.couleurs?.length).length)) : ''}`;
  }
  // toucher une famille de la légende la met en avant dans l'anneau (toucher à nouveau : tout revient)
  ecran.addEventListener('click', (e) => {
    const b = e.target.closest('.gr-legende-famille'); if (!b) return;
    const actif = b.getAttribute('aria-pressed') !== 'true';
    ecran.querySelectorAll('.gr-legende-famille').forEach((x) => x.setAttribute('aria-pressed', String(actif && x === b)));
    ecran.querySelectorAll('.gr-anneau path').forEach((p) => p.classList.toggle('gr-pale', actif && p.dataset.famille !== b.dataset.famille));
  });
  // se redessine après une Tenue du jour ou une synchronisation
  let attente = null;
  const plusTard = () => { if (!ecran.isConnected) return arreter(); clearTimeout(attente); attente = setTimeout(dessiner, 150); };
  const arreter = () => { window.removeEventListener('gr-modifie', plusTard); window.removeEventListener('gr-synchronise', plusTard); };
  window.addEventListener('gr-modifie', plusTard);
  window.addEventListener('gr-synchronise', plusTard);
  await dessiner();
}
