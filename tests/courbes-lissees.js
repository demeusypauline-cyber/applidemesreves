// Toutes les courbes de l'appli sont lissées : aucun segment droit entre deux mesures, et la courbe ne dépasse jamais ses points.
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'); let ko = 0; const ok = (c, t) => { console.log((c ? 'OK  ' : 'KO  ') + t); if (!c) ko++; };
(async () => {
  const src = fs.readFileSync(path.join(R, 'sante/statistiques.js'), 'utf8'), f = src.slice(src.indexOf('export function lisse'), src.indexOf('/* ----- Sommeil'));
  const { lisse, droite } = await import('data:text/javascript,' + encodeURIComponent(f));
  const pts = [[0, 50], [10, 10], [20, 60], [30, 60], [40, 20]], d = lisse(pts); ok(!d.includes('L') && (d.match(/C/g) ?? []).length === 4, 'Une courbe : que des arrondis');
  const y = d.match(/-?[\d.]+,-?[\d.]+/g).map((x) => +x.split(',')[1]); ok(Math.min(...y) >= 10 && Math.max(...y) <= 60, 'Elle ne dépasse jamais ses points');
  const s = droite([[0, 50], [10, 10], [20, 60], null, [40, 20], [50, 30], [60, 5]], 100, 80), ligne = s.match(/class="sa-ligne[^>]* d="([^"]+)"/)[1]; ok((ligne.match(/M/g) ?? []).length === 2 && !ligne.includes('L'), 'Un jour sans mesure coupe la courbe, sans trait droit');
  // aucun tracé « point à point » ne revient ailleurs
  const lister = (r) => fs.readdirSync(path.join(R, r), { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') || ['node_modules', 'tests', 'outils', 'ocr'].includes(e.name) ? [] : e.isDirectory() ? lister(path.join(r, e.name)) : e.name.endsWith('.js') ? [path.join(r, e.name)] : []));
  const droits = lister('').filter((n) => { const t = fs.readFileSync(path.join(R, n), 'utf8').replace(/if \(pts\.length < 3\) return[^\n]*/, ''); return /\? 'L' : 'M'|<polyline|if \(i\) g\.lineTo/.test(t); }); ok(!droits.length, 'Aucune courbe en traits droits' + (droits.length ? ' : ' + droits.join(', ') : ''));
  console.log(ko ? ko + ' KO' : 'Tout est bon'); process.exit(ko ? 1 : 0);
})();
