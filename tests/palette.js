// Vérifie que chaque couleur utilisée (var(--nom)) existe bien : pas d'ancienne couleur oubliée. Lancer : node tests/palette.js
const fs = require('fs'), path = require('path');
const racine = path.join(__dirname, '..');
const fichiers = [];
(function parcourir(d) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    if (['node_modules', '.git', 'methode-des-j', 'tests', 'outils'].includes(f.name)) continue;
    const p = path.join(d, f.name);
    if (f.isDirectory()) parcourir(p); else if (/\.(js|css|html)$/.test(f.name)) fichiers.push(p);
  }
})(racine);
const textes = fichiers.map((f) => [f, fs.readFileSync(f, 'utf8')]);
const definies = new Set();
for (const [, t] of textes) for (const m of t.matchAll(/(--[\w-]+)\s*:/g)) definies.add(m[1]);
const manquantes = [];
// les tables d'anciennes teintes (converties à la lecture) ne comptent pas
for (const [f, t] of textes) for (const m of t.split('\n').filter((l) => !/ANCIENNES/.test(l)).join('\n').matchAll(/var\((--[\w-]+)\s*\)/g)) if (!definies.has(m[1])) manquantes.push(`${path.relative(racine, f)} : ${m[1]}`);
const uniques = [...new Set(manquantes)];
console.log(uniques.length ? 'ÉCHEC couleurs sans définition :\n  ' + uniques.join('\n  ') : 'OK   Toutes les couleurs utilisées existent');
console.log(uniques.length ? '1 échec(s)' : 'Tout est bon');
process.exit(uniques.length ? 1 : 0);
