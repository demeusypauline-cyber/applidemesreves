// Wishlist liée aux sphères : parfum « Essayé » puis « En cours » à l'achat, habit utilisable dans les tenues puis au Dressing, notes du parfum lues sur la page. Noms et liens inventés.
// Lancer : node tests/lier-wishlist.js
const { chromium } = require('playwright');
const vm = require('vm'), fs = require('fs'), path = require('path');
const ADRESSE = 'http://localhost:8765/', PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
let echecs = 0; const ok = (x, m) => { console.log((x ? 'OK   ' : 'ÉCHEC ') + m); if (!x) echecs++; };
const c = vm.createContext({}); vm.runInContext(fs.readFileSync(path.join(__dirname, '../garde-robe/drive-sync.gs'), 'utf8'), c);
const phrases = '<p>SA COULEUR Jaune SES NOTES -- Les notes fraîches du citron italien et de l’orange ouvrent ce parfum. -- Un cœur doux d’ylang-ylang et de feuilles de violettes. -- La chaleur du bois de santal signe le fond. SON HISTOIRE Une robe au cœur de la ville.</p>';
const liste = '<ul><li><b>Notes de t&ecirc;te</b> : <span>Poire, poivre rose</span></li><li><b>Notes de c&oelig;ur</b> : Rose</li><li><b>Notes de fond</b> : Vanille de Madagascar &amp; musc</li></ul><button>Ajouter au panier</button>';
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(), erreurs = [];
  p.on('pageerror', (e) => erreurs.push(e.message));
  let page = phrases, lent = 0;
  await p.route('https://script.google.com/**', async (r) => { if (lent) await new Promise((k) => setTimeout(k, lent)); const j = JSON.parse(r.request().postData() ?? '{}'); return r.fulfill({ json: j.action === 'apercu' ? { ...c.lireApercu_('<script type="application/ld+json">{"@type":"Product","name":"Maison Luna Eau de Parfum Jardin de Nuit","brand":{"name":"Maison Luna"},"image":"x.png"}</script>' + page, j.url), prix: 40, ...(j.sansPhoto ? {} : { data: PNG, type: 'image/png' }) } : { objets: [] } }); });
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  await p.evaluate(async () => {
    localStorage.setItem('reves-gr-sync', 'https://script.google.com/macros/s/TEST/exec'); localStorage.setItem('reves-gr-sync-cle', 'c');
    const d = await import('./garde-robe/donnees.js'), t = 1000, idee = (id, titre, plus = {}) => d.ecrireObjet({ id, nature: 'envie-idee', liste: 'l', titre, genre: 'precis', liens: ['https://boutique.exemple/p/' + id], statut: 'souhaite', prix: 40, cree: t, modifie: t, ...plus });
    await d.ecrireObjet({ id: 'l', nature: 'envie-liste', nom: 'Ma wishlist', personne: 'moi', cree: t, modifie: t });
    await idee('i1', 'Maison Luna Eau de Parfum Jardin de Nuit'); await idee('i2', 'Robe longue fleurie'); await idee('i3', 'Tasse bleue'); await idee('i4', 'Parfum Brume du Matin'); await idee('i5', 'Mascara noir');
    await d.ecrireObjet({ id: 'vieux', nature: 'beaute', rayon: 'Parfum', nom: 'Brume du matin', marque: 'Essai', etat: 'En cours', tete: ['Citron'], cree: 1, modifie: 1 });
  });
  const tous = () => p.evaluate(async () => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).filter((o) => !o.supprime));
  const un = async (f) => (await tous()).find(f), idee = (id) => un((o) => o.id === id), fiche = async (id) => { const i = await idee(id); return i.lie ? idee(i.lie) : null; };
  const wishlist = async () => { await p.goto(ADRESSE + '#/relations/wishlist'); await p.reload(); await p.waitForSelector('[data-idee]'); };
  const lier = async (id, sphere) => { await p.click(`[data-idee="${id}"]`); await p.waitForSelector('#ev-dlg-idee[open]'); await p.click(`#ev-sphere .gr-puce:has([value="${sphere}"])`); };
  const valider = async () => { await p.click('#ev-dlg-idee [type=submit]'); await p.waitForFunction(() => !document.querySelector('#ev-dlg-idee[open]')); await p.waitForTimeout(500); };
  const cocher = async (id, attendre = false) => { await p.$eval(`[data-pris="${id}"]`, (e) => e.click()); await p.waitForTimeout(500); if (!attendre) { await p.click('#ev-dlg-sphere [data-valider]'); await p.waitForTimeout(500); } };

  const annuler = async () => { await p.click('#gr-toast button'); await p.waitForTimeout(500); };   // acheté : la carte n'est plus là, le message permet de revenir en arrière

  // parfum : lié avant l'achat
  await wishlist(); await lier('i1', 'parfum'); lent = 2500; await valider(); let o = await fiche('i1');
  ok(o?.rayon === 'Parfum' && o.etat === 'Essayé' && o.nom.includes('Jardin de Nuit'), 'Parfum lié : une fiche « Essayé » est créée');
  // la fiche ouverte puis enregistrée pendant la recherche : les notes arrivées entre-temps restent
  await p.click('[data-idee="i1"]'); await p.click('#ev-voir-lie'); await p.waitForSelector('#pf-dlg[open]');
  const videAuDepart = !(await p.$('#pf-dlg [name=tete]:checked')); for (let k = 0; k < 40 && !(await fiche('i1')).tete; k++) await p.waitForTimeout(150);
  await p.click('#pf-dlg [type=submit]'); await p.waitForFunction(() => !document.querySelector('#pf-dlg[open]')); await p.waitForTimeout(200); lent = 0; o = await fiche('i1'); ok(videAuDepart, 'Fiche ouverte avant l’arrivée des notes'); await wishlist();
  ok(o.tete?.join() === 'Citron,Orange' && o.coeur?.join() === 'Ylang-ylang,Violette' && o.fond?.join() === 'Santal' && o.marque === 'Maison Luna', `Ses notes et sa marque sont lues sur la page (${[o.tete, o.coeur, o.fond].map((x) => x?.join('+')).join(' / ')})`);
  await p.click('[data-idee="i1"]'); await p.click('#ev-voir-lie'); await p.waitForSelector('#pf-dlg[open]');
  ok(await p.isChecked('#pf-dlg [name=etat][value="Essayé"]') && await p.$eval('[data-onglet="essayes"]', (e) => e.getAttribute('aria-selected')) === 'true', '« Ouvrir la fiche » : le parfum s’ouvre, onglet Essayés');
  await p.$eval('#pf-dlg [name=n_flacon][value="4"]', (e) => e.click()); await p.click('#pf-dlg [type=submit]'); await p.waitForFunction(() => !document.querySelector('#pf-dlg[open]'));
  ok(await p.$eval('.bt-parfums .sa-onglets', (e) => e.scrollWidth <= e.clientWidth && [...e.children].every((x) => x.scrollWidth <= x.clientWidth && x.offsetHeight < 50)), 'Quatre onglets : tout tient au téléphone');
  await wishlist(); await cocher('i1'); o = await fiche('i1');
  ok(o.etat === 'En cours' && o.note === 4 && !(await p.$('#ev-dlg-sphere[open]')) && (await idee('i1')).statut === 'achete', 'Acheté : le parfum passe en « En cours », ma note est gardée');
  await annuler(); ok((await fiche('i1')).etat === 'Essayé' && (await idee('i1')).statut === 'souhaite', 'Annulé : il redevient « Essayé »');
  await p.goto(ADRESSE + '#/beaute/parfums'); await p.reload(); await p.click('[data-onglet="essayes"]'); await p.click('.lo-ouvrir'); await p.click('#pf-dlg .gr-puce:has([value="En cours"])'); await p.click('#pf-dlg [type=submit]'); await p.waitForTimeout(200);
  await wishlist(); ok((await idee('i1')).statut === 'achete', 'Passé en « En cours » depuis Parfums : l’idée devient « Acheté »');
  // déjà noté dans Parfums sous un nom plus court
  await lier('i4', 'parfum'); await valider(); o = await fiche('i4');
  ok(o?.id === 'vieux' && o.etat === 'Essayé' && o.tete.join() === 'Citron' && (await idee('i4')).statut === 'souhaite' && (await tous()).filter((x) => x.rayon === 'Parfum').length === 2, 'Parfum déjà noté : relié sans doublon, il devient « Essayé », ses notes ne changent pas');
  ok(/Lié : Parfum/.test(await p.$eval('[data-idee="i4"]', (e) => e.innerText)), 'La carte de la wishlist montre le lien');
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'), o = (await d.tousLesObjets()).find((x) => x.id === 'vieux'); delete o.envie; await d.ecrireObjet({ ...o, etat: 'En cours' }); });
  // la photo annoncée n'existe nulle part (jamais arrivée sur Drive) : celle de la wishlist la remplace ; une vraie photo n'est pas touchée
  await p.evaluate(async (png) => { const d = await import('./garde-robe/donnees.js'), b = await (await fetch('data:image/png;base64,' + png)).blob(), l = await d.tousLesObjets(), i = l.find((x) => x.id === 'i4');
    await d.ecrirePhoto('i4', b); await d.ecrireObjet({ ...i, photoMaj: 5 }); await d.ecrireObjet({ ...l.find((x) => x.id === 'vieux'), photoMaj: 3, prix: null, lien: '' }); localStorage.setItem('reves-gr-photos-absentes', JSON.stringify({ vieux: Date.now() })); }, PNG);
  await wishlist(); o = await fiche('i4'); ok(o.photoMaj > 5 && o.prix === 40 && o.lien.endsWith('/p/i4') && await p.evaluate(async () => !!(await (await import('./garde-robe/donnees.js')).lirePhoto('vieux'))), 'Parfum relié : photo, prix et lien viennent de la wishlist quand ils manquent');
  const pm = o.photoMaj; await wishlist(); ok((await fiche('i4')).photoMaj === pm, 'Déjà complet : rien ne change');
  ok(o.etat === 'Essayé' && (await idee('i4')).statut === 'souhaite', 'Relié par la première version et resté « En cours » : réparé à l’ouverture de la wishlist');

  // habit : dans les tenues avant l'achat
  await lier('i2', 'habit'); ok(await p.isVisible('#ev-categorie') && await p.inputValue('#ev-dlg-idee [name=categorie]') === 'Robe', 'Habit : la catégorie est proposée d’après le titre'); await valider(); o = await fiche('i2');
  ok(o?.statut === 'Shopping' && o.categorie === 'Robe' && !o.nature, 'Habit lié : une envie de la garde-robe');
  await p.goto(ADRESSE + '#/garde-robe/tenues'); await p.reload(); await p.waitForSelector(`.gr-carrousel li[data-id="${o.id}"]`);
  ok(await p.$(`[data-role="haut"] li[data-id="${o.id}"] .gr-a-acheter`) !== null, 'Habit : je peux déjà le mettre dans une tenue, marqué « À acheter »');
  await wishlist(); await cocher('i2'); o = await fiche('i2'); ok(o.statut === 'Dressing' && o.dateAchat, 'Habit acheté : il est au Dressing');

  // acheté sans sphère : je choisis
  await cocher('i5', true); await p.click('.ev-spheres [data-sphere="maquillage"]'); await p.click('#ev-dlg-sphere [data-valider]'); await p.waitForTimeout(500); o = await fiche('i5');
  ok(o?.rayon === 'Maquillage' && o.etat === 'En cours', 'Acheté sans sphère : l’appli demande où le ranger');
  await annuler(); ok(!(await fiche('i5')) && !(await un((x) => x.rayon === 'Maquillage')), 'Annulé aussitôt : la fiche créée par erreur part');
  await cocher('i3', true); await p.click('#ev-dlg-sphere [data-fermer]'); await p.waitForTimeout(400); ok((await idee('i3')).statut === 'souhaite' && !(await p.$('#gr-toast button')) && await p.isVisible('[data-idee="i3"]') && !(await p.isChecked('[data-pris="i3"]')), 'Croix : annulé, rien n’est acheté et le rond est vide');
  await cocher('i3', true); await p.click('#ev-dlg-sphere [data-valider]'); await p.waitForTimeout(400);
  ok((await idee('i3')).statut === 'achete' && !(await idee('i3')).lie, 'Fermé par × : acheté, rangé nulle part');
  // changer d'avis : la fiche jamais touchée part, une fiche notée reste
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'), l = await d.tousLesObjets(), i = l.find((x) => x.id === 'i1'); await d.ecrireObjet({ ...l.find((x) => x.id === i.lie), etat: 'Essayé' }); await d.ecrireObjet({ ...i, statut: 'souhaite', offert: false }); }); await wishlist();   // racheter : elle revient dans la wishlist
  const avant = (await idee('i1')).lie; await lier('i1', ''); await valider(); ok(!(await idee('i1')).lie && (await idee(avant))?.note === 4, 'Lien retiré : un parfum que j’ai noté reste dans Parfums');

  // depuis une nouvelle fiche parfum : le lien remplit tout
  page = liste; await p.goto(ADRESSE + '#/beaute/parfums'); await p.reload(); await p.click('#bt-ajouter'); await p.waitForSelector('#pf-dlg[open]');
  await p.fill('#pf-dlg [name=lien]', 'https://boutique.exemple/p/autre'); await p.click('#pf-recuperer'); await p.waitForFunction(() => /Trouvé/.test(document.querySelector('#pf-statut').textContent));
  const lu = await p.evaluate(() => ['tete', 'coeur', 'fond'].map((n) => [...document.querySelectorAll(`#pf-dlg [name=${n}]:checked`)].map((x) => x.value).sort().join('+')).join(' / '));
  ok(lu === 'Poire+Poivre rose / Rose / Musc+Vanille' && await p.inputValue('#pf-dlg [name=marque]') === 'Maison Luna' && await p.$('#pf-apercu img') !== null, `Fiche parfum : nom, marque, photo et notes depuis le lien (${lu})`);
  page = '<p>Un joli parfum de rose.</p>'; await p.click('#pf-recuperer'); await p.waitForFunction(() => /ne donne pas ses notes/.test(document.querySelector('#pf-statut').textContent)); ok(true, 'Page sans notes : l’appli le dit, rien n’est inventé');
  // remplacer photo, nom, marque et type : jamais sans moi, toujours réversible
  await p.evaluate(() => document.querySelector('#pf-dlg').close()); await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'), P = { nature: 'beaute', rayon: 'Parfum', etat: 'Essayé', cree: 5, modifie: 5 }, c = document.createElement('canvas'); c.width = c.height = 20; const b = await new Promise((k) => c.toBlob(k, 'image/jpeg'));
    for (const o of [{ id: 'r1', nom: 'Mon titre', marque: 'Ma marque', type: 'Brume' }, { id: 'r2', nom: 'Lu de travers', type: 'Extrait', rapide: true, notes: { flacon: 4 }, avis: 'Doux' }]) { await d.enregistrerPhoto(o.id, b); await d.enregistrerObjet({ ...P, ...o, photoMaj: 5 }); } window.dispatchEvent(new CustomEvent('gr-synchronise')); });
  await p.waitForTimeout(300); page = liste; const lireAvec = async (id) => { await p.click('[data-onglet="essayes"]'); await p.click(`[data-ouvrir="${id}"]`); await p.waitForSelector('#pf-apercu img'); await p.fill('#pf-dlg [name=lien]', 'https://boutique.exemple/p/autre'); await p.click('#pf-recuperer'); await p.waitForSelector('#pf-dlg [data-remplacer]'); return p.$$eval('#pf-dlg [data-remplacer]', (l) => l.map((b) => b.dataset.remplacer + (b.getAttribute('aria-pressed') === 'true' ? '+' : '-')).join()); };
  const v = () => p.evaluate(() => { const f = document.querySelector('#pf-dlg form'); return [f.nom.value, f.marque.value, f.type.value].join('/'); }), source = () => p.$eval('#pf-apercu img', (e) => e.src);
  let r = await lireAvec('r1'), s0 = await source(); ok(r === 'photo-,nom-,marque-,type-' && await v() === 'Mon titre/Ma marque/Brume', 'Fiche déjà remplie : rien n’est remplacé sans moi (' + r + ')');
  for (const k of ['photo', 'nom', 'type']) await p.click(`#pf-dlg [data-remplacer="${k}"]`); ok(await v() === 'Jardin de Nuit/Ma marque/Eau de parfum' && await source() !== s0, 'Un toucher remplace la photo, le nom et le type'); await p.click('#pf-dlg [data-remplacer="photo"]'); ok(await source() === s0, 'Un deuxième toucher remet l’ancienne photo');
  await p.click('#pf-dlg [type=submit]'); await p.waitForFunction(() => !document.querySelector('#pf-dlg[open]')); r = await lireAvec('r2'); ok(/photo-,nom-,type-/.test(r) && await v() === 'Lu de travers/Maison Luna/Extrait', 'Parfum senti en magasin : rien n’est remplacé non plus, seul le vide est rempli (' + r + ')'); for (const k of ['nom', 'type']) await p.click(`#pf-dlg [data-remplacer="${k}"]`); ok(await v() === 'Jardin de Nuit/Maison Luna/Eau de parfum', 'Remplacé quand je touche');
  await p.click('#pf-dlg [data-remplacer="nom"]'); ok((await v()).startsWith('Lu de travers/'), 'Et je peux revenir en arrière'); await p.click('#pf-dlg [data-remplacer="nom"]'); await p.click('#pf-dlg [type=submit]'); await p.waitForFunction(() => !document.querySelector('#pf-dlg[open]')); const o2 = await p.evaluate(async () => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).find((o) => o.id === 'r2')); ok(o2.nom === 'Jardin de Nuit' && o2.avis === 'Doux' && o2.notes.flacon === 4 && !o2.rapide, 'Ma note et mon avis restent');
  ok(!erreurs.length, 'Aucune erreur ' + erreurs.join(' | ')); await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
