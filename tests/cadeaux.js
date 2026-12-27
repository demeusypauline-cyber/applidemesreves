// Cadeaux reçus et offerts : notés depuis une idée ou avec +, retrouvés dans Wishlist › Cadeaux et dans la fiche de la personne. Données inventées.
const { chromium, devices } = require('playwright');
const A = 'http://localhost:8765/'; let echecs = 0; const ok = (v, t) => { console.log(`${v ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!v) echecs++; };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' })).newPage();
  p.on('pageerror', (e) => ok(false, `erreur ${e.message}`)); p.setDefaultTimeout(8000);
  await p.goto(A); await p.evaluate(async () => {
    const d = await import('./garde-robe/donnees.js'), e = (o) => d.enregistrerObjet({ cree: 1, modifie: 1, ...o });
    await e({ id: 'c1', nature: 'contact', prenom: 'Alice', nom: 'Test' }); await e({ id: 'c2', nature: 'contact', prenom: 'Bob', nom: 'Exemple' });
    await e({ id: 'l1', nature: 'envie-liste', nom: 'Ma wishlist', personne: 'moi' }); await e({ id: 'i1', nature: 'envie-idee', liste: 'l1', titre: 'Bottes fictives', genre: 'precis', statut: 'souhaite', liens: [] });
    await e({ id: 'h1', intitule: 'Pull fictif', type: 'Vêtement', categorie: 'Pulls', statut: 'Dressing', offertPar: 'Bob Exemple', dateAchat: '2025-01-02' });
  });
  const objets = () => p.evaluate(async () => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).filter((o) => !o.supprime));
  const liste = async (cadre, texte) => { const l = p.locator(`dialog[open] .ld:has([name="${cadre}"])`); await l.locator('.ld-bouton').tap(); await l.locator('li', { hasText: texte }).tap(); };
  const wishlist = async (id = '') => { await p.goto(A + '#/relations/wishlist' + id); await p.reload(); await p.waitForSelector('#ev-ajouter'); await p.waitForTimeout(400); };
  await wishlist(); await p.tap('[data-idee="i1"]'); await p.waitForSelector('#ev-dlg-idee[open]');
  ok(!(await p.locator('.ev-offert').isVisible()), 'Idée pas encore à moi : rien de plus à remplir');
  await p.locator('#ev-dlg-idee .gr-puce', { hasText: 'Acheté' }).tap(); ok(await p.locator('.ev-offert').isVisible(), '« Acheté » : « Offert par » et la date apparaissent');
  await liste('offertPar', 'Alice'); await p.fill('[name=offertLe]', '2026-12-25'); await p.locator('#ev-sphere .gr-puce', { hasText: 'Habit' }).tap(); await p.tap('#ev-dlg-idee [type=submit]'); await p.waitForSelector('#ev-dlg-idee[open]', { state: 'detached' }).catch(() => {}); await p.waitForTimeout(500);
  let o = await objets(); const i = o.find((x) => x.id === 'i1'), h = o.find((x) => x.id === i.lie);
  ok(i.offertParId === 'c1' && i.offertLe === '2026-12-25' && i.statut === 'achete', 'Idée : reçue d’Alice le 25 décembre'); ok(h?.offertPar === 'Alice Test' && h.dateAchat === '2026-12-25', 'La fiche de l’habit le dit aussi');
  await p.tap('[data-genre="cadeaux"]'); await p.waitForSelector('.ev-cadeaux'); const recus = p.locator('.ev-cadeaux').first(), offerts = p.locator('.ev-cadeaux').nth(1);
  ok(await recus.locator('.ev-carte').count() === 2 && /Bottes fictives[\s\S]*D’Alice Test[\s\S]*25 déc\. 2026[\s\S]*Pull fictif[\s\S]*De Bob/.test(await recus.innerText()), 'Cadeaux › Reçus : bottes et pull, sans doublon, le plus récent d’abord');
  ok(!(await p.locator('.ev-colle').isVisible()), 'Barre de lien cachée dans Cadeaux');
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + 'cad1.png' });
  await p.tap('#ev-ajouter'); await p.fill('#ev-dlg-cadeau [name=titre]', 'Bougie fictive'); await p.locator('#ev-dlg-cadeau .gr-puce', { hasText: 'Offert' }).tap(); await p.tap('#ev-dlg-cadeau [type=submit]');
  ok(/Choisis une personne/.test(await p.innerText('#ev-dlg-cadeau')), 'Sans personne : je demande laquelle');
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + 'cad2.png' });
  await liste('qui', 'Bob'); await p.tap('#ev-dlg-cadeau [type=submit]'); await p.waitForTimeout(700);
  ok(/Bougie fictive[\s\S]*Pour Bob Exemple/.test(await offerts.innerText()), 'Cadeaux › Offerts : la bougie pour Bob');
  await offerts.locator('.ev-vignette').tap(); await p.waitForSelector('#ev-dlg-idee[open]'); ok(/Offert le/.test(await p.innerText('.ev-offert')) && !(await p.locator('[name=offertPar]').count()), 'Un cadeau offert s’ouvre et se modifie'); await p.tap('#ev-dlg-idee [data-fermer]');
  await wishlist('/c2'); await p.tap('[data-genre="cadeaux"]'); await p.waitForSelector('.ev-cadeaux'); ok(await p.locator('.ev-cadeaux .ev-carte').count() === 2 && !/Bottes/.test(await p.innerText('#ev-liste')), 'Page d’une personne : seulement ses cadeaux');
  await p.evaluate(() => sessionStorage.setItem('reves-contact-ouvrir', 'c2')); await p.goto(A + '#/relations/contacts'); await p.waitForSelector('.re-offerts');
  ok(/M’a offert[\s\S]*Pull fictif[\s\S]*Je lui ai offert[\s\S]*Bougie fictive/.test((await p.locator('.re-offerts').allInnerTexts()).join('\n')), 'Fiche de Bob : reçu et offert');
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
