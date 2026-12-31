// Cadeaux reçus et offerts : notés depuis une idée ou avec +, retrouvés dans Wishlist › Cadeaux et dans la fiche de la personne. Données inventées.
const { chromium, devices } = require('playwright');
const A = 'http://localhost:8765/'; let echecs = 0; const ok = (v, t) => { console.log(`${v ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!v) echecs++; };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' })).newPage();
  p.on('pageerror', (e) => ok(false, `erreur ${e.message}`)); p.setDefaultTimeout(8000);
  await p.goto(A); await p.evaluate(async () => {
    const d = await import('./garde-robe/donnees.js'), e = (o) => d.enregistrerObjet({ cree: 1, modifie: 1, ...o });
    await e({ id: 'c1', nature: 'contact', prenom: 'Alice', nom: 'Test', surnom: 'Mamé' }); await e({ id: 'c2', nature: 'contact', prenom: 'Bob', nom: 'Exemple' });
    await e({ id: 'l1', nature: 'envie-liste', nom: 'Ma wishlist', personne: 'moi' }); await e({ id: 'i1', nature: 'envie-idee', liste: 'l1', titre: 'Bottes fictives', genre: 'precis', statut: 'souhaite', liens: [] });
    await e({ id: 'h1', intitule: 'Pull fictif', type: 'Vêtement', categorie: 'Pulls', statut: 'Dressing', offertPar: 'Bob Exemple', dateAchat: '2025-01-02' });
  });
  const objets = () => p.evaluate(async () => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).filter((o) => !o.supprime));
  const chercher = (texte) => p.fill('dialog[open] .ev-contact .lo-cherche', texte), puce = (texte) => p.locator('dialog[open] .ev-contact .gr-puce', { hasText: texte });
  const wishlist = async (id = '') => { await p.goto(A + '#/relations/wishlist' + id); await p.reload(); await p.waitForSelector('#ev-ajouter', { state: 'attached' }); await p.waitForTimeout(400); };
  await wishlist(); await p.tap('[data-idee="i1"]'); await p.waitForSelector('#ev-dlg-idee[open]');
  ok(!(await p.locator('.ev-offert').isVisible()), 'Idée pas encore à moi : rien de plus à remplir');
  await p.locator('#ev-dlg-idee .gr-puce', { hasText: 'Acheté' }).tap(); ok(await p.locator('.ev-offert').isVisible(), '« Acheté » : « Offert par » et la date apparaissent');
  ok(!(await puce('Alice').count()), 'Contacts : rien d’affiché avant de chercher');
  await chercher('mame'); ok(await puce('Alice').isVisible() && !(await puce('Bob').count()), 'Recherche par surnom, sans accent'); if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + 'cad3.png' });
  { const [q, d] = [await p.locator('dialog[open] .ev-contact .lo-cherche-champ').boundingBox(), await p.locator('dialog[open] [name=offertLe]').boundingBox()]; ok(Math.abs(q.y + q.height / 2 - d.y - d.height / 2) < 8 && d.x >= q.x + q.width, `Personne et date sur la même ligne (${Math.round(q.y)}/${Math.round(d.y)})`); }
  await puce('Alice').tap(); await puce('Alice').tap(); ok(!(await p.$eval('[name=contact]', (s) => s.value)), 'Retoucher la personne la retire'); await chercher('ali'); await puce('Alice').tap(); await p.fill('[name=offertLe]', '2026-12-25'); await p.locator('#ev-sphere .gr-puce', { hasText: 'Habit' }).tap(); await p.tap('#ev-dlg-idee [type=submit]'); await p.waitForSelector('#ev-dlg-idee[open]', { state: 'detached' }).catch(() => {}); await p.waitForTimeout(500);
  let o = await objets(); const i = o.find((x) => x.id === 'i1'), h = o.find((x) => x.id === i.lie);
  ok(i.offertParId === 'c1' && i.offertLe === '2026-12-25' && i.statut === 'achete', 'Idée : reçue d’Alice le 25 décembre'); ok(h?.offertPar === 'Alice Test' && h.dateAchat === '2026-12-25', `La fiche de l’habit le dit aussi (${h?.offertPar}, ${h?.dateAchat})`);
  ok(await p.locator('[data-idee="i1"]').count() === 0 && /Reçus[\s\S]*Bottes fictives/.test(await p.innerText('#ev-liste')) && !(await p.locator('[data-statut-filtre]').count()), 'Wishlist : achetée, elle quitte les souhaits et passe en bas dans « Reçus » ; pas de statut dans les labels');
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'), n = (o) => d.enregistrerObjet({ nature: 'envie-idee', liste: 'l1', genre: 'precis', statut: 'souhaite', liens: [], cree: 3, modifie: 3, ...o }); await n({ id: 'i3', titre: 'Roman fictif', sphere: 'livre' }); await n({ id: 'i4', titre: 'Robe fictive', sphere: 'habit' }); }); await wishlist();
  await p.tap('[data-sphere-filtre="habit"]'); await p.waitForFunction(() => !document.querySelector('[data-idee="i3"]')); ok(await p.locator('[data-idee="i4"]').count() === 1 && /Bottes fictives/.test(await p.innerText('.ev-cadeaux')) && await p.locator('[data-sphere-filtre]').count() === 6, 'Filtre par sphère liée : habits seulement, souhaités et reçus');
  await p.tap('[data-sphere-filtre="habit"]'); await p.waitForSelector('[data-idee="i3"]');
  await p.tap('[data-genre="cadeaux"]'); await p.waitForSelector('.ev-vue-cadeaux .ev-cadeaux'); const recus = p.locator('.ev-cadeaux').first(), offerts = p.locator('.ev-cadeaux').nth(1);
  ok(await recus.locator('.ev-carte').count() === 2 && /Bottes fictives[\s\S]*D’Alice Test[\s\S]*25 déc\. 2026[\s\S]*Pull fictif[\s\S]*De Bob/.test(await recus.innerText()), 'Cadeaux › Reçus : bottes et pull, sans doublon, le plus récent d’abord');
  ok(!(await p.locator('.ev-colle').isVisible()), 'Barre de lien cachée dans Cadeaux');
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + 'cad1.png' });
  await p.$eval('#ev-ajouter', (e) => e.click()); await p.fill('#ev-dlg-cadeau [name=titre]', 'Bougie fictive'); await p.locator('#ev-dlg-cadeau .gr-puce', { hasText: 'Offert' }).tap(); await p.tap('#ev-dlg-cadeau [type=submit]');
  ok(/Choisis une personne/.test(await p.innerText('#ev-dlg-cadeau')), 'Sans personne : je demande laquelle');
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + 'cad2.png' });
  await chercher('bob'); await puce('Bob').tap(); await p.tap('#ev-dlg-cadeau [type=submit]'); await p.waitForTimeout(700);
  ok(/Bougie fictive[\s\S]*Pour Bob Exemple/.test(await offerts.innerText()), 'Cadeaux › Offerts : la bougie pour Bob');
  await offerts.locator('.ev-vignette').tap(); await p.waitForSelector('#ev-dlg-idee[open]'); ok(/Offert le/.test(await p.innerText('.ev-offert')) && !(await p.locator('[name=offertPar]').count()), 'Un cadeau offert s’ouvre et se modifie'); await p.tap('#ev-dlg-idee [data-fermer]');
  await wishlist('/c2'); await p.tap('[data-genre="cadeaux"]'); await p.waitForSelector('.ev-vue-cadeaux .ev-cadeaux'); ok(await p.locator('.ev-cadeaux .ev-carte').count() === 2 && !/Bottes/.test(await p.innerText('#ev-liste')), 'Page d’une personne : seulement ses cadeaux');
  await p.evaluate(() => sessionStorage.setItem('reves-contact-ouvrir', 'c2')); await p.goto(A + '#/relations/contacts'); await p.waitForSelector('.re-offerts');
  ok(/M’a offert[\s\S]*Pull fictif[\s\S]*Je lui ai offert[\s\S]*Bougie fictive/.test((await p.locator('.re-offerts').allInnerTexts()).join('\n')), 'Fiche de Bob : reçu et offert');
  // une personne qui n'est pas dans les contacts : créée sur place ; et le rond « acheté » demande aussi de qui
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); await d.enregistrerObjet({ id: 'i2', nature: 'envie-idee', liste: 'l1', titre: 'Écharpe fictive', genre: 'precis', statut: 'souhaite', liens: [], cree: 2, modifie: 2 }); });
  await wishlist(); await p.tap('[data-genre="precis"]').catch(() => {}); await p.locator('.ev-carte:has([data-idee="i2"]) .ev-pris-case').tap(); await p.waitForSelector('#ev-dlg-sphere[open]');
  await chercher('Zoé Inventée'); if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + 'cad4.png' }); await p.locator('.ev-contact button[data-creer]').tap(); ok(!(await objets()).some((x) => x.prenom === 'Zoé'), 'Contact créé seulement à l’enregistrement');
  await p.tap('.ev-spheres [data-sphere="habit"]'); await p.tap('#ev-dlg-sphere [data-valider]'); await p.waitForTimeout(700); o = await objets(); const z = o.find((x) => x.nature === 'contact' && x.prenom === 'Zoé' && x.nom === 'Inventée'), e2 = o.find((x) => x.id === 'i2');
  ok(z && e2.offertParId === z.id && o.find((x) => x.id === e2.lie)?.offertParId === z.id, 'Rond « acheté » : nouveau contact créé, noté sur l’idée et sur l’habit');
  ok(!(await p.locator('[data-idee="i2"]').count()), 'Rond « acheté » : la carte quitte la wishlist'); await p.tap('#gr-toast button'); await p.waitForSelector('[data-idee="i2"]'); ok((await objets()).find((x) => x.id === 'i2').statut === 'souhaite', 'Annuler : elle revient');
  await p.tap('[data-genre="cadeaux"]'); await p.waitForSelector('.ev-vue-cadeaux .ev-cadeaux'); await p.$eval('#ev-ajouter', (e) => e.click()); await p.fill('#ev-dlg-cadeau [name=titre]', 'Tasse fictive'); await chercher('Yan'); await p.press('dialog[open] .ev-contact .lo-cherche', 'Enter'); await p.tap('#ev-dlg-cadeau [type=submit]'); await p.waitForTimeout(700);
  ok((await objets()).filter((x) => x.nature === 'contact' && x.prenom === 'Yan').length === 1 && /Tasse fictive[\s\S]*D’Yan/.test(await p.innerText('#ev-liste')), 'Nouveau cadeau : contact créé avec Entrée'); ok((await objets()).some((x) => x.nature === 'offert' && x.note === 'Tasse fictive') && !!(await p.locator('.ev-cadeaux .fi-ligne').count()), 'Reçu sans photo : une simple ligne de texte');
  // un nom écrit dans une autre sphère : la fiche existe dans Contacts (sans doublon si le prénom suffit)
  const donner = async (id, nom) => { await p.goto(A + '#/garde-robe/dressing'); await p.reload(); await p.locator('.gr-plus').first().tap(); await p.waitForSelector('#gr-dlg-objet[open]'); await p.fill('#gr-dlg-objet [name=intitule]', id); await p.fill('#gr-dlg-objet label:has([name=offertPar]) .lo-cherche', nom); await p.locator('#gr-dlg-objet [type=submit]').click(); await p.waitForFunction(() => !document.querySelector('#gr-dlg-objet[open]')); };
  await donner('Gilet fictif', 'Léo Neuf'); await donner('Jupe fictive', 'Bob'); o = await objets(); const leo = o.filter((x) => x.nature === 'contact' && x.prenom === 'Léo');
  ok(leo.length === 1 && o.find((x) => x.intitule === 'Gilet fictif').offertParId === leo[0].id && o.find((x) => x.intitule === 'Jupe fictive').offertParId === 'c2' && o.filter((x) => x.prenom === 'Bob').length === 1, 'Habit « Offert par » : nouvelle personne ajoutée aux contacts, « Bob » relié à sa fiche sans doublon');
  await p.goto(A + '#/relations/contacts'); await p.reload(); await p.waitForSelector('.lo-carte'); ok(/Léo Neuf/.test(await p.innerText('#re-liste')), 'Elle apparaît dans Relations › Contacts');
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
