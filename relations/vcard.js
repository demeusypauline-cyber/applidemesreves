// Import de contacts depuis un fichier .vcf (vCard) : lecture, puis ajout sans doublon (prénom + nom + date de naissance).
const decoder = (v) => v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
// Texte d'un fichier .vcf → liste de { prenom, nom, telephone, mail, anniversaire: {jour, mois, annee}|null }.
export function lireVcf(texte) {
  const lignes = String(texte).replace(/\r/g, '').replace(/\n[ \t]/g, '').split('\n');
  const cartes = []; let c = null;
  for (const l of lignes) {
    const u = l.toUpperCase();
    if (u.startsWith('BEGIN:VCARD')) { c = { prenom: '', nom: '', telephone: '', mail: '', anniversaire: null }; continue; }
    if (u.startsWith('END:VCARD')) { if (c && (c.prenom || c.nom)) cartes.push(c); c = null; continue; }
    if (!c) continue;
    const i = l.indexOf(':'); if (i < 0) continue;
    const cle = l.slice(0, i).split(';')[0].toUpperCase().replace(/^.*\./, ''), val = l.slice(i + 1);
    if (cle === 'N') { const [nom = '', prenom = ''] = val.split(';'); c.nom = decoder(nom); c.prenom = decoder(prenom); }
    else if (cle === 'FN' && !c.prenom && !c.nom) { const m = decoder(val).split(' '); c.prenom = m.shift() ?? ''; c.nom = m.join(' '); }
    else if (cle === 'TEL' && !c.telephone) c.telephone = decoder(val);
    else if (cle === 'EMAIL' && !c.mail) c.mail = decoder(val);
    else if (cle === 'BDAY') { const m = /^(?:(\d{4})-?|--)(\d{2})-?(\d{2})/.exec(val.trim()); if (m) c.anniversaire = { jour: Number(m[3]), mois: Number(m[2]), annee: m[1] ? Number(m[1]) : null }; }
  }
  return cartes;
}
const cle = (c) => [c.prenom, c.nom].join(' ').trim().toLowerCase() + '|' + (c.anniversaire ? `${c.anniversaire.jour}/${c.anniversaire.mois}/${c.anniversaire.annee ?? ''}` : '');
// Les cartes qui ne sont pas déjà dans mes contacts (ni deux fois dans le fichier).
export function sansDoublon(cartes, existants) {
  const vus = new Set(existants.map(cle)); const neuves = [];
  for (const c of cartes) { const k = cle(c); if (vus.has(k)) continue; vus.add(k); neuves.push(c); }
  return neuves;
}
