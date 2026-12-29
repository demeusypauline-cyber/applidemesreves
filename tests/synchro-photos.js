// Synchro des photos entre deux appareils, avec le VRAI script Drive (garde-robe/drive-sync.gs) lancé ici sur un faux Drive en mémoire.
// Aucune vraie adresse. Lancer un serveur à la racine : python3 -m http.server 8765, puis node tests/synchro-photos.js
const { chromium } = require('playwright'); const fs = require('fs'), vm = require('vm'), path = require('path');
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
let panne = 0, envois = 0, lent = 0, sansMdj = false, anciens = [], objetsKO = false;
(async () => {
  const b = await chromium.launch();
  const appareil = async () => {
    const p = await (await b.newContext()).newPage(); p.on('pageerror', (e) => ok(false, e.message));
    await p.route('https://script.google.com/**', async (r) => {
      const q = r.request(); let t; if (lent) await new Promise((k) => setTimeout(k, lent));
      if (/ANCIEN/.test(q.url())) { anciens.push(q.method()); return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }); }
      if (sansMdj && /action=methode-j/.test(q.url())) return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"objets":[]}' });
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
  await tab.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); for (let i = 0; i < 12; i++) await d.ecrireObjet({ id: 'e' + i, nature: 'envie-idee', titre: 'Idée ' + i, liste: 'l', cree: 1, modifie: 5 }); localStorage.setItem('mes-exercices-v1', '{"ex":[{"id":"x1"}]}'); localStorage.setItem('mes-exercices-v1-modif', '50'); });
  await tel.evaluate(() => { localStorage.setItem('mes-exercices-v1', '{"ex":[{"id":"vieux"}]}'); localStorage.setItem('mes-exercices-v1-modif', '20'); });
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
  // une seule sauvegarde par jour, relisible par l'appli
  const neufMdj = async () => { const p = await appareil(); await brancher(p); await p.evaluate(() => { localStorage.setItem('mes-exercices-v1', '{"ex":[{"id":"q"}]}'); localStorage.setItem('mes-exercices-v1-modif', '7'); localStorage.setItem('mes-exercices-synchro-adresse', 'https://script.google.com/macros/s/ANCIEN/exec'); }); const a = await mdj(p); await p.evaluate(() => localStorage.removeItem('mes-exercices-synchro-adresse')); return [a, await mdj(p)]; };
  const mdj = (p) => p.evaluate(async () => { if (!document.querySelector('iframe[title*="budget"]')) { location.hash = '#/'; } const f = await new Promise((ok) => { const v = setInterval(() => { const x = [...document.querySelectorAll('iframe')].find((y) => y.contentWindow?.MDJ_SYNCHRO); if (x) { clearInterval(v); ok(x); } }, 50); }); return f.contentWindow.MDJ_SYNCHRO(); });
  const j = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('mes-exercices-v1')).ex.map((x) => x.id).sort().join());
  const exo = (p, id) => p.evaluate((id) => { const d = JSON.parse(localStorage.getItem('mes-exercices-v1')); d.ex.push({ ...d.ex[0], id }); localStorage.setItem('mes-exercices-v1', JSON.stringify(d)); localStorage.setItem('mes-exercices-v1-modif', String(Date.now())); }, id);
  const avant = [await mdj(tab), await mdj(tel), await mdj(tab)];
  ok(!avant.join('') && await j(tab) === 'vieux,x1' && await j(tel) === 'vieux,x1', `Méthode des J : première synchro commune, les deux appareils sont réunis (${await j(tab)} / ${await j(tel)}) ${avant.join('')}`);
  // la copie gardée par l'accueil suit ce que la sphère enregistre : elle ne renvoie pas une ancienne version
  await tab.evaluate(() => { const c = document.createElement('iframe'); c.id = 'essai'; c.src = 'methode-des-j/index.html'; document.body.append(c); }); await tab.waitForFunction(() => document.querySelector('#essai').contentWindow?.MDJ_SYNCHRO);
  await exo(tab.frames().find((f) => f.parentFrame() && f.url().includes('methode-des-j') && f.name() === '') && { evaluate: (fn, a) => tab.evaluate(([s, a]) => { const w = document.querySelector('#essai').contentWindow; return w.eval('(' + s + ')')(a); }, [fn.toString(), a]) }, 'neuf-tab');
  await exo(tel, 'neuf-tel'); await tel.reload(); await tab.waitForTimeout(200);
  await mdj(tab); await mdj(tel); await mdj(tab);
  ok(await j(tab) === 'neuf-tab,neuf-tel,vieux,x1' && await j(tel) === await j(tab), `Un ajout sur chaque appareil : les deux gardent les deux (${await j(tab)} / ${await j(tel)})`);
  // les deux envoient en même temps : le Drive refuse la seconde version, elle est relue, réunie et renvoyée ; avec l'ancien script (qui ne refuse pas) l'exercice écrasé revient à la synchro suivante
  await exo(tab, 'course-tab'); await exo(tel, 'course-tel'); await Promise.all([mdj(tab), mdj(tel)]); await mdj(tab); await mdj(tel);
  ok(await j(tab) === 'course-tab,course-tel,neuf-tab,neuf-tel,vieux,x1' && await j(tel) === await j(tab), `Deux envois en même temps : rien n’est perdu (${await j(tab)} / ${await j(tel)})`);
  const F = () => racine.f.find((x) => !x.t && x.n === 'methode-des-j.json'), garde = JSON.parse(F().c);
  await exo(tab, 'ecrase'); await mdj(tab); F().c = JSON.stringify({ maj: Date.now(), donnees: garde.donnees }); await mdj(tab); await mdj(tel);
  ok((await j(tab)).includes('ecrase') && await j(tel) === await j(tab), 'Un exercice écrasé sur le Drive par un autre appareil revient');
  ctx.doPost({ postData: { contents: JSON.stringify({ cle: 'cle-test', action: 'methode-j', maj: Date.now(), donnees: { ...garde.donnees, ex: garde.donnees.ex.slice(0, 4), remplace: Date.now() } }) } }); await mdj(tab); await mdj(tel);
  ok(await j(tab) === garde.donnees.ex.slice(0, 4).map((x) => x.id).sort().join() && await j(tel) === await j(tab), 'Une ancienne version remise exprès remplace bien');
  const lus = []; tab.on('response', async (x) => { if (/action=methode-j&/.test(x.url())) lus.push((await x.text()).length); }); await mdj(tab); await tab.waitForTimeout(100); ok(lus[0] < 60, `Rien de neuf : le Drive répond en ${lus[0]} caractères`);
  ok(await tel.evaluate(async () => { localStorage.setItem('reves-gr-sync-cle', 'faux'); const f = [...document.querySelectorAll('iframe')].find((y) => y.contentWindow?.MDJ_SYNCHRO); const m = await f.contentWindow.MDJ_SYNCHRO(); localStorage.setItem('reves-gr-sync-cle', 'cle-test'); return /clé secrète est refusée/.test(m); }), 'Méthode des J : mauvaise clé signalée');
  // script Drive pas encore remplacé : l'ancienne adresse sert toujours ; sans elle, la raison est donnée
  sansMdj = true; const anc = await neufMdj(); ok(anc[0] === '' && anciens.length > 0 && /pas encore à jour/.test(anc[1]), 'Script pas encore remplacé : l’ancienne synchronisation continue, sinon la raison est donnée'); sansMdj = false;
  const vl = JSON.parse(ctx.doGet({ parameter: { cle: 'cle-test', action: 'methode-j-liste' } })); ok(vl.length === 1 && JSON.parse(ctx.doGet({ parameter: { cle: 'cle-test', action: 'methode-j-version', id: vl[0].id } })).data.ex.length === 4, 'Anciennes versions sur le Drive : lues dans les sauvegardes du jour');
  // Paramètres : la clé enregistrée se voit, la synchro survit au changement de page
  await tab.goto(A + '#/parametres/synchro'); await tab.reload(); if (!(await tab.$('#gr-cle'))) await tab.evaluate(() => { location.hash = [...document.querySelectorAll('a[href*="parametres"]')].map((a) => a.getAttribute('href')).find((h) => /synchro|general/.test(h)) ?? '#/parametres'; });
  await tab.waitForSelector('#gr-cle'); await tab.waitForFunction(() => document.querySelector('#gr-cle').placeholder); ok(true, 'Paramètres : des points montrent que la clé est enregistrée');
  ok(!/propre synchronisation/.test(await tab.innerText('body')), 'Paramètres : plus de synchronisation à part');
  const page = tab.url(); lent = 1500; await tab.click('#gr-form-synchro [type=submit]'); await tab.evaluate(() => { location.hash = '#/'; }); await tab.waitForTimeout(300); await tab.goto(page); await tab.waitForSelector('#gr-etat-synchro');
  await tab.waitForFunction(() => /Synchronisation…/.test(document.querySelector('#gr-etat-synchro')?.textContent)); lent = 0; await tab.waitForFunction(() => /Dernière/.test(document.querySelector('#gr-etat-synchro')?.textContent)); ok(!/Méthode/.test(await tab.innerText('#gr-etat-synchro')) && !(await tab.$('#gr-phrase')), 'Quitter puis revenir : la synchro continue et son état s’affiche');
  await tab.fill('#gr-cle', 'cle-test'); await tab.evaluate(() => document.querySelector('#gr-cle').dispatchEvent(new Event('change', { bubbles: true }))); ok(await tab.evaluate(() => localStorage.getItem('reves-gr-sync-cle')) === 'cle-test', 'Clé gardée dès la saisie');
  const sv = racine.s[0].f, lue = JSON.parse(sv[0].c);
  ok(sv.length === 1 && lue.objets.length >= 11 && lue.methodeDesJ.donnees.ex.length === 4, 'Une seule sauvegarde par jour : toutes les fiches et la Méthode des J réunie');
  const neuf = await appareil(), rendre = (p, t) => p.evaluate(async (c) => { const d = await import('./garde-robe/donnees.js'), i = {}; const n = await d.importer(new File([c], 's.json'), '', i); return { n, m: i.messages.join(' '), j: JSON.parse(localStorage.getItem('mes-exercices-v1')).ex[0].id, v: JSON.parse(localStorage.getItem('mes-exercices-versions') ?? '[]').map((x) => x.data.ex[0].id).join() }; }, t);
  const r1 = await rendre(neuf, sv[0].c); ok(r1.n >= 11 && r1.j === 'x1' && /remise en place/.test(r1.m), 'Appareil vide : le fichier du Drive remet tout, Méthode des J comprise');
  await tel.evaluate(() => localStorage.setItem('mes-exercices-v1', '{"ex":[{"id":"autre"}]}'));
  const r2 = await rendre(tel, sv[0].c); ok(r2.j === 'autre' && r2.v.split(',')[0] === lue.methodeDesJ.donnees.ex[0].id, 'Appareil déjà rempli : la Méthode des J n’est pas remplacée, la version importée est proposée dans ses anciennes versions');
  const ex = await tab.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); return JSON.parse(await (await d.exporter()).text()); }); ok(ex.methodeDesJ.donnees.ex[0].id === 'x1' && ex.objets.length > 5 && Object.keys(ex.photos).length > 5, 'Exporter : toute l’appli, photos et Méthode des J dans un seul fichier');
  objetsKO = true; await tab.evaluate(async () => { const d = await import('./garde-robe/donnees.js'); await d.ecrireObjet({ id: 'z', nature: 'envie-idee', titre: 'Z', modifie: 9 }); });
  ok(/Accès refusé/.test(await sync(tab)), 'La vraie raison d’un échec est donnée');
  await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
