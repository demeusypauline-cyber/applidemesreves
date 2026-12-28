// Vérifie que chaque fichier de l'appli est pré-caché par sw.js (sinon un onglet ne s'ouvre pas hors ligne).
const fs = require('fs'), path = require('path');
const sw = fs.readFileSync('sw.js', 'utf8');
const liste = [...sw.match(/const FICHIERS = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
const tous = [];
(function marcher(d) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    if (['tests', 'node_modules', '.git', 'methode-des-j'].includes(f.name)) continue;
    const p = path.join(d, f.name);
    if (f.isDirectory()) marcher(p); else if (/\.(js|css)$/.test(f.name) && f.name !== 'sw.js' && !p.includes('ports-notion') && !p.includes('finances/ocr')) tous.push(p);
  }
})('.');
const manque = tous.filter((p) => !liste.includes(p));
const mdj = ['app-reves.js', 'app-reves-sombre.js', 'integration.js', 'integre.css', 'style-reves.css', 'style-reves-sombre.css'].filter((f) => !liste.includes('methode-des-j/' + f));
if (manque.length || mdj.length) { console.log('FAIL fichiers absents de sw.js :', [...manque, ...mdj].join(', ')); process.exit(1); }
console.log('OK   tous les fichiers sont pré-cachés\nTout est bon');
