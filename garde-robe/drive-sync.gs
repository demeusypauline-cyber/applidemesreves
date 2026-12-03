/**
 * L'appli de mes rêves — synchronisation de la Garde-robe avec Google Drive (Apps Script).
 * À coller une seule fois sur script.google.com, puis à déployer comme « Application Web »
 * (Exécuter en tant que : moi ; Accès : tout le monde). L'adresse obtenue se colle dans
 * l'appli : Paramètres › Garde-robe › Adresse de synchronisation.
 *
 * Range les données dans le dossier « L'appli de mes rêves - Garde-robe » du Drive :
 *   - objets.json : tous les objets (le plus récent l'emporte, objet par objet) ;
 *   - <id>.jpg    : une photo par objet.
 */
const DOSSIER = "L'appli de mes rêves - Garde-robe";

function dossier_() {
  const it = DriveApp.getFoldersByName(DOSSIER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(DOSSIER);
}
function fichier_(d, nom) {
  const it = d.getFilesByName(nom);
  return it.hasNext() ? it.next() : null;
}
function lireObjets_(d) {
  const f = fichier_(d, 'objets.json');
  return f ? JSON.parse(f.getBlob().getDataAsString()) : [];
}
function ecrireObjets_(d, objets) {
  const texte = JSON.stringify(objets);
  const f = fichier_(d, 'objets.json');
  if (f) f.setContent(texte); else d.createFile('objets.json', texte, 'application/json');
}
// objet par objet, la version modifiée le plus récemment l'emporte
function fusion_(a, b) {
  const m = {};
  a.concat(b).forEach(function (o) {
    if (!m[o.id] || (o.modifie || 0) > (m[o.id].modifie || 0)) m[o.id] = o;
  });
  return Object.keys(m).map(function (k) { return m[k]; });
}
function json_(x) {
  return ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const d = dossier_();
  if (e.parameter.action === 'photo') {
    const f = fichier_(d, e.parameter.id + '.jpg');
    return json_({ data: f ? Utilities.base64Encode(f.getBlob().getBytes()) : null });
  }
  return json_({ objets: lireObjets_(d) });
}

function doPost(e) {
  const verrou = LockService.getScriptLock();
  verrou.waitLock(20000);
  try {
    const d = dossier_();
    const q = JSON.parse(e.postData.contents);
    if (q.action === 'objets') {
      const objets = fusion_(lireObjets_(d), q.objets || []);
      ecrireObjets_(d, objets);
      return json_({ objets: objets });
    }
    if (q.action === 'photo') {
      const nom = q.id + '.jpg';
      const ancien = fichier_(d, nom);
      if (ancien) ancien.setTrashed(true);
      if (q.data) d.createFile(Utilities.newBlob(Utilities.base64Decode(q.data), 'image/jpeg', nom));
      return json_({ ok: true });
    }
    return json_({ erreur: 'action inconnue' });
  } finally {
    verrou.releaseLock();
  }
}
