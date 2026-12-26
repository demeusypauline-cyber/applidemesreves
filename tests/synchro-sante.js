// Le journal part chiffré vers Drive : le serveur simulé ne doit jamais voir le contenu en clair. Lancer : node tests/synchro-sante.js
const { chromium } = require('playwright');
const ADRESSE = process.env.ADRESSE || 'http://localhost:8765/index.html';
let echecs = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); let recu = [];
  await p.route('https://script.google.com/macros/s/TEST/**', (r) => {
    if (r.request().method() === 'POST') { const j = JSON.parse(r.request().postData()); if (j.objets) recu = j.objets; return r.fulfill({ json: { objets: j.objets ?? [] } }); }
    return r.fulfill({ json: { objets: [] } });
  });
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('reves-gr-sync', 'https://script.google.com/macros/s/TEST/exec'); localStorage.setItem('reves-gr-sync-cle', 'cle-de-test'); localStorage.setItem('reves-gr-sync-phrase', 'phrase-de-test'); });
  const r = await p.evaluate(async () => {
    const { ecrireObjet, tousLesObjets } = await import('./garde-robe/donnees.js'); const { synchroniser } = await import('./garde-robe/synchro.js');
    await ecrireObjet({ id: 'page-2026-01-02', nature: 'page-journal', texte: 'TRESSECRET', modifie: Date.now() });
    await synchroniser(); return (await tousLesObjets()).find((o) => o.id === 'page-2026-01-02');
  });
  const s = recu.find((o) => o.nature === 'chiffre');
  ok(s && !JSON.stringify(recu).includes('TRESSECRET'), 'La fiche du journal part chiffrée');
  ok(s && !/2026-01-02/.test(s.id), 'L’identifiant envoyé ne contient pas la date');
  ok(r && r.texte === 'TRESSECRET', 'Elle reste lisible sur l’appareil');
  await p.evaluate(() => localStorage.setItem('reves-gr-sync-phrase', ''));
  recu = []; await p.evaluate(async () => { const { ecrireObjet } = await import('./garde-robe/donnees.js'); const { synchroniser } = await import('./garde-robe/synchro.js'); await ecrireObjet({ id: 'page-2026-01-03', nature: 'page-journal', texte: 'X', modifie: Date.now() }); await synchroniser(); });
  ok(!recu.some((o) => o.nature === 'chiffre' || /2026-01-03/.test(o.id)), 'Sans phrase de chiffrement, le journal reste sur l’appareil');
  // une autre phrase que celle des fiches déjà sur Drive : rien de sensible n'est envoyé et l'alerte est posée
  const chiffre = recu.find((o) => o.nature === 'chiffre') ?? s;
  await p.unroute('https://script.google.com/macros/s/TEST/**');
  let envoye = [];
  await p.route('https://script.google.com/macros/s/TEST/**', (r) => { if (r.request().method() === 'POST') { const j = JSON.parse(r.request().postData()); envoye = j.objets ?? []; return r.fulfill({ json: { objets: envoye } }); } return r.fulfill({ json: { objets: [chiffre] } }); });
  const alerte = await p.evaluate(async () => { localStorage.setItem('reves-gr-sync-phrase', 'une-autre-phrase'); const { ecrireObjet } = await import('./garde-robe/donnees.js'); const sy = await import('./garde-robe/synchro.js'); await ecrireObjet({ id: 'page-2026-01-04', nature: 'page-journal', texte: 'Y', modifie: Date.now() }); await sy.synchroniser(); return sy.phraseFausse(); });
  ok(alerte && !envoye.some((o) => o.nature === 'chiffre'), 'Une autre phrase : alerte posée, rien de sensible envoyé');
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
