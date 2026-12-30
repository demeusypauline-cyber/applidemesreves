// Verrouille la palette : aucune nouvelle couleur hexadécimale, aucun dégradé, aucune ombre floue dans les feuilles de style de l'appli.
// Pour ajouter une couleur : la valider avec Pauline, puis l'inscrire dans AUTORISEES. Lancer : node tests/palette-stricte.js
const fs = require('fs'), path = require('path');
const racine = path.join(__dirname, '..');
const AUTORISEES = new Set([
  '#26161E', '#140B10', '#2A0A18', '#8A2F57', '#FFB3CC', '#FFC4D8', '#7A1F4B', '#F0B6CC', '#38202C', '#5A3044', '#FF8A5B', '#F2B632', '#2FB391', '#0F7A5E', '#4AA3F0', '#9B7BF0', '#DCD0FB', '#F9DC6B',   // la palette du 30 décembre 2026 (carte blanche, « je veux que ça soit rose »)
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
  '#5E1B3B',
  '#777',
  '#806B75',
  '#8C7540',
  '#8C8487',
  '#8DBBF2',
  '#927783',
  '#A8124C',
  '#B8E6E3',
  '#B9D7F0',
  '#BBA5B0',
  '#BEDDF4',
  '#BFE3C8',
  '#C96F9A',
  '#C9B8E8',
  '#CFE8C4',
  '#D3D3E6',
  '#D81B66',
  '#D9C9D0',
  '#D9D4D4',
  '#D9D4D6',
  '#E3C994',   // doré champagne, demandé : seulement pour le marque-page des livres en cours
  '#E6B8D4',
  '#ECDCDF',
  '#EEDDE3',
  '#FF7FAE',
  '#F0C29A',
  '#FFF3F7',
  '#F4B6B6',
  '#FFC2B8',
  '#F7DC6F',
  '#FFDFEA',
  '#F8E7ED',
  '#F8EDF2',
  '#F9CFA6',
  '#FBE6A2',
  '#FFF',
  '#FFF3F7',
  '#FFFEFC',
  '#FFFFFF'
]);
const fichiers = ['design-system.css', 'styles.css', 'spotify.css', 'systeme.css', 'rose.css', 'methode-des-j/spotify.css'];
for (const f of fs.readdirSync(path.join(racine, 'garde-robe'))) if (f.endsWith('.css')) fichiers.push('garde-robe/' + f);
const problemes = [];
for (const f of fichiers) {
  const p = path.join(racine, f); if (!fs.existsSync(p)) continue;
  const t = fs.readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of t.matchAll(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g)) if (!AUTORISEES.has(m[0].toUpperCase())) problemes.push(`${f} : couleur ${m[0]} hors palette`);
  if (f !== 'rose.css' && /color-mix\(/.test(t)) problemes.push(`${f} : color-mix interdit (aucun mélange)`);
  if (/gradient\(/.test(f === 'spotify.css' ? t.replaceAll('linear-gradient(var(--sp-haut), var(--sp-page) 200px)', '') : f === 'rose.css' ? t.replace('linear-gradient(var(--sp-haut), var(--sp-page) 280px)', '').replace('linear-gradient(transparent, var(--sp-page) 28px)', '') : t))   // seul dégradé permis : le haut des pages « Spotify » (26 décembre 2026)
    problemes.push(`${f} : dégradé interdit`);
  for (const m of t.matchAll(/box-shadow\s*:\s*([^;}]+)/g)) {
    const v = m[1].trim();
    if (f === 'rose.css' && /^0 (6px 20px|24px 60px) rgb\(42 10 24/.test(v)) continue;   // le + et les fenêtres flottent, comme sur Spotify
    if (/^(none|var\(|inset 0 0 0 |0 0 0 |-?\d+px -?\d+px 0 )/.test(v)) continue;
    problemes.push(`${f} : ombre floue « ${v.slice(0, 50)} »`);
  }
}
const u = [...new Set(problemes)];
console.log(u.length ? 'ÉCHEC palette :\n  ' + u.join('\n  ') : 'OK   Palette stricte respectée');
console.log(u.length ? u.length + ' échec(s)' : 'Tout est bon');
process.exit(u.length ? 1 : 0);
