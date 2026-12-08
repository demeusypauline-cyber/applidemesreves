// Sport › Classement : classement individuel Elo pour les matchs en double.
// Les matchs sont conservés dans la même base IndexedDB que les séances.
// Chaque équipe reçoit une variation calculée à partir de la moyenne Elo de ses deux joueurs.
import { echapper, preparerFenetre } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';
import { aujourdhui, resultatPourMoi } from './badminton.js';

const INITIAL = 1000;
const K = 24;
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
  const tries = [...matchs].filter(m => Array.isArray(m.equipeA) && Array.isArray(m.equipeB) && m.equipeA.length === 2 && m.equipeB.length === 2 && lireScore(m))
    .sort((a,b) => a.date.localeCompare(b.date) || (a.cree ?? 0) - (b.cree ?? 0));
  const historique = [];
  for (const m of tries) {
    const [a,b] = lireScore(m);
    const A = m.equipeA.map(x => String(x).trim()).filter(Boolean);
    const B = m.equipeB.map(x => String(x).trim()).filter(Boolean);
    if (A.length !== 2 || B.length !== 2 || new Set([...A,...B].map(x => x.toLocaleLowerCase('fr'))).size !== 4) continue;
    [...A,...B].forEach(note);
    const moyA = (notes.get(A[0]) + notes.get(A[1])) / 2;
    const moyB = (notes.get(B[0]) + notes.get(B[1])) / 2;
    const attenduA = 1 / (1 + Math.pow(10, (moyB - moyA) / 400));
    const resultatA = a === b ? .5 : a > b ? 1 : 0;
    const ecart = Math.abs(a-b);
    const facteur = Math.min(1.25, .75 + .25 * Math.sqrt(ecart / 21));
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
        <div class="gr-tuile gr-tuile-teinte" style="--t:var(--jaune-beurre)"><span class="gr-tuile-icone">${svg('sport')}</span><h2>Matchs classés</h2><b>${joues}</b></div>
        <div class="gr-tuile gr-tuile-teinte" style="--t:var(--rose-doux)"><span class="gr-tuile-icone">${svg('contacts')}</span><h2>Joueurs</h2><b>${classement.length}</b></div>
      </section>
      <div class="sp-classement-entete"><div><h2>Classement</h2></div><button type="button" class="gr-pilule" id="cl-ajouter">${svg('plus')}<span>Ajouter un match</span></button></div>
      ${classement.length ? `<ol class="sp-cl-liste">${classement.map((p,i)=>`<li class="gr-stat sp-cl-joueur"><span class="sp-cl-rang">${i+1}</span><span class="sp-cl-identite"><b>${echapper(p.nom)}</b><small>${p.joues} match${p.joues>1?'s':''} · ${p.gagnes} V / ${p.perdus} D</small></span><strong>${Math.round(p.elo)}</strong><span class="sp-cl-diff ${p.diff>=0?'positif':'negatif'}">${p.diff>0?'+':''}${p.diff}</span></li>`).join('')}</ol>` : '<div class="gr-vide"><p>Ajoute les premiers matchs pour créer le classement.</p></div>'}
      <h2 class="sp-mois">Historique des matchs <small>${joues}</small></h2>
      ${joues ? `<ul class="lo-cartes">${matchs.filter(m=>Array.isArray(m.equipeA)&&Array.isArray(m.equipeB)).sort((a,b)=>b.date.localeCompare(a.date)||(b.cree??0)-(a.cree??0)).map(m=>{const sc=lireScore(m)||[0,0];return `<li class="gr-stat lo-carte"><span class="lo-texte"><b>${echapper(m.date)} · ${sc[0]}–${sc[1]}</b><small>${m.equipeA.map(echapper).join(' & ')} <span aria-hidden="true">·</span> ${m.equipeB.map(echapper).join(' & ')}</small></span><button type="button" class="gr-icone gr-icone-discrete" data-supprimer="${m.id}" aria-label="Supprimer ce match">${svg('corbeille')}</button></li>`}).join('')}</ul>` : ''}
    </div>`;
  };
  conteneur.addEventListener('click', async e => {
    if (e.target.closest('#cl-ajouter')) ouvrirMatch(svg, matchs, async()=>{matchs=await visible();if(conteneur.isConnected)dessiner();});
    const del=e.target.closest('[data-supprimer]');
    if(del && confirm('Supprimer ce match du classement ?')) { await supprimerObjet(del.dataset.supprimer); matchs=await visible(); dessiner(); }
  });
  dessiner();
}

function ouvrirMatch(svg, matchs, apres) {
  const dlg=preparerFenetre('sp-dlg-classement');
  const joueurs=[...new Set(matchs.flatMap(m=>[...(m.equipeA||[]),...(m.equipeB||[])]))].sort((a,b)=>a.localeCompare(b,'fr'));
  const champ=(label,name)=>`<label class="gr-champ">${label}<input name="${name}" list="cl-joueurs" autocomplete="off" required><small class="sp-elo-aide" data-elo-for="${name}"></small></label>`;
  dlg.innerHTML=`<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1>Nouveau match</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Date<input name="date" type="date" required value="${aujourdhui()}"></label>
    <datalist id="cl-joueurs">${joueurs.map(n=>`<option value="${echapper(n)}">`).join('')}</datalist>
    <p class="sp-cl-equipe-titre">Équipe 1</p><div class="gr-deux">${champ('Joueur 1','a1')}${champ('Joueur 2','a2')}</div>
    <p class="sp-cl-equipe-titre">Équipe 2</p><div class="gr-deux">${champ('Joueur 1','b1')}${champ('Joueur 2','b2')}</div>
    <p class="sp-cl-equipe-titre">Score</p><div class="gr-deux"><label class="gr-champ">Équipe 1<input name="scoreA" type="number" min="0" max="99" required inputmode="numeric" placeholder="21"></label><label class="gr-champ">Équipe 2<input name="scoreB" type="number" min="0" max="99" required inputmode="numeric" placeholder="15"></label></div>
    <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-pilule">Enregistrer le match</button></div>
  </form>`;
  const form=dlg.querySelector('form');
  const eloActuels=new Map(calculer(matchs).map(p=>[p.nom.toLocaleLowerCase('fr'),Math.round(p.elo)]));
  const actualiserElo=()=>dlg.querySelectorAll('[data-elo-for]').forEach(aide=>{const nom=form.elements.namedItem(aide.dataset.eloFor)?.value.trim();const elo=nom?eloActuels.get(nom.toLocaleLowerCase('fr')):null;aide.textContent=nom?'ELO · '+(elo??INITIAL):'';});
  form.addEventListener('input',e=>{if(e.target.matches('input[list="cl-joueurs"]'))actualiserElo();});
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const A=[form.a1.value.trim(),form.a2.value.trim()], B=[form.b1.value.trim(),form.b2.value.trim()];
    if([...A,...B].some(x=>!x)||new Set([...A,...B].map(x=>x.toLocaleLowerCase('fr'))).size!==4){alert('Il faut quatre joueurs différents pour un match en double.');return;}
    const a=Number(form.scoreA.value), b=Number(form.scoreB.value);
    if(a===b){alert('Le score doit désigner une équipe gagnante.');return;}
    const date=form.date.value;
    await enregistrerObjet({id:nouvelId(),nature:'seance',type:'Match',format:'Double',date,duree:null,score:`${a}-${b}`,pointsA:a,pointsB:b,equipeA:A,equipeB:B,resultat:resultatPourMoi(A,B,a,b),cree:Date.now(),modifie:Date.now()});
    dlg.close(); apres();
  });
  dlg.showModal();
}
