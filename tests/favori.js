// Le favori Chrome « wishlist » : essayé pour de vrai sur de fausses boutiques, dont une qui bloque le script. Données inventées.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const A = 'http://localhost:8765/'; let echecs = 0; const ok = (v, t) => { console.log(`${v ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!v) echecs++; };
const code = fs.readFileSync(path.join(__dirname, '../outils/favori-wishlist.txt'), 'utf8').trim();
ok(!/\n/.test(code) && !/[%#]/.test(code) && code.length < 4000, `Code du favori : une seule ligne, sans caractère que Chrome transforme (${code.length} signes)`);
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200"><rect width="900" height="1200" fill="#D5306D"/></svg>';
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
const PAGES = {
  '/bottes': `<title>Bottes | Boutique</title>${ld({ '@graph': [{ '@type': 'Product', name: 'Bottes fictives', image: ['https://images.exemple/b.svg'], offers: { '@type': 'Offer', price: '89.99', priceCurrency: 'EUR' } }] })}<h1>Bottes</h1>`,
  '/sac': '<title>Sac fictif - Boutique</title><h1>Sac</h1><span class="product-price">1 249,50 €</span><img src="https://images.exemple/s.svg" width="300" height="400">',
  '/ferme': `<title>x</title>${ld({ '@type': 'Product', name: 'Pull fictif', image: 'https://ferme.exemple/p.svg', offers: { price: 30 } })}`,
};
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage(); let script = 0, reponse = { erreur: 'page', code: 403 };
  p.on('pageerror', (e) => ok(false, `erreur ${e.message}`));
  await p.route('https://boutique.exemple/**', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGES[new URL(r.request().url()).pathname] ?? '' }));
  await p.route('https://images.exemple/**', (r) => r.fulfill({ contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: SVG }));
  await p.route('https://ferme.exemple/**', (r) => r.fulfill({ contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': 'https://autre.exemple' }, body: SVG }));
  await p.route('https://script.google.com/**', (r) => { if (/"apercu"/.test(r.request().postData() ?? '')) script++; return r.fulfill({ contentType: 'application/json', body: JSON.stringify(/"apercu"/.test(r.request().postData() ?? '') ? reponse : { objets: [] }) }); });
  await p.goto(A); await p.evaluate(() => { localStorage.setItem('reves-gr-sync', 'https://script.google.com/macros/s/FAUX/exec'); localStorage.setItem('reves-gr-sync-cle', 'cle-de-test'); });
  const idees = () => p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); return Promise.all((await d.tousLesObjets()).filter((o) => o.nature === 'envie-idee' && !o.supprime).map(async (o) => { const f = await d.lirePhoto(o.id).catch(() => null); let px = null; if (f) { const i = await createImageBitmap(f), c = new OffscreenCanvas(1, 1).getContext('2d'); c.drawImage(i, 0, 0, 1, 1); px = [...c.getImageData(0, 0, 1, 1).data]; } return { ...o, px }; })); });
  const local = code.replace('https://demeusypauline-cyber.github.io/applidemesreves/', A).replace(/^javascript:/, '');
  const favori = async (chemin) => { await p.goto('https://boutique.exemple' + chemin); await p.evaluate((c) => { setTimeout(() => (0, eval)(c), 0); }, local); await p.waitForSelector('.pa-lieu', { timeout: 15000 }); await p.click('.pa-lieu:has-text("Wishlist")'); await p.waitForSelector('.ev-colle-etat'); await p.waitForTimeout(700); };
  await favori('/bottes?utm_source=pub&coul=noir'); let l = await idees();
  ok(l.length === 1 && l[0].titre === 'Bottes fictives' && l[0].prix === 89.99 && l[0].px?.[0] > 190 && l[0].px[1] < 80, 'Boutique qui bloque : titre, prix et photo arrivent dans la wishlist');
  ok(l[0].liens[0] === 'https://boutique.exemple/bottes?coul=noir' && !script && !/favori/.test(p.url()), 'Lien propre (sans suivi publicitaire), script Drive pas utilisé, adresse nettoyée');
  await favori('/sac'); l = await idees(); const sac = l.find((x) => /Sac/.test(x.titre)); ok(sac?.prix === 1249.5 && sac.px, `Boutique sans fiche produit : prix lu à l’écran, plus grande image (${sac?.prix})`);
  await p.evaluate(async (id) => { const d = await import('./garde-robe/donnees.js'), o = (await d.tousLesObjets()).find((x) => x.id === id); await d.enregistrerPhoto(id, null); await d.enregistrerObjet({ ...o, photoMaj: undefined, prix: null, titre: 'Mon titre' }); }, l.find((x) => /Bottes/.test(x.titre)).id);
  await favori('/bottes?coul=noir'); l = await idees(); const bo = l.find((x) => x.titre === 'Mon titre'); ok(l.length === 2 && bo?.prix === 89.99 && bo.px, 'Idée déjà là sans photo ni prix : complétée, sans doublon, titre gardé');
  await favori('/ferme'); l = await idees(); const pu = l.find((x) => /Pull/.test(x.titre)); ok(pu?.prix === 30 && !pu.px, 'Photo protégée par la boutique : le reste arrive quand même');
  // la boutique protège sa photo du favori : le script la prend tout seul
  reponse = { titre: 'Autre titre', prix: 99, devise: 'EUR', data: PNG, type: 'image/png' };
  await favori('/ferme'); l = await idees(); const pu2 = l.find((x) => /Pull/.test(x.titre)); ok(l.length === 3 && pu2?.px && pu2.prix === 30 && pu2.titre === 'Pull fictif', 'Idée déjà là, photo protégée : le script la complète tout seul, le prix du favori est gardé');
  await favori('/ferme?taille=m'); l = await idees(); const pu3 = l.find((x) => /taille/.test(x.liens[0])); ok(pu3?.px && pu3.prix === 30, 'Nouvelle idée, photo protégée : le script la prend tout seul');
  const n = script; await favori('/bottes?coul=bleu'); ok(script === n, 'Favori complet : le script n’est pas dérangé');
  await p.goto(A); await p.evaluate(() => { location.hash = '#favori=' + encodeURIComponent(JSON.stringify({ lien: 'javascript:alert(1)', titre: '<img src=x onerror=alert(1)>', photo: 'data:text/html;base64,AAAA' })); }); await p.waitForSelector('#pa-dlg[open]');
  ok(/Pas de lien/.test(await p.innerText('#pa-dlg')) && (await idees()).length === 5, 'Adresse piégée : refusée, rien n’est ajouté');
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
