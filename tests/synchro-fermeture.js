// Ouvrir, changer, fermer : tout part vers Drive même si l'appli se ferme aussitôt, et l'autre appareil le voit en s'ouvrant.
// Le vrai script Drive (garde-robe/drive-sync.gs) tourne ici sur un petit serveur local. Lancer : node tests/synchro-fermeture.js
const { chromium } = require('playwright'); const fs = require('fs'), vm = require('vm'), path = require('path'), http = require('http');
const A = 'http://localhost:8765/'; let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
let horloge = 1;
const iter = (l) => { let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; };
const dossier = (nom) => { const d = { nom, f: [], s: [], getId: () => nom, isTrashed: () => false, getFiles: () => iter(d.f.filter((x) => !x.t)), getFilesByName: (n) => iter(d.f.filter((x) => !x.t && x.n === n)), getFoldersByName: (n) => iter(d.s.filter((x) => x.nom === n)), createFolder: (n) => { const x = dossier(n); d.s.push(x); return x; },
  createFile: (a, c) => { const x = { n: typeof a === 'string' ? a : a.nom, c: typeof a === 'string' ? c : a.c, d: horloge++, maj: 0, autre: false, getName: () => x.n, getId: () => 'id' + x.d, setName: (v) => { x.n = v; }, getDateCreated: () => x.d, getLastUpdated: () => new Date(x.d + x.maj), setContent: (v) => { x.c = v; x.maj = horloge++; }, setTrashed: () => { if (x.autre) throw new Error('Accès refusé'); x.t = true; }, getBlob: () => ({ getDataAsString: () => x.c, getBytes: () => x.c }) }; d.f.push(x); return x; } }; return d; };
const racine = dossier("L'appli de mes rêves - Garde-robe"), props = { CLE: 'cle-test' };
const ctx = vm.createContext({ console, PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) }, DriveApp: { getFolderById: () => racine, getFoldersByName: () => iter([racine]) }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  ContentService: { MimeType: {}, createTextOutput: (t) => ({ setMimeType: () => t }) }, Utilities: { formatDate: (d, z, f) => f.startsWith('yyyy') ? d.toISOString().slice(0, 10) : '10h00', base64Encode: (x) => x, base64Decode: (x) => x, newBlob: (c, t, nom) => ({ c, nom }) } });
vm.runInContext(fs.readFileSync(path.join(__dirname, '../garde-robe/drive-sync.gs'), 'utf8'), ctx);
let lent = 0, muet = false, gets = [];
const serveur = http.createServer((q, r) => { let c = ''; q.on('data', (d) => { c += d; }); q.on('end', async () => {
  if (muet) return;   // Drive ne répond plus du tout
  if (lent) await new Promise((k) => setTimeout(k, lent));
  const t = q.method === 'POST' ? ctx.doPost({ postData: { contents: c } }) : ctx.doGet({ parameter: Object.fromEntries(new URL(q.url, 'http://x').searchParams) });
  if (q.method === 'GET' && /action=etat/.test(q.url)) gets.push(t.length);
  r.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' }); r.end(t);
}); });
const drive = () => { const f = racine.f.find((x) => !x.t && x.n === 'objets.json'); return f ? JSON.parse(f.c) : []; }, surDrive = (id) => drive().find((o) => o.id === id);
const attendre = async (f, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return Date.now() - t; await new Promise((k) => setTimeout(k, 40)); } return null; };
(async () => {
  await new Promise((k) => serveur.listen(0, k)); const url = `http://localhost:${serveur.address().port}/exec`;
  const b = await chromium.launch();
  const appareil = async () => {
    const c = await b.newContext({ bypassCSP: true }); await c.newPage();   // une autre page reste ouverte : le navigateur, lui, ne se ferme pas
    const p = await c.newPage(); await p.goto(A); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => navigator.serviceWorker.controller);
    await p.evaluate((u) => { localStorage.setItem('reves-gr-sync', u); localStorage.setItem('reves-gr-sync-cle', 'cle-test'); localStorage.setItem('reves-photos-notion', '1'); }, url); await p.close();
    return { ouvrir: async () => { const x = await c.newPage(); x.on('pageerror', (e) => ok(false, e.message)); await x.goto(A); return x; } };
  };
  const noter = (p, o, photo) => p.evaluate(async ([o, photo]) => { const d = await import('./garde-robe/donnees.js'); if (photo) { const c = document.createElement('canvas'); c.width = c.height = 4; await d.enregistrerPhoto(o.id, await new Promise((k) => c.toBlob(k, 'image/jpeg'))); } await d.enregistrerObjet({ cree: 1, modifie: Date.now(), ...(photo ? { photoMaj: Date.now() } : {}), ...o }); }, [o, photo]);
  const lu = (p, id) => p.evaluate(async (id) => (await (await import('./garde-robe/donnees.js')).tousLesObjets()).find((o) => o.id === id) ?? null, id);
  const fini = (p) => p.evaluate(async () => { const s = await import('./garde-robe/synchro.js'); await s.synchroniser().catch(() => {}); await s.synchroniser().catch(() => {}); });
  const tel = await appareil(), tab = await appareil();
  let p = await tel.ouvrir(); await fini(p);
  await noter(p, { id: 'd1', nature: 'depense', montant: 11 }); await p.close({ runBeforeUnload: false });
  ok(await attendre(() => surDrive('d1')) !== null, 'Dépense notée puis appli fermée aussitôt : elle est sur Drive');
  let q = await tab.ouvrir(); const t = await attendre(() => lu(q, 'd1')); ok(t !== null && t < 2500, `L’autre appareil la reçoit en s’ouvrant (${t} ms)`); await fini(q);
  // l'écran déjà ouvert se met à jour au retour dans l'appli, sans attendre
  p = await tel.ouvrir(); await fini(p); await noter(p, { id: 'e1', nature: 'envie-idee', titre: 'Robe', liste: 'l' }, true); await p.close();
  ok(await attendre(() => racine.f.some((x) => !x.t && x.n === 'e1.jpg') && surDrive('e1')?.photoMaj) !== null, 'Photo ajoutée puis appli fermée : la photo et sa fiche sont sur Drive');
  // un changement fait pendant une synchro qui traîne repart tout de suite après
  lent = 700; p = await tel.ouvrir(); await p.waitForTimeout(300); await noter(p, { id: 'd2', nature: 'depense', montant: 5 }); ok(await attendre(() => surDrive('d2'), 8000) !== null, 'Changement fait pendant une synchro : envoyé juste après'); lent = 0; await fini(p);
  // même jour noté sur deux appareils : la fermeture n'écrase pas l'autre
  const J = { id: 'sante-2026-12-28', nature: 'sante-jour', date: '2026-12-28' }; await fini(q);
  await noter(q, { ...J, humeur: 4 }); await fini(q); await attendre(() => surDrive(J.id)?.humeur === 4);
  await noter(p, { ...J, forme: 2 }); await p.close(); await new Promise((k) => setTimeout(k, 800));
  ok(surDrive(J.id).humeur === 4, 'Même jour noté ailleurs : la fermeture ne l’écrase pas');
  p = await tel.ouvrir(); await fini(p); ok(surDrive(J.id).humeur === 4 && surDrive(J.id).forme === 2, 'À l’ouverture suivante, les deux sont réunis');
  // journal envoyé à la fermeture puis modifié : pas de texte en double
  const P = { id: 'page-2026-12-28', nature: 'page-journal', date: '2026-12-28' }; await noter(p, { ...P, texte: 'Un' }); await p.close(); await attendre(() => surDrive(P.id));
  p = await tel.ouvrir(); await noter(p, { ...P, texte: 'Deux' }); await fini(p); ok(surDrive(P.id).texte === 'Deux', `Page envoyée à la fermeture puis réécrite : gardée telle quelle (${surDrive(P.id).texte})`);
  // rien de neuf : réponse courte
  gets = []; await fini(p); ok(gets.at(-1) < 80, `Rien de neuf : Drive répond en ${gets.at(-1)} caractères`);
  // téléphone endormi pendant une requête : le retour dans l'appli relance tout
  muet = true; await noter(p, { id: 'd3', nature: 'depense', montant: 7 }); await p.waitForTimeout(1500); muet = false;
  await p.evaluate(() => { const vrai = Date.now; Date.now = () => vrai() + 30000; document.dispatchEvent(new Event('visibilitychange')); });
  ok(await attendre(() => surDrive('d3'), 5000) !== null, 'Requête restée sans réponse : le retour dans l’appli relance la synchro');
  // Méthode des J
  const F = () => racine.f.find((x) => !x.t && x.n === 'methode-des-j.json'); ctx.doPost({ postData: { contents: JSON.stringify({ cle: 'cle-test', action: 'methode-j', maj: 50, donnees: { ex: [{ id: 'x1' }] } }) } });
  await p.evaluate(() => { localStorage.setItem('mes-exercices-v1', '{"ex":[{"id":"x1"},{"id":"x2"}]}'); localStorage.setItem('mes-exercices-v1-modif', '90'); localStorage.setItem('mes-exercices-v1-sync-commun', '50'); }); await p.close();
  ok(await attendre(() => JSON.parse(F().c).maj === 90) !== null, 'Méthode des J changée puis appli fermée : elle est sur Drive');
  await b.close(); serveur.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
