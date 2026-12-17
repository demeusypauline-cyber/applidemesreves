// Sauvegarde chiffrée : aller-retour, mauvais mot de passe refusé, rien de lisible dans le fichier.
const { chromium } = require('playwright');
let echecs = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext()).newPage();
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(500);
  const r = await p.evaluate(async () => {
    const { chiffrer, dechiffrer } = await import('/garde-robe/chiffrement.js');
    const texte = JSON.stringify({ objets: [{ id: 'x', intitule: 'Robe secrète éàù' }] });
    const f = await chiffrer(texte, 'phrase de test');
    const retour = await dechiffrer(f, 'phrase de test');
    let refus = false; try { await dechiffrer(f, 'mauvaise'); } catch { refus = true; }
    return { identique: retour === texte, refus, lisible: f.includes('secrète') || f.includes('Robe'), format: JSON.parse(f).format };
  });
  ok(r.identique, 'Chiffrement : aller-retour identique'); ok(r.refus, 'Chiffrement : mauvais mot de passe refusé');
  ok(!r.lisible, 'Chiffrement : rien de lisible dans le fichier'); ok(r.format === 'garde-robe-2', 'Chiffrement : format garde-robe-2');
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
