/**
 * L'appli de mes rêves — synchronisation de la Garde-robe avec Google Drive (Apps Script).
 * À coller une seule fois sur script.google.com, puis à déployer comme « Application Web »
 * (Exécuter en tant que : moi ; Accès : tout le monde). L'adresse obtenue se colle dans
 * l'appli : Paramètres › Garde-robe › Adresse de synchronisation.
 *
 * Range les données dans le dossier « L'appli de mes rêves - Garde-robe » du Drive :
 *   - objets.json : tous les objets (le plus récent l'emporte, objet par objet) ;
 *   - <id>.jpg    : une photo par objet ;
 *   - methode-des-j.json : la dernière version de la Méthode des J ;
 *   - Sauvegardes/ : un seul fichier par jour pour toute l'appli, Méthode des J comprise (les 30 derniers).
 *     L'appli sait le relire : Paramètres › Synchronisation et sauvegarde › Importer une sauvegarde.
 * Le dossier utilisé est retenu une fois pour toutes (propriété DOSSIER_ID du script) :
 * plus de création de dossier en double.
 */
const DOSSIER = "L'appli de mes rêves - Garde-robe";
const SAUVEGARDES = 'Sauvegardes';   // sous-dossier : une sauvegarde de toute l'appli par jour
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
function sauvegarder_(d, refaire) {
  try { copieDuJour_(d, refaire); } catch (e) { console.error('Sauvegarde du jour : ' + e); }   // une sauvegarde ratée ne bloque pas la synchro
}
function copieDuJour_(d, refaire) {
  const f = fichier_(d, 'objets.json'), j = fichier_(d, 'methode-des-j.json'); if (!f) return;
  const texte = '{"format":"garde-robe-1","objets":' + f.getBlob().getDataAsString() + ',"photos":{},"methodeDesJ":' + (j ? j.getBlob().getDataAsString() : 'null') + '}';
  const sorte = "Sauvegarde - L'appli de mes rêves - ";
  const dossier = sousDossier_(d, SAUVEGARDES), maintenant = new Date();
  const jour = Utilities.formatDate(maintenant, 'Europe/Paris', 'yyyy-MM-dd');
  const copies = [], tous = dossier.getFiles();
  while (tous.hasNext()) { const x = tous.next(); if (x.getName().indexOf(sorte) === 0) copies.push(x); }
  const faite = copies.filter(function (x) { return x.getName().indexOf(sorte + jour) === 0; })[0];
  if (faite) { if (refaire) faite.setContent(texte); return; }   // déjà une sauvegarde aujourd'hui : seulement complétée
  dossier.createFile(sorte + jour + ' ' + Utilities.formatDate(maintenant, 'Europe/Paris', "HH'h'mm") + '.json', texte, 'application/json');
  copies.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  copies.slice(GARDER - 1).forEach(jeter_);
}
// un fichier créé par un autre compte ne peut pas être mis à la corbeille : on le renomme pour qu'il ne gêne plus
function jeter_(f) {
  try { f.setTrashed(true); } catch (e) { try { f.setName('ancien - ' + f.getName()); } catch (e2) { /* laissé tel quel */ } }
}
function fichier_(d, nom) {
  const it = d.getFilesByName(nom);
  return it.hasNext() ? it.next() : null;
}
function lireObjets_(d) {
  const f = fichier_(d, 'objets.json');
  return f ? JSON.parse(f.getBlob().getDataAsString()) : [];
}
// Numéro de version des fiches : un appareil déjà à jour reçoit une réponse de quelques lettres au lieu de tout
function version_() { return PropertiesService.getScriptProperties().getProperty('VERSION') || ''; }
function ecrireObjets_(d, objets) {
  const texte = JSON.stringify(objets);
  const f = fichier_(d, 'objets.json');
  if (f) f.setContent(texte); else d.createFile('objets.json', texte, 'application/json');
  PropertiesService.getScriptProperties().setProperty('VERSION', String(new Date().getTime()) + '-' + Math.floor(Math.random() * 1000));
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
  try { return lire_(e); } catch (err) { return json_({ erreur: 'script', detail: String(err && err.message || err) }); }
}
function lire_(e) {
  const d = dossier_();
  if (e.parameter.action === 'photo') {
    const f = fichier_(d, e.parameter.id + '.jpg');
    return json_({ data: f ? Utilities.base64Encode(f.getBlob().getBytes()) : null });
  }
  if (e.parameter.action === 'methode-j') {   // la Méthode des J ; si l'appareil a déjà la dernière version, seulement sa date
    const f = fichier_(d, 'methode-des-j.json'), j = f ? JSON.parse(f.getBlob().getDataAsString()) : null;
    return json_({ methodeJ: j && j.maj === Number(e.parameter.depuis) ? { maj: j.maj } : j });
  }
  if (e.parameter.action === 'methode-j-liste' || e.parameter.action === 'methode-j-version') {   // anciennes versions : dans les sauvegardes du jour
    const f = fichier_(d, 'methode-des-j.json'), liste = [], it = sousDossier_(d, SAUVEGARDES).getFiles();
    while (f && it.hasNext()) {
      const x = it.next();
      if (e.parameter.id && x.getId() === e.parameter.id) return json_({ data: (JSON.parse(x.getBlob().getDataAsString()).methodeDesJ || {}).donnees || null });
      if (x.getLastUpdated() >= f.getDateCreated()) liste.push({ id: x.getId(), ts: x.getLastUpdated().getTime() });
    }
    return json_(liste.sort(function (a, b) { return b.ts - a.ts; }));
  }
  const version = version_();   // lue avant les fiches : au pire, l'appareil relit une fois de trop
  if (version && e.parameter.depuis === version) return json_({ inchange: true, version: version });
  return json_({ objets: lireObjets_(d), version: version });
}

// ---- Aperçu d'un lien (Wishlist) : titre, prix et photo de la page, lus par ton script (le navigateur n'a pas le droit de les lire) ----
function meta_(html, noms) {
  for (let i = 0; i < noms.length; i++) {
    const n = noms[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let m = html.match(new RegExp('<meta[^>]+(?:property|name|itemprop)=["\']' + n + '["\'][^>]*content=["\']([^"\']*)["\']', 'i'))
      || html.match(new RegExp('<meta[^>]+content=["\']([^"\']*)["\'][^>]*(?:property|name|itemprop)=["\']' + n + '["\']', 'i'));
    if (m && m[1]) return m[1];
  }
  return '';
}
function texte_(t) {
  return String(t || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, function (x, c) { return String.fromCharCode(Number(c)); }).replace(/\s+/g, ' ').trim();
}
function absolu_(u, base) {
  if (!u) return '';
  if (/^https?:\/\//i.test(u)) return u;
  if (u.indexOf('//') === 0) return 'https:' + u;
  const o = base.match(/^(https?:\/\/[^\/]+)/i);
  return o ? (u.charAt(0) === '/' ? o[1] + u : o[1] + '/' + u) : '';
}
// La fiche produit que les boutiques écrivent pour Google (JSON-LD « Product ») : la source la plus sûre pour le nom, la photo et le prix.
function produitJsonLd_(html) {
  const blocs = html.match(/<script[^>]+application\/ld\+json[^>]*>[\s\S]*?<\/script>/gi) || [];
  for (let i = 0; i < blocs.length; i++) {
    const m = blocs[i].match(/>([\s\S]*)<\/script>/i); if (!m) continue;
    let j; try { j = JSON.parse(m[1].replace(/[\x00-\x1f]/g, ' ')); } catch (e) { continue; }
    const file = [j];
    while (file.length) {
      const x = file.shift();
      if (Array.isArray(x)) { x.forEach(function (y) { file.push(y); }); continue; }
      if (!x || typeof x !== 'object') continue;
      if (/^Product/.test([].concat(x['@type'] || '').join(' ')) && (x.offers || x.image || x.hasVariant)) return x;
      if (x['@graph']) file.push(x['@graph']);
      if (x.mainEntity) file.push(x.mainEntity);
    }
  }
  return null;
}
function prixOffre_(x) {
  const file = [x && x.offers, x && x.hasVariant];
  while (file.length) {
    const o = file.shift();
    if (Array.isArray(o)) { o.forEach(function (y) { file.push(y); }); continue; }
    if (!o || typeof o !== 'object') continue;
    const s = [].concat(o.priceSpecification || [])[0] || {};
    const prix = nombre_(o.price) || nombre_(o.lowPrice) || nombre_(s.price);
    if (prix) return { prix: prix, devise: o.priceCurrency || s.priceCurrency || '' };
    if (o.offers) file.push(o.offers);
  }
  return null;
}
// « 1 299,00 € », « 1,299.00 », « 49.9 » → nombre ; null si ce n'est pas un prix
function nombre_(t) {
  let s = String(t === undefined || t === null ? '' : t).replace(/[^0-9.,]/g, '');
  const v = s.lastIndexOf(','), p = s.lastIndexOf('.');
  if (v > -1 && p > -1) s = v > p ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (v > -1) s = s.replace(',', '.');
  const n = Number(s);
  return n > 0 ? n : null;
}
function image_(x) {
  const variante = [].concat((x && x.hasVariant) || []).filter(function (v) { return v && v.image; })[0];   // certaines boutiques ne mettent la photo que sur les couleurs
  const i = [].concat((x && x.image) || (variante && variante.image) || [])[0];
  const u = !i ? '' : typeof i === 'string' ? i : (i.url || i.contentUrl || '');
  return /[.\/]/.test(u) ? u : '';   // « not_available » n'est pas une photo
}
// Parfums : le passage de la page qui parle des notes de tête, de cœur et de fond ; l'appli le range ensuite
function passageParfum_(html) {
  const lettres = { ecirc: 'ê', eacute: 'é', egrave: 'è', agrave: 'à', acirc: 'â', ccedil: 'ç', icirc: 'î', ocirc: 'ô', oelig: 'œ', nbsp: ' ', rsquo: '’', '#x27': "'" };
  const clair = function (t) { return texte_(t.replace(/\\u([0-9a-f]{4})/gi, function (x, c) { return String.fromCharCode(parseInt(c, 16)); }).replace(/&(#?\w+);/g, function (x, c) { return lettres[c] || x; }).replace(/<[^>]*>|\\[nrt]/g, ' | ')).replace(/\|[\s|]*\|/g, '|'); };
  const essais = [html.replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/gi, ' '), html];   // d'abord le texte visible, sinon les données de la page
  for (let i = 0; i < essais.length; i++) {
    const t = clair(essais[i]), cle = /notes? de t[êe]te|t[êe]te\s*[|:]|\bses notes\b|pyramide olfactive|notes? olfactives?/gi;
    let m;
    while ((m = cle.exec(t))) { const p = t.slice(m.index, m.index + 1200); if (/c(œ|oe)ur/i.test(p) && /fond|base/i.test(p)) return p; }
  }
  return '';
}
function lireApercu_(html, adresse) {
  const produit = produitJsonLd_(html), offre = produit ? prixOffre_(produit) : null;
  const sur = (offre && offre.prix) || nombre_(meta_(html, ['product:sale_price:amount', 'product:price:amount', 'og:price:amount']));
  const h1 = html.search(/<h1[\s>]/i);   // sinon le premier prix après le titre : avant, c'est souvent un article du menu
  const prix = sur || (h1 > -1 && nombre_((html.slice(h1).match(/itemprop=["']price["'][^>]*content=["']([^"']+)/i) || [])[1])) || nombre_(meta_(html, ['price']));
  const devise = (offre && offre.devise) || meta_(html, ['product:sale_price:currency', 'product:price:currency', 'og:price:currency', 'priceCurrency']);
  const t = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  let image = meta_(html, ['og:image', 'og:image:url', 'twitter:image', 'image']);
  if (/logo/i.test(image)) image = '';   // certaines boutiques ne donnent que leur logo
  return {
    titre: texte_((produit && produit.name) || meta_(html, ['og:title', 'twitter:title']) || (t ? t[1] : '')),
    prix: prix,
    prixSur: !!sur,   // écrit par la boutique pour cet article : l'appli peut remplacer un ancien prix
    devise: devise,
    marque: texte_(produit && produit.brand && (produit.brand.name || (typeof produit.brand === 'string' ? produit.brand : ''))),
    parfum: passageParfum_(html),
    image: absolu_(texte_(image_(produit) || image), adresse)
  };
}
function apercu_(q) {
  const adresse = String(q.url || '');
  if (!/^https?:\/\//i.test(adresse)) return json_({ erreur: 'lien' });
  const options = { muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36', 'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.5' } };
  const r = UrlFetchApp.fetch(adresse, options);
  if (r.getResponseCode() >= 400) return json_({ erreur: 'page', code: r.getResponseCode() });
  const res = lireApercu_(r.getContentText().slice(0, 2000000), adresse);
  if (res.image && !q.sansPhoto) {   // la photo voyage avec la réponse (1,5 Mo au plus) ; l'appli la réduit
    try {
      const im = UrlFetchApp.fetch(res.image, options);
      const blob = im.getBlob();
      if (im.getResponseCode() < 400 && /^image\//.test(blob.getContentType() || '') && blob.getBytes().length <= 1500000) { res.data = Utilities.base64Encode(blob.getBytes()); res.type = blob.getContentType(); }
    } catch (e) { /* pas de photo */ }
  }
  delete res.image;
  return json_(res);
}

// ---------- Ma banque, en lecture seule (Enable Banking) ----------
// Deux propriétés du script, écrites à la main et jamais ailleurs : BANQUE_APP (l'identifiant de l'application) et BANQUE_CLE (tout le contenu du fichier .pem).
// Ce code ne sait que lire les transactions : aucun virement, aucun paiement. Rien n'est gardé ici, à part l'autorisation et sa date de fin.
const BANQUE = 'https://api.enablebanking.com';
function base64Url_(x) { return Utilities.base64EncodeWebSafe(x).replace(/=+$/, ''); }
function jetonBanque_(app, cle) {
  if (/BEGIN RSA/.test(cle)) throw { erreur: 'cle-banque' };
  const nue = String(cle).replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');   // la case d'une propriété tient sur une ligne : je remets la clé en forme
  if (!nue) throw { erreur: 'cle-banque' };
  const pem = '-----BEGIN PRIVATE KEY-----\n' + nue.match(/.{1,64}/g).join('\n') + '\n-----END PRIVATE KEY-----\n', t = Math.floor(new Date().getTime() / 1000);
  const texte = base64Url_(JSON.stringify({ typ: 'JWT', alg: 'RS256', kid: app })) + '.' + base64Url_(JSON.stringify({ iss: 'enablebanking.com', aud: 'api.enablebanking.com', iat: t, exp: t + 3600 }));
  try { return texte + '.' + base64Url_(Utilities.computeRsaSha256Signature(texte, pem)); } catch (e) { throw { erreur: 'cle-banque' }; }
}
// presence : ce que dit mon navigateur quand l'appli est ouverte devant moi ; la banque accepte alors de répondre plus de quatre fois par jour
function appelBanque_(chemin, corps, methode, presence) {
  const p = PropertiesService.getScriptProperties(), options = { method: methode || (corps ? 'post' : 'get'), muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + jetonBanque_(p.getProperty('BANQUE_APP').trim(), p.getProperty('BANQUE_CLE')) } };
  const la = presence && p.getProperty('BANQUE_PRESENCE') !== 'non'; if (la) Object.keys(presence).forEach(function (k) { options.headers[k] = presence[k]; });
  if (corps) { options.contentType = 'application/json'; options.payload = JSON.stringify(corps); }
  const r = UrlFetchApp.fetch(BANQUE + chemin, options), code = r.getResponseCode(); let j = {}; try { j = JSON.parse(r.getContentText() || '{}'); } catch (e) { /* réponse vide */ }
  if (code >= 400) {
    const e = String(j.error || '');
    if (la && /PSU_HEADER/.test(e)) { p.setProperty('BANQUE_PRESENCE', 'non'); return appelBanque_(chemin, corps, methode); }   // elle en demande plus : je lis comme avant
    throw { erreur: /SESSION/.test(e) && e !== 'WRONG_SESSION_STATUS' ? 'session' : e === 'ASPSP_RATE_LIMIT_EXCEEDED' || code === 429 ? 'limite' : e === 'WRONG_TRANSACTIONS_PERIOD' ? 'periode' : e === 'REDIRECT_URI_NOT_ALLOWED' ? 'retour' : /AUTHORIZATION_CODE/.test(e) ? 'code' : 'banque', detail: [code, e, String(j.message || '').slice(0, 160)].filter(String).join(' ') };
  }
  return j;
}
function banque_(q) {
  const p = PropertiesService.getScriptProperties();
  try {
    if (!p.getProperty('BANQUE_APP') || !p.getProperty('BANQUE_CLE')) return json_({ prete: false });
    const session = JSON.parse(p.getProperty('BANQUE_SESSION') || 'null');
    if (q.quoi === 'etat') return json_({ prete: true, reliee: !!session, fin: session ? session.fin : '', comptes: session ? comptesBanque_(session) : [] });
    if (q.quoi === 'relier') {
      if (!/^(https:\/\/|http:\/\/localhost)/.test(String(q.retour))) return json_({ erreur: 'retour' });
      const liste = appelBanque_('/aspsps?country=FR').aspsps || [], b = liste.filter(function (x) { return /bourso/i.test(x.name) && (!x.psu_types || x.psu_types.indexOf('personal') >= 0); })[0];
      if (!b) return json_({ erreur: 'banque-absente' });
      const duree = Math.min(Number(b.maximum_consent_validity) || 90 * 86400, 180 * 86400) - 3600, etat = Utilities.getUuid();
      const r = appelBanque_('/auth', { access: { valid_until: new Date(new Date().getTime() + duree * 1000).toISOString() }, aspsp: { name: b.name, country: 'FR' }, state: etat, redirect_url: q.retour, psu_type: 'personal', language: 'fr' });
      p.setProperty('BANQUE_ATTENTE', etat);
      return json_({ url: r.url });
    }
    if (q.quoi === 'finir') {   // le retour de la banque : son code ne sert qu'une fois, et seulement pour la demande que j'ai faite
      const etat = p.getProperty('BANQUE_ATTENTE'); if (!etat || etat !== q.etat) return json_({ erreur: 'code' });
      const r = appelBanque_('/sessions', { code: String(q.code) }); p.deleteProperty('BANQUE_ATTENTE');
      const s = { id: r.session_id, fin: (r.access && r.access.valid_until) || '', comptes: (r.accounts || []).filter(function (c) { return c.uid; }).map(function (c, i) { return { uid: c.uid, id: court_(c.identification_hash || c.uid), nom: String(c.details || c.product || c.name || 'Compte ' + (i + 1)).slice(0, 60) }; }) };
      p.setProperty('BANQUE_SESSION', JSON.stringify(s)); ['BANQUE_LU', 'BANQUE_PRESENCE', 'BANQUE_LIMITE'].forEach(function (k) { p.deleteProperty(k); });
      return json_({ reliee: true, fin: s.fin, comptes: comptesBanque_(s) });
    }
    if (q.quoi === 'delier') {
      if (session) try { appelBanque_('/sessions/' + encodeURIComponent(session.id), null, 'delete'); } catch (e) { /* déjà fermée */ }
      p.deleteProperty('BANQUE_SESSION'); return json_({ reliee: false });
    }
    if (q.quoi === 'lire') {
      if (!session) return json_({ erreur: 'session' });
      // appli ouverte devant moi : toutes les deux minutes au plus ; sinon, ou si la banque en a assez, toutes les six heures. Tous mes appareils partagent la même attente
      const lu = Number(p.getProperty('BANQUE_LU')) || 0, t = new Date().getTime(), presence = presence_(q.present), repos = t - (Number(p.getProperty('BANQUE_LIMITE')) || 0), vite = presence && p.getProperty('BANQUE_PRESENCE') !== 'non' && repos > 5.8 * 36e5;
      if (!q.forcer && (repos < 36e5 || t - lu < (vite ? 110000 : 5.8 * 36e5))) return json_({ attendre: true, lu: lu });
      const suivis = q.comptes || [], transactions = [];
      session.comptes.filter(function (c) { return suivis.indexOf(c.id) >= 0; }).forEach(function (c) { lireCompte_(c, String(q.depuis || ''), presence).forEach(function (x) { transactions.push(x); }); });
      p.setProperty('BANQUE_LU', String(t));
      return json_({ transactions: transactions, attentes: true, lu: t, fin: session.fin });
    }
    return json_({ erreur: 'action inconnue' });
  } catch (e) {
    if (e && e.erreur === 'limite') p.setProperty('BANQUE_LIMITE', String(new Date().getTime()));
    if (e && e.erreur) return json_(e);
    return json_({ erreur: 'banque', detail: String(e && e.message || e).slice(0, 200) });
  }
}
function comptesBanque_(s) { return s.comptes.map(function (c) { return { id: c.id, nom: c.nom }; }); }   // ni IBAN ni numéro : l'appli n'en a pas besoin
function court_(t) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(t), Utilities.Charset.UTF_8).slice(0, 10).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }
function presence_(x) {
  if (!x || !x.agent) return null; const net = function (t) { return String(t || '').replace(/[^\x20-\x7e]/g, '').slice(0, 300); };
  return { 'Psu-User-Agent': net(x.agent), 'Psu-Accept': 'application/json', 'Psu-Accept-Language': net(x.langue) || 'fr' };
}
function lireCompte_(c, depuis, presence) {
  const jour = function (n) { return Utilities.formatDate(new Date(new Date().getTime() - n * 864e5), 'Europe/Paris', 'yyyy-MM-dd'); }, tot = jour(88);
  let de = /^\d{4}-\d\d-\d\d$/.test(depuis) && depuis > tot ? depuis : tot, lues; if (de > jour(0)) de = jour(0);
  try { lues = pagesBanque_(c.uid, de, presence); } catch (e) { if (e && e.erreur === 'periode') lues = pagesBanque_(c.uid, jour(29), presence); else throw e; }
  const rangs = {};
  // un paiement par carte tout juste fait : BoursoBank l'écrit sans date de comptabilisation, puis le remplace quand il est passé
  const enAttente = function (x) { return !x.booking_date && /^(OTHR|PDNG|HOLD)$/.test(x.status) && x.credit_debit_indicator === 'DBIT'; };
  return lues.filter(function (x) { return x.status === 'BOOK' || enAttente(x); }).map(function (x) {
    const sortie = x.credit_debit_indicator === 'DBIT', montant = Math.abs(Number(x.transaction_amount.amount)) * (sortie ? -1 : 1), attente = enAttente(x), date = x.booking_date || x.value_date || x.transaction_date || jour(0);
    const texte = (x.remittance_information || []).join(' ').slice(0, 200), nom = String(((sortie ? x.creditor : x.debtor) || {}).name || '').slice(0, 80);
    const cle = c.id + '|' + (x.entry_reference || [date, montant, nom, texte].join('|')); rangs[cle] = (rangs[cle] || 0) + 1;
    return { id: court_(cle + '|' + rangs[cle]), compte: c.id, date: date, jour: x.transaction_date || '', montant: montant, devise: x.transaction_amount.currency, nom: nom, texte: texte, attente: attente };
  });
}
function pagesBanque_(uid, de, presence) {
  let l = [], suite = '', n = 0;
  do { const r = appelBanque_('/accounts/' + encodeURIComponent(uid) + '/transactions?date_from=' + de + (suite ? '&continuation_key=' + encodeURIComponent(suite) : ''), null, 'get', presence); l = l.concat(r.transactions || []); suite = r.continuation_key || ''; } while (suite && ++n < 25);
  return l;
}

function doPost(e) {
  // l'aperçu d'un lien ne touche pas aux données : pas besoin du verrou
  try { const q0 = JSON.parse(e.postData.contents); if (q0.action === 'apercu') return cleValide_(q0.cle) ? apercu_(q0) : refus_(); if (q0.action === 'banque') return cleValide_(q0.cle) ? banque_(q0) : refus_(); } catch (err) { return json_({ erreur: 'apercu' }); }
  const verrou = LockService.getScriptLock();
  try {
    verrou.waitLock(20000);
    const d = dossier_();
    const q = JSON.parse(e.postData.contents);
    if (!cleValide_(q.cle)) return refus_();
    if (q.action === 'objets') {
      sauvegarder_(d);
      const avant = version_(), objets = fusion_(lireObjets_(d), q.objets || []);
      ecrireObjets_(d, objets);
      return json_(q.bref ? { ok: true, avant: avant, version: version_() } : { objets: objets });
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
      if (ancien) jeter_(ancien);
      if (q.data) d.createFile(Utilities.newBlob(Utilities.base64Decode(q.data), 'image/jpeg', nom));
      return json_({ ok: true });
    }
    if (q.action === 'methode-j') {   // la Méthode des J rejoint la sauvegarde du jour ; un appareil en retard ne remplace pas une version plus récente
      const f = fichier_(d, 'methode-des-j.json'), maj = Number(q.maj) || 0;
      const la = f ? JSON.parse(f.getBlob().getDataAsString()).maj || 0 : 0;
      if (q.base !== undefined && la !== (Number(q.base) || 0) && la !== maj) return json_({ conflit: true });   // un autre appareil a écrit depuis sa lecture : il relit, réunit et renvoie
      if (la > maj) return json_({ ok: true });
      const texte = JSON.stringify({ maj: maj, donnees: q.donnees });
      if (f) f.setContent(texte); else d.createFile('methode-des-j.json', texte, 'application/json');
      sauvegarder_(d, true);
      return json_({ ok: true });
    }
    return json_({ erreur: 'action inconnue' });
  } catch (err) {
    return json_({ erreur: 'script', detail: String(err && err.message || err) });   // l'appli affiche la vraie raison
  } finally {
    verrou.releaseLock();
  }
}
