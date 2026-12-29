// Une fiche ouverte puis refermée n'écrase rien ; une fiche changée ailleurs pendant qu'elle est ouverte ici garde les deux changements. Faux Drive en mémoire, données inventées. Lancer : node tests/synchro-fenetre.js
const { chromium, devices } = require('playwright');
let echecs = 0, drive = []; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
const fusion = (l) => { const m = new Map(drive.map((o) => [o.id, o])); for (const o of l) if (!m.has(o.id) || (o.modifie || 0) > (m.get(o.id).modifie || 0)) m.set(o.id, o); drive = [...m.values()]; };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext(devices['Pixel 7'])).newPage(); p.on('pageerror', (e) => ok(false, e.message));
  await p.route('https://script.google.com/**', (r) => {
    if (r.request().method() !== 'POST') return r.fulfill({ json: { objets: drive } });
    const j = JSON.parse(r.request().postData()); if (j.action === 'objets') fusion(j.objets); return r.fulfill({ json: { ok: true, objets: drive } });
  });
  await p.goto('http://localhost:8765/#/cinematheque/webtoons'); await p.waitForTimeout(300);
  const T = Date.now() - 1e6, W = { id: 'w1', nature: 'webtoon', titre: 'Conte test', statut: 'En cours', episode: 4, auteur: 'Zoé Martin', cree: T, modifie: T }, L = { id: 'l1', nature: 'livre', titre: 'Roman test', statut: 'À lire', cree: T, modifie: T };
  const lu = (id) => p.evaluate(async (id) => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).find((o) => o.id === id), id);
  const sync = () => p.evaluate(async () => (await import('./garde-robe/synchro.js')).synchroniser());
  await p.evaluate(async (l) => { const d = await import('./garde-robe/donnees.js'); for (const o of l) await d.ecrireObjet(o); localStorage.setItem('reves-gr-sync', 'https://script.google.com/macros/s/TEST/exec'); localStorage.setItem('reves-gr-sync-cle', 'c'); }, [W, L]);
  const ouvrir = async (route, id) => { await p.goto('http://localhost:8765/' + route); await p.reload(); await p.waitForSelector(`[data-ouvrir="${id}"]`); await p.waitForTimeout(500); await p.click(`[data-ouvrir="${id}"]`); await p.waitForSelector('#lo-dlg[open]'); };
  const fermer = async () => { await p.click('#lo-dlg [data-fermer]'); await p.waitForTimeout(700); };
  // 1. regarder n'est pas modifier
  await ouvrir('#/cinematheque/webtoons', 'w1'); await fermer(); const a = await lu('w1');
  await ouvrir('#/cinematheque/webtoons', 'w1'); await fermer(); ok((await lu('w1')).modifie === a.modifie, 'Fiche ouverte puis refermée : pas « modifiée »');
  // 2. l'autre appareil change l'auteur pendant que j'écris mon avis ici
  await sync(); await ouvrir('#/cinematheque/webtoons', 'w1');
  fusion([{ ...drive.find((o) => o.id === 'w1'), auteur: 'Sam Test', episode: 9, modifie: Date.now() }]); await sync(); ok((await lu('w1')).auteur === 'Sam Test', 'Le changement de l’autre appareil arrive pendant que la fenêtre est ouverte');
  await p.fill('#lo-dlg [name=avis]', 'Très joli'); await p.waitForTimeout(600); await p.fill('#lo-dlg [name=avis]', 'Très joli dessin'); await fermer();
  const c = await lu('w1'); ok(c.auteur === 'Sam Test' && c.episode === 9 && c.avis === 'Très joli dessin', `Les deux changements sont gardés (${c.auteur}, ép. ${c.episode}, « ${c.avis} »)`);
  // 3. ce que je change ici, même après l'arrivée, gagne
  await sync(); await ouvrir('#/cinematheque/webtoons', 'w1'); fusion([{ ...drive.find((o) => o.id === 'w1'), auteur: 'Alix Test', modifie: Date.now() }]); await sync();
  await p.fill('#lo-dlg [name=auteur]', 'Camille Test'); await fermer(); ok((await lu('w1')).auteur === 'Camille Test', 'Le champ que j’ai changé garde ma valeur');
  // 4. après la fermeture, un vrai retour à l'ancienne valeur est respecté
  await p.waitForTimeout(1600); await ouvrir('#/cinematheque/webtoons', 'w1'); await p.fill('#lo-dlg [name=auteur]', 'Sam Test'); await fermer(); ok((await lu('w1')).auteur === 'Sam Test', 'Revenir à une ancienne valeur reste possible');
  await sync(); ok(drive.find((o) => o.id === 'w1').auteur === 'Sam Test' && drive.find((o) => o.id === 'w1').avis === 'Très joli dessin', 'Drive a la fiche commune');
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})().catch((e) => { console.log('ÉCHEC ' + e.message.split('\n').slice(0, 4).join(' ')); process.exit(1); });
