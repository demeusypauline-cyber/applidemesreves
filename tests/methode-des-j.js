// Lance les tests de calcul et d'affichage de la Méthode des J (courbe de l'oubli, planning, navigateur). Serveur sur 8765 requis (tests/tout.js le lance).
const { spawnSync } = require('child_process');
const path = require('path');
const dossier = path.join(__dirname, '..', 'methode-des-j', 'tests');
let echecs = 0;
for (const f of ['courbe.js', 'planning.js', 'navigateur.js']) {
  const r = spawnSync('node', [path.join(dossier, f)], { encoding: 'utf8', timeout: 400000, env: process.env });
  const bon = /tout est bon/.test(r.stdout) && r.status === 0;
  console.log((bon ? 'OK  ' : 'FAIL') + ' ' + f);
  if (!bon) { echecs++; console.log((r.stdout.match(/^FAIL.*$/gm) || []).join('\n')); }
}
console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon');
process.exit(echecs ? 1 : 0);
