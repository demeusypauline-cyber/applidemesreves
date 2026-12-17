// Sport › Classement : classement individuel Elo pour les matchs en double.
// Les matchs sont conservés dans la même base IndexedDB que les séances.
// Chaque équipe (1 ou 2 joueurs) reçoit une variation calculée à partir de la moyenne Elo de ses joueurs.
// Simple (1 contre 1) : même calcul. Inégal (1 contre 2) : le duo part avec un avantage (HANDICAP points Elo) ; seul, on gagne donc plus en cas de victoire et on perd moins en cas de défaite.
import { echapper } from '../garde-robe/commun.js';
import { tousLesObjets } from '../garde-robe/donnees.js';

const INITIAL = 1000;
const K = 24;
const HANDICAP = 150;   // avantage d'un duo face à un joueur seul (≈ 70 % de chances à niveau égal)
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
    .sort((a,b) => a.date.localeCompare(b.date) || (a.cree ?? 0) - (b.cree ?? 0));
  const historique = [];
  const vus = new Map();   // « Alice » et « alice » sont le même joueur : on garde l'écriture vue en premier
  const nomCanonique = (x) => { const n = String(x).trim(); if (!n) return ''; const k = n.toLocaleLowerCase('fr'); if (!vus.has(k)) vus.set(k, n); return vus.get(k); };
  for (const m of tries) {
    const [a,b] = lireScore(m);
    const A = m.equipeA.map(nomCanonique).filter(Boolean);
    const B = m.equipeB.map(nomCanonique).filter(Boolean);
    if (A.length < 1 || A.length > 2 || B.length < 1 || B.length > 2 || new Set([...A,...B].map(x => x.toLocaleLowerCase('fr'))).size !== A.length + B.length) continue;
    [...A,...B].forEach(note);
    const moy = (E) => E.reduce((t, n) => t + notes.get(n), 0) / E.length;
    const moyA = moy(A) + (A.length > B.length ? HANDICAP : 0);
    const moyB = moy(B) + (B.length > A.length ? HANDICAP : 0);
    const attenduA = 1 / (1 + Math.pow(10, (moyB - moyA) / 400));
    const resultatA = a === b ? .5 : a > b ? 1 : 0;
    const ecart = Math.abs(a-b);   // l'écart compte par rapport aux points du gagnant : 5-0 pèse comme 21-0 (match à 5 points ou à 21)
    const facteur = Math.min(1.25, .75 + .25 * Math.sqrt(ecart / Math.max(a, b, 1)));
    const delta = K * facteur * (resultatA - attenduA);
    for (const p of A) {
      notes.set(p, notes.get(p) + delta);
      const s=stats.get(p); s.joues++; s.marques+=a; s.encaisses+=b; if (resultatA===1) s.gagnes++; else if(resultatA===0) s.perdus++;
    }
    for (const p of B) {
      notes.set(p, notes.get(p) - delta);
      const s=stats.get(p); s.joues++; s.marques+=b; s.encaisses+=a; if (resultatA===0) s.gagnes++; else if(resultatA===1) s.perdus++;
    }
    historique.push({id:m.id, date:m.date, A, B, a, b, delta});
  }
  return [...notes].map(([nom, elo]) => ({nom, elo, ...stats.get(nom), diff:stats.get(nom).marques-stats.get(nom).encaisses}))
    .sort((a,b) => b.elo-a.elo || b.diff-a.diff || a.nom.localeCompare(b.nom,'fr'));
}

export async function afficherClassement(conteneur, svg) {
  let matchs = await visible();
  const dessiner = () => {
    const classement = calculer(matchs);
    const joues = matchs.filter(m => Array.isArray(m.equipeA) && Array.isArray(m.equipeB)).length;
    conteneur.innerHTML = `<div class="gr sp sp-classement">
      <section class="gr-tuiles">
        <div class="gr-tuile gr-tuile-teinte" style="--t:var(--jaune-beurre)"><span class="gr-tuile-icone">${svg('badminton')}</span><h2>Matchs classés</h2><b>${joues}</b></div>
        <div class="gr-tuile gr-tuile-teinte" style="--t:var(--rose-doux)"><span class="gr-tuile-icone">${svg('contacts')}</span><h2>Joueurs</h2><b>${classement.length}</b></div>
      </section>
      
      ${classement.length ? `<ol class="sp-cl-liste">${classement.map((p,i)=>`<li class="gr-stat sp-cl-joueur"><span class="sp-cl-rang">${i+1}</span><span class="sp-cl-identite"><b>${echapper(p.nom)}</b><small>${p.joues} match${p.joues>1?'s':''} · ${p.gagnes} V / ${p.perdus} D</small></span><strong>${Math.round(p.elo)}</strong><span class="sp-cl-diff ${p.diff>=0?'positif':'negatif'}">${p.diff>0?'+':''}${p.diff}</span></li>`).join('')}</ol>` : '<div class="gr-vide"><p>Ajoute les premiers matchs pour créer le classement.</p></div>'}
    </div>`;
  };
  dessiner();
}
