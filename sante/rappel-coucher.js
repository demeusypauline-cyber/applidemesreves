// Rappel de coucher : une notification quand l'heure de coucher idéale arrive (une fois par soir, dans l'heure qui suit).
// Notification locale, sans serveur : elle part tant que l'appli est ouverte ou gardée en mémoire par le téléphone.
import { lireNuits } from './sommeil.js';
import { bilanSommeil } from './statistiques.js';

const CLE = 'rappel-coucher', CLE_SOIR = 'rappel-coucher-soir';
const lire = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const ecrire = (k, v) => { try { localStorage.setItem(k, v); } catch { /* préférence non gardée */ } };

export const rappelActif = () => lire(CLE) === '1' && typeof Notification !== 'undefined' && Notification.permission === 'granted';
function prevenir(texte) {   // petit message qui disparaît seul
  document.getElementById('gr-toast')?.remove();
  const t = document.createElement('div'); t.id = 'gr-toast'; t.className = 'gr-toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite');
  t.innerHTML = '<span></span>'; t.querySelector('span').textContent = texte; document.body.appendChild(t);
  setTimeout(() => t.remove(), 5000);
}
export async function basculerRappel() {
  if (lire(CLE) === '1' && rappelActif()) { ecrire(CLE, '0'); prevenir('Rappel de coucher désactivé'); return false; }
  if (typeof Notification === 'undefined') { prevenir('Ce navigateur ne permet pas les notifications'); return false; }
  const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (permission !== 'granted') { prevenir('Notifications bloquées : autorise-les dans les réglages du site'); return false; }
  ecrire(CLE, '1');
  const b = bilanSommeil(await lireNuits());
  prevenir(b.coucherIdeal === null ? 'Rappel activé : il partira dès que ton coucher idéal sera calculé' : 'Rappel activé pour ' + hhmm(b.coucherIdeal));
  await verifierRappel(); return true;
}
const hhmm = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };

// heure idéale passée depuis moins d'une heure, et pas encore rappelée ce soir
export async function verifierRappel(maintenant = new Date()) {
  if (!rappelActif()) return false;
  const b = bilanSommeil(await lireNuits());
  if (b.coucherIdeal === null) return false;
  const ideal = ((b.coucherIdeal % 1440) + 1440) % 1440, actuel = maintenant.getHours() * 60 + maintenant.getMinutes();
  const retard = (actuel - ideal + 1440) % 1440;
  if (retard >= 60) return false;
  const cle = new Date(maintenant.getTime() - retard * 60000); cle.setMinutes(cle.getMinutes() - cle.getTimezoneOffset());
  const marque = cle.toISOString().slice(0, 10);
  if (lire(CLE_SOIR) === marque) return false;
  ecrire(CLE_SOIR, marque);
  const reg = navigator.serviceWorker ? await Promise.race([navigator.serviceWorker.ready, new Promise((ok) => setTimeout(() => ok(null), 1500))]).catch(() => null) : null;
  const options = { body: 'Ton coucher idéal : ' + hhmm(ideal), tag: 'coucher', icon: 'icons/icon-192.png' };
  if (reg?.showNotification) await reg.showNotification('C’est l’heure de se coucher', options); else new Notification('C’est l’heure de se coucher', options);
  return true;
}
export function surveillerRappel() {
  verifierRappel();
  setInterval(verifierRappel, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) verifierRappel(); });
}
