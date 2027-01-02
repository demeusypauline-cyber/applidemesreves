// Verrouille la palette : aucune nouvelle couleur hexadécimale, aucun dégradé, aucune ombre floue dans les feuilles de style de l'appli.
// Pour ajouter une couleur : la valider avec Pauline, puis l'inscrire dans AUTORISEES. Lancer : node tests/palette-stricte.js
const fs = require('fs'), path = require('path');
const racine = path.join(__dirname, '..');
const AUTORISEES = new Set([
  '#2B0D1B', '#12050B', '#240612', '#A0144F', '#FFC0DA', '#FFC0DA', '#A5124F', '#FFB3D2', '#48172E', '#6E2A49', '#FF8A5B', '#F2B632', '#2FB391', '#0F7A5E', '#4AA3F0', '#9B7BF0', '#CFE6FC', '#F9DC6B',   // la palette du 30 décembre 2026 (carte blanche, « je veux que ça soit rose »)
  '#000',
  '#12050B',
  '#12050B',
  '#2B0D1B',
  '#332B22',
  '#34232C',
  '#48172E',
  '#48172E',
  '#39815E',
  '#3A2A30',
  '#3B3125',
  '#3E2E39',
  '#48172E',
  '#493743',
  '#4A3F28',
  '#6E2A49',
  '#6E2A49',
  '#A5124F',
  '#777',
  '#806B75',
  '#8C7540',
  '#8C8487',
  '#8DBBF2',
  '#927783',
  '#A5124F',
  '#B8E6E3',
  '#B9D7F0',
  '#BBA5B0',
  '#BEDDF4',
  '#BFE3C8',
  '#C96F9A',
  '#C9B8E8',
  '#CFE8C4',
  '#D3D3E6',
  '#DB1A6E',
  '#D9C9D0',
  '#D9D4D4',
  '#D9D4D6',
  '#E3C994',   // doré champagne, demandé : seulement pour le marque-page des livres en cours
  '#FFC0DA',
  '#ECDCDF',
  '#FFDCEA',
  '#FF5FA2',
  '#F0C29A',
  '#FFF0F6',
  '#F4B6B6',
  '#FF9CC5',
  '#F7DC6F',
  '#FFDCEA',
  '#FFF0F6',
  '#FFF0F6',
  '#F9CFA6',
  '#FBE6A2',
  '#FFF',
  '#FFF0F6',
  '#FFFEFC',
  '#6B4853', '#DDBFCB', '#A8E6C3',   '#B3400E', '#8A5A00', '#C4231B', '#1463AE', '#FF7D6E',   '#FF6FAA', '#FF5FA2', '#C2185F', '#E22C78', '#F5579A', '#EE3A85', '#F75C9E', '#D6246D', '#F4498F', '#C41C62', '#E83580', '#AE1754', '#D42A72',   // le rose vif et les tuiles de l'accueil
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
  if (/gradient\(/.test(f === 'spotify.css' ? t.replaceAll('linear-gradient(var(--sp-haut), var(--sp-page) 210px)', '') : f === 'rose.css' ? t.replace('linear-gradient(var(--sp-haut), var(--sp-page) 210px)', '').replace('linear-gradient(160deg, var(--teinte-haut), var(--teinte))', '').replace('linear-gradient(transparent, var(--sp-page) 28px)', '') : t))   // seul dégradé permis : le haut des pages « Spotify » (26 décembre 2026)
    problemes.push(`${f} : dégradé interdit`);
  for (const m of t.matchAll(/box-shadow\s*:\s*([^;}]+)/g)) {
    const v = m[1].trim();
    if (f === 'rose.css' && /^0 (6px 20px|24px 60px) rgb\(36 6 18/.test(v)) continue;   // le + et les fenêtres flottent, comme sur Spotify
    if (/^(none|var\(|inset 0 0 0 |0 0 0 |-?\d+px -?\d+px 0 )/.test(v)) continue;
    problemes.push(`${f} : ombre floue « ${v.slice(0, 50)} »`);
  }
}
const u = [...new Set(problemes)];
console.log(u.length ? 'ÉCHEC palette :\n  ' + u.join('\n  ') : 'OK   Palette stricte respectée');
console.log(u.length ? u.length + ' échec(s)' : 'Tout est bon');
process.exit(u.length ? 1 : 0);
