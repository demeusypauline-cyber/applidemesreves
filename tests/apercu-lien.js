// Lecture d'une page de boutique par le script Drive (nom, prix, photo) : pages inventées. Lancer : node tests/apercu-lien.js
const vm = require('vm'), fs = require('fs'), path = require('path');
const c = vm.createContext({}); vm.runInContext(fs.readFileSync(path.join(__dirname, '../garde-robe/drive-sync.gs'), 'utf8'), c);
let echecs = 0; const ok = (x, m) => { console.log((x ? 'OK   ' : 'ÉCHEC ') + m); if (!x) echecs++; };
const lire = (h) => c.lireApercu_(h, 'https://boutique.exemple/p/1'), ld = (o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
let r = lire(ld({ '@type': 'BreadcrumbList', price: 3 }) + '<meta property="og:image" content="https://boutique.exemple/logo-og.png"><title>Assiette | Boutique</title>' + ld({ '@type': 'Product', name: 'Assiette &amp; bol', image: ['/a.png?x=1&amp;y=2'], offers: { price: '27.00', priceCurrency: 'EUR' } }));
ok(r.titre === 'Assiette & bol' && r.prix === 27 && r.devise === 'EUR' && r.image === 'https://boutique.exemple/a.png?x=1&y=2', 'Fiche produit : nom, prix, photo du produit et pas le logo');
r = lire(ld({ '@graph': [{ '@type': 'WebPage' }, { '@type': 'ProductGroup', name: 'Pull', image: { url: 'https://x.exemple/p.jpg' }, hasVariant: [{ '@type': 'Product', offers: [{ priceSpecification: { price: 39.9, priceCurrency: 'EUR' } }] }] }] }));
ok(r.prix === 39.9 && r.image === 'https://x.exemple/p.jpg', 'Fiche produit avec variantes');
r = lire('<meta property="og:title" content="Sac"><meta property="og:image" content="//x.exemple/s.jpg"><meta property="product:price:amount" content="1 299,00"><meta property="product:price:currency" content="EUR">');
ok(r.titre === 'Sac' && r.prix === 1299 && r.image === 'https://x.exemple/s.jpg', 'Sans fiche produit : les balises de partage');
r = lire('<title>Article de blog</title>' + ld({ '@type': 'Product', name: 'Null', image: 'https://x.exemple/n.jpg', offers: { price: 'null' } }));
ok(r.prix === null, 'Prix absent : rien d’inventé');
// comme chez Intimissimi : un retour à la ligne dans la fiche produit, et le menu qui montre d'autres articles avant
const menu = '<meta itemprop="price" content="69.9"><h1>Top</h1><span itemprop="price" content="36.90">36,90 €</span>';
r = lire('<script type="application/ld+json">{"@type":"ProductGroup","name":"Top","description":"une\nligne","hasVariant":[{"@type":"Product","image":"not_available","offers":{"price":"36.9"}}]}</script><meta property="og:image" content="/t.jpg">' + menu);
ok(r.prix === 36.9 && r.prixSur && r.image === 'https://boutique.exemple/t.jpg', 'Fiche produit avec un retour à la ligne : bon prix, pas celui du menu');
r = lire(menu); ok(r.prix === 36.9 && !r.prixSur, 'Sans fiche produit : le prix après le titre, noté comme pas sûr');
ok(c.nombre_('1,299.00') === 1299 && c.nombre_('1.299,00 €') === 1299 && c.nombre_('49.9') === 49.9, 'Prix écrits à la française ou à l’anglaise');
console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
