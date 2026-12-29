// Tests de la sphère Relations. Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/relations.js
// Noms fictifs uniquement (les vraies fiches restent sur l'appareil et le Drive).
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
  const p = await (await b.newContext(devices['Pixel 7'])).newPage();
  p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  p.on('dialog', (d) => d.accept());
  await p.goto(ADRESSE); await p.waitForTimeout(300);
  await p.evaluate(async () => {
    localStorage.removeItem('reves-gr-sync');
    const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe', 1); q.onupgradeneeded = () => { q.result.createObjectStore('objets', { keyPath: 'id' }); q.result.createObjectStore('photos'); }; q.onsuccess = () => r(q.result); });
    const t = db.transaction(['objets', 'photos'], 'readwrite'); t.objectStore('objets').clear(); t.objectStore('photos').clear();
    await new Promise((r) => { t.oncomplete = r; }); db.close();
  });
  await p.goto(ADRESSE + '#/relations/contacts'); await p.reload(); await p.waitForSelector('.re [data-ajouter]');
  ok(true, 'Contacts vide : bouton « Ma première personne »');

  // Créer une fiche
  await p.click('[data-ajouter]'); await p.waitForSelector('#re-dlg-edition[open]');
  const auj = new Date(); const dans3 = new Date(auj.getTime() + 3 * 864e5);
  await p.fill('[name=prenom]', 'Alice'); await p.fill('[name=nom]', 'Test'); await p.fill('[name=surnom]', 'Lili');
  await p.fill('[name=jour]', String(dans3.getDate())); await p.selectOption('[name=mois]', String(dans3.getMonth() + 1)); await p.fill('[name=annee]', '2000');
  await p.fill('[name=telephone]', '06 00 00 00 00'); await p.fill('[name=mail]', 'alice@example.com'); await p.fill('[name=instagram]', '@alice');
  await p.fill('[name=couleur]', 'bleu clair'); await p.fill('[name=caractere]', 'gentille - joyeuse');
  await p.fill('[name=aime]', 'MUSIQUE :\n• beignets\n• bijoux');
  await p.fill('[name=nouveauTag]', 'Amies'); await p.check('[name=rythme][value="7"]');
  await p.click('#re-dlg-edition [type=submit]'); await p.waitForSelector('#re-dlg-fiche[open]');
  const fiche = await p.$eval('#re-dlg-fiche', (e) => e.innerText);
  ok(fiche.includes('Alice Test') && fiche.includes('« Lili »'), 'Fiche d’identité : nom et surnom');
  ok(/dans 3 j/.test(fiche) && /\d+ ans/.test(fiche), 'Fiche : anniversaire, âge et compte à rebours');
  ok(await p.$('#re-dlg-fiche a[href^="tel:0600"]') && await p.$('#re-dlg-fiche a[href="mailto:alice@example.com"]') && await p.$('#re-dlg-fiche a[href="https://instagram.com/alice"]'), 'Fiche : téléphone, mail et Instagram cliquables');
  ok(await p.inputValue('#re-couleur') === 'bleu clair' && fiche.includes('MUSIQUE') && fiche.includes('joyeuse') && fiche.includes('beignets') , 'Fiche : couleur, caractère, aime');
  ok(fiche.includes('Pas encore de contact noté'), 'Fiche : rythme sans contact noté');

  // Idée cadeau, note avec lien, contacté
  ok((await p.$$('#re-dlg-fiche [data-wl-ouvrir]')).length === 1 && !(await p.$eval('#re-dlg-fiche', (e) => e.innerText)).includes('Idées cadeaux'), 'Fiche : un bloc Wishlist, plus l’ancien bloc Idées cadeaux');
  await p.fill('[data-manger=mangeAime]', 'Sushis\nTarte'); await p.fill('[data-manger=mangeAimePas]', 'Olives'); await p.press('[data-manger=mangeAimePas]', 'Tab'); await p.waitForTimeout(250);
  const cols = await p.$$eval('.re-manger-colonnes textarea', (l) => l.map((x) => { const r = x.getBoundingClientRect(); return [r.left, r.top, r.right].map(Math.round); })), fa = (await tous(p)).find((x) => x.prenom === 'Alice');
  ok(cols.length === 2 && cols[0][1] === cols[1][1] && cols[0][2] <= cols[1][0] && fa.mangeAime === 'Sushis\nTarte' && fa.mangeAimePas === 'Olives', 'Goûts alimentaires : deux blocs de texte côte à côte, enregistrés');
  await p.fill('[data-manger=aNoter]', 'Porte du 38\nAdore les fleurs'); await p.click('#re-dlg-fiche [data-fermer]'); await p.waitForTimeout(250); await p.click(`[data-ouvrir="${fa.id}"]`); await p.waitForSelector('#re-dlg-fiche[open]');
  ok(await p.inputValue('[data-manger=aNoter]') === 'Porte du 38\nAdore les fleurs' && await p.evaluate(() => document.querySelector('.re-a-noter').getBoundingClientRect().top >= document.querySelector('.re-manger-colonnes').getBoundingClientRect().bottom), 'À noter : texte libre sous les deux colonnes, gardé en fermant avec le ×');
  await p.click('#re-nouvelle-date'); await p.fill('#re-dlg-date [name=nom]', 'Notre rencontre'); await p.fill('#re-dlg-date [name=date]', '2019-09-03'); await p.click('#re-dlg-date [data-fermer]');
  await p.waitForFunction(() => /Notre rencontre/.test(document.querySelector('.re-dates')?.innerText ?? '')); const da = (await tous(p)).find((x) => x.prenom === 'Alice').dates;
  ok(da.some((d) => d.nom === 'Notre rencontre' && d.date === '2019-09-03') && await p.$('#re-dlg-date [name=personne]') === null, 'Date importante ajoutée depuis la fiche, sans choisir la personne');
  await p.click('[data-rythme="7"]'); await p.waitForSelector('[data-rythme="7"][aria-pressed=true]');
  ok((await tous(p)).find((x) => x.prenom === 'Alice').rythme === 7 && !(await p.innerText('#re-dlg-fiche')).includes('N’aime pas'), 'Fréquence de contact réglée sur la fiche ; plus de « N’aime pas » en double');
  await p.fill('#re-couleur', 'vert'); await p.press('#re-couleur', 'Tab'); await p.waitForTimeout(700);
  ok((await tous(p)).find((x) => x.prenom === 'Alice').couleur === 'vert', 'Couleur préférée : enregistrée depuis la fiche');
  if (process.argv[2]) { await p.$eval('.re-perso', (e) => e.scrollIntoView()); await p.screenshot({ path: process.argv[2] }); }
  await p.fill('#re-form-note [name=texte]', 'A vu [[Alice]] au café'); await p.press('#re-form-note [name=texte]', 'Enter'); await p.waitForSelector('.re-notes .re-lien');
  ok(true, 'Note datée : [[Prénom]] devient un lien vers la fiche');
  await p.click('#re-contacte'); await p.waitForTimeout(200);
  ok((await p.$eval('#re-dlg-fiche', (e) => e.innerText)).includes('Dernier contact aujourd’hui'), 'Contacté aujourd’hui : date notée');
  await p.click('#re-dlg-fiche [data-fermer]');

  // Liste
  await p.waitForSelector('.re .lo-carte');
  const carte = await p.$eval('.re .lo-carte', (e) => e.innerText);
  ok(carte.includes('Alice Test') && carte.includes('Amies') && carte.includes('dans 3 j'), 'Liste : nom, tag et anniversaire proche');
  ok((await p.$eval('#re-resume', (e) => e.innerText)).includes('Alice'), 'Tuile : prochain anniversaire');
  // deuxième personne sans tag, à écrire
  await p.click('#re-ajouter'); await p.waitForSelector('#re-dlg-edition[open]');
  await p.fill('[name=prenom]', 'Bob'); await p.check('[name=rythme][value="30"]');
  await p.click('#re-dlg-edition [type=submit]'); await p.waitForSelector('#re-dlg-fiche[open]'); await p.click('#re-dlg-fiche [data-fermer]');
  await p.waitForTimeout(300);
  ok((await p.$eval('#re-a-ecrire b', (e) => e.innerText)) === '1', 'À écrire : la personne jamais contactée');
  await p.fill('#re-chercher', 'bob'); await p.waitForTimeout(100);
  ok((await p.$$('.re .lo-carte')).length === 1, 'Recherche par nom');
  await p.fill('#re-chercher', ''); await p.click('[data-tag="Amies"]'); await p.waitForTimeout(100);
  ok((await p.$$('.re .lo-carte')).length === 1, 'Filtre par tag');

  // Modifier
  await p.click('.re .lo-carte [data-ouvrir]'); await p.waitForSelector('#re-dlg-fiche[open]'); await p.click('#re-modifier'); await p.waitForSelector('#re-dlg-edition[open]');
  await p.fill('[name=situation]', 'En stage'); await p.click('#re-dlg-edition [type=submit]'); await p.waitForSelector('#re-dlg-fiche[open]');
  ok((await p.$eval('#re-dlg-fiche', (e) => e.innerText)).includes('En stage'), 'Modifier : la fiche se met à jour');
  await p.click('#re-dlg-fiche [data-fermer]');
  const alice = (await tous(p)).find((x) => x.prenom === 'Alice');
  ok(alice.nature === 'contact' && alice.notes.length === 1 && alice.tags[0] === 'Amies', 'Enregistré (nature contact) : cadeaux, notes, tags');

  // Tags
  await p.goto(ADRESSE + '#/relations/tags'); await p.waitForSelector('.re-groupe');
  const groupes = await p.$$eval('.re-groupe h2', (l) => l.map((e) => e.innerText));
  ok(groupes.some((g) => g.startsWith('Amies')) && groupes.some((g) => g.startsWith('Sans tag')), 'Tags : un groupe par tag, et « Sans tag »');
  await p.click('.re-membre'); await p.waitForSelector('#re-dlg-fiche[open]');
  ok(true, 'Tags : toucher une personne ouvre sa fiche');
  await p.click('#re-dlg-fiche [data-fermer]');
  // groupes : créer « Club de test » avec deux personnes, puis le renommer et le supprimer
  await p.click('#re-ajout-groupe'); await p.waitForSelector('#re-dlg-groupe[open]');
  await p.fill('#re-dlg-groupe [name=nom]', 'Club de test'); await p.click('#re-dlg-groupe .re-choix-membres label:nth-child(1)'); await p.click('#re-dlg-groupe .re-choix-membres label:nth-child(2)');
  await p.click('#re-dlg-groupe [data-fermer]'); await p.waitForTimeout(400);
  ok((await tous(p)).filter((o) => o.nature === 'contact' && o.tags?.includes('Club de test')).length === 2 && (await p.$$eval('.re-groupe h2', (l) => l.map((e) => e.innerText))).some((g) => g.startsWith('Club de test')), 'Groupe : créé avec ses deux personnes, visible dans Tags');
  await p.click('[data-groupe="Club de test"]'); await p.waitForSelector('#re-dlg-groupe[open]'); await p.fill('#re-dlg-groupe [name=nom]', 'Club renommé'); await p.click('#re-dlg-groupe [data-fermer]'); await p.waitForTimeout(400);
  ok((await tous(p)).filter((o) => o.tags?.includes('Club renommé')).length === 2 && !(await tous(p)).some((o) => o.tags?.includes('Club de test')), 'Groupe : renommé pour tous ses membres');
  await p.click('[data-groupe="Club renommé"]'); await p.waitForSelector('#re-dlg-groupe[open]'); await p.click('#re-groupe-suppr'); await p.waitForTimeout(400);
  ok(!(await tous(p)).some((o) => o.tags?.includes('Club renommé')), 'Groupe : supprimé (le tag est retiré, les personnes restent)');
  // pas de débordement
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Pas de débordement horizontal');

  // Liens et histoire
  await p.goto(ADRESSE + '#/relations/contacts'); await p.waitForSelector('.re .lo-carte');
  await p.click('.re .lo-carte:has-text("Alice") [data-ouvrir]'); await p.waitForSelector('#re-dlg-fiche[open]');
  await p.click('#re-nouveau-lien'); await p.waitForSelector('#re-dlg-lien[open]');
  { const puces = await p.$$eval('#re-dlg-lien .gr-puce', (l) => l.map((e) => e.textContent.trim())); ok(['Mari', 'Femme', 'Concubin', 'En couple', 'Frère ou sœur', 'Amant ou maîtresse', 'Amoureux de', 'Aimé par'].every((x) => puces.includes(x)) && await p.$('#re-dlg-lien .ld-cherche .lo-cherche'), 'Lien : mari, femme, concubin, en couple, frère ou sœur, amant, sens unique ; recherche et nouvelle personne'); }
  await p.selectOption('#re-dlg-lien [name=autre]', { label: 'Bob' }); await p.check('#re-dlg-lien [name=type][value="Amie"]');
  await p.fill('#re-dlg-lien [name=debut]', 'mauvais'); await p.click('#re-dlg-lien [type=submit]'); await p.waitForTimeout(200);
  ok(await p.$('#re-dlg-lien[open]'), 'Lien : une date mal écrite est refusée');
  await p.fill('#re-dlg-lien [name=debut]', '2019'); await p.fill('#re-dlg-lien [name=note]', 'lycée'); await p.click('#re-dlg-lien [type=submit]'); await p.waitForSelector('.re-lien-ligne');
  await p.fill('#re-form-moment [name=date]', '2019-09'); await p.fill('#re-form-moment [name=texte]', 'Entrée au lycée'); await p.press('#re-form-moment [name=texte]', 'Enter'); await p.waitForTimeout(300);
  const histoire = await p.$eval('.re-histoire', (e) => e.innerText.replace(/\s+/g, ' '));
  ok((await p.$eval('.re-liens', (e) => e.innerText)).includes('Bob') && /2019 .*septembre Entrée au lycée/.test(histoire) && histoire.includes('Amie avec Bob') && histoire.includes('Naissance'), 'Fiche : lien avec Bob, histoire rangée par année (moment, début du lien, naissance)');
  await p.click('#re-dlg-fiche [data-fermer]');
  await p.click('.re .lo-carte:has-text("Bob") [data-ouvrir]'); await p.waitForSelector('#re-dlg-fiche[open]');
  ok((await p.$eval('.re-liens', (e) => e.innerText)).includes('Alice'), 'Le lien apparaît aussi sur la fiche de l’autre personne');
  await p.click('#re-dlg-fiche [data-fermer]');
  // Agenda : anniversaires et dates importantes, mois par mois
  await p.goto(ADRESSE + '#/relations/agenda'); await p.waitForSelector('#re-agenda .re-an-mois');
  ok((await p.$$('#re-agenda .re-an-mois')).length === 12 && (await p.$$('#re-agenda .re-an-ev')).length >= 1 && (await p.$$('#re-agenda .re-an-j')).length > 300, 'Agenda à l’année : 12 petits mois, jours avec une date colorés, les autres en gris');
  await p.click('#re-agenda .re-an-mois:has(.re-an-ev)'); await p.waitForSelector('#re-agenda .re-agenda-ligne');
  await p.click('[data-vue="liste"]'); await p.waitForSelector('#re-agenda .re-agenda-ligne');
  ok((await p.$eval('#re-agenda', (e) => e.innerText)).includes('Alice') && (await p.$eval('#re-agenda', (e) => e.innerText)).includes('Anniversaire'), 'Agenda : l’anniversaire proche d’Alice est listé');
  await p.click('#re-agenda .re-agenda-ligne'); await p.waitForSelector('#re-dlg-fiche[open]');
  ok(true, 'Agenda : toucher une ligne ouvre la fiche'); await p.click('#re-dlg-fiche [data-fermer]');

  // Plus d'onglet Cadeaux : son ancienne adresse ouvre la Wishlist ; les dates importantes s'ajoutent dans l'Agenda et se retirent dans la fiche
  await p.goto(ADRESSE + '#/relations/cadeaux'); await p.waitForTimeout(600);
  ok(!(await p.$$eval('nav', (l) => l.map((e) => e.innerText).join())).includes('Cadeaux') && (await p.$$eval('nav', (l) => l.map((e) => e.innerText).join())).includes('Wishlist') && await p.$('#ca-liste') === null, 'Pas d’onglet Cadeaux en bas (il est dans Wishlist)');
  await p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); const a = (await d.tousLesObjets()).find((x) => x.prenom === 'Alice'); await d.enregistrerObjet({ ...a, dates: [{ id: 'd1', nom: 'Notre rencontre', date: '2019-09-03' }], modifie: Date.now() }); });
  await p.goto(ADRESSE + '#/relations/agenda'); await p.reload(); await p.click('[data-vue="liste"]'); await p.waitForSelector('#re-agenda .re-agenda-ligne:has-text("Alice")');
  await p.click('#re-agenda .re-agenda-ligne:has-text("Alice")'); await p.waitForSelector('#re-dlg-fiche .ca-dates:has-text("Notre rencontre")');
  ok(/\d+ ans/.test(await p.$eval('#re-dlg-fiche .ca-dates', (e) => e.innerText)), 'Fiche : la date importante, avec ses années');
  await p.click('#re-dlg-fiche [data-retirer-date="d1"]'); await p.waitForFunction(() => !document.querySelector('#re-dlg-fiche .ca-dates')?.innerText.includes('Notre rencontre'));
  ok(!(await tous(p)).find((x) => x.prenom === 'Alice').dates.length, 'Fiche : une date importante se retire');
  await p.click('#re-dlg-fiche [data-fermer]');

  // Mon arbre : liens Parent entre noms fictifs, figurant, amis par période
  await p.evaluate(async () => {
    const db = await new Promise((r) => { const q = indexedDB.open('reves-garde-robe'); q.onsuccess = () => r(q.result); });
    const mk = (id, prenom, extra = {}) => ({ id, nature: 'contact', prenom, nom: '', tags: [], cree: 1, modifie: 1, ...extra });
    const lien = (id, a, b) => ({ id, nature: 'lien', a, b, type: 'Parent', debut: '', fin: '', note: '', cree: 1, modifie: 1 });
    const objs = [mk('m', 'Moi'), mk('mere', 'Mère Test', { tags: ['Famille'] }), mk('pere', 'Père Test', { tags: ['Famille'] }), mk('gm', 'Grand-mère Test', { tags: ['Famille'] }), mk('tante', 'Tante Test', { tags: ['Famille'] }),
      mk('cl', 'Carla', { tags: ['Collège'] }), mk('fig', 'Dan', { figurant: true, tags: ['Lycée'] }), mk('x', 'Inconnu Test', { tags: ['Famille'] }),
      lien('l1', 'mere', 'm'), lien('l2', 'pere', 'm'), lien('l3', 'gm', 'mere'), lien('l4', 'gm', 'tante')];
    const t = db.transaction('objets', 'readwrite'); objs.forEach((o) => t.objectStore('objets').put(o)); await new Promise((r) => { t.oncomplete = r; }); db.close();
  });
  await p.goto(ADRESSE + '#/relations/arbre'); await p.reload(); await p.waitForSelector('.re-arbre-pers');
  const pers = await p.$$eval('.re-arbre-pers', (l) => l.map((e) => ({ t: e.querySelector('span:last-child').innerText.trim(), x: e.offsetLeft, y: e.offsetTop })));
  const de = (n) => pers.find((q) => q.t === n);
  ok(pers.length === 5 && de('Moi').y > de('Mère Test').y && de('Mère Test').y > de('Grand-mère Test').y, 'Arbre : 5 personnes sur 3 rangées (enfant sous ses parents)');
  ok(de('Père Test').y === de('Mère Test').y && Math.abs(de('Père Test').x - de('Mère Test').x) < 130 && de('Tante Test').y === de('Mère Test').y, 'Arbre : les parents côte à côte, la tante sur la rangée de sa sœur');
  ok((await p.$$('.re-arbre-toile path'))[0] && (await p.$eval('.re-arbre-toile path', (e) => e.getAttribute('d'))).length > 20, 'Arbre : des traits relient les générations');
  ok((await p.$eval('#re-arbre', (e) => e.innerText)).includes('Inconnu Test') && (await p.$$eval('.re-arbre-branche h3', (l) => l.map((e) => e.textContent))).join().startsWith('Collège,Lycée'), 'Arbre : « À placer » pour la famille sans lien, amis par période');
  ok(await p.$('.re-arbre-ami.re-arbre-figurant') && !(await p.$('.re-arbre-ami.re-arbre-figurant .re-avatar')), 'Figurant : juste un nom, sans photo ni initiales');
  await p.click('.re-arbre-pers:has(span:text-is("Mère Test"))'); await p.waitForSelector('#re-dlg-fiche[open]');
  ok((await p.$eval('#re-dlg-fiche', (e) => e.textContent)).includes('Parent de') && (await p.$eval('#re-dlg-fiche', (e) => e.textContent)).includes('Enfant de'), 'Fiche : « Parent de » et « Enfant de » selon le sens du lien');
  ok((await p.$$('#re-dlg-fiche .re-famille .re-arbre-pers')).length === 5, 'Fiche : sa famille en arbre (grand-mère, tante, elle, son enfant et l’autre parent)');
  await p.click('#re-dlg-fiche .re-famille .re-arbre-pers:has(span:text-is("Tante Test"))'); await p.waitForTimeout(300);
  ok((await p.$eval('#re-titre-fiche', (e) => e.textContent)).includes('Tante Test'), 'Fiche : toucher quelqu’un dans l’arbre ouvre sa fiche');
  await p.click('#re-dlg-fiche [data-fermer]');
  await p.goto(ADRESSE + '#/relations/contacts'); await p.waitForSelector('.re-figurants .re-figurant');
  ok((await p.$$eval('.re-figurants .re-figurant', (l) => l.map((e) => e.textContent))).join() === 'Dan' && !(await p.$('.re .lo-carte:has(b:text-is("Dan"))')), 'Contacts : le figurant est un simple nom, sans carte');
  await p.click('.re-figurant'); await p.waitForSelector('#re-dlg-fiche[open]'); await p.click('#re-modifier'); await p.waitForSelector('[name=figurant]');
  await p.uncheck('[name=figurant]'); await p.click('#re-dlg-edition [type=submit]'); await p.waitForSelector('#re-dlg-fiche[open]'); await p.click('#re-dlg-fiche [data-fermer]');
  await p.waitForSelector('.re .lo-carte:has(b:text-is("Dan"))');
  ok(!(await p.$('.re-figurants .re-figurant')), 'Figurant : décocher « Figurant·e » en fait un vrai contact');

  // Supprimer
  await p.goto(ADRESSE + '#/relations/contacts'); await p.waitForSelector('.re .lo-carte');
  await p.click('.re .lo-carte:has-text("Bob") [data-ouvrir]'); await p.waitForSelector('#re-dlg-fiche[open]'); await p.click('#re-modifier');
  await p.waitForSelector('#re-supprimer'); await p.click('#re-supprimer'); await p.waitForTimeout(300);
  ok(!(await p.$('.re .lo-carte:has-text("Bob")')), 'Supprimer une fiche');

  const vc = await p.evaluate(async () => { const v = await import('./relations/vcard.js'), c = await import('./relations/contacts.js');
    const f = 'BEGIN:VCARD\nVERSION:3.0\nN:Test;Alice;;;\nFN:Alice Test\nTEL;TYPE=CELL:01 02 03 04 05\nEMAIL:alice@example.test\nBDAY:1990-04-12\nEND:VCARD\nBEGIN:VCARD\nFN:Bob Exemple\nBDAY:--0305\nEND:VCARD\nBEGIN:VCARD\nN:Test;Alice;;;\nBDAY:19900412\nEND:VCARD\n';
    const l = v.lireVcf(f), n = v.sansDoublon(l, [{ prenom: 'Bob', nom: 'Exemple', anniversaire: { jour: 5, mois: 3, annee: null } }]);
    return { nb: l.length, a: l[0], b: l[1].anniversaire, neufs: n.map((x) => x.prenom).join(','), h: c.noterContact({ historique: ['2026-03-01'] }, '2026-03-05').historique.join(',') }; });
  ok(vc.nb === 3 && vc.a.prenom === 'Alice' && vc.a.telephone === '01 02 03 04 05' && vc.a.mail === 'alice@example.test' && vc.a.anniversaire.annee === 1990, 'Import vCard : prénom, nom, téléphone, mail, naissance lus');
  ok(vc.b.mois === 3 && vc.b.annee === null, 'Import vCard : anniversaire sans année (--MMJJ)');
  ok(vc.neufs === 'Alice', 'Import vCard : 3 cartes dont 1 déjà présente et 1 doublon dans le fichier = 1 ajoutée (' + vc.neufs + ')');
  ok(vc.h === '2026-03-01,2026-03-05', 'Historique des échanges : une date de plus (' + vc.h + ')');
  await p.goto(ADRESSE + '#/relations/contacts'); await p.waitForSelector('#re-importer');
  await p.setInputFiles('#re-fichier', { name: 'c.vcf', mimeType: 'text/vcard', buffer: Buffer.from('BEGIN:VCARD\nN:Importee;Zoe;;;\nEND:VCARD\n') }); await p.waitForTimeout(600);
  ok(/Zoe Importee/.test(await p.textContent('#re-liste')), 'Le fichier .vcf choisi ajoute la personne à la liste');
  // badminton sur la fiche : matchs ensemble et face à face
  const jeu = await p.evaluate(async () => {
    const d = await import('/garde-robe/donnees.js'), m = await import('/relations/contacts.js'), t = { nature: 'seance', type: 'Match', cree: 1, modifie: 1 };
    await d.ecrireObjet({ ...t, id: 'bad1', date: '2026-01-01', score: '21-10', pointsA: 21, pointsB: 10, equipeA: ['Moi', 'Zoe'], equipeB: ['Max', 'Ana'] }); await d.ecrireObjet({ ...t, id: 'bad2', date: '2026-01-02', score: '10-21', pointsA: 10, pointsB: 21, equipeA: ['Moi', 'Max'], equipeB: ['Zoe', 'Ana'] });
    const l = await m.contactsVisibles(); await m.ouvrirFiche(() => '', m.trouverContact(l, 'Zoe Importee'), l); return document.querySelector('.re-jeu')?.innerText.replace(/\s+/g, ' ');
  });
  ok(jeu === 'Badminton Ensemble 1 match, 1 gagné Face à face 1 match, 0 gagné', 'Badminton sur la fiche (' + jeu + ')');
  // une date sans jour est signalée, puis enregistrée une fois complète ; un groupe supprimé peut revenir
  await p.goto(ADRESSE + '#/relations/contacts'); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); await p.goto(ADRESSE + '#/relations/agenda'); await p.waitForSelector('#re-ajout-date'); await p.waitForTimeout(400);
  await p.click('#re-ajout-date'); await p.waitForSelector('#re-dlg-date[open]'); await p.fill('#re-dlg-date [name=nom]', 'Remise du prix'); await p.click('#re-dlg-date [type=submit]'); await p.waitForTimeout(200);
  ok(await p.$('#re-dlg-date[open]') && /Il manque la date/.test(await p.evaluate(() => document.body.innerText)), 'Date importante sans jour : signalée, la fenêtre reste ouverte');
  await p.evaluate(() => document.querySelector('#re-dlg-date').close());
  await p.evaluate(async () => { const d = await import('/garde-robe/donnees.js'); await d.ecrireObjet({ id: 'c-grp', nature: 'contact', prenom: 'Alix', nom: 'Test', tags: ['Chorale'], cadeaux: [], notes: [], cree: 1, modifie: 2 }); });
  await p.goto(ADRESSE + '#/relations/tags'); await p.waitForSelector('[data-groupe="Chorale"]'); await p.click('[data-groupe="Chorale"]'); await p.waitForSelector('#re-dlg-groupe[open]'); await p.click('#re-groupe-suppr'); await p.waitForTimeout(400);
  const sansGroupe = !(await tous(p)).find((o) => o.id === 'c-grp').tags.length; await p.click('#gr-toast button'); await p.waitForTimeout(400);
  ok(sansGroupe && (await tous(p)).find((o) => o.id === 'c-grp').tags[0] === 'Chorale' && await p.$('[data-groupe="Chorale"]'), 'Groupe supprimé puis ramené par Annuler');
  ok(!erreurs.length, 'Aucune erreur dans la console ' + erreurs.join(' | '));
  const fev = await p.evaluate(async () => { const m = await import('./relations/contacts.js'), d = await import('./relations/dates.js'); return [m.prochainAnniversaire({ anniversaire: { jour: 29, mois: 2, annee: 2000 } }, '2027-02-10').date, m.prochainAnniversaire({ anniversaire: { jour: 29, mois: 2, annee: 2000 } }, '2027-03-10').date, d.prochaineDate({ date: '2024-02-29' }, '2026-12-01').date].join(); });
  ok(fev === '2027-02-28,2028-02-29,2027-02-28', 'Un 29 février tombe le 28 les autres années (' + fev + ')');
  await b.close();
  console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
  process.exit(echecs ? 1 : 0);
})();
