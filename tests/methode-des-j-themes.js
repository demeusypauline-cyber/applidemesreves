// Les fichiers clair et sombre de Méthode des J doivent avoir la même logique : seules les couleurs peuvent différer.
const fs = require('fs');
const norm = (s) => s.replace(/\/\*.*?\*\//g, '').replace(/#[0-9a-fA-F]{3,8}\b/g, '#').replace(/rgba?\([^)]*\)/g, 'rgb').replace(/\[\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\]/g, '[c]')
  .replace(/\(Math\.round\((\w+)\) < 3 \|\| Math\.round\(\w+\) >= 5\)/g, 'Math.round($1) < 3').replace(/\s+/g, ' ');
const lignes = (f) => fs.readFileSync('methode-des-j/' + f, 'utf8').split('\n').map(norm);
const a = lignes('app-reves.js'), b = lignes('app-reves-sombre.js');
const ecarts = [];
if (a.length !== b.length) ecarts.push(`nombre de lignes : ${a.length} contre ${b.length}`);
for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) ecarts.push(`ligne ${i + 1}`);
if (ecarts.length) { console.log('FAIL clair et sombre diffèrent autrement que par les couleurs :', ecarts.slice(0, 15).join(', ')); process.exit(1); }
console.log('OK   Méthode des J : même logique en clair et en sombre\nTout est bon');
