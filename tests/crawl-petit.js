// crawl-petit.js <theme><largeur> : comme crawl.js, en 320, 360, téléphone couché (844) ; T=3 agrandit le texte, C=1 renforce le contraste
const { chromium } = require('playwright');
const A='http://localhost:8765/';
const routes=['annee/bilan','inspiration/idees','inspiration/citations','maison/menage','maison/courses','maison/repas','maison/plantes','maison/objets','finances/budget','finances/depenses','finances/abonnements','finances/dettes','finances/epargne','habitudes/aujourdhui','habitudes/series','habitudes/stats','','objectifs/objectifs','objectifs/planning','objectifs/suivi','relations/contacts','relations/tags','relations/arbre','relations/agenda','garde-robe/dressing','garde-robe/tenues','garde-robe/stats','garde-robe/wishlist','garde-robe/vente','beaute/skin-care','beaute/maquillage','beaute/parfums','beaute/routines','sante/cycle','methode-des-j/tableau-de-bord','methode-des-j/a-faire','methode-des-j/exos','methode-des-j/matieres','sport/sports','cinematheque/livres','cinematheque/webtoons','cinematheque/films','cinematheque/series','cinematheque/animes','voyages/liste','voyages/valise-type','journal/pages','journal/memos','journal/listes','journal/explorer','parametres/general','parametres/apparence','parametres/accueil','parametres/synchro','parametres/sauvegarde','parametres/garde-robe','parametres/methode-des-j'];
const vps=[[320,640],[360,740],[844,390],[390,844],[820,1180]];
(async()=>{
 const b=await chromium.launch(); const out=[];
 for(const th of ['clair','sombre']) for(const [w,h] of vps){
  if(process.argv[2]&&process.argv[2]!==th+w) continue;   // une seule partie : node tests/crawl.js clair390
  const ctx=await b.newContext({viewport:{width:w,height:h},colorScheme:th==='sombre'?'dark':'light'});
  await ctx.addInitScript(({t,T,C})=>{try{localStorage.setItem('reves-theme',t);if(T)localStorage.setItem('reves-lecture',JSON.stringify({taille:T,contraste:C}))}catch{}},{t:th,T:+process.env.T||0,C:!!process.env.C});
  const p=await ctx.newPage(); const errs=[];
  p.on('pageerror',e=>errs.push('PE '+e.message)); p.on('console',m=>m.type()==='error'&&errs.push('CE '+m.text()));
  p.on('requestfailed',r=>errs.push('RF '+r.url()));
  await p.goto(A); await p.waitForTimeout(500);
  for(const r of routes){
    errs.length=0;
    await p.evaluate(r=>{location.hash='#/'+r},r); await p.waitForTimeout(r.startsWith('methode')||r.includes('planning')||r.includes('parametres/methode')?1500:600);
    const res=await p.evaluate(()=>{
      const o={};
      o.over=document.documentElement.scrollWidth-innerWidth;
      const bad=[];
      document.querySelectorAll('body *').forEach(e=>{const r=e.getBoundingClientRect(); if(r.width&&r.right>innerWidth+1&&getComputedStyle(e).position!=='fixed'){ let a=e,clip=false;while(a=a.parentElement){const s=getComputedStyle(a);if(/(auto|scroll|hidden)/.test(s.overflowX)&&a!==document.body&&a!==document.documentElement){clip=true;break}} if(!clip&&bad.length<4)bad.push(e.tagName+'.'+e.className+' '+Math.round(r.right))}});
      o.bad=bad;
      o.titres=[...document.querySelectorAll('h1,h2,h3,.titre,[class*=titre]')].filter(e=>{const r=e.getBoundingClientRect();if(!r.width||getComputedStyle(e).display==='inline')return false;const lh=parseFloat(getComputedStyle(e).lineHeight)||parseFloat(getComputedStyle(e).fontSize)*1.2;return r.height>lh*1.6&&e.children.length<3&&e.textContent.trim().length<60}).slice(0,4).map(e=>e.className+':'+e.textContent.trim().slice(0,30));
      o.nolabel=[...document.querySelectorAll('button,a,[role=button],input,select,textarea')].filter(e=>{const r=e.getBoundingClientRect();if(!r.width||getComputedStyle(e).visibility==='hidden')return false;const n=(e.getAttribute('aria-label')||e.innerText||e.title||e.value||'').trim()||(e.labels&&e.labels.length)||e.getAttribute('aria-labelledby')||e.placeholder;return !n}).slice(0,5).map(e=>e.tagName+'.'+e.className+'#'+e.id);
      o.petit=[...document.querySelectorAll('button,a.onglet,a.zone,input[type=checkbox]')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.width<32||r.height<32)}).length;
      const holes=[];document.querySelectorAll('*').forEach(e=>{const s=getComputedStyle(e);if(s.display==='grid'&&e.children.length>1){const cols=s.gridTemplateColumns.split(' ').length;const vis=[...e.children].filter(c=>c.getBoundingClientRect().width>0);if(cols>1&&vis.length>cols&&vis.length%cols!==0){const tops=vis.map(c=>Math.round(c.getBoundingClientRect().top));const last=tops[tops.length-1];const n=tops.filter(t=>t===last).length;const w0=vis[vis.length-1].getBoundingClientRect().width,w1=vis[0].getBoundingClientRect().width; if(n<cols&&Math.abs(w0-w1)<3&&holes.length<3)holes.push(e.className+' '+vis.length+'/'+cols)}}});
      o.holes=holes;
      o.dialogs=[...document.querySelectorAll('dialog[open]')].length;
      return o;});
    if(res.over>0||res.bad.length||res.titres.length||res.nolabel.length||res.holes.length||errs.length) out.push({th,w,r,over:res.over,bad:res.bad,titres:res.titres,nolabel:res.nolabel,holes:res.holes,errs:[...errs].slice(0,3)});
  }
  await ctx.close();
 }
 // exceptions connues : calendriers à 7 colonnes, cartes de taille fixe voulue par Pauline (Dressing, Beauté), conteneurs d'un titre et d'un bouton
 const permis = (x) => !x.over && !x.bad.length && !x.nolabel.length && !x.errs.length && x.titres.every((t) => /accueil-titre|gr-titre-groupe/.test(t)) && x.holes.every((h) => /re-an-|sa-jours|gr-defile/.test(h));
 const vrais = out.filter((x) => !permis(x));
 for (const x of vrais.slice(0, 10)) console.log('ÉCHEC', x.th, x.w, x.r, JSON.stringify({ over: x.over, bad: x.bad, titres: x.titres, nolabel: x.nolabel, holes: x.holes, errs: x.errs }).slice(0, 300));
 console.log(vrais.length ? vrais.length + ' écran(s) en défaut' : 'OK   aucun débordement, titre sur deux lignes, trou, bouton sans nom ni erreur sur toutes les routes\nTout est bon');
 process.exitCode = vrais.length ? 1 : 0;
 await b.close();
})();
