// Tests de la Garde-robe en navigateur simulé (Playwright), sans capture d'écran.
// Lancer depuis la racine du dépôt : python3 -m http.server 8765 (dans un autre terminal), puis node tests/garde-robe.js
// Chaque test remplit la base « reves-garde-robe » avec ses propres données (rien n'est synchronisé : pas d'adresse Drive).
const { chromium, devices } = require('playwright');
const ADRESSE = 'http://localhost:8765/';
let echecs = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'ÉCHEC') + ' ' + m); if (!c) echecs++; };
const jour = (d) => { const x = new Date(); x.setDate(x.getDate() + d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };

// remplit la base (objets + photos) puis recharge l'onglet demandé
async function semer(p, objets, photos = [], hash = '#/garde-robe/stats') {
  await p.goto(ADRESSE + hash); await p.waitForTimeout(300);
  await p.evaluate(async ([objets, photos]) => {
    localStorage.removeItem('reves-gr-sync');
    const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe'); q.onsuccess = () => r(q.result); });
    const t = db.transaction(['objets', 'photos'], 'readwrite'); const s = t.objectStore('objets'); s.clear(); t.objectStore('photos').clear();
    objets.forEach((o) => s.put(o));
    photos.forEach((id) => t.objectStore('photos').put(new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }), id));
    await new Promise((r) => { t.oncomplete = r; });
  }, [objets, photos]);
  await p.reload();
}
const lire = (p, id) => p.evaluate(async (id) => {
  const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe'); q.onsuccess = () => r(q.result); });
  return new Promise((r) => { const g = db.transaction('objets').objectStore('objets').get(id); g.onsuccess = () => r(g.result); });
}, id);
const tous = (p) => p.evaluate(async () => {
  const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe'); q.onsuccess = () => r(q.result); });
  return new Promise((r) => { const g = db.transaction('objets').objectStore('objets').getAll(); g.onsuccess = () => r(g.result); });
});
const debord = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const piece = (i, x) => ({ id: 'x-' + i, intitule: 'Pièce ' + i, statut: 'Dressing', categorie: 'Pull', modifie: 1, cree: 1, ...x });

// un dressing varié : catégories de plusieurs types, couleurs, saisons, occasions, prix, statuts, journal ancien et récent
const VIEUX = Date.now() - 400 * 864e5;
const DRESSING = [
  piece(0, { categorie: 'Pull', couleurs: ['Rose'], saisons: ['Hiver'], occasions: ['Études'], prix: 30, cree: VIEUX }),
  piece(1, { categorie: 'T-shirt', couleurs: ['Noir'], saisons: ['Été'], occasions: ['Études', 'Sport'], prix: 15, cree: VIEUX }),
  piece(2, { categorie: 'Jeans', couleurs: ['Bleu'], saisons: ['Hiver', 'Automne'], occasions: ['Sortie en ville'], prix: 60, cree: VIEUX }),
  piece(3, { categorie: 'Chaussures', couleurs: ['Blanc'], saisons: ['Été'], occasions: ['Sport'], prix: 80, cree: VIEUX }),
  piece(4, { categorie: 'Sac', couleurs: ['Noir'], saisons: ['Printemps'], occasions: ['Gala'], prix: 45, cree: Date.now() }),
  piece(5, { categorie: 'Pyjama', occasions: ['Maison'], cree: VIEUX }),
  piece(6, { statut: 'À vendre', prix: 20 }),
  { id: 'port-' + jour(-2), nature: 'port', date: jour(-2), pieces: ['x-0', 'x-1'], modifie: 1, cree: 1 },
  { id: 'port-' + jour(-300), nature: 'port', date: jour(-300), pieces: ['x-2'], modifie: 1, cree: 1 },
];

(async () => {
  const b = await chromium.launch();
  const erreurs = [];
  const nouvellePage = async (appareil) => { const c = await b.newContext(appareil); const p = await c.newPage(); p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text())); return p; };
  const p = await nouvellePage(devices['Pixel 7']);

  // ---- Stats ----
  await semer(p, DRESSING, ['x-0']);
  await p.waitForSelector('.gr-groupe-stats'); await p.waitForTimeout(800);   // laisse passer un éventuel redessin (reprise des marques au premier affichage)
  ok(await p.$$eval('details', (l) => l.length) === 0, 'Stats : pas de titre déroulant');
  ok(await p.$$eval('.gr-titre-groupe', (l) => l.length) === 0, 'Stats : pas de titre de groupe (Utilisation, Répartition, Argent)');
  const rangee = await p.$eval('ul.gr-rangee', (u) => { const l = [...u.children].map((li) => li.getBoundingClientRect().top); return { ligne: l.every((t) => Math.abs(t - l[0]) < 2), defile: getComputedStyle(u).overflowX }; }).catch(() => null);
  ok(!rangee || (rangee.ligne && rangee.defile === 'auto'), 'Stats : vignettes sur une ligne qui défile de côté');
  ok(await p.$$eval('.gr-stat svg text', (l) => l.every((t) => getComputedStyle(t).stroke === 'none')), 'Stats : chiffres des anneaux sans contour');
  ok(await p.$$eval('.gr-anneau-vue path:not(.gr-part-claire)', (l) => l.every((t) => getComputedStyle(t).stroke === 'none')), 'Stats : parts des anneaux sans bordure (sauf une part blanche, contour fin)');
  {
    const pages = await p.$$eval('.gr-pages-anneau', (l) => l.map((z) => ({ pages: z.querySelectorAll('.gr-page').length, points: z.querySelectorAll('.gr-point').length, detail: [...z.querySelectorAll('[data-vue="detail"] path[data-part]')].map((b) => b.dataset.part) })));
    ok(pages.length === 2 && pages.every((x) => x.pages === 2 && x.points === 2), `Stats : catégorie et couleur en deux pages d'anneaux avec des points (${pages.length})`);
    ok(pages.every((x) => x.detail.length <= 11 && x.detail.length > 1), `Stats : anneau détaillé limité, le reste dans Autres (${pages.map((x) => x.detail.length).join(', ')})`);
    await p.$eval('.gr-pages-anneau .gr-point[data-page="1"]', (b) => b.click()); await p.waitForTimeout(700);
    ok(await p.$eval('.gr-pages-anneau .gr-point[data-page="1"]', (b) => b.getAttribute('aria-current')) === 'true', 'Stats : toucher un point montre la page et l’allume');
  }
  const tuiles = await p.$$eval('.gr-tuile-lien h2', (l) => l.map((e) => e.textContent));
  ok(['Tenue du jour', 'À trier', 'À vendre', 'Sans photo'].every((t) => tuiles.includes(t)), `Stats : tuiles d'action (${tuiles.join(', ')})`);
  await p.click('[data-afaire="trier"]'); await p.waitForSelector('#gr-dlg-afaire[open]');
  const aTrier = await p.$$eval('#gr-dlg-afaire .gr-ligne b', (l) => l.map((e) => e.textContent));
  ok(aTrier.includes('Pièce 2') && aTrier.includes('Pièce 3') && !aTrier.includes('Pièce 5') && !aTrier.includes('Pièce 4'), `À trier : pas portées depuis 6 mois, sans pièce hors stats ni récente (${aTrier.join(', ')})`);
  await p.keyboard.press('Escape'); await p.mouse.click(5, 5); await p.waitForTimeout(200);
  ok(await p.$eval('#gr-dlg-afaire', (d) => d.open), 'Fenêtre : ni Échap ni un toucher à côté ne la ferment');
  await p.click('dialog[open] [data-fermer]');
  const zone = (titre) => `.gr-stat:has(> h2:text-is("${titre}"))`;
  // anneaux sans légende : toucher une part montre son nombre, son nom et son pourcentage au centre
  ok(await p.$$eval('.gr-stat .gr-anneau-zoom .gr-puce-anneau', (l) => l.length) === 0, 'Anneaux : pas de légende');
  ok((await p.$$eval(`${zone('Par catégorie')} [data-vue=""] path[data-part]`, (l) => l.map((e) => e.dataset.part))).join() === 'Hauts,Bas,Chaussures,Autres', 'Par catégorie : anneau des types');
  await p.$eval(`${zone('Par catégorie')} [data-vue=""] path[data-part="Hauts"]`, (e) => e.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  const centre = await p.$eval(`${zone('Par catégorie')} [data-vue=""] svg`, (v) => [...v.querySelectorAll('text')].map((t) => t.textContent));
  ok(centre[1] === 'Hauts' && /^\d+ %$/.test(centre[2]) && centre[0] !== '', `Anneaux : toucher une part montre nombre, nom et % (${centre.join(' / ')})`);
  await p.$eval(`${zone('Par catégorie')} [data-vue=""] path[data-part="Hauts"]`, (e) => e.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  ok((await p.$eval(`${zone('Par catégorie')} [data-vue=""] .gr-anneau-pct`, (t) => t.textContent)) === '', 'Anneaux : retoucher revient au total');
  // occasion : toucher une part montre ses barres possédé / porté
  await p.$eval(`${zone('Par occasion')} path[data-part="Études"]`, (e) => e.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  const barresOcc = await p.$eval(`${zone('Par occasion')} [data-barres="Études"]`, (v) => v.hidden ? [] : [...v.querySelectorAll('.gr-barres li')].map((l) => l.innerText.replace(/\n/g, ' ')));
  ok(barresOcc.length === 2 && barresOcc[0].startsWith('Possédé') && barresOcc[1].startsWith('Porté'), `Par occasion : barres possédé / porté d'une occasion (${barresOcc.join(' ; ')})`);
  // saison : une saison à la fois, la saison en cours au départ
  const saisonDuJour = ['Hiver', 'Hiver', 'Printemps', 'Printemps', 'Printemps', 'Été', 'Été', 'Été', 'Automne', 'Automne', 'Automne', 'Hiver'][new Date().getMonth()];
  ok(await p.$eval('.gr-choix-barres [aria-pressed=true]', (e) => e.textContent) === saisonDuJour, `Par saison : la saison en cours choisie au départ (${saisonDuJour})`);
  await p.click('.gr-choix-barres [data-choix="Été"]');
  ok((await p.$$eval('.gr-choix-barres [data-ligne]:not([hidden])', (l) => l.map((e) => e.dataset.ligne))).join() === 'Été', 'Par saison : une seule saison affichée');
  { const places = []; for (const [i, v] of ['0 %', '7 %', '17 %', '100 %'].entries()) { await p.locator('.gr-choix-barres [data-choix]').nth(i).click(); await p.waitForTimeout(120); places.push(await p.evaluate((x) => { const l = document.querySelector('.gr-choix-barres [data-ligne]:not([hidden])'); l.querySelectorAll('b').forEach((b) => { b.textContent = x; }); return Math.round(l.querySelector('svg').getBoundingClientRect().left * 10); }, v)); }
    ok(new Set(places).size === 1, 'Par saison : l’anneau garde sa place d’une saison à l’autre (' + places.join(', ') + ')'); }
  ok((await p.$eval('[data-bloc=mois] .gr-tuile:not(.gr-tuile-lien)', (e) => e.innerText)).includes('6 pièces'), 'Mois : nombre de pièces avec la valeur du dressing');
  ok(!!(await p.$('.gr-utilisation .gr-repere-anneau')) && !(await p.$eval('.gr-utilisation', (e) => e.innerText)).includes('objectif'), 'Utilisation : repère d’objectif gardé, sans texte « objectif »');
  ok(await debord(p) <= 0, 'Stats téléphone : pas de défilement de côté');
  await p.click('[data-afaire="vinted"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => location.hash) === '#/garde-robe/vente', 'Tuile À vendre : ouvre Vente');

  // ---- Tablette : cartes côte à côte ----
  const t = await nouvellePage({ viewport: { width: 1024, height: 1366 }, hasTouch: true });
  await semer(t, DRESSING); await t.waitForSelector('.gr-groupe-stats');
  const gauches = await t.$$eval('[data-bloc=annee] .gr-stat:has(.gr-pages)', (l) => l.map((e) => Math.round(e.getBoundingClientRect().left)));
  ok(new Set(gauches).size > 1, `Tablette : cartes côte à côte (${gauches.join(', ')})`);
  ok(await debord(t) <= 0, 'Stats tablette : pas de défilement de côté');
  {
    const p2 = await nouvellePage({ ...devices['Pixel 7'] });
    await semer(p2, [{ ...DRESSING[0], intitule: 'Basket caval cuir bordeaux marine et blanche édition limitée' }], [], '#/garde-robe/dressing');
    await p2.waitForSelector('.gr-carte .gr-infos b');
    const nom = await p2.$eval('.gr-carte .gr-infos b', (b) => { const s = getComputedStyle(b); return { cache: s.overflow === 'hidden', lignes: Math.round(b.getBoundingClientRect().height / parseFloat(s.lineHeight)) }; });
    ok(nom.cache && nom.lignes <= 2, `Cartes : un nom long tient sur 2 lignes sans déborder (${nom.lignes})`);
  }
  ok((await t.$$eval('.gr-groupe-stats', (l) => l.map((e) => e.dataset.bloc))).join() === 'jour,semaine,mois,annee', 'Stats : rangées par fréquence (jour, semaine, mois, année)');

  // ---- Changement rapide d'onglet : un ancien chargement ne remplace pas l'onglet affiché ----
  await p.goto(ADRESSE + '#/garde-robe/stats'); await p.evaluate(() => { location.hash = '#/garde-robe/wishlist'; });
  await p.waitForTimeout(800);
  ok(await p.$$eval('#contenu #gr-stats', (l) => l.length) === 0, 'Onglets rapides : Stats ne s’affiche pas dans Wishlist');

  // ---- Mes listes ----
  await semer(p, [...DRESSING, { id: 't-1', nature: 'tenue', statut: 'Faite', pieces: ['x-0'], occasions: ['Études'], modifie: 1, cree: 1 }], [], '#/parametres/garde-robe');
  await p.waitForSelector('.ml-ligne');
  const ouvrir = async (liste, v) => { await p.click(`[data-partie=${liste}]`); await p.click(`[data-ouvre="${liste}:${v}"]`); };   // une ligne touchée s'ouvre
  const nom = (liste, v) => `.gr-ligne-liste[data-liste="${liste}"]:has([name=nom][value="${v}"])`;
  const renommer = async (liste, ancien, nouveau) => { await ouvrir(liste, ancien); const e = await p.$(`${nom(liste, ancien)} [name=nom]`); await e.fill(nouveau); await e.press('Tab'); await p.waitForTimeout(300); };
  await renommer('categories', 'Pull', 'Pull-over');
  ok((await lire(p, 'x-0')).categorie === 'Pull-over', 'Mes listes : renommer une catégorie met à jour les pièces');
  await ouvrir('categories', 'Jeans'); await p.click(`${nom('categories', 'Jeans')} [data-action=supprimer]`); await p.waitForTimeout(300);
  ok((await p.$eval('#gr-etat-listes', (e) => e.textContent)).includes('1 pièce') && await p.$(nom('categories', 'Jeans')) !== null, 'Mes listes : une catégorie utilisée ne se supprime pas');
  await renommer('occasions', 'Études', 'Cours');
  ok((await lire(p, 't-1')).occasions[0] === 'Cours' && (await lire(p, 'x-1')).occasions.includes('Cours'), 'Mes listes : renommer une occasion met à jour pièces et tenues');
  await p.click('[data-partie=regles]'); await p.fill('.gr-ajout-liste[data-liste="regles-haut"] input', 'Matière naturelle'); await p.press('.gr-ajout-liste[data-liste="regles-haut"] input', 'Enter'); await p.waitForTimeout(300);
  await p.click('[data-partie=seuils]'); await p.fill('[name=objectif]', '70'); await p.press('[name=objectif]', 'Tab'); await p.waitForTimeout(300);
  const reglages = await lire(p, 'reglages-garde-robe');
  ok(reglages?.nature === 'reglages' && reglages.objectif === 70 && reglages.regles.haut.includes('Matière naturelle'), 'Mes listes : enregistrées avec les objets (synchronisées)');
  ok(await debord(p) <= 0, 'Mes listes : pas de défilement de côté');
  await p.goto(ADRESSE + '#/garde-robe/stats'); await p.waitForSelector('.gr-utilisation');
  ok(!(await p.$eval('.gr-utilisation', (e) => e.innerText)).includes('objectif'), 'Mes listes : les stats n’affichent plus d’objectif');

  // ---- Import : ajouter ou remplacer tout ----
  const sauvegarde = Buffer.from(JSON.stringify({ format: 'garde-robe-1', objets: [piece(0, { intitule: 'Ancien pull', modifie: 5 }), piece(9, { intitule: 'Pièce de la sauvegarde' })], photos: {} }));
  const importer = async (choix) => {
    await semer(p, [piece(0, { intitule: 'Pull actuel', modifie: Date.now() }), piece(8, { intitule: 'Seulement ici' })], [], '#/parametres/sauvegarde');
    await p.waitForSelector('#gr-importer', { state: 'attached' });
    await p.setInputFiles('#gr-importer', { name: 'sauvegarde.json', mimeType: 'application/json', buffer: sauvegarde });
    await p.waitForTimeout(500);
  };
  await importer('ajouter');
  ok((await lire(p, 'x-8'))?.intitule === 'Seulement ici' && (await lire(p, 'x-9'))?.intitule === 'Pièce de la sauvegarde' && (await lire(p, 'x-0')).intitule === 'Pull actuel', 'Import « Ajouter » : fusionne, la version la plus récente reste');
  ok(!(await p.$('#gr-dlg-import')) && !(await lire(p, 'x-8'))?.supprime, 'Import : plus de « Remplacer tout », rien n’est supprimé');

  // ---- Fiche de vie d'une pièce, tenues, vente, achat, recherche ----
  const T = { id: 't-a', nature: 'tenue', intitule: 'Tenue cours', statut: 'Faite', pieces: ['x-0', 'x-1', 'x-6'], modifie: 1, cree: 1 };
  const portT = { id: 'port-' + jour(-1), nature: 'port', date: jour(-1), tenue: 't-a', pieces: ['x-0', 'x-1'], modifie: 1, cree: 1 };
  await semer(p, [...DRESSING.filter((o) => !o.id.startsWith('port-' + jour(-2))), T, portT, { id: 'port-' + jour(5), nature: 'port', date: jour(5), pieces: ['x-0'], modifie: 1, cree: 1 }], [], '#/garde-robe/dressing');
  await p.waitForSelector('.gr-carte[data-id="x-0"]'); await p.waitForTimeout(500);
  await p.click('.gr-carte[data-id="x-0"]'); await p.waitForSelector('#gr-dlg-objet[open] .gr-vie-chiffres');
  const vie = await p.$$eval('#gr-dlg-objet .gr-vie-chiffre', (l) => l.map((e) => e.innerText.replace(/\n/g, ' ')));
  ok(vie[0] === '1× portée' && vie[2].startsWith('30') && !vie[1].startsWith('—'), `Fiche de vie : ports (sans les tenues prévues), dernière fois, coût par utilisation (${vie.join(' | ')})`);
  ok((await p.$eval('#gr-dlg-objet .gr-vie-tenues', (e) => e.innerText)).includes('Tenue cours'), 'Fiche de vie : tenues où la pièce est');
  await p.click('#gr-composer'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => location.hash) === '#/garde-robe/tenues' && await p.evaluate(() => sessionStorage.getItem('reves-tenue-brouillon')) === null, 'Composer avec cette pièce : ouvre Tenues avec la pièce');
  await p.click('#gr-mes-tenues'); await p.waitForSelector('#gr-liste-tenues .gr-carte');
  const carteT = await p.$eval('#gr-liste-tenues .gr-carte', (e) => e.innerText.replace(/\n/g, ' '));
  ok(carteT.includes('1×') && await p.$('#gr-liste-tenues .gr-incomplete') !== null, `Tenues : ports, dernière fois et signal « pièce plus au dressing » (${carteT})`);
  await p.click('#gr-retour-tenues'); await p.waitForSelector('.gr-compositeur');
  // Tenues : plus de statut à choisir ; pièces à acheter ; accessoires filtrés ; collants proposés avec une jupe
  {
    const ENV = piece(90, { categorie: 'Jupe', statut: 'Shopping', intitule: 'Jupe envie' });
    const COL = piece(91, { categorie: 'Collants', intitule: 'Collants noirs' });
    const T2 = { id: 't-env', nature: 'tenue', intitule: 'Tenue envie', pieces: ['x-0', 'x-90'], saisons: ['Hiver'], listes: ['Soirées'], occasions: ['Études'], modifie: 1, cree: 2 };
    await semer(p, [...DRESSING.filter((o) => o.id !== 'port-' + jour(0)), ENV, COL, T2, { id: 'port-' + jour(0), nature: 'port', date: jour(0), pieces: ['x-0', 'x-1'], modifie: 1, cree: 1 }], [], '#/garde-robe/tenues');
    await p.waitForSelector('#gr-mes-tenues'); await p.waitForSelector('#gr-semainier-tenues .gr-sem-auj .gr-sem-piece');
    ok(await p.$$eval('#gr-semainier-tenues .gr-sem-auj .gr-sem-piece', (l) => l.length) === 2, 'Tenues : le semainier des tenues du jour est dans l’onglet Tenues');
    await p.goto(ADRESSE + '#/garde-robe/stats'); await p.reload(); await p.waitForSelector('.gr-stat'); await p.waitForTimeout(600);
    ok(await p.$('.gr-journal') === null, 'Stats : plus de semainier (il est dans Tenues)');
    const pal = await p.evaluate(async () => { const m = await import('/garde-robe/palettes.js'); return { b: m.palettesDe({ couleurs: ['Bordeaux'] }), r: m.palettesDe({ couleurs: ['Rose'] }), n: m.palettesDe({ couleurs: ['Écru'] }), h: m.htmlPalettes().includes('Bois de rose') }; });
    ok(pal.b.includes('Hiver') && !pal.r.length && pal.n.includes('Neutres') && pal.h, 'Palettes : Bordeaux est dans Hiver, Écru dans Neutres, Rose hors palette');
    ok(/^\d+ \/ \d+$/.test(await p.$eval('[data-afaire="palette"] b', (e) => e.textContent)), 'Stats : tuile « Dans ma palette »');
    await p.click('[data-afaire="palette"]'); await p.waitForSelector('#gr-dlg-afaire[open] .gr-palettes');
    const tp = await p.$eval('#gr-dlg-afaire', (e) => e.innerText);
    ok(tp.includes('Hors de ma palette') && tp.includes('Dans ma palette') && tp.includes('Neutres'), 'Stats : la liste montre mes palettes, les pièces hors palette puis celles dans ma palette');
    await p.click('#gr-dlg-afaire [data-fermer]'); await p.waitForSelector('#gr-dlg-afaire:not([open])', { state: 'attached' });
    ok(/^\d+ \/ \d+$/.test(await p.$eval('[data-afaire="tenue"] b', (e) => e.textContent)), 'Stats : tuile « Dans une tenue » (pièces dans une tenue / pièces du dressing)');
    await p.click('[data-afaire="tenue"]'); await p.waitForSelector('#gr-dlg-afaire[open]');
    const tt = await p.$eval('#gr-dlg-afaire', (e) => e.innerText);
    ok(tt.includes('Sans tenue') && tt.includes('Dans une tenue') && tt.indexOf('Sans tenue') < tt.indexOf('Dans une tenue'), 'Stats : la liste montre d’abord les pièces sans tenue, puis celles qui ont une tenue');
    await p.click('dialog[open] [data-fermer]');
    await p.goto(ADRESSE + '#/garde-robe/tenues'); await p.reload(); await p.waitForSelector('#gr-mes-tenues'); await p.click('#gr-mes-tenues'); await p.waitForSelector('#gr-liste-tenues .gr-carte');
    const c2 = await p.$eval('#gr-liste-tenues .gr-carte', (e) => e.innerText.replace(/\n/g, ' '));
    const titres = await p.$$eval('#gr-liste-tenues .gr-titre-groupe h2', (l) => l.map((e) => e.innerText));
    ok(/hiver/i.test(c2) && !/études/i.test(c2) && titres.includes('Soirées') && !(await p.$('#gr-dlg-tenues')) && /à acheter/i.test(c2) && await p.$('#gr-liste-tenues .gr-incomplete') === null, `Tenue avec une envie : page « Mes tenues » : rangée par liste (Soirées), statut et saison visibles, plus d’occasion, pas « incomplète » (${c2})`);
    await p.click('#gr-liste-tenues .gr-carte'); await p.waitForTimeout(900);
    ok(!(await p.$eval('.gr-compositeur', (e) => e.innerText)).includes('Pas commencée') && await p.$('.gr-compositeur input[name="statut"]') === null, 'Tenue : plus de champ Statut');
    ok(await p.$('.gr-compositeur input[name="nouvelleListe"]') !== null && !(await p.$eval('.gr-compositeur', (e) => e.innerText)).includes('Occasions'), 'Tenue : des listes à nommer, plus d’occasions');
    ok(await p.$('.gr-compo-rangee[data-role="bas"] .gr-a-acheter') !== null, 'Tenue : une pièce à acheter (envie) peut être choisie, avec son repère');
    await p.waitForSelector('#gr-collants:not([hidden])');
    ok((await p.$eval('#gr-collants', (e) => e.innerText)).includes('Collants noirs'), 'Tenue : avec une jupe en hiver, les collants sont proposés');
    await p.click('#gr-collants [data-collant]'); await p.waitForTimeout(200);
    ok((await p.$eval('#gr-pieces', (e) => e.innerText)).includes('Collants noirs') && await p.$('#gr-collants:not([hidden])') === null, 'Tenue : un toucher ajoute les collants aux accessoires');
    await p.click('#gr-choisir'); await p.waitForSelector('#gr-dlg-pieces[open] .gr-carte-choix');
    const choix = await p.$$eval('#gr-dlg-pieces .gr-carte-choix', (l) => l.map((e) => e.innerText.replace(/\n/g, ' ')));
    ok(choix.length >= 2 && choix.every((t) => /Sac|Collants/.test(t)) && !choix.some((t) => /Pull|Jeans|T-shirt/.test(t)), `Accessoires : seulement sacs, bijoux, ceintures, collants (${choix.join(' | ')})`);
    await p.click('dialog[open] [data-fermer]');
  }
  // vendre : champs prix récupéré / date / plateforme, puis total Vendu réel
  await p.goto(ADRESSE + '#/garde-robe/vente'); await p.waitForSelector('.gr-ligne[data-id="x-6"]');
  await p.click('.gr-ligne[data-id="x-6"]'); await p.waitForSelector('#gr-dlg-objet[open]');
  ok(await p.$eval('#gr-champs-vente', (e) => e.hidden), 'Vente : champs de vente cachés tant que ce n’est pas Vendu');
  await p.selectOption('#gr-dlg-objet [name=statut]', 'Vendu');
  ok(await p.$eval('[name=dateVente]', (e) => e.value) !== '', 'Vente : date de vente remplie à aujourd’hui');
  await p.fill('[name=prixVente]', '12'); await p.fill('[name=plateforme]', 'Vinted');
  await p.click('#gr-dlg-objet [value=enregistrer]'); await p.waitForTimeout(400);
  await p.click('[data-vue="Vendu"]'); await p.waitForTimeout(300);
  ok((await p.$eval('#gr-total', (e) => e.innerText)).includes('12') && (await p.$eval('.gr-ligne[data-id="x-6"]', (e) => e.innerText)).includes('Vinted'), 'Vente : total Vendu = argent vraiment récupéré');
  // acheter : prix payé
  await semer(p, [piece(20, { statut: 'Shopping', categorie: 'Sac', prix: 60 })], [], '#/garde-robe/wishlist');
  await p.waitForSelector('.gr-ligne[data-id="x-20"]'); await p.click('.gr-ligne[data-id="x-20"]'); await p.waitForSelector('#gr-dlg-achat[open]');
  await p.fill('[name=prixPaye]', '45'); await p.click('#gr-acheter'); await p.waitForTimeout(400);
  const achete = await lire(p, 'x-20');
  ok(achete.statut === 'Dressing' && achete.prix === 45 && achete.prixAffiche === 60, 'Achat : prix payé gardé, prix affiché conservé');
  // une seule wishlist pour toutes mes envies : puces par type
  await semer(p, [piece(21, { statut: 'Shopping', type: 'Vêtement' }), piece(22, { statut: 'Shopping', type: 'Tech', intitule: 'Ordinateur', categorie: '' })], [], '#/garde-robe/wishlist');
  await p.waitForSelector('[data-type="Tech"]'); await p.click('[data-type="Tech"]'); await p.waitForTimeout(200);
  ok((await p.$$eval('.gr-ligne', (l) => l.map((e) => e.dataset.id))).join() === 'x-22', 'Wishlist : envies hors vêtements, filtre par type');
  await p.click('#gr-ajouter'); await p.waitForSelector('#gr-dlg-objet[open]');
  ok(await p.$('#gr-dlg-objet [name=type][value="Tech"]:checked'), 'Wishlist : une nouvelle envie prend le type filtré');
  await p.click('#gr-dlg-objet [data-fermer]');
  // recherche élargie
  await semer(p, DRESSING, [], '#/garde-robe/dressing'); await p.waitForSelector('#gr-recherche');
  await p.fill('#gr-recherche', 'gala'); await p.waitForTimeout(300);
  ok((await p.$$eval('.gr-carte', (l) => l.map((e) => e.dataset.id))).join() === 'x-4', 'Recherche : trouve par occasion');
  await p.goto(ADRESSE + '#/garde-robe/stats'); await p.waitForSelector('.gr-utilisation');
  ok((await p.$eval('.gr-utilisation', (e) => e.innerText)).includes('2 jours notés'), 'Utilisation : nombre de jours notés');

  // ---- Linge : Propre, Déjà porté, Au lavage (un seul état de lavage) ----
  const V = (i, x) => piece(i, { type: 'Vêtement', ...x });
  await semer(p, [V(30), V(31, { linge: 'Au lavage' }), V(33), piece(32, { type: 'Bijou', categorie: 'Sac' })], [], '#/garde-robe/dressing');
  await p.waitForSelector('.gr-carte[data-id="x-31"]'); await p.waitForTimeout(500);
  ok(await p.$eval('.gr-carte[data-id="x-31"]', (e) => e.innerText.toLowerCase().includes('au lavage')) && !(await p.$eval('.gr-carte[data-id="x-30"]', (e) => e.innerText.toLowerCase().includes('propre'))), 'Linge : étiquette sur la carte (rien pour une pièce propre)');
  await p.click('.gr-carte[data-id="x-32"]'); await p.waitForSelector('#gr-dlg-objet[open]');
  ok(await p.$eval('#gr-linge', (e) => e.hidden), 'Linge : pas pour un bijou');
  await p.click('dialog[open] [data-fermer]'); await p.waitForTimeout(200);
  // ceintures et sacs : comme les chaussures, jamais d'état de linge
  { const r = await p.evaluate(async () => { const { aDuLinge } = await import('./garde-robe/listes.js'); return ['Ceintures', 'Sac', 'Sac à main', 'Ceinture', 'Pull', 'Sacoche', undefined].map((c) => aDuLinge('Vêtement', c)).join(); }); ok(r === 'false,false,false,false,true,true,true', 'Ceintures et sacs : pas de linge (' + r + ')'); }
  // chaussures : jamais « Déjà porté » ni « Au lavage », même si la fiche en garde un ancien
  { await semer(p, [V(30), V(31, { linge: 'Au lavage' }), V(33), V(34, { categorie: 'Chaussures', linge: 'Déjà porté' }), V(35, { categorie: 'Chaussures' }), piece(32, { type: 'Bijou', categorie: 'Sac' })], [], '#/garde-robe/dressing'); await p.waitForSelector('.gr-carte[data-id="x-34"]'); await p.waitForTimeout(400);
    ok(!(await p.$('.gr-carte[data-id="x-34"] .gr-linge')) && !!(await p.$('.gr-carte[data-id="x-31"] .gr-linge')), 'Chaussures : pas d’étiquette de linge');
    await p.click('.gr-carte[data-id="x-34"]'); await p.waitForSelector('#gr-dlg-objet[open]'); const cache = await p.$eval('#gr-linge', (e) => e.hidden);
    const change = async (c) => { await p.$eval('#gr-dlg-objet [name=categorie]', (e, c) => { e.value = c; e.dispatchEvent(new Event('change', { bubbles: true })); }, c); return p.$eval('#gr-linge', (e) => e.hidden); };
    ok(cache && !(await change('Pull')) && await change('Chaussures'), 'Chaussures : pas de linge dans la fiche, il suit la catégorie choisie'); await p.click('#gr-dlg-objet [data-fermer]'); await p.waitForTimeout(400);
    const l = await p.evaluate(async () => { const { auLinge } = await import('./garde-robe/linge.js'); return auLinge(await (await import('./garde-robe/donnees.js')).objetsVisibles()).map((o) => o.id).join(); }); ok(l === 'x-31', 'Chaussures : absentes de la fenêtre Linge (' + l + ')'); }
  await p.click('.gr-carte[data-id="x-30"]'); await p.waitForSelector('#gr-dlg-objet[open]');
  await p.click('#gr-linge .gr-puce:has(input[value="Au lavage"])'); await p.click('#gr-dlg-objet [value=enregistrer]'); await p.waitForTimeout(400);
  ok((await lire(p, 'x-30')).linge === 'Au lavage', 'Linge : changé depuis la fiche');
  // saisons : chacune sa couleur dans la fiche, en clair et en sombre
  await p.click('.gr-carte[data-id="x-30"]'); await p.waitForSelector('#gr-dlg-objet[open]');
  for (const th of ['clair', 'sombre']) { const avant = await p.evaluate((th) => { const a = document.documentElement.dataset.theme; document.documentElement.dataset.theme = th; return a; }, th);
    const c = await p.evaluate(() => [...document.querySelectorAll('#gr-dlg-objet .gr-puce:has([name=saisons])')].map((e) => { e.style.transition = 'none'; const i = e.querySelector('input'), a = i.checked; i.checked = true; const f = getComputedStyle(e).backgroundColor; i.checked = false; const g = getComputedStyle(e); const r = [f, g.backgroundColor === f || g.color === f]; i.checked = a; return r; }));
    ok(c.map((x) => x[0]).join() === 'rgb(207, 232, 196),rgb(249, 220, 107),rgb(240, 194, 154),rgb(190, 221, 244)' && c.every((x) => x[1]), `Saisons en couleur, choisies ou non (${th})`);
    await p.evaluate((a) => { document.documentElement.dataset.theme = a; }, avant); }
  await p.click('#gr-dlg-objet [data-fermer]'); await p.waitForTimeout(300);
  await p.click('#gr-tenue-du-jour'); await p.waitForSelector('#gr-dlg-jour[open] #gr-jour-vetements input');
  ok(!(await p.$('#gr-dlg-jour input[value="x-31"]')), 'Tenue du jour : les habits au lavage sont exclus');
  for (const id of ['x-35', 'x-33']) { const c = await p.$(`#gr-dlg-jour input[value="${id}"]`); if (!(await c.isChecked())) await c.evaluate((e) => e.closest('label').click()); await p.waitForTimeout(300); }
  const enHaut = await p.$eval('#gr-jour-vetements', (z) => ({ titre: z.querySelector('h2')?.textContent, ids: [...z.querySelector('ul').querySelectorAll('input')].map((i) => i.value) }));
  ok(enHaut.titre === 'Choisis' && ['x-33'].every((id) => enHaut.ids.includes(id)) && enHaut.ids.length === enHaut.ids.filter((id) => id).length, `Tenue du jour : les habits choisis passent en haut (${enHaut.titre} : ${enHaut.ids.join(', ')})`);
  await p.click('#gr-dlg-jour [type=submit]'); await p.waitForTimeout(500);
  ok(!(await lire(p, 'x-35')).linge, 'Chaussures portées aujourd’hui : aucun état de linge'); ok((await lire(p, 'x-33')).linge === 'Déjà porté' && (await lire(p, 'x-31')).linge === 'Au lavage', 'Linge : la tenue du jour passe les pièces propres à « Déjà porté »');
  { const avant = (await tous(p)).filter((o) => o.nature === 'port').length;
    await p.click('#gr-tenue-du-jour'); await p.waitForSelector('#gr-dlg-jour[open] #gr-occasions'); await p.fill('#gr-dlg-jour [name=date]', '2020-01-02'); await p.evaluate(() => document.querySelector('#gr-dlg-jour').close());
    await p.click('#gr-tenue-du-jour'); await p.waitForSelector('#gr-dlg-jour[open] #gr-occasions'); await p.waitForTimeout(200); await p.click('#gr-dlg-jour [data-fermer]'); await p.waitForTimeout(300);
    ok((await tous(p)).filter((o) => o.nature === 'port').length === avant, 'Tenue du jour : ouvrir puis fermer ne note rien'); }
  // plusieurs tenues le même jour : cours, sport, pyjama
  await p.goto(ADRESSE + '#/garde-robe'); await p.waitForSelector('#gr-tenue-du-jour'); await p.click('#gr-tenue-du-jour'); await p.waitForSelector('#gr-dlg-jour[open] #gr-occasions');
  await p.click('#gr-occasions [data-occasion="Sport"]'); await p.waitForTimeout(300);
  ok(await p.getAttribute('#gr-occasions [data-occasion="Sport"]', 'aria-pressed') === 'true' && await p.$eval('#gr-titre-jour', (e) => e.textContent === 'Tenue du jour' && e.scrollWidth <= e.clientWidth + 1), 'Tenue du jour : choix de l’occasion (Sport)');
  await p.click('#gr-dlg-jour [type=submit]'); await p.waitForTimeout(500);
  await p.click('#gr-tenue-du-jour'); await p.waitForSelector('#gr-dlg-jour[open] #gr-occasions'); await p.click('#gr-occasions [data-occasion="Pyjama"]'); await p.waitForTimeout(200);
  await p.click('#gr-dlg-jour [type=submit]'); await p.waitForTimeout(500);
  const ports = (await tous(p)).filter((o) => o.nature === 'port');
  ok(ports.filter((o) => o.date === ports[0].date).length >= 3 && ports.some((o) => o.occasion === 'Sport') && ports.some((o) => o.occasion === 'Pyjama'), 'Tenue du jour : plusieurs tenues le même jour (' + ports.map((o) => o.id).join(', ') + ')');
  const nbPorts = await p.evaluate(async () => { const { lireVie } = await import('./garde-robe/vie.js'); const v = await lireVie(); return v.pieces.get('x-33')?.n ?? 0; });
  ok(nbPorts === 1, 'Ports : un habit utilisé dans plusieurs tenues le même jour ne compte qu’une fois (' + nbPorts + ')');
  await p.goto(ADRESSE + '#/garde-robe/stats'); await p.waitForSelector('[data-afaire="linge"]');
  ok((await p.$eval('[data-afaire="linge"]', (e) => e.innerText)).includes('3'), 'Linge : tuile dans Stats');
  await p.click('[data-afaire="linge"]'); await p.waitForSelector('#gr-dlg-linge[open] #gr-tout-propre');
  ok((await p.$$eval('#gr-dlg-linge .gr-jour-titre', (l) => l.map((e) => e.textContent)))[0] === 'Au lavage' && !(await p.$('#gr-en-machine')) && !(await p.$('#gr-dlg-linge input[value="En lavage"]')), 'Linge : un seul état « Au lavage », plus de « En lavage »');
  await p.click('#gr-tout-propre'); await p.waitForTimeout(400);
  ok((await lire(p, 'x-30')).linge === 'Propre' && (await lire(p, 'x-31')).linge === 'Propre' && (await lire(p, 'x-33')).linge === 'Déjà porté', 'Linge : « Tout est propre » vide le lavage');
  await p.click('#gr-dlg-linge input[data-id="x-33"][value="Au lavage"]', { force: true }); await p.waitForTimeout(300);
  ok((await lire(p, 'x-33')).linge === 'Au lavage', 'Linge : un toucher change l’état dans la fenêtre');
  ok(await debord(p) <= 0, 'Linge : pas de débordement');
  await p.click('dialog[open] [data-fermer]');

  // ---- Tenues proposées à l'ouverture (haut du Dressing) ----
  {
    const saison = ['Hiver', 'Hiver', 'Printemps', 'Printemps', 'Printemps', 'Été', 'Été', 'Été', 'Automne', 'Automne', 'Automne', 'Hiver'][new Date().getMonth()];
    const autre = saison === 'Été' ? 'Hiver' : 'Été';
    const W = (i, x) => piece(i, { type: 'Vêtement', saisons: [saison], ...x });
    await semer(p, [W(40, { categorie: 'Pull' }), W(41, { categorie: 'Jeans' }), W(42, { categorie: 'Chaussures' }), W(43, { categorie: 'Pull', linge: 'Au lavage' }),
      W(44, { categorie: 'T-shirt', saisons: [autre] }), W(45, { categorie: 'T-shirt', linge: 'Déjà porté' }), W(46, { categorie: 'Pull' }),
      { id: 't-p', nature: 'tenue', intitule: 'Tenue douce', pieces: ['x-40', 'x-41', 'x-42'], modifie: 1, cree: 1 }], [], '#/garde-robe/dressing');
    await p.waitForSelector('#gr-propositions:not([hidden]) .gr-proposition'); await p.waitForTimeout(300);
    ok((await p.$eval('#gr-propositions .gr-proposition', (e) => e.innerText)).includes('Tenue douce'), 'Propositions : mes tenues disponibles d’abord');
    ok(await p.$eval('#gr-propositions .gr-proposition', (e) => e.querySelectorAll('.gr-prop-piece').length >= 2 && e.querySelector('.gr-prop-action').innerText.includes('Je la porte')), 'Proposition : pièces listées (photo + nom) et « Je la porte »');
    const props = await p.evaluate(async () => {
      const [{ proposer }, { objetsVisibles, tenuesVisibles }, { lireVie }] = await Promise.all([import('/garde-robe/propositions.js'), import('/garde-robe/donnees.js'), import('/garde-robe/vie.js')]);
      return proposer({ objets: await objetsVisibles(), tenues: await tenuesVisibles(), vie: await lireVie() }).map((x) => x.pieces);
    });
    const vus = props.flat();
    ok(props.length >= 2 && !vus.some((id) => ['x-43', 'x-44', 'x-45'].includes(id)), `Propositions : seulement des pièces propres et de saison (${JSON.stringify(props)})`);
    await p.click('#gr-propositions [data-proposition="1"]'); await p.waitForSelector('#gr-dlg-jour[open] #gr-jour-vetements input');
    const coches = await p.$$eval('#gr-dlg-jour input[type=checkbox]:checked', (l) => l.map((e) => e.value));
    ok(props[1].every((id) => coches.includes(id)), 'Propositions : un toucher ouvre la tenue du jour remplie');
    await p.click('#gr-dlg-jour [type=submit]'); await p.waitForTimeout(600);
    ok(await p.$eval('#gr-propositions', (e) => e.hidden), 'Propositions : disparaissent une fois la tenue du jour notée');
    ok(await debord(p) <= 0, 'Propositions : pas de débordement');
  }

  // ---- Synchronisation automatique : écouteurs posés une seule fois ----
  const poses = await p.evaluate(async () => {
    const s = await import('/garde-robe/synchro.js'); let n = 0; const orig = window.addEventListener;
    window.addEventListener = function (type, ...r) { if (type === 'gr-modifie') n++; return orig.call(this, type, ...r); };
    s.demarrerSynchroAuto(); s.demarrerSynchroAuto(); s.demarrerSynchroAuto();
    window.addEventListener = orig; return n;
  });
  ok(poses <= 1, `Synchro automatique : écouteurs posés une seule fois (${poses})`);

  // Matières : à la main, texte collé, photo d'étiquette (lecture simulée)
  await semer(p, DRESSING, [], '#/garde-robe/dressing');
  await p.waitForSelector('.gr-carte[data-id="x-0"]'); await p.click('.gr-carte[data-id="x-0"]'); await p.waitForSelector('#gr-dlg-objet[open] #gr-matieres');
  await p.click('#gr-coller-etiquette'); await p.fill('#gr-texte-etiquette', 'Composition : 80 % Coton 20 % Polyester / 80% Cotton 20% Polyester'); await p.click('#gr-lire-texte');
  const mat = () => p.$$eval('.gr-matiere', (l) => l.map((r) => r.querySelector('[name=matiere-nom]').value + ' ' + r.querySelector('[name=matiere-pct]').value));
  ok((await mat()).join() === 'coton 80,polyester 20' && (await p.$eval('#gr-matieres-total', (e) => e.dataset.ok)) === 'oui', 'Matières : texte collé lu (coton 80, polyester 20), doublons anglais ignorés, total 100 %');
  await p.evaluate(() => { window.Tesseract = { recognize: async () => ({ data: { text: '100% Lin' } }) }; });
  await p.setInputFiles('#gr-etiquette', { name: 'etiquette.png', mimeType: 'image/png', buffer: Buffer.from('x') }); await p.waitForTimeout(300);
  ok((await mat()).join() === 'lin 100', 'Matières : photo d’étiquette lue (lecture simulée)');
  await p.click('#gr-ajout-matiere'); await p.locator('.gr-matiere').last().locator('[name=matiere-nom]').fill('soie'); await p.locator('.gr-matiere').last().locator('[name=matiere-pct]').fill('10');
  ok((await p.$eval('#gr-matieres-total', (e) => e.dataset.ok)) === 'non' && (await mat()).length === 2, 'Matières : ajout à la main, total différent de 100 % signalé');
  await p.click('#gr-dlg-objet [type=submit]'); await p.waitForTimeout(400);
  ok(JSON.stringify((await lire(p, 'x-0')).matieres) === JSON.stringify([{ nom: 'lin', pct: 100 }, { nom: 'soie', pct: 10 }]), 'Matières : rangées dans la fiche de la pièce');

  const part = await p.evaluate(async () => { const { partRecuperee } = await import('./garde-robe/vente.js'); return [partRecuperee([{ prix: 100, prixVente: 40 }, { prix: 50, prixVente: 10 }]), partRecuperee([{ prix: 100 }]), partRecuperee([{ prix: 0, prixVente: 5 }])]; });
  ok(part.join() === '33,,', 'Vente : 33 % du prix d’achat récupéré, rien sans prix (' + part.join() + ')');
  ok(erreurs.length === 0, `Aucune erreur dans la console ${erreurs.length ? '(' + erreurs.join(' | ') + ')' : ''}`);
  await b.close();
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
