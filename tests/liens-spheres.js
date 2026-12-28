// Liens entre sphères (jeu inventé) : achats et ventes dans Finances, relevé de banque, habitudes cochées toutes seules, objectifs suivis. Lancer : node tests/liens-spheres.js
const { chromium } = require('playwright');
const ADRESSE = process.env.ADRESSE || 'http://localhost:8765/index.html';
let echecs = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 800 } });
  const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  const r = await p.evaluate(async () => {
    const l = await import('./finances/liens.js'), c = await import('./finances/csv.js'), a = await import('./habitudes/auto.js'), o = await import('./objectifs/auto.js');
    const objets = [
      { id: 'l1', nature: 'envie-liste', personne: 'moi' }, { id: 'l2', nature: 'envie-liste', personne: 'c9' },
      { id: 'i1', nature: 'envie-idee', liste: 'l1', statut: 'achete', titre: 'Robe', prix: 30, sphere: 'habit', offertLe: '2026-03-04' },
      { id: 'p1', intitule: 'Robe', statut: 'Dressing', prix: 30, dateAchat: '2026-03-04', envie: 'i1' },
      { id: 'i2', nature: 'envie-idee', liste: 'l2', statut: 'achete', titre: 'Foulard', prix: 15, offertLe: '2026-03-05' },
      { id: 'i3', nature: 'envie-idee', liste: 'l1', statut: 'achete', titre: 'Sac', prix: 80, offertPar: 'Camille', offertLe: '2026-03-06' },
      { id: 'i4', nature: 'envie-idee', liste: 'l1', statut: 'souhaite', titre: 'Pull', prix: 20 },
      { id: 'p2', intitule: 'Jupe', statut: 'Shopping', prix: 25, dateAchat: '2026-03-04' },
      { id: 'p3', intitule: 'Veste', statut: 'Vendu', prix: 50, prixVente: 18, dateVente: '2026-03-09' },
      { id: 'm1', nature: 'objet-maison', nom: 'Lampe', prix: 22, dateAchat: '2026-03-07' },
      { id: 'v1', nature: 'voyage', destination: 'Porto', debut: '2026-04-01', postes: [{ id: 'x', nom: 'Train', montant: 60, date: '2026-03-08' }, { id: 'y', nom: 'Hôtel', montant: 100 }] }];
    const achats = l.achatsDesSpheres(objets), saisies = [{ id: 'd', montant: '22', categorie: 'Maison', date: '2026-03-08' }];
    const csv = 'Compte;123\nDate;Libellé;Débit euros;Crédit euros\n02/03/2026;"CARTE LIDL; Lyon";-12,30;\n03/03/2026;VIR SALAIRE;;1 500,00\n03/03/2026;SNCF;1 020,50;\n03/03/2026;CAFE;2,00;\n03/03/2026;CAFE;2,00;', lues = c.lireReleve(csv);
    const h = [{ id: 'hs', nature: 'habitude', auto: 'sport', cible: 1, repos: [] }, { id: 'hc', nature: 'habitude', auto: 'coucher', avant: '23:30', cible: 1, repos: [] }, { id: 'hj', nature: 'habitude', auto: 'journal', repos: [] }, { id: 'hr', nature: 'habitude', auto: 'reviser', repos: [] }];
    const vie = [...h, { nature: 'seance', date: '2026-03-02' }, { nature: 'sante-jour', date: '2026-03-03', coucher: '23:10' }, { nature: 'sante-jour', date: '2026-03-04', coucher: '00:20' }, { nature: 'page-journal', date: '2026-03-02', texte: 'x' }, { nature: 'page-journal', date: '2026-03-03', texte: ' ' },
      { nature: 'habitude-jour', date: '2026-03-02', faits: { hj: 0 } }];
    const j = a.joursComplets(vie, { donnees: { hist: [{ jour: '2026-03-05' }] } });
    const suivi = (suit, plus = []) => o.valeurSuivie({ depart: 1, debut: '2026-03-01', suit }, [...vie, ...plus], null, () => 4);
    return { achats: achats.map((x) => `${x.categorie}:${x.montant}`).join(' '), ventes: l.ventesDesSpheres(objets).map((x) => x.montant).join(), toutes: l.toutesLesDepenses(saisies, achats).length, nb: achats.length,
      lues: lues.map((x) => `${x.date} ${x.montant} ${x.categorie}`), neuves: c.nouvellesDepenses(lues, [{ date: '2026-03-03', montant: '2' }]).length, encore: c.nouvellesDepenses(lues, lues).length,
      moins: c.lireReleve('date,amount,description\n2026-03-01,-4.5,Bus\n2026-03-01,20,Remboursement').map((x) => x.montant).join(), 
      jours: [...j].map(([d, f]) => d.slice(8) + JSON.stringify(f)).sort().join(' '), ep: suivi({ type: 'epargne', id: 'e' }, [{ id: 'e', nature: 'epargne', verse: 40 }]), hab: suivi({ type: 'habitude', id: 'hs' }), sport: suivi({ type: 'sport' }), livres: suivi({ type: 'livres' }), perdu: suivi({ type: 'epargne', id: 'zz' }),
      pause: o.objectifsEnPause([{ id: 'a', statut: 'En cours', debut: '2026-01-01' }, { id: 'b', statut: 'En cours', debut: '2026-01-01', revu: '2026-03-01' }, { id: 'c', statut: 'Atteint', debut: '2026-01-01' }], [], '2026-03-10').map((x) => x.id).join() };
  });
  ok(r.achats === 'Vêtements:30 Cadeaux:15 Maison:22 Voyages:60 Voyages:100', 'Achats des autres sphères, sans double ni cadeau reçu (' + r.achats + ')');
  ok(r.ventes === '18', 'Vente datée'); ok(r.toutes === r.nb, 'Achat déjà saisi à la main : compté une fois (' + r.toutes + ')');
  ok(r.lues.join('|') === '2026-03-02 12.3 Courses|2026-03-03 1020.5 Transport|2026-03-03 2 Sorties|2026-03-03 2 Sorties', 'Relevé lu : ' + r.lues.join('|'));
  ok(r.neuves === 3 && r.encore === 0, 'Pas de doublon à l’import (' + r.neuves + ', ' + r.encore + ')'); ok(r.moins === '4.5', 'Montants signés : seules les sorties (' + r.moins + ')');
  ok(r.jours === '02{"hj":0,"hs":1,"hc":1} 05{"hr":1}', 'Habitudes cochées toutes seules, ma décoche l’emporte (' + r.jours + ')');
  ok(r.ep === 40 && r.hab === 2 && r.sport === 2 && r.livres === 5 && r.perdu === null, 'Objectifs suivis (' + [r.ep, r.hab, r.sport, r.livres, r.perdu] + ')'); ok(r.pause === 'a', 'Objectifs en pause (' + r.pause + ')');
  // à l'écran
  const auj = await p.evaluate(async () => {
    const d = await import('./garde-robe/donnees.js'), t = Date.now(), x = new Date(); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); const j = x.toISOString().slice(0, 10);
    const e = (o) => d.ecrireObjet({ cree: t, modifie: t, ...o });
    await e({ id: 'm1', nature: 'objet-maison', nom: 'Lampe inventée', prix: 22, dateAchat: j }); await e({ id: 'p3', intitule: 'Veste', statut: 'Vendu', prixVente: 18, dateVente: j, couleurs: [], saisons: [], occasions: [] });
    await e({ id: 's1', nature: 'seance-sport', sport: 'z', date: j }); await e({ id: 'hs', nature: 'habitude', nom: 'Bouger', cible: 1, repos: [], debut: '2026-01-01', auto: 'sport' }); await e({ id: 'ep', nature: 'epargne', nom: 'Vélo', objectif: 200, verse: 50 });
    await e({ id: 'ob', nature: 'objectif', intitule: 'Vélo neuf', statut: 'En cours', depart: 0, cible: 200, unite: '€', debut: '2026-01-01', echeance: '2030-01-01', specifique: 'x', atteignable: 'x', realiste: 'x', historique: [], suit: { type: 'epargne', id: 'ep' } });
    await e({ id: 'ob2', nature: 'objectif', intitule: 'Vieux but', statut: 'En cours', depart: 0, cible: 5, unite: 'x', debut: '2026-01-01', echeance: '2030-01-01', specifique: 'x', atteignable: 'x', realiste: 'x', historique: [] }); return j;
  });
  const voir = async (h) => { await p.goto(ADRESSE + '#/' + h); await p.waitForTimeout(500); };
  await voir('finances/depenses'); ok(/Lampe inventée/.test(await p.textContent('.fi')), 'L’objet acheté est dans mes dépenses');
  await p.setInputFiles('#fi-releve', { name: 'r.csv', mimeType: 'text/csv', buffer: Buffer.from(`Date;Libellé;Montant\n${auj.split('-').reverse().join('/')};LIDL;-7,20`) }); await p.waitForTimeout(500);
  ok(/LIDL/.test(await p.textContent('.fi')), 'Le relevé s’ajoute');
  await voir('finances/budget'); ok(/18.*de ventes/.test(await p.textContent('.fi-reste')), 'Mes ventes sont dans le reste à vivre');
  await voir('habitudes/aujourdhui'); ok(await p.$eval('[data-coche]', (x) => x.getAttribute('aria-pressed') === 'true' || !!x.closest('[data-fait], .hb-faite')), 'L’habitude Sport est cochée toute seule');
  await voir('objectifs/objectifs'); ok(/25/.test(await p.textContent('[data-id=ob]')), 'L’objectif suit l’épargne'); ok((await p.$$('[data-revue]')).length === 3, 'La revue propose les trois gestes');
  await p.click('[data-revue=continuer]'); await p.waitForTimeout(400); ok((await p.$$('[data-revue]')).length === 0, '« Je continue » le sort de la revue');
  ok(!erreurs.length, 'Aucune erreur de script ' + erreurs.join(';'));
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
