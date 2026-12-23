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
  p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && erreurs.push(m.text()));
  let appels = 0, reponse = { titre: 'Sac Luna', prix: 49.9, devise: 'EUR', data: PNG, type: 'image/png' };
  await p.route('https://script.google.com/**', (r) => { appels++; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(r.request().method() === 'POST' && /apercu/.test(r.request().postData() ?? '') ? reponse : { objets: [] }) }); });
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  await p.evaluate(async () => {
    localStorage.setItem('reves-gr-sync', 'https://script.google.com/macros/s/FAUX/exec'); localStorage.setItem('reves-gr-sync-cle', 'cle-de-test');
    const d = await import('./garde-robe/donnees.js');
    await d.enregistrerObjet({ id: 'c1', nature: 'contact', prenom: 'Alice', nom: 'Test', cree: 1, modifie: 1 });
    await d.enregistrerObjet({ id: 'c2', nature: 'contact', prenom: 'Bob', nom: 'Exemple', cree: 2, modifie: 2 });
  });
  await p.goto(ADRESSE + '#/relations/wishlist'); await p.reload(); await p.waitForSelector('#ev-ajouter');
  ok(/Ma première liste/.test(await p.innerText('.ev')), 'Wishlist : vide au départ');

  // une liste attribuée à Bob
  await p.click('#ev-ajouter'); await p.waitForSelector('#ev-dlg-liste[open]');
  await p.fill('#ev-dlg-liste [name=nom]', 'Noël');
  ok(await p.$$eval('#ev-dlg-liste .gr-puce:not([hidden])', (l) => l.length) === 1, 'Liste : seul « Moi » est visible au départ, pas tous les contacts');
  await p.fill('#ev-dlg-liste [data-cherche]', 'bo'); await p.click('#ev-dlg-liste .gr-puce:not([hidden]):has-text("Bob")');
  await p.click('#ev-dlg-liste [type=submit]'); await p.waitForSelector('#ev-dlg-contenu[open]');
  ok((await p.innerText('#ev-dlg-contenu .ev-pour')).includes('Bob Exemple'), 'Liste attribuée à Bob');

  // une idée : coller un lien remplit le titre, le prix et la photo
  await p.click('#ev-dlg-contenu [data-ajouter-idee]'); await p.waitForSelector('#ev-dlg-idee[open]');
  await p.fill('#ev-dlg-idee [name=liens]', 'https://boutique.exemple/p/sac'); await p.press('#ev-dlg-idee [name=liens]', 'Tab');
  await p.waitForFunction(() => /titre/.test(document.querySelector('#ev-statut').textContent));
  ok(await p.inputValue('#ev-dlg-idee [name=titre]') === 'Sac Luna' && await p.inputValue('#ev-dlg-idee [name=prix]') === '49,9', 'Lien : titre et prix récupérés');
  ok(await p.$('#ev-dlg-idee #ev-apercu img') !== null, 'Lien : photo récupérée');
  ok(/titre, prix, photo/.test(await p.innerText('#ev-statut')), 'Lien : le message dit ce qui a été trouvé');
  // ce que j'ai déjà écrit n'est jamais écrasé
  await p.fill('#ev-dlg-idee [name=titre]', 'Mon sac'); await p.fill('#ev-dlg-idee [name=liens]', 'https://boutique.exemple/p/autre'); await p.press('#ev-dlg-idee [name=liens]', 'Tab'); await p.waitForTimeout(400);
  ok(await p.inputValue('#ev-dlg-idee [name=titre]') === 'Mon sac', 'Lien : un titre déjà écrit n’est pas remplacé');
  await p.fill('#ev-dlg-idee [name=notes]', 'Taille moyenne, couleur camel'); await p.click('#ev-etoiles'); await p.click('#ev-etoiles');
  await p.click('#ev-dlg-idee [type=submit]'); await p.waitForFunction(() => !document.querySelector('#ev-dlg-idee[open]'));
  let o = (await tous(p)).find((x) => x.nature === 'envie-idee');
  ok(o && o.titre === 'Mon sac' && o.prix === 49.9 && o.notes.includes('camel') && o.etoiles === 2 && o.liens.length === 1 && o.photoMaj, 'Idée enregistrée : titre, prix, notes, envie, lien, photo');
  ok((await p.innerText('#ev-dlg-contenu')).includes('boutique.exemple'), 'La carte montre le site du lien');

  // lien impossible à lire : message clair, rien d'écrasé
  reponse = { erreur: 'page', code: 403 };
  await p.click('#ev-dlg-contenu [data-ajouter-idee]'); await p.waitForSelector('#ev-dlg-idee[open]');
  await p.fill('#ev-dlg-idee [name=liens]', 'https://boutique-fermee.exemple/x'); await p.press('#ev-dlg-idee [name=liens]', 'Tab');
  await p.waitForFunction(() => /403/.test(document.querySelector('#ev-statut').textContent));
  ok(true, 'Lien refusé par le site : message « La page répond 403 »');
  reponse = { erreur: 'action inconnue' };
  await p.fill('#ev-dlg-idee [name=liens]', 'https://autre.exemple/y'); await p.press('#ev-dlg-idee [name=liens]', 'Tab');
  await p.waitForFunction(() => /mis à jour/.test(document.querySelector('#ev-statut').textContent));
  ok(true, 'Ancien script : message « Le script Drive doit être mis à jour »');
  await p.fill('#ev-dlg-idee [name=titre]', 'Écharpe'); await p.click('#ev-dlg-idee [data-fermer]'); await p.waitForFunction(() => !document.querySelector('#ev-dlg-idee[open]'));
  ok((await tous(p)).filter((x) => x.nature === 'envie-idee').length === 2, 'Fermer par × enregistre l’idée');

  // pris, total, retour à l'écran des listes
  await p.$$eval('#ev-dlg-contenu [data-pris]', (l) => l[0].click());
  await p.waitForTimeout(300);
  await p.click('#ev-dlg-contenu [data-fermer]'); await p.waitForFunction(() => !document.querySelector('#ev-dlg-contenu[open]'));
  const txt = await p.innerText('.ev');
  ok(txt.includes('Bob Exemple') && txt.includes('Noël') && /1 idée/.test(txt), 'Écran des listes : rangées par personne, avec le nombre d’idées restantes (' + txt.replace(/\s+/g, ' ') + ')');
  ok(appels > 0, 'Le lien n’est envoyé qu’au script Drive configuré');

  // une liste pour moi, passe en premier
  await p.click('#ev-ajouter'); await p.fill('#ev-dlg-liste [name=nom]', 'Pour moi'); await p.click('#ev-dlg-liste [type=submit]'); await p.waitForSelector('#ev-dlg-contenu[open]');
  await p.click('#ev-dlg-contenu [data-fermer]'); await p.waitForFunction(() => !document.querySelector('#ev-dlg-contenu[open]'));
  ok(await p.$$eval('.ev-personne h2', (l) => l.map((x) => x.querySelector(':scope > span:last-child').textContent.trim()).join()) === 'Moi,Bob Exemple', 'Moi en premier, puis les contacts');

  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  await b.close();
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
