// Quand l'autre appareil envoie un changement, l'écran affiché se refait tout seul, sans perdre où j'en suis ni ce que j'écris. Données inventées.
const { chromium, devices } = require('playwright');
const A = 'http://localhost:8765/'; let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext(devices['Pixel 7'])).newPage(); p.on('pageerror', (e) => ok(false, e.message));
  await p.goto(A); await p.waitForTimeout(400);
  const auj = await p.evaluate(() => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); });
  // ce que fait la synchronisation : écrire sans événement « modifié », puis prévenir l'écran
  const arrive = async (...l) => { await p.evaluate(async (l) => { const d = await import('./garde-robe/donnees.js'), t = Date.now(); for (const o of l) await d.ecrireObjet({ cree: t, modifie: t, ...o }); window.dispatchEvent(new Event('gr-synchronise')); }, l); await p.waitForTimeout(350); };
  const aller = async (r) => { await p.goto(A + r); await p.waitForTimeout(500); }, voit = (t) => p.evaluate((t) => document.querySelector('#contenu').innerText.toLowerCase().includes(t.toLowerCase()), t);
  const cas = [
    ['#/finances/depenses', { nature: 'depense', note: 'Pain test', montant: 3, date: auj, categorie: 'Courses' }, 'Pain test'],
    ['#/finances/abonnements', { nature: 'abonnement', nom: 'Musique test', montant: 5, periode: 'mois', debut: auj }, 'Musique test'],
    ['#/finances/epargne', { nature: 'epargne', nom: 'Vélo test', objectif: 100, verse: 10, versements: [] }, 'Vélo test'],
    ['#/habitudes/aujourdhui', { nature: 'habitude', nom: 'Lire test', debut: auj }, 'Lire test'],
    ['#/habitudes/series', { nature: 'habitude', nom: 'Dessin test', debut: auj }, 'Dessin test'],
    ['#/maison/menage', { nature: 'tache-maison', nom: 'Vitres test', tous: 7 }, 'Vitres test'],
    ['#/maison/plantes', { nature: 'plante', nom: 'Fougère test', tous: 7 }, 'Fougère test'],
    ['#/maison/courses', { nature: 'article', nom: 'Farine test' }, 'Farine test'],
    ['#/inspiration/idees', { nature: 'idee', titre: 'Idée test', texte: 'Idée test' }, 'Idée test'],
    ['#/voyages/liste', { nature: 'voyage', destination: 'Ville test' }, 'Ville test'],
    ['#/journal/memos', { nature: 'memo', titre: 'Mémo test', texte: 'a' }, 'Mémo test'],
    ['#/journal/listes', { nature: 'liste-perso', nom: 'Liste test', elements: [] }, 'Liste test'],
    ['#/journal/explorer', { nature: 'sujet', titre: 'Sujet test', categorie: 'Autre' }, 'Sujet test'],
  ];
  for (const [r, o, t] of cas) { await aller(r); const avant = await voit(t); await arrive({ id: 'x-' + t, ...o }); ok(!avant && await voit(t), `${r} : ce qui arrive s’affiche`); }
  // le jour regardé dans les habitudes reste le même
  await arrive({ id: 'hv', nature: 'habitude', nom: 'Vieille test', debut: '2020-01-01' }); await aller('#/habitudes/aujourdhui'); await p.click('[data-decaler="-1"]'); await arrive({ id: 'hv2', nature: 'habitude', nom: 'Autre test', debut: '2020-01-01' }); ok(await voit('Hier') && await voit('Autre test'), 'Habitudes : je reste sur hier');
  // journal : la page de l'autre appareil arrive ; si j'écris en même temps, les deux textes sont gardés
  await aller('#/journal/pages'); await arrive({ id: 'page-' + auj, nature: 'page-journal', date: auj, texte: 'Écrit sur la tablette', lumieres: ['', 'Le soleil', ''] });
  ok(await p.inputValue('#jo-aujourdhui') === 'Écrit sur la tablette', 'Journal : la page arrive');
  await p.click('#jo-aujourdhui'); await p.keyboard.press('Control+End'); await p.keyboard.type(' et moi ici');
  await arrive({ id: 'page-' + auj, nature: 'page-journal', date: auj, texte: 'Écrit sur la tablette, encore', lumieres: ['', 'Le soleil', 'Un thé'] }); await p.waitForTimeout(900);
  const page = await p.evaluate(async (id) => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).find((o) => o.id === id), 'page-' + auj);
  ok(page.texte.includes('tablette, encore') && page.texte.includes('et moi ici') && page.lumieres.join() === ',Le soleil,Un thé', `Journal : rien ne se perd (« ${page.texte.replace(/\n/g, '/')} », ${page.lumieres})`);
  // une liste ouverte : l'élément ajouté ailleurs n'est pas effacé par mon ajout
  await p.evaluate(() => document.activeElement.blur()); await arrive({ id: 'lp', nature: 'liste-perso', nom: 'Sorties test', elements: [{ id: 'a', texte: 'Parc', fait: false }] }); await aller('#/journal/listes'); await p.click('[data-liste=lp]');
  await arrive({ id: 'lp', nature: 'liste-perso', nom: 'Sorties test', elements: [{ id: 'a', texte: 'Parc', fait: false }, { id: 'b', texte: 'Musée', fait: false }] }); await p.fill('#jo-form-element [name=texte]', 'Lac'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  const li = await p.evaluate(async () => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).find((o) => o.id === 'lp').elements.map((x) => x.texte).join()); ok(li === 'Parc,Musée,Lac', 'Liste ouverte : les deux ajouts sont là (' + li + ')');
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})().catch((e) => { console.log('ÉCHEC ' + e.message.split('\n').slice(0, 4).join(' ')); process.exit(1); });
