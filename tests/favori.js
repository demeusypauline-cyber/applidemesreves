// Le favori Chrome « wishlist » : essayé pour de vrai sur de fausses boutiques, dont une qui bloque le script. Données inventées.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const A = 'http://localhost:8765/'; let echecs = 0; const ok = (v, t) => { console.log(`${v ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!v) echecs++; };
const code = fs.readFileSync(path.join(__dirname, '../outils/favori-wishlist.txt'), 'utf8').trim();
ok(!/\n/.test(code) && !/[%#]/.test(code) && code.length < 4000, `Code du favori : une seule ligne, sans caractère que Chrome transforme (${code.length} signes)`);
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200"><rect width="900" height="1200" fill="#DB1A6E"/></svg>';
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
const PAGES = {
  '/bottes': `<title>Bottes | Boutique</title>${ld({ '@graph': [{ '@type': 'Product', name: 'Bottes fictives', image: ['https://images.exemple/b.svg'], offers: { '@type': 'Offer', price: '89.99', priceCurrency: 'EUR' } }] })}<h1>Bottes</h1>`,
  '/sac': '<title>Sac fictif - Boutique</title><h1>Sac</h1><span class="product-price">1 249,50 €</span><img src="https://images.exemple/s.svg" width="300" height="400">',
  // comme Intimissimi : fiche avec un retour à la ligne interdit, autres articles avant et après, et couleur changée sur place (l'image officielle reste l'ancienne)
  '/haut': `<title>Haut</title><meta property="og:image" content="https://images.exemple/ABC28X1467-F.svg"><div class="price"><span itemprop="price" content="69.90">69,90 €</span></div><script type="application/ld+json">{"@type":"ProductGroup","name":"Haut l&eacute;ger","description":"a\nb","image":["https://images.exemple/ABC28X1467-M.svg","https://images.exemple/ABC28X1467-F.svg"],"hasVariant":[{"@type":"Product","offers":{"price":"36.9"}}]}</script><h1>Haut</h1>${['ABC28X130-M', 'ABC28X130-F'].map((x) => `<img src="https://images.exemple/${x}.svg" width="380" height="570">`).join('')}<img src="https://images.exemple/ABC28X1467-F.svg" width="180" height="270">`,
  '/haut-sans-fiche': `<title>Haut simple</title><meta property="og:image" content="https://images.exemple/ABC28X130-F.svg"><div class="price"><span itemprop="price" content="69.90">69,90 €</span></div><h1>Haut simple</h1><div class="price">36,90 €</div><img src="https://images.exemple/ABC28X130-M.svg" width="380" height="570"><img src="https://images.exemple/ABC28X130-F.svg" width="380" height="570">`,
  '/mascara': `<title>Mascara fictif</title>${ld({ '@type': 'Product', name: 'Mascara fictif', image: 'https://d1flfk77wl2xk4.cloudfront.net/x/l_p1.svg', offers: { price: '6.57', priceCurrency: 'EUR' } })}`,
  '/ferme': `<title>x</title>${ld({ '@type': 'Product', name: 'Pull fictif', image: 'https://ferme.exemple/p.svg', offers: { price: 30 } })}`,
};
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage(); let script = 0, reponse = { erreur: 'page', code: 403 };
  p.on('pageerror', (e) => ok(false, `erreur ${e.message}`));
  await p.route('https://boutique.exemple/**', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGES[new URL(r.request().url()).pathname] ?? '' }));
  await p.route('https://images.exemple/**', (r) => r.fulfill({ contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: /130-F/.test(r.request().url()) ? SVG.replace('#DB1A6E', '#0000FF') : /130-M/.test(r.request().url()) ? SVG.replace('#DB1A6E', '#00FF00') : SVG }));
  await p.route('https://ferme.exemple/**', (r) => r.fulfill({ contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': 'https://autre.exemple' }, body: SVG }));
  await p.route('https://d1flfk77wl2xk4.cloudfront.net/**', (r) => r.fulfill({ contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': 'https://autre.exemple' }, body: SVG }));   // comme YesStyle : visible, mais interdite de copie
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
  for (const [ch, t] of [['/haut?coul=130', 'Couleur changée sur la page'], ['/haut-sans-fiche', 'Page sans fiche']]) { await favori(ch); const h = (await idees()).find((x) => x.liens[0].endsWith(ch)); ok(h?.prix === 36.9 && h.px?.[2] > 200 && h.px[0] < 60 && h.px[1] < 60 && /^Haut (léger|simple)$/.test(h.titre), `${t} : la bonne photo, le vrai prix (pas celui d'un autre article), le bon nom (${h?.titre}, ${h?.prix}, ${h?.px})`); }
  // réparer un article mal lu : recliquer sur le favori remet le prix et la photo, mais garde une photo choisie par moi
  const abimer = (perso) => p.evaluate(async (perso) => { const d = await import('./garde-robe/donnees.js'), o = (await d.tousLesObjets()).find((x) => /coul=130/.test(x.liens?.[0])), c = new OffscreenCanvas(9, 9); const g = c.getContext('2d'); g.fillStyle = '#DB1A6E'; g.fillRect(0, 0, 9, 9); await d.enregistrerPhoto(o.id, await c.convertToBlob({ type: 'image/jpeg' })); await d.enregistrerObjet({ ...o, prix: 69.9, photoMaj: o.cree + (perso ? 36e5 : 100), modifie: Date.now() }); }, perso);
  const haut = async () => (await idees()).find((x) => /coul=130/.test(x.liens[0]));
  await p.goto(A); await abimer(false); await favori('/haut?coul=130'); let h2 = await haut(); ok(h2.prix === 36.9 && h2.px[2] > 200 && h2.px[0] < 60, 'Article mal lu : recliquer répare le prix et la photo');
  await p.goto(A); await abimer(true); await favori('/haut?coul=130'); h2 = await haut(); ok(h2.prix === 36.9 && h2.px[0] > 190, 'Photo choisie par moi : gardée, seul le prix suit');
  reponse = { erreur: 'page', code: 403 }; await favori('/mascara'); let ma = (await idees()).find((x) => /Mascara/.test(x.titre));
  const vue = async () => { await p.waitForTimeout(500); return p.evaluate((id) => { const i = document.querySelector(`[data-idee="${id}"] .ev-photo img`); return !!i && i.naturalWidth > 0; }, ma.id); };
  ok(ma?.prix === 6.57 && /cloudfront/.test(ma.photoUrl) && await vue(), 'Photo interdite de copie (YesStyle) : montrée depuis son adresse');
  await p.evaluate(async (id) => { const d = await import('./garde-robe/donnees.js'), o = (await d.tousLesObjets()).find((x) => x.id === id); await d.enregistrerObjet({ ...o, photoUrl: null }); }, ma.id);
  await favori('/mascara'); ma = (await idees()).find((x) => x.id === ma.id); ok(/cloudfront/.test(ma.photoUrl) && await vue(), 'Idée déjà là sans photo : recliquer la montre');
  await p.goto(A); await p.evaluate(() => { location.hash = '#favori=' + encodeURIComponent(JSON.stringify({ lien: 'javascript:alert(1)', titre: '<img src=x onerror=alert(1)>', photo: 'data:text/html;base64,AAAA' })); }); await p.waitForSelector('#pa-dlg[open]');
  ok(/Pas de lien/.test(await p.innerText('#pa-dlg')) && (await idees()).length === 8, 'Adresse piégée : refusée, rien n’est ajouté');
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
