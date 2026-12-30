// Puces NFC : une puce contient seulement une adresse de l'appli (« #/nfc/coucher »). Le téléphone la lit tout seul, écran déverrouillé, et l'appli fait l'action.
// Rien de privé n'est écrit dans la puce. L'écriture se fait dans Chrome sur Android (Web NFC) ; ailleurs, on copie l'adresse.
import { preparerFenetre, annulable, informer } from './commun.js';
import { enregistrerObjet, supprimerObjet } from './donnees.js';
import { lireNuits, enregistrerHeureSommeil, finirSieste, finirSommeilDuSoir, jourDeLaNuit, idNuit, heure, duree } from '../sante/sommeil.js';

export const ACTIONS = { coucher: ['Coucher', 'lune'], lever: ['Lever', 'soleil'] };
export const adresse = (id) => `${location.origin}${location.pathname}#/nfc/${id}`;
const jour = (d) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), dire = (h) => h.replace(':', ' h ');

// Où j'en suis : la même règle que le curseur de l'accueil
export async function situation(t = new Date()) {
  const nuits = await lireNuits(), auj = jour(t), cible = jourDeLaNuit(auj, heure(t)), de = (d) => nuits.find((n) => n.date === d) ?? {}, ok = (n, c) => n[c] && n[c + 'Reel'] !== false, matin = de(auj), nuit = de(cible), sieste = nuits.find((n) => n.siesteDebut);
  const lit = sieste ? { source: 'sieste', date: sieste.date, heure: sieste.siesteDebut } : t.getHours() < 15 && ok(matin, 'coucher') && !ok(matin, 'lever') ? { source: 'matin', date: auj, heure: matin.coucher } : t.getHours() >= 12 && ok(nuit, 'coucher') ? { source: 'soir', date: cible, heure: nuit.coucher } : null;
  return { nuits, auj, cible, lit, lever: ok(matin, 'lever') ? matin.lever : '' };
}
// Remet les jours touchés comme ils étaient
const retour = (s, apres) => async () => { for (const d of new Set([s.auj, s.cible, s.lit?.date].filter(Boolean))) { const n = s.nuits.find((x) => x.date === d); if (n) await enregistrerObjet({ ...n, modifie: Date.now() }); else if ((await lireNuits()).some((x) => x.date === d)) await supprimerObjet(idNuit(d)); } apres(); };

export async function executer(id, svg, apres = () => {}, t = new Date()) {
  if (!ACTIONS[id]) return; const s = await situation(t), h = t.getHours(), dit = (texte) => { annulable(texte, svg, retour(s, apres), 6000); navigator.vibrate?.(30); apres(); };
  if (id === 'coucher') {
    if (h >= 6 && h < 19) return informer('Le coucher se note de 19 h à 6 h');   // le téléphone posé là en pleine journée ne note rien
    if (s.lit && (s.lit.source === 'sieste' || (duree(s.lit.heure, heure(t)) ?? 0) > 2)) return informer(`Coucher déjà noté à ${dire(s.lit.heure)}`);   // reposé dans la nuit : la première heure reste
    if (!s.lit && s.lever && s.cible === s.auj) return informer(`Lever déjà noté à ${dire(s.lever)}`);
    await enregistrerHeureSommeil('coucher', t); return dit(`Coucher noté à ${dire(heure(t))}`);   // reposé dans les deux heures : la dernière heure compte
  }
  if (!s.lit) return informer(s.lever ? `Lever déjà noté à ${dire(s.lever)}` : 'Aucun coucher noté');
  const n = await (s.lit.source === 'sieste' ? finirSieste(t) : s.lit.source === 'soir' ? finirSommeilDuSoir(s.lit.date, t) : enregistrerHeureSommeil('lever', t));
  dit(n ? `Lever noté à ${dire(heure(t))}` : 'Coucher annulé');
}

// ---------- Paramètres › Puces NFC ----------
export function afficherPuces(c, svg) {
  const ecrit = 'NDEFReader' in window;
  c.innerHTML = `<ul class="param-puces">${Object.entries(ACTIONS).map(([id, [nom, icone]]) => `<li>${svg(icone)}<b>${nom}</b>${ecrit ? `<button type="button" class="gr-icone gr-icone-discrete" data-puce="${id}" aria-label="Écrire une puce ${nom}">${svg('nfc')}</button>` : ''}<button type="button" class="gr-icone gr-icone-discrete" data-copier="${id}" aria-label="Copier l’adresse ${nom}">${svg('copier')}</button></li>`).join('')}</ul>`;
  c.onclick = async (e) => { const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.copier) { try { await navigator.clipboard.writeText(adresse(b.dataset.copier)); informer('Adresse copiée'); } catch { informer('Copie impossible'); } return; }
    ecrire(b.dataset.puce, svg); };
}
async function ecrire(id, svg) {
  const dlg = preparerFenetre('gr-dlg-nfc'), stop = new AbortController(); dlg.setAttribute('aria-labelledby', 'gr-nfc-t');
  dlg.innerHTML = `<div class="gr-form"><div class="gr-entete"><h1 id="gr-nfc-t">${ACTIONS[id][0]}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div><div class="nfc-attente">${svg('nfc')}<b>Approche la puce</b></div></div>`;
  dlg.addEventListener('close', () => stop.abort(), { once: true }); dlg.showModal();
  try { await new NDEFReader().write({ records: [{ recordType: 'url', data: adresse(id) }] }, { signal: stop.signal }); navigator.vibrate?.(30); dlg.close(); informer('Puce prête'); }
  catch (e) { if (stop.signal.aborted) return; dlg.close(); informer(e.name === 'NotAllowedError' ? 'Autorise le NFC pour l’appli' : e.name === 'NotReadableError' ? 'Active le NFC du téléphone' : e.name === 'NotSupportedError' ? 'Ce téléphone n’a pas de NFC' : 'Cette puce n’a pas pu être écrite'); }
}
