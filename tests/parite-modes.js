// parite-modes.js : un fond, un cadre ou un arrondi présent en clair l'est aussi en sombre (données inventées)
const { chromium } = require('playwright');
const semer = async (p) => { await p.evaluate(async()=>{const d=await import('./garde-robe/donnees.js');const j=(n)=>{const x=new Date();x.setDate(x.getDate()+n);x.setMinutes(x.getMinutes()-x.getTimezoneOffset());return x.toISOString().slice(0,10)};const t=Date.now();let k=0;const w=(o)=>d.ecrireObjet({id:o.id??'z'+k++,cree:t-k*1000,modifie:t-k*1000,...o});
for(const [i,n] of ['Alix Test','Camille Test','Zoé Martin','Sam Test'].entries())await w({id:'c'+i,nature:'contact',prenom:n.split(' ')[0],nom:n.split(' ')[1],anniversaire:{jour:3+i*6,mois:1+i,annee:1999+i},tags:i%2?['Amis']:['Famille']});
await w({id:'finance-reglage',nature:'finance-reglage',revenu:900,masquer:false});
for(const [c,p] of [['Courses',180],['Sorties',60],['Transport',45],['Loisirs',50]])await w({id:'env-'+c,nature:'enveloppe',categorie:c,prevu:p});
for(const [n,c,m,x] of [['Marché','Courses',23.4,0],['Boulangerie','Courses',4.2,-1],['Cinéma','Sorties',9.5,-1],['Train','Transport',38,-3],['Restaurant','Sorties',61,-6],['Livre','Loisirs',12,-9],['Pharmacie','Santé',7.8,-12],['Courses du mois','Courses',84.6,-14],['Cadeau','Cadeaux',25,-33],['Marché','Courses',41,-35],['Concert','Sorties',45,-62]])await w({nature:'depense',note:n,categorie:c,montant:m,date:j(x)});
await w({nature:'revenu',montant:120,note:'Babysitting',date:j(-5)});
for(const [n,m,c] of [['Musique',10.99,'Loisirs'],['Téléphone',14.99,'Autre'],['Salle de sport',29.9,'Santé']])await w({nature:'abonnement',nom:n,montant:m,categorie:c,tous:1,unite:'mois',periode:'mois',debut:j(-70)});
await w({nature:'dette',sens:'dois',montant:11,personne:'c0',note:'Repas',date:j(-2),compte:true,categorie:'Sorties',rendre:j(4)});await w({nature:'dette',sens:'doit',montant:32.5,personne:'c1',note:'Billets',date:j(-8)});await w({nature:'dette',sens:'dois',montant:8,personne:'c1',note:'Café',date:j(-1),compte:true,categorie:'Sorties'});
await w({nature:'epargne',nom:'Vélo',objectif:600,verse:320,versements:[{date:j(-60),montant:160},{date:j(-30),montant:160}]});await w({nature:'epargne',nom:'Voyage au Japon',objectif:2500,verse:400,versements:[]});
for(const [i,[n,m,c]] of [['Boire de l’eau','matin',6],['Lire dix pages','soir',1],['Marcher','journee',1],['Étirements','soir',1],['Écrire une phrase dans mon journal','soir',1]].entries())await w({id:'h'+i,nature:'habitude',nom:n,moment:m,cible:c,debut:j(-80),repos:i===2?[0]:[]});
for(let i=0;i<78;i++)await w({id:'hab-'+j(-i),nature:'habitude-jour',date:j(-i),faits:{h0:i%4?6:3,h1:i%3?1:0,h2:i%5?1:0,h3:i%7<3?1:0,h4:1},heures:{h1:21,h2:8}});
for(const [n,p,q,x] of [['Passer l’aspirateur','Chambre',7,-9],['Draps','Chambre',14,-3],['Vaisselle','Cuisine',1,-1],['Salle de bain','Salle de bain',7,-2]])await w({nature:'tache-maison',nom:n,piece:p,tous:q,derniere:j(x),debut:j(-30)});
for(const [n,q,x] of [['Monstera',7,-8],['Basilic',2,-1],['Orchidée',10,-4]])await w({nature:'plante',nom:n,tous:q,dernier:j(x)});
for(const n of ['2 laits','Pain','Pommes','Riz','Beurre','Menthe','Éponges'])await w({nature:'article',nom:n,coche:n==='Pain'});
const l=(()=>{const x=new Date();return -((x.getDay()+6)%7)})();for(const [i,m,n] of [[0,'midi','Salade de riz'],[0,'soir','Soupe'],[1,'soir','Pâtes au pesto et tomates'],[3,'midi','Restes'],[5,'soir','Crêpes']])await w({nature:'repas-jour',jour:j(l+i),moment:m,nom:n});
for(const [n,m] of [['Crêpes',30],['Soupe de courge',45],['Pâtes au pesto',15]])await w({nature:'recette',nom:n,minutes:m,ingredients:'Farine\nLait\nŒufs'});
for(const [n,p] of [['Lampe de bureau','Chambre'],['Plaid','Salon'],['Théière','Cuisine']])await w({nature:'objet-maison',nom:n,piece:p,prix:25});
for(const [n,e,x] of [['Mur d’affiches','Déco','Des affiches de films au-dessus du bureau, avec une guirlande.'],['Coudre un tote bag','Projet','Tissu à fleurs'],['Robe d’été','Tenue','']])await w({nature:'idee',titre:n,etiquette:e,texte:x});
for(const [n,a] of [['La seule façon de faire du bon travail est d’aimer ce que l’on fait.','Une auteure'],['Petit à petit, l’oiseau fait son nid.','Proverbe']])await w({nature:'citation',texte:n,auteur:a});
await w({id:'v1',nature:'voyage',destination:'Porto',debut:j(-2),fin:j(3),budget:400,journal:{[j(-1)]:'Balade au bord de l’eau.'},planning:{[j(0)]:[{id:'a',texte:'Musée',heure:'10:00'},{id:'b',texte:'Plage',heure:'15:00'}]},postes:[{id:'p',nom:'Train',montant:90,date:j(-3)},{id:'q',nom:'Repas',montant:22.5,date:j(-1)}],avant:[{id:'x',texte:'Réservations',fait:true},{id:'y',texte:'Chargeurs',fait:false}],activites:[],valise:[{id:'i1',nom:'T-shirt',categorie:'Vêtements',mode:'jour',n:1,poids:150,coches:{depart:true}},{id:'i2',nom:'Pantalon',categorie:'Vêtements',mode:'fixe',n:2,poids:500,coches:{}},{id:'i3',nom:'Brosse à dents',categorie:'Toilette',mode:'fixe',n:1,poids:20,coches:{}},{id:'i4',nom:'Chargeur',categorie:'Tech',mode:'fixe',n:1,poids:80,coches:{}}],controles:[{id:'depart',nom:'Départ'}]});
await w({id:'v2',nature:'voyage',destination:'Kyoto et Osaka',debut:j(60),fin:j(74),budget:2400,journal:{},planning:{},valise:[],controles:[]});
for(const [n,x,e,c] of [['Idées de cadeaux','☐ Écharpe\n☑ Livre\n☐ Bougie',true,'blush'],['Code du portail','À demander au gardien',false,''],['','Rappeler le dentiste lundi matin',false,'beurre'],['Recette','Mettre moins de sucre',false,'rose']])await w({nature:'memo',titre:n,texte:x,epingle:e,teinte:c,rappel:n?'':j(2)});

const ob=(id,n,c,a,u,x)=>w({id,nature:'objectif',intitule:n,statut:'En cours',depart:0,cible:c,actuel:a,unite:u,debut:j(-40),echeance:j(x),specifique:'Courir régulièrement',atteignable:'Trois fois par semaine',realiste:'J’ai le temps',historique:[{date:j(-20),valeur:a/2},{date:j(-3),valeur:a}]});
await ob('ob1','Courir 100 km',100,42,'km',60);await ob('ob2','Lire douze livres',12,9,'livres',20);await ob('ob3','Apprendre 500 mots',500,40,'mots',90);
for(const [i,n,x,p] of [['ta1','Sortie courte',0,1],['ta2','Choisir un livre',-1,2],['ta3','Réviser 20 mots',2,3]])await w({id:i,nature:'tache',objectifId:'ob'+i[2],type:'simple',nom:n,cible:1,periode:'jour',date:j(x),echeance:j(x),priorite:p});
for(const [n,c,e] of [['Les volcans','Science',false],['Le jazz','Musique',false],['Frida Kahlo','Art',true],['Lisbonne','Lieu',false]])await w({nature:'sujet',titre:n,categorie:c,note:'Commencer par un documentaire',explore:e});
for(const [n,x] of [['Pique-nique au parc',-20],['Premier karaoké',-45]])await w({nature:'souvenir',titre:n,date:j(x),liste:'Dehors'});
for(let i=0;i<30;i++)await w({id:'sante-'+j(-i),nature:'sante-jour',date:j(-i),humeur:1+(i*7)%5,energie:1+(i*3)%5,coucher:i%3?'23:10':'00:20',lever:i%4?'07:30':'08:15',symptomes:i%6?[]:['Fatigue']});
for(let i=0;i<4;i++)await w({nature:'pesee',date:j(-i*7),poids:60+i/2});
for(const x of [-1,-4,-8,-11,-15])await w({nature:'seance-sport',sport:x%2?'badminton':'calisthenie',date:j(x),duree:60+x,intensite:3,detail:''});
await w({nature:'planche',titre:'Chambre rêvée'});await w({nature:'planche',titre:'Tenues d’hiver'});
}); };
const ROUTES = ['accueil', 'objectifs/objectifs', 'objectifs/objectifs>>.ob-carte', 'relations/contacts', 'relations/contacts>>[data-ouvrir=c0]', 'relations/agenda', 'relations/arbre', 'relations/tags', 'finances/budget', 'finances/depenses', 'finances/depenses>>#fi-ajouter', 'finances/abonnements', 'finances/dettes', 'finances/dettes>>.fi-ligne', 'finances/epargne',
  'habitudes/aujourdhui', 'habitudes/series', 'habitudes/stats', 'maison/menage', 'maison/courses', 'maison/repas', 'maison/plantes', 'maison/objets', 'inspiration/tableaux', 'inspiration/idees', 'inspiration/citations', 'voyages/liste', 'voyages/valise-type', 'journal/pages', 'journal/memos', 'journal/listes', 'journal/explorer', 'journal/souvenirs', 'sante/cycle', 'sport/sports', 'cinematheque/livres', 'cinematheque/livres>>.gr-plus', 'garde-robe/dressing>>.gr-plus', 'beaute/skin-care>>.gr-plus', 'beaute/routines', 'annee', 'parametres', 'parametres/apparence', 'parametres/accueil', 'parametres/garde-robe', 'parametres/sauvegarde'];
const releve = () => { const m = {}; const nu = (c) => { const x = c.match(/[\d.]+/g).map(Number); return x.length === 4 && x[3] === 0; };
  const zone = document.querySelector('dialog[open]') ?? document.body;
  for (const e of zone.querySelectorAll('*')) { const r = e.getBoundingClientRect(); if (r.width < 24 || r.height < 12 || typeof e.className !== 'string' || !e.className) continue; const c = getComputedStyle(e); if (c.visibility === 'hidden') continue;
    const page = getComputedStyle(document.documentElement).getPropertyValue('--sp-page').trim(), d = document.createElement('i'); d.style.color = page; document.body.append(d); const pc = getComputedStyle(d).color; d.remove();
    const cle = e.tagName.toLowerCase() + '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.');
    (m[cle] ??= { fond: !nu(c.backgroundColor) && c.backgroundColor !== pc || c.backgroundImage !== 'none', cadre: ['Top', 'Left'].some((k) => parseFloat(c['border' + k + 'Width']) > 0 && !nu(c['border' + k + 'Color']) && c['border' + k + 'Style'] !== 'none'), rond: c.borderTopLeftRadius, marge: c.paddingLeft }); } return m; };
(async () => {
  const b = await chromium.launch(), res = {}, erreurs = [];
  await Promise.all(['clair', 'sombre'].map(async (th) => {
    const x = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: th === 'sombre' ? 'dark' : 'light', serviceWorkers: 'block' }); await x.addInitScript((t) => localStorage.setItem('reves-theme', t), th);
    const p = await x.newPage(); p.on('pageerror', (e) => erreurs.push(e.message)); await p.route('**/*', (r) => r.request().url().startsWith('http://localhost') || r.request().url().startsWith('data') || r.request().url().startsWith('blob') ? r.continue() : r.abort());
    await p.goto('http://localhost:8765/'); await p.waitForTimeout(300); await semer(p); await p.reload(); await p.waitForTimeout(500); res[th] = {};
    for (const r of ROUTES) { const [h, ...cl] = r.split('>>'); await p.evaluate((v) => { location.hash = '#/' + v; }, h); await p.waitForTimeout(500); for (const c of cl) { await p.click(await p.isVisible(c) ? c : '.gr-vide button', { timeout: 5000 }); await p.waitForTimeout(400); } res[th][r] = await p.evaluate(releve); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); }
  }));
  const vus = new Map(); for (const r of ROUTES) for (const [k, a] of Object.entries(res.clair[r])) { const z = res.sombre[r][k]; if (!z) continue; for (const q of ['fond', 'cadre', 'rond', 'marge']) if (a[q] !== z[q]) { const n = `${k} : ${q} ${a[q]} en clair, ${z[q]} en sombre`; if (!vus.has(n)) vus.set(n, r); } }
  const ACCEPTES = ['span.sv-pola'];   // polaroïd : blanc dans les deux modes
  const reste = [...vus].filter(([n]) => !ACCEPTES.some((a) => n.startsWith(a)));
  for (const [n, r] of reste) console.log('ÉCHEC ' + n + '  (' + r + ')'); if (erreurs.length) console.log('ÉCHEC erreurs : ' + erreurs.join(' | '));
  if (!reste.length) console.log('OK   ' + ROUTES.length + ' écrans : mêmes fonds, cadres, arrondis et marges en clair et en sombre');
  await b.close(); console.log(reste.length + erreurs.length ? `${reste.length + erreurs.length} échec(s)` : 'Tout est bon'); process.exit(reste.length + erreurs.length ? 1 : 0);
})().catch((e) => { console.log('ÉCHEC ' + e.message.split('\n').slice(0, 4).join(' ')); process.exit(1); });
