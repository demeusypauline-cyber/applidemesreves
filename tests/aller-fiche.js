// Recherche de l'accueil et achats liés dans Finances (jeu inventé) : je touche la ligne, la bonne fiche s'ouvre. Lancer : node tests/aller-fiche.js
const { chromium } = require('playwright');
const A = (process.env.ADRESSE || 'http://localhost:8765/').replace('index.html', '');
let echecs = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
const JEU = [{ id: 'h1', intitule: 'Jupe zinzoline', statut: 'Dressing', categorie: 'Jupe', prix: 25, dateAchat: '2026-12-01' }, { id: 'h2', intitule: 'Veste zinzoline', statut: 'Vendu', prixVente: 18, dateVente: '2026-12-02' },
  { id: 's1', nature: 'beaute', rayon: 'Skin care', nom: 'Sérum zinzolin' }, { id: 'm1', nature: 'beaute', rayon: 'Maquillage', nom: 'Rouge zinzolin', prix: 12, dateAchat: '2026-12-03' }, { id: 'pf', nature: 'beaute', rayon: 'Parfum', nom: 'Eau zinzoline' },
  { id: 'o1', nature: 'objet-maison', nom: 'Lampe zinzoline', prix: 22, dateAchat: '2026-12-04' }, { id: 'l1', nature: 'livre', titre: 'Roman zinzolin', statut: 'Lu' }, { id: 'f1', nature: 'film', type: 'Film', titre: 'Film zinzolin', statut: 'Vu' },
  { id: 'c1', nature: 'contact', prenom: 'Zinzolin', nom: 'Test' }, { id: 'w', nature: 'envie-liste', personne: 'moi' }, { id: 'e1', nature: 'envie-idee', liste: 'w', statut: 'souhaite', genre: 'precis', titre: 'Sac zinzolin' },
  { id: 'v1', nature: 'voyage', destination: 'Zinzolinville', debut: '2026-12-05', postes: [{ id: 'x', nom: 'Train', montant: 60, date: '2026-12-05' }] }];
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage(); p.setDefaultTimeout(8000);
  const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.stack.slice(0, 300))); await p.route(/kraken|coinbase|open-meteo/, (r) => r.abort()); await p.goto(A);
  await p.evaluate(async (l) => { const d = await import('./garde-robe/donnees.js'); const { nouveauVoyage } = await import('./voyages/commun.js'); for (const o of l) await d.ecrireObjet({ ...(o.nature === 'voyage' ? await nouveauVoyage() : {}), cree: 1, modifie: 1, ...o }); }, JEU);
  // la fiche ouverte porte bien le nom touché
  const lu = async (nom) => { await p.waitForFunction((n) => { const d = [...document.querySelectorAll('dialog[open]')].pop(), z = d ?? document.querySelector('#contenu, #sphere'); const t = z.innerText + ' ' + [...z.querySelectorAll('input, textarea')].map((x) => x.value).join(' '); return (d || document.querySelector('#vg-retour')) && t.includes(n); }, nom, { timeout: 4000 }).catch(() => {}); return p.evaluate((n) => { const d = [...document.querySelectorAll('dialog[open]')].pop(); const z = d ?? document.querySelector('#sphere'); return (!!d || (/voyages/.test(location.hash) && !!document.querySelector('#vg-retour'))) && (z.innerText + ' ' + [...z.querySelectorAll('input, textarea')].map((x) => x.value).join(' ')).includes(n); }, nom); };
  for (const [nom, attendu] of [['Jupe zinzoline'], ['Veste zinzoline'], ['Sérum zinzolin'], ['Rouge zinzolin'], ['Eau zinzoline'], ['Lampe zinzoline'], ['Roman zinzolin'], ['Film zinzolin'], ['Zinzolin Test', 'Zinzolin'], ['Sac zinzolin'], ['Zinzolinville']]) {
    await p.goto(A + '#/'); await p.reload(); await p.click('#bouton-recherche'); await p.fill('#rg-champ', nom); await p.locator('.rg-ligne', { has: p.locator('b', { hasText: new RegExp('^' + nom + '$') }) }).first().click(); ok(await lu(attendu ?? nom), `Accueil : « ${nom} » ouvre sa fiche`);
  }
  for (const nom of ['Jupe zinzoline', 'Veste zinzoline', 'Rouge zinzolin', 'Lampe zinzoline', 'Zinzolinville']) { await p.goto(A + '#/finances/depenses'); await p.reload(); await p.click(`a.fi-ligne:has-text("${nom}")`); ok(await lu(nom), `Transactions : « ${nom} » ouvre sa fiche`); }
  await p.goto(A + '#/garde-robe/dressing'); await p.reload(); await p.waitForSelector('.gr-carte'); await p.waitForTimeout(300); ok(!await p.locator('dialog[open]').count(), 'Arriver normalement n’ouvre rien');
  ok(!erreurs.length, 'Aucune erreur' + (erreurs.length ? ' : ' + erreurs[0] : '')); await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})().catch((e) => { console.log('ÉCHEC', e.message.slice(0, 300)); process.exit(1); });
