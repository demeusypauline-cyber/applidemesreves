// Sport › Classement : classement individuel Elo pour les matchs en double.
// Les matchs sont conservés dans la même base IndexedDB que les séances.
// Chaque équipe (1 ou 2 joueurs) reçoit une variation calculée à partir de la moyenne Elo de ses joueurs.
// Simple (1 contre 1) : même calcul. Inégal (1 contre 2) : le duo part avec un avantage (10 % de l'Elo moyen des joueurs du match, soit environ 100 points) ; seul, on gagne donc plus en cas de victoire et on perd moins en cas de défaite.
import { echapper, preparerFenetre, informer, suivreSynchro } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet } from '../garde-robe/donnees.js';
import { lisse } from '../sante/statistiques.js';

const INITIAL = 1000;
const K = 24;
const PART_HANDICAP = 0.10;   // avantage d'un duo face à un joueur seul : 10 % de l'Elo moyen des joueurs du match (≈ 100 points vers 1000, soit ≈ 64 % de chances à niveau égal)
const visible = async () => (await tousLesObjets()).filter(o => !o.supprime && o.nature === 'seance' && o.type === 'Match');

function lireScore(m) {
  if (Number.isFinite(m.pointsA) && Number.isFinite(m.pointsB)) return [m.pointsA, m.pointsB];
  const match = String(m.score || '').match(/(\d+)\s*[-–:]\s*(\d+)/);
  return match ? [Number(match[1]), Number(match[2])] : null;
}
export function calculer(matchs) {
  const notes = new Map();
  const stats = new Map();
  const note = nom => { if (!notes.has(nom)) notes.set(nom, INITIAL); if (!stats.has(nom)) stats.set(nom, { joues: 0, gagnes: 0, perdus: 0, marques: 0, encaisses: 0 }); };
  const tries = [...matchs].filter(m => Array.isArray(m.equipeA) && Array.isArray(m.equipeB) && m.equipeA.length >= 1 && m.equipeA.length <= 2 && m.equipeB.length >= 1 && m.equipeB.length <= 2 && lireScore(m))
    .sort((a,b) => a.date.localeCompare(b.date) || (a.heure ?? '').localeCompare(b.heure ?? '') || (a.cree ?? 0) - (b.cree ?? 0));   // même jour : l'heure du match (sans heure : l'ordre de saisie)
  const historique = [];
  const suivi = new Map();   // joueur → Elo après chacun de ses matchs
  const moyennes = new Map();   // identifiant du match → { A, B } : l'Elo moyen de chaque équipe tel qu'il entre dans le calcul (avantage du duo compris)
  const detail = new Map();   // identifiant du match → [{ nom, avant, delta }] pour chaque joueur
  const vus = new Map();   // « Alice » et « alice » sont le même joueur : on garde l'écriture vue en premier
  const nomCanonique = (x) => { const n = String(x).trim(); if (!n) return ''; const k = n.toLocaleLowerCase('fr'); if (!vus.has(k)) vus.set(k, n); return vus.get(k); };
  for (const m of tries) {
    const [a,b] = lireScore(m);
    const A = m.equipeA.map(nomCanonique).filter(Boolean);
    const B = m.equipeB.map(nomCanonique).filter(Boolean);
    if (A.length < 1 || A.length > 2 || B.length < 1 || B.length > 2 || new Set([...A,...B].map(x => x.toLocaleLowerCase('fr'))).size !== A.length + B.length) continue;
    [...A,...B].forEach(note);
    const moy = (E) => E.reduce((t, n) => t + notes.get(n), 0) / E.length;
    const handicap = PART_HANDICAP * [...A, ...B].reduce((t, n) => t + notes.get(n), 0) / (A.length + B.length);
    const moyA = moy(A) + (A.length > B.length ? handicap : 0);
    const moyB = moy(B) + (B.length > A.length ? handicap : 0);
    moyennes.set(m.id, { A: moyA, B: moyB });
    const attenduA = 1 / (1 + Math.pow(10, (moyB - moyA) / 400));
    const resultatA = a === b ? .5 : a > b ? 1 : 0;
    const ecart = Math.abs(a-b);   // écart brut sur 21 : un match court (5 points) pèse moins qu'un match de 21
    const facteur = Math.min(1.25, .75 + .25 * Math.sqrt(ecart / 21));
    const delta = K * facteur * (resultatA - attenduA);
    detail.set(m.id, [...A.map((n) => ({ nom: n, avant: notes.get(n), delta })), ...B.map((n) => ({ nom: n, avant: notes.get(n), delta: -delta }))]);
    for (const p of A) {
      notes.set(p, notes.get(p) + delta);
      const s=stats.get(p); s.joues++; s.marques+=a; s.encaisses+=b; if (resultatA===1) s.gagnes++; else if(resultatA===0) s.perdus++;
    }
    for (const p of B) {
      notes.set(p, notes.get(p) - delta);
      const s=stats.get(p); s.joues++; s.marques+=b; s.encaisses+=a; if (resultatA===0) s.gagnes++; else if(resultatA===1) s.perdus++;
    }
    historique.push({id:m.id, date:m.date, A, B, a, b, delta});
    for (const x of [...A, ...B]) { if (!suivi.has(x)) suivi.set(x, []); suivi.get(x).push({ date: m.date, elo: notes.get(x) }); }
  }
  calculer.suivi = suivi; calculer.detail = detail; calculer.moyennes = moyennes;
  return [...notes].map(([nom, elo]) => ({nom, elo, ...stats.get(nom), diff:stats.get(nom).marques-stats.get(nom).encaisses}))
    .sort((a,b) => b.elo-a.elo || b.diff-a.diff || a.nom.localeCompare(b.nom,'fr'));
}

// Elo de « Moi » après chacun de ses matchs (pour la courbe) : [{ date, elo }]
export function evolutionElo(matchs, nom = 'Moi') {
  calculer(matchs);
  const cle = [...calculer.suivi.keys()].find((k) => k.toLocaleLowerCase('fr') === nom.toLocaleLowerCase('fr'));
  return cle ? calculer.suivi.get(cle) : [];
}
// Avec chaque partenaire : matchs joués ensemble et victoires (seulement les doubles où j'étais, « Moi » dans l'équipe 1 ou 2)
export function partenaires(matchs) {
  const t = new Map(), est = (n) => String(n).trim().toLocaleLowerCase('fr') === 'moi';
  for (const m of matchs) {
    const sc = lireScore(m); if (!sc || sc[0] === sc[1] || !Array.isArray(m.equipeA) || !Array.isArray(m.equipeB)) continue;
    for (const [mienne, a, b] of [[m.equipeA, sc[0], sc[1]], [m.equipeB, sc[1], sc[0]]]) {
      if (!mienne.some(est) || mienne.length !== 2) continue;
      const p = String(mienne.find((n) => !est(n))).trim(), e = t.get(p) ?? { nom: p, joues: 0, gagnes: 0 };
      e.joues++; if (a > b) e.gagnes++; t.set(p, e);
    }
  }
  return [...t.values()].sort((x, y) => y.joues - x.joues || y.gagnes - x.gagnes || x.nom.localeCompare(y.nom, 'fr'));
}
// Contre chaque adversaire : matchs joués contre lui et victoires (tous mes matchs avec un score, « Moi » dans une équipe)
export function adversaires(matchs) {
  const t = new Map(), est = (n) => String(n).trim().toLocaleLowerCase('fr') === 'moi';
  for (const m of matchs) {
    const sc = lireScore(m); if (!sc || sc[0] === sc[1] || !Array.isArray(m.equipeA) || !Array.isArray(m.equipeB)) continue;
    for (const [mienne, autre, a, b] of [[m.equipeA, m.equipeB, sc[0], sc[1]], [m.equipeB, m.equipeA, sc[1], sc[0]]]) {
      if (!mienne.some(est)) continue;
      for (const n of autre) { const p = String(n).trim(), e = t.get(p) ?? { nom: p, joues: 0, gagnes: 0 }; e.joues++; if (a > b) e.gagnes++; t.set(p, e); }
    }
  }
  return [...t.values()].sort((x, y) => y.joues - x.joues || y.gagnes - x.gagnes || x.nom.localeCompare(y.nom, 'fr'));
}
// Barres : la plus longue (le plus de matchs) = 100 % de la piste
const barres = (l, classe) => { const max = Math.max(1, ...l.map((x) => x.joues)); return `<ul class="sa-barres sp-barres ${classe}">${l.map((x) => `<li><span>${echapper(x.nom)}</span><span class="sa-piste sp-partage" role="img" aria-label="${x.gagnes} gagné${x.gagnes > 1 ? 's' : ''}, ${x.joues - x.gagnes} perdu${x.joues - x.gagnes > 1 ? 's' : ''}"><i data-ton="bien" style="inline-size:${(x.gagnes / max * 100).toFixed(1)}%"></i><i data-ton="mal" style="inline-size:${((x.joues - x.gagnes) / max * 100).toFixed(1)}%"></i></span><b>${x.gagnes}/${x.joues}</b></li>`).join('')}</ul>`; };
function courbeElo(points, nom = 'Moi') {
  if (points.length < 2) return '';
  const L = 320, H = 130, my = 18, base = H - my;
  const mn = Math.min(...points.map((p) => p.elo)), mx = Math.max(...points.map((p) => p.elo)), pas = mx - mn || 1;
  const pts = points.map((p, i) => [12 + (i / (points.length - 1)) * (L - 24), H - my - ((p.elo - mn) / pas) * (H - 2 * my)]);
  const d = lisse(pts);
  return `<svg class="sa-svg" viewBox="0 0 ${L} ${H}" role="img" aria-label="${nom === 'Moi' ? 'Mon Elo' : 'Elo de ' + echapper(nom)} dans le temps">
    <defs><linearGradient id="sp-degrade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--framboise)" stop-opacity="1"/><stop offset="1" stop-color="var(--framboise)" stop-opacity=".45"/></linearGradient></defs>
    <text class="sa-axe sa-axe-g" x="10" y="12">${Math.round(mx)}</text><text class="sa-axe sa-axe-g" x="10" y="${H - 4}">${Math.round(mn)}</text>
    <path d="${d}L${pts.at(-1)[0].toFixed(1)},${base}L${pts[0][0].toFixed(1)},${base}Z" fill="url(#sp-degrade)"/><path class="sa-ligne sa-l1" d="${d}"/>
    ${pts.map((p) => `<circle class="sa-pt sa-l1" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6"/>`).join('')}</svg>`;
}

export async function afficherClassement(conteneur, svg) {
  let matchs = await visible(), joueur = 'Moi', depuis = 0;   // la courbe : quel joueur, sur combien de mois (0 = tout)
  const estMoi = (n) => String(n).trim().toLocaleLowerCase('fr') === 'moi';
  const dessiner = () => {
    const classement = calculer(matchs);
    // variation de classement : places gagnées ou perdues grâce au dernier match joué
    const ordre = [...matchs].filter((m) => lireScore(m)).sort((a, b) => a.date.localeCompare(b.date) || (a.heure ?? '').localeCompare(b.heure ?? '') || (a.cree ?? 0) - (b.cree ?? 0));
    const rangAvant = new Map(ordre.length > 1 ? calculer(ordre.slice(0, -1)).map((p, i) => [p.nom.toLocaleLowerCase('fr'), i + 1]) : []);
    classement.forEach((p, i) => { const avant = rangAvant.get(p.nom.toLocaleLowerCase('fr')); p.variation = avant === undefined ? null : avant - (i + 1); });
    const joues = matchs.filter(m => Array.isArray(m.equipeA) && Array.isArray(m.equipeB)).length;
    conteneur.innerHTML = `<div class="gr sp sp-classement">
      <section class="sp-mon-elo" aria-label="Mon Elo"><small>Mon Elo</small><b>${(() => { const moi = classement.find((p) => String(p.nom).trim().toLocaleLowerCase('fr') === 'moi'); return moi ? Math.round(moi.elo) : '—'; })()}</b></section>
      <section class="gr-tuiles">
        <div class="gr-tuile gr-tuile-teinte" style="--t:var(--jaune-beurre)"><span class="gr-tuile-icone">${svg('badminton')}</span><h2>Matchs classés</h2><b>${joues}</b></div>
        <div class="gr-tuile gr-tuile-teinte" style="--t:var(--rose-doux)"><span class="gr-tuile-icone">${svg('contacts')}</span><h2>Joueurs</h2><b>${classement.length}</b></div>
      </section>
      
      ${(() => { const tout = evolutionElo(matchs, joueur), d = new Date(); d.setMonth(d.getMonth() - depuis); const l = depuis ? tout.filter((x) => x.date >= new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10)) : tout, c = courbeElo(l, joueur);
        return tout.length > 1 ? `<section class="sp-courbe"><h2>${estMoi(joueur) ? 'Moi' : echapper(joueur)}</h2><div class="gr-puces" role="group" aria-label="Période">${[[1, 'Mois'], [6, '6 mois'], [12, 'Année'], [0, 'Tout']].map(([n, t]) => `<button type="button" class="gr-puce" data-depuis="${n}" aria-pressed="${n === depuis}"><span>${t}</span></button>`).join('')}</div>${c || '<p class="sa-vide" role="status">—<span class="sr">Moins de deux matchs sur cette période</span></p>'}</section>` : ''; })()}
      ${classement.length ? `<ol class="sp-cl-liste">${classement.map((p,i)=>`<li class="gr-stat sp-cl-joueur${String(p.nom).trim().toLocaleLowerCase('fr') === 'moi' ? ' sp-cl-moi' : ''}"><span class="sp-cl-rang">${i+1}</span><span class="sp-cl-identite" role="button" tabindex="0" data-courbe="${echapper(p.nom)}" aria-label="Courbe de ${echapper(p.nom)}"><b>${echapper(p.nom)}</b><small>${p.joues} match${p.joues>1?'s':''} · <span data-ton="bien">${p.gagnes} V</span> / <span data-ton="mal">${p.perdus} D</span></small></span><strong>${Math.round(p.elo)}</strong><span class="sp-cl-diff ${p.variation > 0 ? 'positif' : p.variation < 0 ? 'negatif' : ''}" title="Places gagnées ou perdues au dernier match">${p.variation === null ? '·' : p.variation > 0 ? '↑ ' + p.variation : p.variation < 0 ? '↓ ' + (-p.variation) : '='}</span>${String(p.nom).trim().toLocaleLowerCase('fr') === 'moi' ? '' : `<button type="button" class="gr-icone gr-icone-discrete sp-renommer" data-renommer="${echapper(p.nom)}" aria-label="Renommer ${echapper(p.nom)}">${svg('crayon')}</button>`}</li>`).join('')}</ol>` : '<div class="gr-vide"><p>Ajoute les premiers matchs pour créer le classement.</p></div>'}
    </div>`;
  };
  dessiner(); suivreSynchro(conteneur, async () => { matchs = await visible(); dessiner(); });
  conteneur.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-courbe]')) { e.preventDefault(); e.target.click(); } });
  conteneur.addEventListener('click', (e) => {
    const d = e.target.closest('[data-depuis]'); if (d) { depuis = Number(d.dataset.depuis); return dessiner(); }
    const c = e.target.closest('[data-courbe]'); if (c) { joueur = joueur === c.dataset.courbe ? 'Moi' : c.dataset.courbe; dessiner(); conteneur.querySelector('.sp-courbe')?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  });
  // renommer un joueur : le nouveau nom remplace l'ancien dans tous les matchs
  conteneur.addEventListener('click', (e) => {
    const b = e.target.closest('[data-renommer]'); if (!b) return;
    const ancien = b.dataset.renommer, dlg = preparerFenetre('sp-dlg-renommer');
    dlg.setAttribute('aria-label', 'Renommer ' + ancien);
    dlg.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1>Renommer</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <label class="gr-champ"><span class="sr">Nouveau nom</span><input name="nom" required autocomplete="off" autocapitalize="words" value="${echapper(ancien)}"></label>
      <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-rond sp-valider" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
    dlg.querySelector('form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const nouveau = ev.target.nom.value.trim(), cle = (x) => String(x).trim().toLocaleLowerCase('fr');
      if (!nouveau) return; if (cle(nouveau) === 'moi') { ev.target.dataset.refus = '1'; return informer('« Moi » est déjà toi'); }
      for (const m of matchs) {
        if (![...(m.equipeA ?? []), ...(m.equipeB ?? [])].some((x) => cle(x) === cle(ancien))) continue;
        const r = (l) => (l ?? []).map((x) => (cle(x) === cle(ancien) ? nouveau : x));
        await enregistrerObjet({ ...m, equipeA: r(m.equipeA), equipeB: r(m.equipeB), modifie: Date.now() });
      }
      if (cle(nouveau) !== cle(ancien)) await (await import('../relations/contacts.js')).joueurRenomme(ancien);
      dlg.close(); matchs = await visible(); dessiner();
    });
    dlg.showModal();
  });
}
