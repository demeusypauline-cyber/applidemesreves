// Synchro : les photos des produits repris de Notion, déposées dans le dossier Drive, sont récupérées une seule fois (5 décembre 2026).
// Le serveur Apps Script est simulé ; aucune vraie adresse n'est utilisée.
const { chromium, devices } = require('playwright');
const ADRESSE = 'http://localhost:8765/';
let echecs = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
const JPEG = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ ...devices['Pixel 7'] })).newPage();
  let demandes = 0;
  await p.route('https://script.google.com/macros/s/TEST/**', (r) => {
    const u = new URL(r.request().url());
    if (r.request().method() === 'POST') { const q = JSON.parse(r.request().postData()); return r.fulfill({ json: q.action === 'objets' ? { objets: q.objets } : { ok: true } }); }   // comme le vrai script
    if (u.searchParams.get('action') === 'photo') { demandes++; return r.fulfill({ json: { data: u.searchParams.get('id').includes('retinal') ? JPEG : null } }); }
    return r.fulfill({ json: { objets: [] } });
  });
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('reves-gr-sync', 'https://script.google.com/macros/s/TEST/exec'); });
  const synchro = () => p.evaluate(async () => { const { ecrireObjet } = await import('./garde-robe/donnees.js'); for (let i = 0; i < 12; i++) { const id = i === 0 ? 'beaute-notion-retinal-the-ordinary' : 'beaute-notion-test-' + i; if (!(await (await import('./garde-robe/donnees.js')).tousLesObjets()).some((o) => o.id === id)) await ecrireObjet({ id, nature: 'beaute', rayon: 'Skin care', nom: 'Produit ' + i, marque: 'Marque', type: 'Sérum', actifs: [], zones: ['Visage'], cree: 1, modifie: 1 }); } const { synchroniser } = await import('./garde-robe/synchro.js'); return synchroniser(); });
  await synchro();
  const photo = await p.evaluate(async () => { const { lirePhoto } = await import('./garde-robe/donnees.js'); return !!(await lirePhoto('beaute-notion-retinal-the-ordinary')); });
  ok(photo, 'La photo déposée sur Drive arrive sur l’appareil');
  ok(demandes >= 10, 'Chaque produit Notion sans photo est demandé (' + demandes + ')');
  const avant = demandes; await synchro();
  ok(demandes === avant, 'Une seule fois : pas de nouvelle demande à la synchro suivante');
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
