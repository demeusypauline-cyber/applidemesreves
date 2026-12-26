// Une fiche chiffrée envoyée avant (avec l'ancienne phrase) reste lisible si l'appareil a gardé sa phrase, puis repart en clair. Lancer : node tests/synchro-sante.js
const { chromium } = require('playwright');
let echecs = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC ') + m); if (!c) echecs++; };
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); let drive = [], recu = [];
  await p.route('https://script.google.com/**', (r) => { if (r.request().method() === 'POST') { recu = JSON.parse(r.request().postData()).objets ?? []; return r.fulfill({ json: { ok: true, objets: [...drive, ...recu] } }); } return r.fulfill({ json: { objets: drive } }); });
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(300);
  // même chiffrement que l'ancienne synchro
  drive = await p.evaluate(async () => {
    const e = new TextEncoder(), b64 = (x) => btoa(String.fromCharCode(...new Uint8Array(x))), iv = crypto.getRandomValues(new Uint8Array(12));
    const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: e.encode('reves-synchro-sante-v1'), iterations: 600000, hash: 'SHA-256' }, await crypto.subtle.importKey('raw', e.encode('phrase inventée'), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, e.encode(JSON.stringify({ id: 'page-2026-02-03', nature: 'page-journal', date: '2026-02-03', texte: 'Inventé', modifie: 5 })));
    localStorage.setItem('reves-gr-sync', 'https://script.google.com/macros/s/TEST/exec'); localStorage.setItem('reves-gr-sync-cle', 'c');
    return [{ id: 'x-1', nature: 'chiffre', modifie: 5, c: b64(iv) + '.' + b64(c) }];
  });
  const sync = () => p.evaluate(async () => { await (await import('./garde-robe/synchro.js')).synchroniser(); return (await (await import('./garde-robe/donnees.js')).tousLesObjets()).filter((o) => o.id === 'page-2026-02-03' || o.nature === 'chiffre'); });
  ok(!(await sync()).length, 'Sans l’ancienne phrase : la fiche chiffrée est ignorée, sans erreur');
  await p.evaluate(() => localStorage.setItem('reves-gr-sync-phrase', 'phrase inventée'));
  const l = await sync(); ok(l.length === 1 && l[0].texte === 'Inventé', 'Avec elle : la fiche est relue');
  await sync(); ok(recu.some((o) => o.id === 'page-2026-02-03' && o.texte === 'Inventé'), 'Elle repart ensuite sans chiffrement');
  await b.close(); console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon'); process.exit(echecs ? 1 : 0);
})();
