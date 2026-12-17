// Import : les fiches mal formées ou dangereuses sont refusées avant toute écriture. Lancer : node tests/import-valide.js
const { chromium } = require('playwright');
const ADRESSE = process.env.ADRESSE || 'http://localhost:8765/index.html';
let echecs = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  const r = await p.evaluate(async () => {
    const { valider, importer, tousLesObjets } = await import('./garde-robe/donnees.js');
    const bonne = { id: 'import-ok', nature: 'memo', texte: 'bonjour', modifie: 5, liste: [{ a: 1 }] };
    const dangereuse = JSON.parse('{"id":"import-x","nature":"memo","__proto__":{"admin":true},"sous":{"constructor":1}}');
    const resultat = {
      bonne: valider(bonne), sansId: valider({ nature: 'memo' }), idNombre: valider({ id: 5 }), natureObjet: valider({ id: 'a', nature: {} }), dateTexte: valider({ id: 'a', modifie: 'hier' }),
      dangereuse: valider(dangereuse), sousDangereuse: valider({ id: 'a', sous: { constructor: 1 } }), tableau: valider([1]), enorme: valider({ id: 'a', t: 'x'.repeat(200001) }),
    };
    const fichier = (objets) => ({ text: async () => JSON.stringify({ format: 'garde-robe-1', objets }) });
    let refus = false; try { await importer(fichier([{ nature: 'memo' }, { id: 7 }])); } catch { refus = true; }
    const n = await importer(fichier([bonne, { id: 8 }, { nature: 'sans-id' }]));
    resultat.refusToutMauvais = refus; resultat.importes = n; resultat.ecrit = (await tousLesObjets()).some((o) => o.id === 'import-ok');
    return resultat;
  });
  ok(r.bonne && !r.sansId && !r.idNombre && !r.natureObjet && !r.dateTexte, 'Fiche valide acceptée, id absent / non texte, nature ou date invalides refusés');
  ok(!r.dangereuse && !r.sousDangereuse, 'Clés dangereuses refusées, même dans une sous-fiche');
  ok(!r.tableau && !r.enorme, 'Tableau seul et texte énorme refusés');
  ok(r.refusToutMauvais, 'Un fichier sans aucune fiche valide est refusé');
  ok(r.importes === 1 && r.ecrit, 'Seules les fiches valides sont importées (' + r.importes + ')');
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
