// Tests de la sphère Voyages. Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/voyages.js
const { chromium, devices } = require('playwright');
const ADRESSE = 'http://localhost:8765/';
let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
const tous = (p) => p.evaluate(async () => {
  const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe'); q.onsuccess = () => r(q.result); });
  return new Promise((r) => { const g = db.transaction('objets').objectStore('objets').getAll(); g.onsuccess = () => r(g.result); });
});

(async () => {
  const b = await chromium.launch();
  const erreurs = [];
  const p = await (await b.newContext({ ...devices['Pixel 7'], acceptDownloads: true })).newPage();
  p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  p.on('dialog', (d) => d.accept());
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  await p.evaluate(async () => {
    localStorage.removeItem('reves-gr-sync');
    const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe', 1); q.onupgradeneeded = () => { q.result.createObjectStore('objets', { keyPath: 'id' }); q.result.createObjectStore('photos'); }; q.onsuccess = () => r(q.result); });
    const t = db.transaction(['objets', 'photos'], 'readwrite'); t.objectStore('objets').clear(); t.objectStore('photos').clear();
    await new Promise((r) => { t.oncomplete = r; }); db.close();
  });
  await p.goto(ADRESSE + '#/voyages/liste'); await p.reload(); await p.waitForSelector('.vg-carte');
  ok((await p.$eval('.vg', (e) => e.innerText)).includes('Japon') && (await p.$eval('.vg', (e) => e.innerText)).includes('pas encore fixées'), 'Voyages : le Japon est proposé, sans date');
  // nouveau voyage de 7 jours, puis de 40 jours
  await p.click('#vg-ajouter'); await p.waitForSelector('#vg-dlg[open]');
  await p.fill('#vg-dlg [name=destination]', 'Lisbonne'); await p.fill('#vg-dlg [name=debut]', '2027-03-01'); await p.fill('#vg-dlg [name=fin]', '2027-03-07'); await p.fill('#vg-dlg [name=budget]', '800');
  await p.click('#vg-dlg button[type=submit]'); await p.waitForTimeout(300);
  let v = (await tous(p)).find((o) => o.destination === 'Lisbonne');
  ok(v && v.budget === 800 && v.valise.length === 17 && v.controles.length === 2, 'Voyage créé avec une copie de la valise-type et deux contrôles (départ, retour)');
  await p.addInitScript(() => localStorage.removeItem('reves-reprise'));   // chaque rechargement repart sans filtre (la reprise a son test : reprise.js)
  const ouvrirV = async (nom) => { await p.goto(ADRESSE + '#/voyages/liste'); await p.reload(); await p.waitForSelector('.vg-carte, .vg-grand'); await p.locator('[data-ouvrir]', { hasText: nom }).first().click(); await p.waitForSelector('#vg-retour'); };
  const qte = async (nom) => p.locator('.vg-item', { hasText: nom }).first().locator('.vg-qte').innerText();
  const modifier = async (fn) => { await p.click('#vg-modifier'); await p.waitForSelector('#vg-dlg[open]'); await fn(); await p.click('#vg-dlg button[type=submit]'); await p.waitForTimeout(300); };
  // météo : réponses simulées du service (aucun appel réel)
  const demandes = [];
  await p.route(/open-meteo\.com/, (r) => {
    const u = new URL(r.request().url()); demandes.push(u.hostname + u.pathname);
    if (u.hostname.startsWith('geocoding')) return r.fulfill({ json: { results: [{ name: 'Lisbonne', latitude: 38.7, longitude: -9.1, country: 'Portugal', country_code: 'PT' }] } });
    const a = u.searchParams.get('start_date'), b = u.searchParams.get('end_date'); const time = [];
    for (let d = new Date(a + 'T12:00:00'); d <= new Date(b + 'T12:00:00'); d.setDate(d.getDate() + 1)) time.push(d.toISOString().slice(0, 10));
    r.fulfill({ json: { daily: { time, weathercode: time.map((_, i) => [0, 3, 61, 71, 95, 1, 2][i % 7]), temperature_2m_max: time.map(() => 18.4), temperature_2m_min: time.map(() => 11.2) } } });
  });
  // dates proches (moins de 15 jours) : vraie prévision, sans « ~ »
  const proche = await p.evaluate(async () => {
    const m = await import('/voyages/meteo.js'), c = await import('/voyages/commun.js');
    const a = c.aujourdhui();
    return m.meteoDuVoyage({ destination: 'Oslo', debut: c.plus(a, 2), fin: c.plus(a, 4), coord: { pour: 'Oslo', lat: 59.9, lon: 10.7, codePays: 'NO' } });
  });
  ok(proche.length === 3 && proche.every((j) => !j.habituel) && demandes.some((d) => d.includes('/forecast')), 'Météo : trois jours proches = prévision réelle, pas le temps habituel');
  // propositions de valise : activités, saison (et hémisphère), pays
  const sug = await p.evaluate(async () => {
    const m = await import('/voyages/suggestions.js');
    const items = [{ nom: 'Pull' }, { nom: 'Passeport et papiers' }, { nom: 'Gants' }];
    const nord = m.suggerer({ debut: '2027-01-10', fin: '2027-01-17', activites: ['Neige et ski', 'Plage et baignade'] }, { lat: 36, codePays: 'JP', pays: 'Japon' }, items);
    const sud = m.suggerer({ debut: '2027-01-10', fin: '2027-01-17', activites: [] }, { lat: -33, codePays: 'AU', pays: 'Australie' }, []);
    const fr = m.suggerer({ debut: '2027-07-10', fin: '2027-07-12', activites: [] }, { lat: 45, codePays: 'FR', pays: 'France' }, []);
    return { nord, sud: sud.map((x) => x.nom), fr: fr.map((x) => x.nom) };
  });
  const nom = (n) => sug.nord.find((x) => x.nom === n);
  ok(nom('Veste de ski') && nom('Manteau chaud')?.raisons.includes('Hiver') && !nom('Gants') && nom('Crème solaire').raisons.join() === 'Neige et ski,Plage et baignade', 'Suggestions : activités et saison, doublons fusionnés (raisons réunies), pièce déjà dans la valise écartée');
  ok(nom('Adaptateur de prise (type A/B)') && nom('Visa ou autorisation d’entrée (à vérifier)') && nom('Monnaie locale (Japon)'), 'Suggestions : pays hors Europe (prise, visa à vérifier, monnaie)');
  ok(sug.sud.includes('Robes ou shorts légers') && !sug.sud.includes('Manteau chaud') && sug.sud.includes('Adaptateur de prise (type I)'), 'Suggestions : en janvier dans l’hémisphère sud, c’est l’été');
  ok(!sug.fr.some((x) => /Monnaie|Visa|Carte/.test(x)), 'Suggestions : voyage en France, pas de papiers ni de monnaie');
  // la page d'un voyage montre sa valise : quantités selon la durée
  await ouvrirV('Lisbonne');
  await p.waitForSelector('.vg-jour-meteo');
  const meteo = await p.$$eval('.vg-jour-meteo', (l) => l.map((e) => ({ t: e.innerText.replace(/\s+/g, ' '), h: e.hasAttribute('data-habituel') })));
  ok(meteo.length === 7 && meteo[0].h && /~18°11°/.test(meteo[0].t) && /Dégagé/.test(meteo[0].t) && /Nuageux/.test(meteo[1].t) && /Pluie/.test(meteo[2].t) && /Neige/.test(meteo[3].t) && /Orage/.test(meteo[4].t), 'Valise : la météo de chaque jour du voyage (temps habituel de l’an dernier, au-delà de 15 jours)');
  ok(demandes.filter((d) => d.includes('geocoding')).length === 1 && demandes.some((d) => d.includes('archive')), 'Météo : la destination est cherchée une fois, l’archive sert pour les dates lointaines');
 await p.waitForSelector('.vg-item');
  ok(await qte('Culottes') === '× 9', '7 jours : 9 culottes (1 par jour + 2)');
  await modifier(() => p.click('#vg-dlg .gr-puce:has(input[value="Plage et baignade"])'));
  await p.waitForSelector('.vg-item'); await p.click('#vg-suggestions'); await p.waitForSelector('#vg-dlg-sugg[open] .vg-sugg');
  ok((await p.$eval('#vg-dlg-sugg', (e) => e.innerText)).includes('Maillot de bain × 2'), 'Valise : « Selon le voyage » propose le maillot de bain pour la plage');
  await p.click('#vg-dlg-sugg [type=submit]'); await p.waitForTimeout(400);
  ok((await p.locator('.vg-item', { hasText: 'Maillot de bain' }).count()) === 1 && ((await tous(p)).find((o) => o.destination === 'Lisbonne').activites ?? []).includes('Plage et baignade'), 'Valise : les propositions cochées sont ajoutées, activités gardées dans le voyage');

  ok(await p.$('.vg-choix') === null, 'Page d’un voyage : pas de choix d’un autre voyage');
  // 40 jours, avec lave-linge : plafonné à une semaine
  await modifier(() => p.fill('#vg-dlg [name=fin]', '2027-04-09'));
  await p.waitForSelector('.vg-item');
  ok(await qte('Culottes') === '× 42', '40 jours : 42 culottes');
  await modifier(async () => { await p.click('#vg-dlg .gr-puce:has(input[value="lavelinge"])'); await p.click('#vg-dlg .gr-puce:has(input[value="draps"])'); });
  await p.waitForSelector('.vg-item');
  ok(await qte('Culottes') === '× 9' && (await p.locator('.vg-item', { hasText: 'Draps' }).count()) === 0, 'Avec lave-linge : 9 culottes ; draps fournis : retirés de la valise');
  // cocher au départ puis au retour
  await p.locator('.vg-item', { hasText: 'Pyjama' }).locator('input').check(); await p.waitForTimeout(300);
  await p.locator('.vg-controles .gr-puce', { hasText: 'Retour' }).click(); await p.waitForTimeout(300);
  ok(!(await p.locator('.vg-item', { hasText: 'Pyjama' }).locator('input').isChecked()), 'Contrôle « Retour » : la case du départ n’est pas cochée');
  await p.fill('#vg-ctrl-nom', 'Hôtel 2'); await p.click('#vg-ctrl button[type=submit]'); await p.waitForTimeout(300);
  ok((await tous(p)).find((o) => o.destination === 'Lisbonne').controles.length === 3 && (await tous(p)).find((o) => o.destination === 'Lisbonne').valise.find((i) => i.nom === 'Pyjama').coches.depart === true, 'Contrôle ajouté (Hôtel 2), cases du départ gardées');
  // modifier la valise du voyage ne touche pas la valise-type
  await p.locator('.vg-item', { hasText: 'Pull' }).locator('[data-modifier]').click(); await p.waitForSelector('#vg-dlg-objet[open]');
  await p.fill('#vg-dlg-objet [name=n]', '5'); await p.click('#vg-dlg-objet button[type=submit]'); await p.waitForTimeout(300);
  await p.goto(ADRESSE + '#/voyages/valise-type'); await p.reload(); await p.waitForSelector('.vg-item');
  ok((await p.locator('.vg-item', { hasText: 'Pull' }).locator('small').innerText()).includes('× 2'), 'Valise du voyage changée (5 pulls) : la valise-type garde ses 2 pulls');
  // planning et carnet dans la page du voyage
  await ouvrirV('Lisbonne'); await p.click('[data-vue="planning"]'); await p.waitForSelector('.vg-jour');
  await p.fill('[data-ajout="2027-03-01"] [name=texte]', 'Visite du château'); await p.fill('[data-ajout="2027-03-01"] [name=heure]', '10:30'); await p.click('[data-ajout="2027-03-01"] button[type=submit]'); await p.waitForTimeout(300);
  ok((await tous(p)).find((o) => o.destination === 'Lisbonne').planning['2027-03-01']?.[0].texte === 'Visite du château', 'Planning : une activité prévue le 1er jour');
  const lis = async () => (await tous(p)).find((o) => o.destination === 'Lisbonne');
  await p.click('.vg-item [data-modifier]'); await p.waitForSelector('#vg-dlg-prevu[open]'); await p.fill('#vg-dlg-prevu [name=heure]', '11:15'); await p.fill('#vg-dlg-prevu [name=jour]', '2027-03-02'); await p.click('#vg-dlg-prevu [data-fermer]'); await p.waitForTimeout(300);
  let pl = (await lis()).planning; ok(!pl['2027-03-01'].length && pl['2027-03-02'][0].heure === '11:15' && pl['2027-03-02'][0].texte === 'Visite du château', 'Planning : changer l’heure et le jour');
  await p.click('.vg-item [data-modifier]'); await p.waitForSelector('#vg-dlg-prevu[open]'); await p.click('#vg-dlg-prevu [data-retirer]'); await p.waitForTimeout(300); ok(!(await lis()).planning['2027-03-02'].length, 'Planning : retirer');
  await p.click('#gr-toast button'); await p.waitForTimeout(300); ok((await lis()).planning['2027-03-02'].length === 1, 'Planning : annuler le ramène');
  await p.click('[data-vue="budget"]'); await p.waitForSelector('#vg-poste'); await p.fill('#vg-pn', 'Train'); await p.fill('#vg-pm', '40'); await p.click('#vg-poste [type=submit]'); await p.waitForSelector('[data-modifier]');
  await p.click('[data-modifier]'); await p.waitForSelector('#vg-dlg-poste[open]'); await p.fill('#vg-dlg-poste [name=montant]', '45,50'); await p.click('#vg-dlg-poste [data-fermer]'); await p.waitForTimeout(300); ok((await lis()).postes[0].montant === 45.5, 'Budget du voyage : corriger un montant');
  await p.click('[data-vue="carnet"]'); await p.waitForSelector('#vg-telecharger');
  const { carnetHtml } = await p.evaluate(async () => { const m = await import('/voyages/journal.js'); const v = (await (await import('/voyages/commun.js')).voyages()).find((x) => x.destination === 'Lisbonne'); v.journal = { '2027-03-01': 'Très beau <jour>' }; return { carnetHtml: m.carnetHtml(v) }; });
  ok(carnetHtml.includes('Visite du château') && carnetHtml.includes('Très beau &lt;jour&gt;') && carnetHtml.includes('Lisbonne'), 'Carnet de voyage : planning et journal, texte protégé');
  // l'accueil des voyages : en cours en grand, à venir, j'aimerais bien, déjà faits
  const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  await p.evaluate(async ([a, b, c, d]) => {
    const { nouveauVoyage, enregistrer } = await import('/voyages/commun.js');
    for (const [nom, deb, fin] of [['Rome', a, b], ['Oslo', c, d], ['Vienne', '2024-05-01', '2024-05-04']]) await enregistrer({ ...(await nouveauVoyage()), destination: nom, debut: deb, fin });
  }, [iso(-2), iso(2), iso(30), iso(36)]);
  await p.goto(ADRESSE + '#/voyages/liste'); await p.reload(); await p.waitForSelector('.vg-grand');
  const accueil = await p.$eval('.vg', (e) => e.innerText);
  ok(await p.$$eval('.vg-grand', (l) => l.length) === 1 && (await p.$eval('.vg-grand', (e) => e.innerText)).includes('Rome') && (await p.$eval('.vg-grand', (e) => e.innerText)).includes('Jour 3 sur 5'), 'Voyage en cours : en grand, avec le jour (Jour 3 sur 5)');
  const liste = async () => p.$eval('.vg-liste', (e) => e.innerText);
  ok(/Oslo/.test(await liste()) && !/Japon|Vienne/.test(await liste()) && (await p.$$('.vg-onglets [data-onglet]')).length === 4, 'Accueil : onglets, À venir listé sous le voyage en cours');
  await p.click('[data-onglet="envie"]'); await p.waitForTimeout(250); ok(/Japon/.test(await liste()) && !/Oslo/.test(await liste()), 'Onglet J’aimerais bien (sans date)');
  await p.click('[data-onglet="fait"]'); await p.waitForTimeout(250); ok(/Vienne/.test(await liste()), 'Onglet Déjà faits');
  await p.locator('[data-ouvrir]', { hasText: 'Vienne' }).click(); await p.waitForSelector('#vg-retour'); await p.click('#vg-retour'); await p.waitForSelector('.vg-grand');
  ok(true, 'Retour de la page d’un voyage à l’accueil');
  await ouvrirV('Lisbonne');
  const calc = await p.evaluate(async () => { const b = await import('./voyages/budget.js'), a = await import('./voyages/avant.js'); const v = { budget: 500, postes: [{ montant: 120 }, { montant: '80,5' }], debut: '2026-03-20', avant: [{ fait: true }, { fait: false }] };
    return { t: b.totalPostes(v), r: b.resteBudget(v), sans: b.resteBudget({ postes: [] }), res: a.resume(v, '2026-03-18') }; });
  ok(calc.t === 200.5 && calc.r === 299.5 && calc.sans === null, 'Budget : 120 + 80,5 = 200,5 € ; il reste 299,5 € sur 500 (' + calc.t + ' / ' + calc.r + ')');
  ok(calc.res.jours === 2 && calc.res.restantes === 1 && calc.res.total === 2, 'Avant le départ : J-2, une tâche restante sur deux');
  await p.click('[data-vue="budget"]'); await p.waitForSelector('#vg-poste'); await p.fill('#vg-pn', 'Train'); await p.fill('#vg-pm', '45,50'); await p.click('#vg-poste [type=submit]'); await p.waitForTimeout(400);
  ok(/Train/.test(await p.textContent('.vg-budget')) && /45,50/.test(await p.textContent('.vg-budget')), 'Un poste de budget s’ajoute et se totalise');
  await p.click('[data-vue="avant"]'); await p.waitForSelector('#vg-avant'); await p.click('[data-suggere]'); await p.waitForTimeout(300);
  ok(await p.locator('.vg-item').count() === 1, 'Une suggestion « avant le départ » s’ajoute en un toucher');
  await p.locator('.vg-item input[type=checkbox]').check(); await p.waitForTimeout(300);
  ok(/0\s*à faire/.test(await p.textContent('.hb-bilan')), 'Cochée, elle n’est plus à faire');
  // une valise-type jamais modifiée : toucher un objet ouvre bien sa fiche, et le changement reste
  await p.evaluate(async () => { const m = await import('/garde-robe/donnees.js'); const t = (await m.tousLesObjets()).find((o) => o.id === 'voyage-valise-type'); if (t) await m.ecrireObjet({ ...t, supprime: true }); location.hash = '#/voyages/valise-type'; });
  await p.reload(); await p.waitForSelector('.vg-item [data-modifier]'); await p.click('.vg-item [data-modifier]'); await p.waitForSelector('#vg-dlg-objet[open]'); await p.fill('#vg-dlg-objet [name=nom]', 'Objet modifié'); await p.click('#vg-dlg-objet [type=submit]'); await p.waitForSelector('text=Objet modifié');
  ok(await p.locator('.vg-item', { hasText: 'Objet modifié' }).count() === 1, 'Valise-type de départ : un objet se modifie du premier coup');
  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  await b.close();
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
