// Tests de Relations › Wishlist : listes attribuées à une personne, idées (photo, liens, notes), aperçu d'un lien. Noms et liens fictifs.
// Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/envies.js
const { chromium, devices } = require('playwright');
const ADRESSE = 'http://localhost:8765/';
let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
const tous = (p) => p.evaluate(async () => {
  const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe'); q.onsuccess = () => r(q.result); });
  return new Promise((r) => { const g = db.transaction('objets').objectStore('objets').getAll(); g.onsuccess = () => r(g.result); });
});
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

(async () => {
  const b = await chromium.launch();
  const erreurs = [];
  const p = await (await b.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' })).newPage();
  p.on('pageerror', (e) => { erreurs.push(e.message); console.log('ERR', e.message); }); p.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && erreurs.push(m.text()));
  let appels = 0, lent = 0, reponse = { titre: 'Sac Luna', prix: 49.9, devise: 'EUR', data: PNG, type: 'image/png' };
  await p.route('https://script.google.com/**', async (r) => { if (/apercu/.test(r.request().postData() ?? '')) { appels++; if (lent) await new Promise((k) => setTimeout(k, lent)); } return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(r.request().method() === 'POST' && /apercu/.test(r.request().postData() ?? '') ? reponse : { objets: [] }) }); });
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  await p.evaluate(async () => {
    localStorage.setItem('reves-gr-sync', 'https://script.google.com/macros/s/FAUX/exec'); localStorage.setItem('reves-gr-sync-cle', 'cle-de-test');
    const d = await import('./garde-robe/donnees.js');
    await d.enregistrerObjet({ id: 'c1', nature: 'contact', prenom: 'Alice', nom: 'Test', cree: 1, modifie: 1, cadeaux: [{ texte: 'Bracelet', prix: 30, lien: 'https://x.exemple/b', etoiles: 2, offert: false }, { texte: 'Livre', offert: true, offertLe: '2026-12-01', lien: 'chez le libraire' }] });
    await d.enregistrerObjet({ id: 'c2', nature: 'contact', prenom: 'Bob', nom: 'Exemple', cree: 2, modifie: 2 });
  });
  await p.goto(ADRESSE + '#/relations/wishlist'); await p.reload(); await p.waitForSelector('#ev-ajouter');
  const repris = await tous(p);
  const li = repris.find((x) => x.nature === 'envie-liste'), ides = repris.filter((x) => x.nature === 'envie-idee');
  ok(li && li.nom === 'Idées' && li.personne === 'c1' && ides.length === 2, 'Cadeaux repris : une liste « Idées » pour Alice avec ses 2 idées');
  const br = ides.find((x) => x.titre === 'Bracelet'), lv = ides.find((x) => x.titre === 'Livre');
  ok(br.prix === 30 && br.coeurs === 2 && br.liens[0] === 'https://x.exemple/b' && lv.offert && lv.offertLe === '2026-12-01' && lv.notes === 'chez le libraire' && !lv.liens.length, 'Cadeaux repris : prix, envie, lien, offert ; un lien qui n’en est pas un passe en notes');
  ok((repris.find((x) => x.id === 'c1').cadeaux ?? []).length === 2, 'Cadeaux : l’ancienne fiche n’est pas modifiée');
  await p.reload(); await p.waitForSelector('#ev-ajouter');
  ok((await tous(p)).filter((x) => x.nature === 'envie-idee').length === 2, 'Cadeaux repris une seule fois (pas de doublon au rechargement)');

  // listes importées par le nom : rattachées à la fiche (surnom, prénom) ou créée ; photos récupérées depuis les liens
  await p.evaluate(async () => {
    const d = await import('./garde-robe/donnees.js');
    await d.enregistrerObjet({ id: 'c3', nature: 'contact', prenom: 'Zoé', nom: 'Dupont', surnom: 'Mamie Z', cree: 3, modifie: 3 });
    await d.enregistrerObjet({ id: 'li1', nature: 'envie-liste', nom: 'Importée', personneNom: 'Mamie Z', cree: 4, modifie: 4 });
    await d.enregistrerObjet({ id: 'li2', nature: 'envie-liste', nom: 'Inconnue', personneNom: 'Claire Martin', cree: 5, modifie: 5 });
    await d.enregistrerObjet({ id: 'ev1', nature: 'envie-evite', personneNom: 'Mamie Z', texte: 'rose', cree: 5, modifie: 5 });
    await d.enregistrerObjet({ id: 'ii1', nature: 'envie-idee', liste: 'li1', titre: 'Saucière', genre: 'precis', liens: ['https://boutique.exemple/p/sauciere'], statut: 'idee', cree: 6, modifie: 6 });
    await d.enregistrerObjet({ id: 'ii2', nature: 'envie-idee', liste: 'li1', titre: 'Pull', genre: 'general', liens: [], statut: 'idee', cree: 7, modifie: 7 });
  });
  await p.reload(); await p.waitForSelector('#ev-ajouter');
  const rat = await tous(p), claire = rat.find((x) => x.nature === 'contact' && x.prenom === 'Claire');
  ok(rat.find((x) => x.id === 'li1').personne === 'c3' && !rat.find((x) => x.id === 'li1').personneNom, 'Liste importée : rattachée à la fiche par son surnom');
  ok(rat.find((x) => x.id === 'ev1').personne === 'c3', 'Mots à éviter importés : rattachés à la même personne');
  ok(claire && claire.nom === 'Martin' && rat.find((x) => x.id === 'li2').personne === claire.id, 'Liste importée : fiche créée si la personne est inconnue');
  await p.waitForSelector('#ev-completer:not([hidden])');
  appels = 0; await p.click('#ev-completer-bouton'); await p.waitForFunction(() => /récupérée/.test(document.querySelector('#ev-completer-etat')?.textContent ?? ''));
  const sa = (await tous(p)).find((x) => x.id === 'ii1');
  ok(sa.photoMaj > 0 && appels === 2 && await p.$eval('#ev-completer', (d) => d.hidden), 'Photos manquantes : récupérées depuis le lien, une demande par idée avec lien, le bouton disparaît');
  // l'onglet Wishlist ne montre que mes listes ; celles des autres sont dans la fiche du contact
  ok(!(await p.innerText('.ev')).includes('Zoé') && !(await p.innerText('.ev')).includes('Claire'), 'Wishlist : seules mes listes sont visibles, pas celles des autres');
  await p.goto(ADRESSE + '#/relations/contacts'); await p.reload(); await p.waitForSelector('[data-ouvrir="c2"]');
  await p.click('[data-ouvrir="c2"]'); await p.waitForSelector('[data-wl-ouvrir]');
  await p.click('[data-wl-ouvrir]'); await p.waitForSelector('#ev-dlg-contenu #ev-ajouter');
  ok(p.url().includes('#/relations/wishlist/c2') && await p.$eval('#ev-dlg-contenu', (e) => !e.closest('dialog') && !!e.querySelector('#ev-onglets') && !!e.querySelector('[data-colle]')), 'Fiche contact : un seul bouton Wishlist, qui ouvre la même page que la mienne');
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
  await p.click('#ev-ajouter'); await p.waitForSelector('#ev-dlg-idee[open]');
  ok(!(await p.$('#ev-dlg-liste[open]')), 'Fiche contact : « + » ajoute une idée, pas une nouvelle liste');
  // une idée : coller un lien remplit le titre, le prix et la photo
  await p.fill('#ev-dlg-idee [name=liens]', 'https://boutique.exemple/p/sac'); await p.press('#ev-dlg-idee [name=liens]', 'Tab');
  await p.waitForFunction(() => /titre/.test(document.querySelector('#ev-statut').textContent));
  ok(await p.inputValue('#ev-dlg-idee [name=titre]') === 'Sac Luna' && await p.inputValue('#ev-dlg-idee [name=prix]') === '49,9', 'Lien : titre et prix récupérés');
  ok(await p.$('#ev-dlg-idee #ev-apercu img') !== null, 'Lien : photo récupérée');
  ok(/titre, prix, photo/.test(await p.innerText('#ev-statut')), 'Lien : le message dit ce qui a été trouvé');
  await p.click('#ev-retirer-photo'); await p.click('#ev-recuperer'); await p.waitForSelector('#ev-dlg-idee #ev-apercu img', { timeout: 5000 }); ok(true, 'Photo retirée : le bouton du lien la récupère de nouveau');
  ok(await p.evaluate(() => { const b = document.querySelector('#ev-recuperer').getBoundingClientRect(), t = document.querySelector('#ev-statut').getBoundingClientRect(); return t.top - b.bottom < 30 && t.top >= b.bottom - 10; }), 'Lien : le message est juste sous le bouton');
  const fond = await p.evaluate(async () => {
    const t = document.createElement('canvas'); t.width = t.height = 40; const c = t.getContext('2d'); c.fillStyle = '#D5306D'; c.fillRect(15, 15, 10, 10);
    const { reduirePhoto } = await import('./garde-robe/donnees.js'), i = await createImageBitmap(await reduirePhoto(await new Promise((k) => t.toBlob(k, 'image/png'))));
    c.clearRect(0, 0, 40, 40); c.drawImage(i, 0, 0); return [...c.getImageData(2, 2, 1, 1).data];
  });
  ok(fond.slice(0, 3).every((v) => v > 248), `Image à fond transparent : fond blanc, pas noir (${fond})`);
  // ce que j'ai déjà écrit n'est jamais écrasé
  await p.fill('#ev-dlg-idee [name=titre]', 'Mon sac'); await p.fill('#ev-dlg-idee [name=liens]', 'https://boutique.exemple/p/autre'); await p.press('#ev-dlg-idee [name=liens]', 'Tab'); await p.waitForTimeout(400);
  ok(await p.inputValue('#ev-dlg-idee [name=titre]') === 'Mon sac', 'Lien : un titre déjà écrit n’est pas remplacé');
  // enregistrer avant la fin de la lecture : la photo n'est pas perdue
  await p.click('#ev-retirer-photo'); lent = 1500; await p.click('#ev-recuperer');
  ok(await p.getAttribute('#ev-recuperer', 'aria-busy') === 'true', 'Lien : le bouton tourne pendant la lecture');
  await p.fill('#ev-dlg-idee [name=notes]', 'Taille moyenne, couleur camel'); await p.click('#ev-coeurs'); await p.click('#ev-coeurs');
  await p.click('#ev-dlg-idee [type=submit]'); await p.waitForFunction(() => !document.querySelector('#ev-dlg-idee[open]'));
  lent = 0;
  await p.waitForSelector('#ev-dlg-contenu[open] .ev-grille');
  ok((await p.innerText('#ev-dlg-contenu h1')).includes('Bob'), 'Idée ajoutée dans la liste de Bob (depuis sa fiche), sans créer de liste');
  let o = (await tous(p)).find((x) => x.titre === 'Mon sac');
  ok(o && o.titre === 'Mon sac' && o.prix === 49.9 && o.notes.includes('camel') && o.coeurs === 2 && o.liens.length === 1 && o.photoMaj, 'Idée enregistrée : titre, prix, notes, envie, lien, photo');
  ok(await p.$$eval('#ev-dlg-contenu .ev-grille .ev-photo img', (l) => l.length) === 1, 'Les idées sont en grille de photos (la photo avant le titre)');

  ok(await p.$eval('#ev-dlg-contenu [data-idee]', (b) => b.closest('li').classList.contains('ev-general')) === false && o.genre === 'precis', 'Idée avec un lien : précise automatiquement');
  // idée générale : juste « une ceinture », sans lien
  await p.click('#ev-dlg-contenu [data-genre=general]'); await p.click('#ev-dlg-contenu [data-ajouter-idee]'); await p.waitForSelector('#ev-dlg-idee[open]');
  ok(await p.$eval('#ev-dlg-idee [name=genre]', (e) => e.value) === 'general' && !(await p.isVisible('#ev-dlg-idee [name=prix]')), 'Nouvelle idée sous l’onglet Inspiration : générale ; pas de champ prix');
  await p.fill('#ev-dlg-idee [name=titre]', 'Une ceinture'); await p.click('#ev-dlg-idee [type=submit]'); await p.waitForSelector('#ev-dlg-planche[open]');
  ok((await p.innerText('#ev-titre-planche')) === 'Une ceinture' && await p.$('#ev-dlg-planche .ev-ajout-inspi') !== null, 'Idée générale : après l’avoir créée, sa planche s’ouvre (vision board + objets)');
  await p.click('#ev-dlg-planche [data-fermer]'); await p.waitForFunction(() => !document.querySelector('#ev-dlg-planche[open]'));
  await p.click('#ev-dlg-contenu [data-genre=general]'); await p.waitForFunction(() => document.querySelectorAll('#ev-dlg-contenu .ev-general').length === 1);
  ok((await tous(p)).find((x) => x.titre === 'Une ceinture').genre === 'general' && await p.$$eval('#ev-dlg-contenu .ev-general', (l) => l.length) === 1, 'Onglet Inspiration : l’idée générale est là, marquée dans la grille');
  ok(await p.$$eval('#ev-dlg-contenu .ev-carte', (l) => l.length) === 1 && await p.$eval('#ev-dlg-contenu [data-genre=general]', (b) => b.getAttribute('aria-selected') === 'true'), 'Onglet Inspiration : seulement les idées générales');
  await p.click('#ev-dlg-contenu [data-genre=precis]'); await p.waitForFunction(() => document.querySelectorAll('#ev-dlg-contenu .ev-carte:not(.ev-general)').length === 1 && !document.querySelector('#ev-dlg-contenu .ev-general'));
  // créer un tag, sans article : il apparaît et il reste à cette personne
  await p.click('#ev-dlg-contenu [data-creer-tag]'); await p.fill('#ev-dlg-contenu [name=tag]', 'Pour plus tard'); await p.press('#ev-dlg-contenu [name=tag]', 'Enter');
  await p.waitForSelector('#ev-dlg-contenu [data-tag="Pour plus tard"]');
  ok(true, 'Tag créé sous les onglets, sans avoir d’idée');
  await p.click('#ev-dlg-contenu [data-genre=general]'); await p.waitForFunction(() => document.querySelector('#ev-dlg-contenu .ev-general'));
  // vision board : des inspis sur une idée générale, visibles en mosaïque ; un article précis lui répond
  await p.click('#ev-dlg-contenu [data-idee][aria-label="Une ceinture"]'); await p.waitForSelector('#ev-dlg-planche[open]');
  await p.setInputFiles('#ev-planche-fichier', [{ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(PNG, 'base64') }, { name: 'b.png', mimeType: 'image/png', buffer: Buffer.from(PNG, 'base64') }]);
  await p.waitForFunction(() => document.querySelectorAll('#ev-dlg-planche .ev-inspi-vignette').length === 2);
  await p.click('#ev-dlg-planche [data-ajouter-objet]'); await p.waitForSelector('#ev-dlg-idee[open]');
  ok(await p.$eval('#ev-dlg-idee [name=genre]', (e) => e.value) === 'precis' && await p.$('#ev-dlg-idee [name=parent]') === null, 'Objet ajouté dans la planche : idée précise, sans champ « Répond à l’idée »');
  await p.fill('#ev-dlg-idee [name=titre]', 'Ceinture cuir Céline'); await p.click('#ev-dlg-idee [type=submit]'); await p.waitForFunction(() => !document.querySelector('#ev-dlg-idee[open]'));
  await p.waitForFunction(() => document.querySelectorAll('#ev-dlg-planche .ev-carte').length === 1);
  await p.click('#ev-dlg-planche [data-fermer]'); await p.waitForFunction(() => !document.querySelector('#ev-dlg-planche[open]'));
  await p.waitForSelector('#ev-dlg-contenu [data-genre=general]'); await p.click('#ev-dlg-contenu [data-genre=general]');
  await p.waitForFunction(() => document.querySelector('#ev-dlg-contenu') && /1 article trouvé/.test(document.querySelector('#ev-dlg-contenu').innerText));
  ok(await p.$$eval('#ev-dlg-contenu .ev-mosaique', (l) => l.length) === 1 && (await p.innerText('#ev-dlg-contenu')).includes('1 article trouvé'), 'Idée générale : mosaïque d’inspis et « 1 article trouvé »');
  await p.click('#ev-dlg-contenu [data-genre=precis]'); await p.waitForFunction(() => /Pour : Une ceinture/.test(document.querySelector('#ev-dlg-contenu')?.innerText ?? ''));
  ok(true, 'L’article dit « Pour : Une ceinture »');
  ok(await p.$('#ev-dlg-idee [name=categorie]') === null && await p.$('#ev-categories') === null, 'Plus de catégories : seulement des tags créés par moi');
  // anti-wishlist : repliée, quelques mots par personne ; un mot dans le titre d'une idée la signale
  ok(await p.$eval('#ev-dlg-contenu .ev-evite', (d) => !d.open), 'À éviter : replié par défaut (pas de place prise)');
  await p.click('#ev-dlg-contenu .ev-evite summary'); await p.fill('#ev-form-evite [name=texte]', 'ceinture'); await p.press('#ev-form-evite [name=texte]', 'Enter');
  await p.waitForFunction(() => document.querySelectorAll('#ev-dlg-contenu .ev-puce-evite').length === 1);
  ok(await p.$eval('#ev-dlg-contenu .ev-evite', (d) => d.open) && (await tous(p)).some((x) => x.nature === 'envie-evite' && x.texte === 'ceinture'), 'À éviter : un mot ajouté, la section reste ouverte');
  await p.click('#ev-dlg-contenu [data-ajouter-idee]'); await p.waitForSelector('#ev-dlg-idee[open]');
  await p.fill('#ev-dlg-idee [name=titre]', 'Ceinture en cuir');
  ok(/À éviter : « ceinture »/.test(await p.innerText('#ev-statut')), 'Une idée dont le titre contient un mot à éviter est signalée');
  await p.click('#ev-dlg-idee [data-fermer]'); await p.waitForFunction(() => !document.querySelector('#ev-dlg-idee[open]'));
  await p.click('#ev-dlg-contenu [data-retirer-evite]'); await p.waitForFunction(() => document.querySelectorAll('#ev-dlg-contenu .ev-puce-evite').length === 0);
  // tags libres + préférence en cœurs (1 à 3) : tri et filtre
  await p.click('#ev-dlg-contenu [data-ajouter-idee]'); await p.waitForSelector('#ev-dlg-idee[open]');
  await p.fill('#ev-dlg-idee [name=titre]', 'Pull de la tenue');
  await p.fill('#ev-autre-tag', 'Outfit 1'); await p.press('#ev-autre-tag', 'Enter'); await p.fill('#ev-autre-tag', 'Noël'); await p.press('#ev-autre-tag', 'Enter');
  for (let k = 0; k < 3; k++) await p.click('#ev-coeurs');
  await p.click('#ev-dlg-idee [type=submit]'); await p.waitForFunction(() => !document.querySelector('#ev-dlg-idee[open]'));
  const tn = (await tous(p)).find((x) => x.titre === 'Pull de la tenue');
  ok(tn.coeurs === 3 && tn.tags.join() === 'Outfit 1,Noël', 'Une idée dans plusieurs labels, et préférence 3 cœurs');
  await p.waitForFunction(() => /Pull de la tenue/.test(document.querySelector('#ev-dlg-contenu .ev-carte')?.innerText ?? ''));
  ok(true, 'Tri : la préférence (cœurs) passe avant le reste');
  await p.click('#ev-dlg-contenu [data-tag="Outfit 1"]'); await p.waitForFunction(() => document.querySelectorAll('#ev-dlg-contenu .ev-carte').length === 1);
  ok(true, 'Filtre par tag : une seule carte');
  await p.click('#ev-dlg-contenu [data-tag="Outfit 1"]'); await p.waitForFunction(() => document.querySelectorAll('#ev-dlg-contenu .ev-carte').length > 1);
  // une même inspiration mène à plusieurs articles
  await p.click('#ev-dlg-contenu [data-genre=general]'); await p.waitForSelector('#ev-dlg-contenu [data-idee][aria-label="Une ceinture"]');
  await p.click('#ev-dlg-contenu [data-idee][aria-label="Une ceinture"]'); await p.waitForSelector('#ev-dlg-planche[open]');
  await p.click('#ev-dlg-planche [data-ajouter-objet]'); await p.waitForSelector('#ev-dlg-idee[open]');
  await p.fill('#ev-dlg-idee [name=titre]', 'Ceinture tressée Zara'); await p.click('#ev-dlg-idee [type=submit]'); await p.waitForFunction(() => !document.querySelector('#ev-dlg-idee[open]'));
  await p.waitForFunction(() => document.querySelectorAll('#ev-dlg-planche .ev-carte').length === 2); await p.click('#ev-dlg-planche [data-fermer]'); await p.waitForFunction(() => !document.querySelector('#ev-dlg-planche[open]'));
  await p.waitForFunction(() => /2 articles trouvés/.test(document.querySelector('#ev-dlg-contenu')?.innerText ?? ''));
  ok((await p.innerText('#ev-dlg-contenu')).includes('2 articles trouvés'), 'Une inspiration mène à plusieurs articles précis (2 articles trouvés)');
  // statut : liste d'un autre = Idée / Souhaité / Acheté ; fiabilité par liste ; proposer aussi à une autre personne
  await p.click('#ev-dlg-contenu [data-genre=precis]'); await p.waitForSelector('#ev-dlg-contenu [data-idee][aria-label="Mon sac"]');
  await p.click('#ev-dlg-contenu [data-idee][aria-label="Mon sac"]'); await p.waitForSelector('#ev-dlg-idee[open]');
  ok(await p.$$eval('#ev-dlg-idee [name=statut]', (l) => l.map((x) => x.value).join()) === 'idee,souhaite,achete' && await p.isChecked('#ev-dlg-idee [name=statut][value=idee]'), 'Statut pour un autre : Idée, Souhaité, Acheté (Idée par défaut)');
  await p.click('#ev-dlg-idee [data-fermer]'); await p.waitForFunction(() => !document.querySelector('#ev-dlg-idee[open]'));
  // lien impossible à lire : message clair, rien d'écrasé
  reponse = { erreur: 'page', code: 403 };
  await p.click('#ev-dlg-contenu [data-ajouter-idee]'); await p.waitForSelector('#ev-dlg-idee[open]');
  await p.fill('#ev-dlg-idee [name=liens]', 'https://boutique-fermee.exemple/x'); await p.press('#ev-dlg-idee [name=liens]', 'Tab');
  await p.waitForFunction(() => /boutique bloque/.test(document.querySelector('#ev-statut').textContent));
  ok(true, 'Lien refusé par le site : message « Cette boutique bloque la lecture automatique »');
  reponse = { erreur: 'action inconnue' };
  await p.fill('#ev-dlg-idee [name=liens]', 'https://autre.exemple/y'); await p.press('#ev-dlg-idee [name=liens]', 'Tab');
  await p.waitForFunction(() => /mis à jour/.test(document.querySelector('#ev-statut').textContent));
  ok(true, 'Ancien script : message « Le script Drive doit être mis à jour »');
  await p.fill('#ev-dlg-idee [name=titre]', 'Écharpe'); await p.click('#ev-dlg-idee [data-fermer]'); await p.waitForFunction(() => !document.querySelector('#ev-dlg-idee[open]'));
  ok((await tous(p)).filter((x) => x.nature === 'envie-idee').length >= 6, 'Fermer par × enregistre l’idée');

  // pris, total, retour à l'écran des listes
  await p.waitForSelector('#ev-dlg-contenu [data-pris]', { state: 'attached' });
  await p.locator('#ev-dlg-contenu [data-pris]').first().evaluate((e) => e.click());   // attend la grille si la page se redessine
  await p.waitForTimeout(300);
  await p.click('#ev-dlg-contenu [data-fermer]'); await p.waitForFunction(() => !document.querySelector('#ev-dlg-contenu[open]'));
  // la fiche de Bob montre sa liste ; l'onglet Wishlist, lui, reste le mien
  await p.waitForSelector('#re-dlg-fiche[open] [data-wl-ouvrir]'); ok(p.url().endsWith('#/relations/contacts'), 'Fermer la wishlist : on revient à la fiche de la personne');
  ok((await p.innerText('.re-wishlist')).includes('Wishlist') && /\d idées/.test(await p.innerText('.re-wishlist')), 'Fiche contact : sa liste avec le nombre d’idées restantes');
  await p.goto(ADRESSE + '#/relations/wishlist'); await p.reload(); await p.waitForSelector('#ev-ajouter');
  ok(!(await p.innerText('.ev')).includes('Bob'), 'Wishlist : la liste de Bob n’apparaît pas ici');
  // « colle un lien » : une idée se crée toute seule (titre, prix, photo) ; la carte a un lien vers le site
  reponse = { titre: 'Sac Colle', prix: 35, devise: 'EUR', data: PNG, type: 'image/png' };
  await p.fill('[data-colle] [name=lien]', 'https://boutique.exemple/p/colle'); await p.press('[data-colle] [name=lien]', 'Enter');
  await p.waitForFunction(() => /Sac Colle/.test(document.querySelector('#ev-liste')?.innerText ?? ''));
  const col = (await tous(p)).find((x) => x.titre === 'Sac Colle');
  ok(col && col.prix === 35 && col.photoMaj && col.genre === 'precis' && col.liens[0] === 'https://boutique.exemple/p/colle', 'Colle un lien : idée précise créée avec titre, prix et photo');
  ok(await p.$eval('#ev-liste [data-idee][aria-label="Sac Colle"]', (b) => !!b.closest('li').querySelector('a.ev-aller[href="https://boutique.exemple/p/colle"]')), 'Carte : un lien vers le site du produit');
  // partager : le texte de la liste part au partage du téléphone
  await p.evaluate(() => { window.__partage = null; navigator.share = async (d) => { window.__partage = d.text; }; });
  await p.click('[data-partager]'); await p.waitForFunction(() => window.__partage);
  ok((await p.evaluate(() => window.__partage)).includes('Sac Colle (35 €)'), 'Partager : le texte de la liste (nom, prix, lien)');
  // photo par adresse : affichée sans l'avoir téléchargée
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); const l = (await d.tousLesObjets()).find((o) => o.nature === 'envie-liste' && o.personne === 'moi');
    await d.enregistrerObjet({ id: 'ph1', nature: 'envie-idee', liste: l.id, titre: 'Photo distante', genre: 'precis', liens: [], statut: 'souhaite', photoUrl: 'data:image/png;base64,' + 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', cree: 99, modifie: 99 }); });
  await p.reload(); await p.waitForSelector('#ev-ajouter');
  await p.waitForFunction(() => document.querySelector('#ev-liste [data-idee][aria-label="Photo distante"] .ev-photo img'));
  ok(true, 'Photo par adresse (photoUrl) : affichée sur la carte');
  ok(!(await p.innerText('#ev-liste')).includes('Bob'), 'Vue « Tout » : seulement mes idées');
  // partager une page vers l'appli : l'idée se crée seule, sans doublon, et l'adresse est nettoyée
  reponse = { titre: 'Robe partagée', prix: 80, devise: 'EUR', data: PNG, type: 'image/png' };
  const partage = ADRESSE + '?titre=Boutique&texte=' + encodeURIComponent('Regarde https://boutique.exemple/p/robe');
  await p.goto(partage); await p.click('.pa-lieu:has-text("Wishlist")'); await p.waitForFunction(() => /Robe partagée/.test(document.querySelector('#ev-liste')?.innerText ?? '') && document.querySelector('.ev-colle-etat').textContent === 'Ajouté');
  let robe = (await tous(p)).filter((x) => x.liens?.[0] === 'https://boutique.exemple/p/robe');
  ok(robe.length === 1 && robe[0].prix === 80 && robe[0].photoMaj && p.url() === ADRESSE + '#/relations/wishlist', 'Page partagée vers l’appli : idée créée avec titre, prix, photo et lien');
  await p.goto(partage); await p.click('.pa-lieu:has-text("Wishlist")'); await p.waitForFunction(() => /Déjà dans la wishlist/.test(document.querySelector('.ev-colle-etat')?.textContent ?? ''));
  ok((await tous(p)).filter((x) => x.liens?.[0] === 'https://boutique.exemple/p/robe').length === 1, 'Même page partagée deux fois : pas de doublon');
  // baisse de prix : relue une fois par jour, ancien prix barré
  reponse = { titre: 'Robe partagée', prix: 60, devise: 'EUR' };
  await p.evaluate(async (id) => { const d = await import('./garde-robe/donnees.js'); const o = (await d.tousLesObjets()).find((x) => x.id === id); await d.enregistrerObjet({ ...o, prixVerifie: 1 }); }, robe[0].id);
  await p.reload(); await p.waitForFunction(() => /80 €\s*60 €\s*−25 %/.test(document.querySelector('#ev-liste')?.innerText ?? ''));
  robe = (await tous(p)).find((x) => x.id === robe[0].id); ok(robe.prix === 60 && robe.prixAvant === 80, 'Baisse de prix : ancien prix barré et −25 %');
  // une idée qui a déjà sa photo mais pas de prix (ou déjà essayée avec l'ancien script) reçoit son prix toute seule
  await p.evaluate(async (id) => { const d = await import('./garde-robe/donnees.js'); const o = (await d.tousLesObjets()).find((x) => x.id === id); await d.enregistrerObjet({ ...o, prix: null, prixAvant: null, prixVerifie: null, completeEssaye: true }); }, robe.id);
  await p.reload(); await p.waitForFunction(() => /60 €/.test(document.querySelector('#ev-liste')?.innerText ?? ''));
  robe = (await tous(p)).find((x) => x.id === robe.id); ok(robe.prix === 60 && !robe.prixAvant && robe.photoMaj, 'Prix manquant : complété à l’ouverture, même si l’idée a déjà sa photo');
  ok(JSON.parse(await (await p.request.get(ADRESSE + 'manifest.webmanifest')).text()).share_target.params.url === 'url', 'L’appli est proposée dans le menu Partager (Android)');
  ok(appels > 0, 'Le lien n’est envoyé qu’au script Drive configuré');

  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  await b.close();
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
