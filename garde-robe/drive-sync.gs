/**
 * L'appli de mes rêves — synchronisation de la Garde-robe avec Google Drive (Apps Script).
 * À coller une seule fois sur script.google.com, puis à déployer comme « Application Web »
 * (Exécuter en tant que : moi ; Accès : tout le monde). L'adresse obtenue se colle dans
 * l'appli : Paramètres › Garde-robe › Adresse de synchronisation.
 *
 * Range les données dans le dossier « L'appli de mes rêves - Garde-robe » du Drive :
 *   - objets.json : tous les objets (le plus récent l'emporte, objet par objet) ;
 *   - <id>.jpg    : une photo par objet ;
 *   - Sauvegardes/ : une copie datée d'objets.json par jour (les 30 dernières).
 * Le dossier utilisé est retenu une fois pour toutes (propriété DOSSIER_ID du script) :
 * plus de création de dossier en double.
 */
const DOSSIER = "L'appli de mes rêves - Garde-robe";
const SAUVEGARDES = 'Sauvegardes';   // sous-dossier : une copie datée d'objets.json par jour
const GARDER = 30;                    // nombre de sauvegardes gardées

// Un seul dossier, toujours le même : l'identifiant est retenu au premier appel.
// S'il existe plusieurs dossiers du même nom, on prend celui qui contient objets.json
// (le plus récemment modifié) au lieu d'en choisir un au hasard ; on ne crée un dossier qu'en dernier recours.
function dossier_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('DOSSIER_ID');
  if (id) { try { const d = DriveApp.getFolderById(id); if (!d.isTrashed()) return d; } catch (e) { /* introuvable : on cherche à nouveau */ } }
  let choix = null, date = 0, premier = null;
  const it = DriveApp.getFoldersByName(DOSSIER);
  while (it.hasNext()) {
    const d = it.next(); if (!premier) premier = d;
    const f = d.getFilesByName('objets.json');
    if (f.hasNext()) { const t = f.next().getLastUpdated().getTime(); if (t >= date) { date = t; choix = d; } }
  }
  const d = choix || premier || DriveApp.createFolder(DOSSIER);
  props.setProperty('DOSSIER_ID', d.getId());
  return d;
}
function sousDossier_(d, nom) {
  const it = d.getFoldersByName(nom);
  return it.hasNext() ? it.next() : d.createFolder(nom);
}
// une copie datée par jour avant d'écrire ; on garde les GARDER dernières
function sauvegarder_(d) {
  const f = fichier_(d, 'objets.json'); if (!f) return;
  const dossier = sousDossier_(d, SAUVEGARDES);
  const jour = Utilities.formatDate(new Date(), 'Europe/Paris', 'yyyy-MM-dd');
  const prefixe = "Sauvegarde - L'appli de mes rêves - " + jour;
  const deja = dossier.getFiles(); while (deja.hasNext()) if (deja.next().getName().indexOf(prefixe) === 0) return;   // déjà une sauvegarde aujourd'hui
  f.makeCopy(prefixe + ' ' + Utilities.formatDate(new Date(), 'Europe/Paris', "HH'h'mm") + '.json', dossier);
  const fichiers = [], all = dossier.getFiles();
  while (all.hasNext()) fichiers.push(all.next());
  fichiers.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  fichiers.slice(GARDER).forEach(function (x) { x.setTrashed(true); });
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
    if (!m[o.id] || (o.modifie || 0) > (m[o.id].modifie || 0) || (o.nature === 'chiffre' && m[o.id].nature !== 'chiffre')) m[o.id] = o;   // une fiche chiffrée remplace toujours sa version en clair
  });
  return Object.keys(m).map(function (k) { return m[k]; });
}
function json_(x) {
  return ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON);
}

// Clé secrète : dans « Paramètres du projet › Propriétés du script », ajouter CLE avec une longue phrase au hasard,
// puis la saisir dans l'appli (Paramètres › Synchronisation › Clé secrète). Sans propriété CLE, tout est refusé.
function cleValide_(donnee) {
  const attendue = PropertiesService.getScriptProperties().getProperty('CLE');
  if (!attendue || !donnee || donnee.length !== attendue.length) return false;   // sans propriété CLE : tout est refusé
  let diff = 0;
  for (let i = 0; i < attendue.length; i++) diff |= attendue.charCodeAt(i) ^ donnee.charCodeAt(i);   // comparaison en temps constant
  return diff === 0;
}
function refus_() { return json_({ erreur: 'cle' }); }

function doGet(e) {
  if (!cleValide_(e.parameter.cle)) return refus_();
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
    if (!cleValide_(q.cle)) return refus_();
    if (q.action === 'objets') {
      sauvegarder_(d);
      const objets = fusion_(lireObjets_(d), q.objets || []);
      ecrireObjets_(d, objets);
      return json_({ objets: objets });
    }
    if (q.action === 'purger') {   // retire une ancienne copie en clair seulement si sa copie chiffrée existe déjà, au moins aussi récente
      const paires = q.paires || [], tous = lireObjets_(d), parId = {};
      tous.forEach(function (o) { parId[o.id] = o; });
      const retirer = {};
      paires.forEach(function (p) {
        const clair = parId[p.id], chiffre = parId[p.hache];
        if (clair && clair.nature !== 'chiffre' && chiffre && chiffre.nature === 'chiffre' && (chiffre.modifie || 0) >= (clair.modifie || 0)) retirer[p.id] = true;
      });
      ecrireObjets_(d, tous.filter(function (o) { return !retirer[o.id]; }));
      return json_({ ok: true });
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
