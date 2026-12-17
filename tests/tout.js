// Lance tous les tests d'un coup (serveur local compris) : node tests/tout.js
// Succès = « Tout est bon » pour chacun. Variable NODE_PATH : le dossier global de node (npm root -g).
const { spawn, spawnSync } = require('child_process');
const fs = require('fs'), path = require('path'), http = require('http');
process.env.NODE_PATH ||= spawnSync('npm', ['root', '-g'], { encoding: 'utf8' }).stdout.trim();
const racine = path.join(__dirname, '..');
const vivant = () => new Promise((ok) => http.get('http://localhost:8765/index.html', (r) => { r.resume(); ok(true); }).on('error', () => ok(false)));
(async () => {
  let serveur = null;
  if (!(await vivant())) { serveur = spawn('python3', ['-m', 'http.server', '8765'], { cwd: racine, stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1200)); }
  const noms = fs.readdirSync(__dirname).filter((f) => f.endsWith('.js') && f !== 'tout.js').sort();
  const echecs = [];
  for (const f of noms) {
    const r = spawnSync('node', [path.join(__dirname, f)], { cwd: racine, encoding: 'utf8', timeout: 420000, env: process.env });
    const bon = /Tout est bon/.test(r.stdout) && r.status === 0;
    console.log((bon ? 'OK    ' : 'ÉCHEC ') + f);
    if (!bon) echecs.push(f);
  }
  serveur?.kill();
  console.log(echecs.length ? `ÉCHEC : ${echecs.join(', ')}` : 'Tout est bon');
  process.exit(echecs.length ? 1 : 0);
})();
