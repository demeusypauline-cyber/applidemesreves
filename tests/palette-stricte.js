// Verrouille la palette : aucune nouvelle couleur hexadécimale, aucun dégradé, aucune ombre floue dans les feuilles de style de l'appli.
// Pour ajouter une couleur : la valider avec Pauline, puis l'inscrire dans AUTORISEES. Lancer : node tests/palette-stricte.js
const fs = require('fs'), path = require('path');
const racine = path.join(__dirname, '..');
const AUTORISEES = new Set([
  '#000',
  '#1D0F16',
  '#201820',
  '#2B222B',
  '#332B22',
  '#34232C',
  '#36232D',
  '#38252E',
  '#39815E',
  '#3A2A30',
  '#3B3125',
  '#3E2E39',
  '#432936',
  '#493743',
  '#4A3F28',
  '#4E2B3D',
  '#5A2F46',
  '#72263D',
  '#777',
  '#806B75',
  '#8C7540',
  '#8C8487',
  '#8DBBF2',
  '#927783',
  '#AA1945',
  '#B8E6E3',
  '#B9D7F0',
  '#BBA5B0',
  '#BEDDF4',
  '#BFE3C8',
  '#C96F9A',
  '#C9B8E8',
  '#CFE8C4',
  '#D3D3E6',
  '#D5306D',
  '#D9C9D0',
  '#D9D4D4',
  '#D9D4D6',
  '#E3C994',   // doré champagne, demandé : seulement pour le marque-page des livres en cours
  '#E6B8D4',
  '#ECDCDF',
  '#EEDDE3',
  '#EF92C1',
  '#F0C29A',
  '#F0EDEE',
  '#F4B6B6',
  '#F5E8AA',
  '#F7DC6F',
  '#F8D8E6',
  '#F8E7ED',
  '#F8EDF2',
  '#F9CFA6',
  '#FBE6A2',
  '#FFF',
  '#FFF8F4',
  '#FFFEFC',
  '#FFFFFF'
]);
const fichiers = ['design-system.css', 'styles.css', 'spotify.css'];
for (const f of fs.readdirSync(path.join(racine, 'garde-robe'))) if (f.endsWith('.css')) fichiers.push('garde-robe/' + f);
const problemes = [];
for (const f of fichiers) {
  const p = path.join(racine, f); if (!fs.existsSync(p)) continue;
  const t = fs.readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of t.matchAll(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g)) if (!AUTORISEES.has(m[0].toUpperCase())) problemes.push(`${f} : couleur ${m[0]} hors palette`);
  if (/color-mix\(/.test(t)) problemes.push(`${f} : color-mix interdit (aucun mélange)`);
  if (/gradient\(/.test(f === 'spotify.css' ? t.replaceAll('linear-gradient(var(--sp-haut), var(--sp-page) 300px)', '') : t))   // seul dégradé permis : le haut des pages « Spotify » (26 décembre 2026)
    problemes.push(`${f} : dégradé interdit`);
  for (const m of t.matchAll(/box-shadow\s*:\s*([^;}]+)/g)) {
    const v = m[1].trim();
    if (/^(none|var\(|inset 0 0 0 |0 0 0 |-?\d+px -?\d+px 0 )/.test(v)) continue;
    problemes.push(`${f} : ombre floue « ${v.slice(0, 50)} »`);
  }
}
const u = [...new Set(problemes)];
console.log(u.length ? 'ÉCHEC palette :\n  ' + u.join('\n  ') : 'OK   Palette stricte respectée');
console.log(u.length ? u.length + ' échec(s)' : 'Tout est bon');
process.exit(u.length ? 1 : 0);
