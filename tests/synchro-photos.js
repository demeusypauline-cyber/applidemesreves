// Synchro des photos entre deux appareils, avec le VRAI script Drive (garde-robe/drive-sync.gs) lancé ici sur un faux Drive en mémoire.
// Aucune vraie adresse. Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/synchro-photos.js
const { chromium } = require('playwright'); const fs = require('fs'), vm = require('vm'), path = require('path');
const A = 'http://localhost:8765/'; let echecs = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
let horloge = 1;
const iter = (l) => { let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; };
const dossier = (nom) => { const d = { nom, f: [], s: [], getId: () => nom, isTrashed: () => false, getFiles: () => iter(d.f.filter((x) => !x.t)), getFilesByName: (n) => iter(d.f.filter((x) => !x.t && x.n === n)), getFoldersByName: (n) => iter(d.s.filter((x) => x.nom === n)), createFolder: (n) => { const x = dossier(n); d.s.push(x); return x; },
  createFile: (a, c) => { const x = { n: typeof a === 'string' ? a : a.nom, c: typeof a === 'string' ? c : a.c, d: horloge++, autre: false, getName: () => x.n, setName: (v) => { x.n = v; }, getDateCreated: () => x.d, getLastUpdated: () => new Date(x.d), setContent: (v) => { x.c = v; }, setTrashed: () => { if (x.autre) throw new Error('Accès refusé'); x.t = true; }, getBlob: () => ({ getDataAsString: () => x.c, getBytes: () => x.c }) }; d.f.push(x); return x; } }; return d; };
const racine = dossier("L'appli de mes rêves - Garde-robe"), props = { CLE: 'cle-test' };
const ctx = vm.createContext({ console, PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) }, DriveApp: { getFolderById: () => racine, getFoldersByName: () => iter([racine]) }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  ContentService: { MimeType: {}, createTextOutput: (t) => ({ setMimeType: () => t }) }, Utilities: { formatDate: (d, z, f) => f.startsWith('yyyy') ? d.toISOString().slice(0, 10) : '10h00', base64Encode: (x) => x, base64Decode: (x) => x, newBlob: (c, t, nom) => ({ c, nom }) } });
vm.runInContext(fs.readFileSync(path.join(__dirname, '../garde-robe/drive-sync.gs'), 'utf8'), ctx);
let panne = 0, envois = 0, objetsKO = false;
(async () => {
  const b = await chromium.launch();
  const appareil = async () => {
    const p = await (await b.newContext()).newPage(); p.on('pageerror', (e) => ok(false, e.message));
    await p.route('https://script.google.com/**', (r) => {
      const q = r.request(); let t;
      if (q.method() === 'POST') { const c = q.postData(), j = JSON.parse(c); if (j.action === 'photo') { envois++; if (panne && envois >= panne) return r.abort(); } t = objetsKO ? JSON.stringify({ erreur: 'script', detail: 'Accès refusé' }) : ctx.doPost({ postData: { contents: c } }); }
      else t = ctx.doGet({ parameter: Object.fromEntries(new URL(q.url()).searchParams) });
      return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: t });
    });
    await p.goto(A); await p.waitForTimeout(300); return p;
  };
  const brancher = (p) => p.evaluate(() => { localStorage.setItem('reves-gr-sync', 'https://script.google.com/macros/s/TEST/exec'); localStorage.setItem('reves-gr-sync-cle', 'cle-test'); });
  const sync = (p) => p.evaluate(async () => { const s = await import('./garde-robe/synchro.js'); try { return (await s.synchroniser()).etat; } catch (e) { return e.message; } });
  const photos = (p) => p.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); let n = 0; for (const o of await d.tousLesObjets()) if (o.nature === 'envie-idee' && o.photoMaj && await d.lirePhoto(o.id)) n++; return n; });
  const surDrive = () => racine.f.filter((x) => !x.t && /^e\d+\.jpg$/.test(x.n)).length;
  const tab = await appareil(), tel = await appareil();
  // 12 idées sans photo, déjà connues des deux appareils
  await tab.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); for (let i = 0; i < 12; i++) await d.ecrireObjet({ id: 'e' + i, nature: 'envie-idee', titre: 'Idée ' + i, liste: 'l', cree: 1, modifie: 5 }); localStorage.setItem('mes-exercices-v1', '{"ex":[]}'); });
  await brancher(tab); await brancher(tel); await sync(tab); await sync(tel);
  // la tablette importe un fichier avec les photos
  await tab.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); const c = document.createElement('canvas'); c.width = c.height = 4; const u = c.toDataURL('image/jpeg'); const objets = [], photos = {}; for (let i = 0; i < 12; i++) { objets.push({ id: 'e' + i, nature: 'envie-idee', titre: 'Idée ' + i, liste: 'l', cree: 1, modifie: i < 6 ? 4 : 5 }); photos['e' + i] = u; } await d.importer(new File([JSON.stringify({ format: 'garde-robe-1', objets, photos })], 'x.json')); });
  ok(await photos(tab) === 12, 'Tablette : 12 photos importées');
  panne = envois + 8; const e1 = await sync(tab);
  ok(e1 !== 'ok' && surDrive() === 7, `Envoi coupé après 7 photos (${surDrive()}), signalé : ${e1}`);
  await sync(tel); ok(await photos(tel) === 7, 'Téléphone : les 7 photos arrivées');
  panne = 0; await sync(tab); ok(surDrive() === 12, 'Tablette : les 5 autres repartent à la synchro suivante');
  await sync(tel); ok(await photos(tel) === 12, 'Téléphone : 12 photos');
  const n = envois; await sync(tab); await sync(tel); ok(envois === n, 'Une photo déjà envoyée ne repart pas');
  // une fiche modifiée ailleurs sans connaître la photo ne l'efface pas
  await tel.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); const o = (await d.tousLesObjets()).find((x) => x.id === 'e1'); const { photoMaj, ...r } = o; await d.ecrirePhoto('e1', null); await d.ecrireObjet({ ...r, prix: 9, modifie: Date.now() }); });
  await sync(tel); await sync(tab); await sync(tab); await sync(tel);
  ok(await photos(tab) === 12 && await photos(tel) === 12, 'Fiche modifiée sans sa photo : la photo reste, et revient sur le téléphone');
  // téléphone qui a perdu l'indication mais garde la photo
  await tel.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); const { photoMaj, ...r } = (await d.tousLesObjets()).find((x) => x.id === 'e2'); await d.ecrireObjet(r); });
  await sync(tel); ok(await photos(tel) === 12, 'Photo présente mais plus indiquée : elle réapparaît');
  // retirer exprès, supprimer
  await tel.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); const o = (await d.tousLesObjets()).find((x) => x.id === 'e3'); await d.ecrirePhoto('e3', null); await d.ecrireObjet({ ...o, photoMaj: null, modifie: Date.now() }); await d.supprimerObjet('e4'); });
  await sync(tel); await sync(tab); await sync(tel); ok(await photos(tab) === 10 && await photos(tel) === 10, 'Photo retirée exprès et idée supprimée : ça passe sur l’autre appareil');
  // fichiers d'un autre compte, sauvegardes, message d'erreur
  racine.f.filter((x) => x.n === 'e5.jpg').forEach((x) => { x.autre = true; });
  await tab.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); const o = (await d.tousLesObjets()).find((x) => x.id === 'e5'); await d.ecrireObjet({ ...o, photoMaj: Date.now(), modifie: Date.now() }); });
  ok(await sync(tab) === 'ok' && racine.f.filter((x) => !x.t && x.n === 'e5.jpg').length === 1, 'Photo d’un autre compte Google : remplacée sans bloquer');
  const sv = racine.s[0].f.map((x) => x.n); ok(sv.length === 2 && sv.some((x) => x.includes('Méthode des J')) && sv.some((x) => x.includes('appli de mes rêves')), 'Un seul dossier Sauvegardes : toute l’appli + Méthode des J, une fois par jour');
  objetsKO = true; await tab.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); await d.ecrireObjet({ id: 'z', nature: 'envie-idee', titre: 'Z', modifie: 9 }); });
  ok(/Accès refusé/.test(await sync(tab)), 'La vraie raison d’un échec est donnée');
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
