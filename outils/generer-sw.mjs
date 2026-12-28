// Écrit dans sw.js la liste des fichiers à pré-cacher et une version calculée sur leur contenu.
// À lancer avant chaque commit : node outils/generer-sw.mjs
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
const racine = new URL('..', import.meta.url).pathname;
const exclus = new Set(['tests', 'node_modules', '.git', 'outils', 'garde-robe/ports-notion.js', 'finances/ocr', 'sw.js', 'CAHIER-DES-CHARGES.md', 'PROMPT.md']);
const dossiersMdj = 'methode-des-j';
const fichiers = [];
(function marcher(d) {
  for (const nom of readdirSync(d)) {
    const chemin = join(d, nom), rel = relative(racine, chemin);
    if (exclus.has(nom) || exclus.has(rel) || rel.startsWith(dossiersMdj + '/tests') || rel.startsWith('methode-des-j/sw.js')) continue;
    if (statSync(chemin).isDirectory()) marcher(chemin);
    else if (/\.(js|css|html|webmanifest|svg|png|woff2)$/.test(nom)) fichiers.push(rel);
  }
})(racine);
fichiers.sort();
const hash = createHash('sha256');
for (const f of fichiers) hash.update(f).update(readFileSync(join(racine, f)));
const version = 'v' + hash.digest('hex').slice(0, 8);
let sw = readFileSync(join(racine, 'sw.js'), 'utf8');
sw = sw.replace(/const VERSION = '[^']*';/, `const VERSION = '${version}';`)
  .replace(/const FICHIERS = \[[\s\S]*?\];/, `const FICHIERS = ['./', ${fichiers.map((f) => `'${f}'`).join(', ')}];`);
writeFileSync(join(racine, 'sw.js'), sw);
console.log(`${fichiers.length} fichiers, version ${version}`);
