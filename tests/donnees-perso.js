// Aucune liste personnelle reprise dans le code public : ni fonctions de reprise, ni mots de ma liste privée.
// Mes mots à interdire ne sont pas dans le dépôt : variable MOTS_INTERDITS (séparés par « ; ») ou fichier ~/.mots-interdits-reves (un par ligne).
const fs = require('fs'), path = require('path'), os = require('os');
const racine = path.join(__dirname, '..');
let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) echecs++; };
const fichiers = [];
const marcher = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) {
  if (['node_modules', '.git', 'tests', 'outils'].includes(f.name) || f.name.startsWith('.')) continue;
  const p = path.join(d, f.name);
  if (f.isDirectory()) marcher(p); else if (/\.(js|mjs|html|css|gs|json|webmanifest|md)$/.test(f.name) && f.name !== 'sw.js') fichiers.push(p);
} };
marcher(racine);
const lire = (p) => fs.readFileSync(p, 'utf8');
const motifs = [/reprendre(Notion|Bibliotheque|Webtoons|Films|Saisons|GuerreDesClans|Depart)\b/, /ports-notion/, /\bregrouperSagas\b/, /\btitrerSagas\b/];
const fautifs = fichiers.filter((f) => motifs.some((m) => m.test(lire(f)))).map((f) => path.relative(racine, f));
ok(!fautifs.length, 'Aucune fonction de reprise de listes personnelles (' + fautifs.join(', ') + ')');
let mots = (process.env.MOTS_INTERDITS || '').split(';').map((m) => m.trim()).filter(Boolean);
const f = path.join(os.homedir(), '.mots-interdits-reves');
if (fs.existsSync(f)) mots = mots.concat(lire(f).split('\n').map((m) => m.trim()).filter(Boolean));
if (!mots.length) console.log('(pas de liste de mots interdits fournie : contrôle des mots ignoré)');
else {
  const trouves = [];
  for (const p of fichiers) { const t = lire(p).toLowerCase(); for (const m of mots) if (t.includes(m.toLowerCase())) trouves.push(path.relative(racine, p) + ' › ' + m); }
  ok(!trouves.length, 'Aucun mot interdit dans le code (' + trouves.slice(0, 5).join(' ; ') + ')');
}
console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
