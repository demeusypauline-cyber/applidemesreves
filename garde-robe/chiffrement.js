// Sauvegarde chiffrée par mot de passe : AES-GCM 256, clé dérivée par PBKDF2 (SHA-256, 600 000 itérations), sel et IV aléatoires.
// Le fichier ne contient que le sel, l'IV et le texte chiffré (en base64) : rien n'est lisible sans le mot de passe.
const ITERATIONS = 600000;
const enB64 = (octets) => { let s = ''; for (const o of new Uint8Array(octets)) s += String.fromCharCode(o); return btoa(s); };
const deB64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
async function cle(motDePasse, sel) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(motDePasse), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sel, iterations: ITERATIONS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function chiffrer(texte, motDePasse) {
  const sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await cle(motDePasse, sel), new TextEncoder().encode(texte));
  return JSON.stringify({ format: 'garde-robe-2', sel: enB64(sel), iv: enB64(iv), donnees: enB64(c) });
}
export async function dechiffrer(fichierJson, motDePasse) {
  const f = typeof fichierJson === 'string' ? JSON.parse(fichierJson) : fichierJson;
  try {
    const clair = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(f.iv) }, await cle(motDePasse, deB64(f.sel)), deB64(f.donnees));
    return new TextDecoder().decode(clair);
  } catch { throw new Error('Mot de passe incorrect ou fichier abîmé.'); }
}

// Chiffrement rapide pour la synchro : la clé est dérivée une seule fois (sel fixe de l'appli), un IV aléatoire par objet.
const SEL_SYNCHRO = new TextEncoder().encode('reves-synchro-sante-v1');
const clesSynchro = new Map();
const cleSynchro = (secret) => { if (!clesSynchro.has(secret)) clesSynchro.set(secret, cle(secret, SEL_SYNCHRO)); return clesSynchro.get(secret); };
export async function chiffrerSynchro(texte, secret) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await cleSynchro(secret), new TextEncoder().encode(texte));
  return enB64(iv) + '.' + enB64(c);
}
export async function dechiffrerSynchro(texte, secret) {
  const [iv, c] = texte.split('.');
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(iv) }, await cleSynchro(secret), deB64(c)));
}

// Identifiant envoyé à Drive pour une fiche sensible : empreinte de « phrase + id », pour que les dates des fiches ne se lisent pas dans le fichier.
export async function empreinteId(id, secret) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('id|' + secret + '|' + id));
  return 'x-' + [...new Uint8Array(h)].map((o) => o.toString(16).padStart(2, '0')).join('').slice(0, 40);
}
