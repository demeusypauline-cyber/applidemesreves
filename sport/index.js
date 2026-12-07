// Sphère Sport : catalogue de mes sports, puis espace dédié à chaque pratique.
import { echapper, preparerFenetre } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, nouvelId } from '../garde-robe/donnees.js';

const sportsVisibles = async () => (await tousLesObjets()).filter(o => !o.supprime && o.nature === 'sport-perso');
export async function afficherSports(conteneur, svg) {
  let sports = await sportsVisibles();
  if (!sports.some(s => s.id === 'sport-badminton')) {
    sports.unshift({id:'sport-badminton',nom:'Badminton',icone:'badminton',integre:true});
  }
  let actif = null;
  const dessiner = () => {
    if (actif) return dessinerSport(actif);
    conteneur.innerHTML = `<div class="sp sp-accueil">
      <div class="sp-intro"><h2>Mes sports</h2><p>Retrouve tes activités et leur suivi au même endroit.</p></div>
      <div class="sp-sports">${sports.map(s=>`<button type="button" class="sp-sport-carte" data-sport="${s.id}">
        <span class="sp-sport-icone">${svg(s.icone||'sport')}</span><span class="sp-sport-texte"><b>${echapper(s.nom)}</b><small>${s.integre?'Matchs · Classement · Séances':'Espace à configurer'}</small></span><span class="sp-sport-fleche">›</span>
      </button>`).join('')}
      <button type="button" class="sp-sport-ajouter" id="sp-ajouter-sport">${svg('plus')}<span>Ajouter un sport</span></button></div>
    </div>`;
  };
  function dessinerSport(s) {
    if (s.id !== 'sport-badminton') {
      conteneur.innerHTML = `<div class="sp"><button type="button" class="sp-retour-sports" id="sp-retour">${svg('retour')} Tous mes sports</button><div class="sp-intro"><h2>${echapper(s.nom)}</h2><p>Ton espace ${echapper(s.nom)} pourra accueillir ses séances, performances et statistiques.</p></div><div class="gr-vide"><p>Ce sport est ajouté à ta liste. Son suivi est à construire.</p></div></div>`;
      return;
    }
    conteneur.innerHTML = `<div class="sp sp-badminton"><button type="button" class="sp-retour-sports" id="sp-retour">${svg('retour')} Tous mes sports</button>
      <div class="sp-badminton-titre"><span class="sp-sport-icone">${svg('badminton')}</span><div><h2>Badminton</h2><p>Mes séances et mes matchs</p></div></div>
      <nav class="sp-sous-onglets" aria-label="Rubriques badminton">
        <button type="button" data-vue="seances" class="actif">Séances</button><button type="button" data-vue="matchs">Matchs</button><button type="button" data-vue="classement">Classement</button>
      </nav><div id="sp-badminton-contenu"></div></div>`;
    const cible=conteneur.querySelector('#sp-badminton-contenu');
    const ouvrir = vue => {
      conteneur.querySelectorAll('[data-vue]').forEach(b=>b.classList.toggle('actif',b.dataset.vue===vue));
      cible.replaceChildren();
      const cadre=document.createElement('div'); cadre.className='cadre-vue'; cible.append(cadre);
      if(vue==='classement') import('./classement.js').then(m=>m.afficherClassement(cadre,svg));
      else import('./badminton.js').then(m=>m.afficherSport(cadre,svg,vue));
    };
    conteneur.querySelectorAll('[data-vue]').forEach(b=>b.addEventListener('click',()=>ouvrir(b.dataset.vue)));
    ouvrir('seances');
  }
  conteneur.addEventListener('click', async e => {
    if(e.target.closest('#sp-retour')) { actif=null; dessiner(); return; }
    const card=e.target.closest('[data-sport]');
    if(card) { actif=sports.find(s=>s.id===card.dataset.sport); if(actif) dessiner(); return; }
    if(e.target.closest('#sp-ajouter-sport')) ouvrirAjout();
  });
  function ouvrirAjout() {
    const dlg=preparerFenetre('sp-dlg-ajout-sport');
    dlg.innerHTML=`<form method="dialog" class="gr-form"><div class="gr-entete"><h1>Ajouter un sport</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div><label class="gr-champ">Nom du sport<input name="nom" required maxlength="50" placeholder="Ex. Tennis"></label><div class="gr-actions"><span></span><span></span><button type="submit" class="gr-pilule">Ajouter</button></div></form>`;
    dlg.querySelector('form').addEventListener('submit',async e=>{e.preventDefault();const nom=e.target.nom.value.trim();if(!nom)return;if(sports.some(s=>s.nom.toLocaleLowerCase('fr')===nom.toLocaleLowerCase('fr'))){alert('Ce sport est déjà dans ta liste.');return;}const s={id:nouvelId(),nature:'sport-perso',nom,icone:'sport',cree:Date.now()};await enregistrerObjet(s);sports=await sportsVisibles();sports.unshift({id:'sport-badminton',nom:'Badminton',icone:'badminton',integre:true});dlg.close();dessiner();});
    dlg.showModal();
  }
  dessiner();
}
