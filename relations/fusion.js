// Relations › Fusionner des contacts en double (Pauline, 31 décembre 2026) : appuyer 1 s sur le premier, toucher les autres, puis fusionner. Annulable.
// Je choisis la fiche gardée. Ses champs vides se remplissent, les listes s'ajoutent, rien ne se perd ; dettes, cadeaux, souvenirs, liens et matchs suivent.
import { echapper, preparerFenetre, annulable, plat } from '../garde-robe/commun.js';
import { fusionner } from '../garde-robe/fusion.js';
import { tousLesObjets, supprimerObjet } from '../garde-robe/donnees.js';
import { avatar, nomComplet } from './contacts.js';

const APPUI = 1000, vide = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);
const TEXTES = ['aime', 'situation', 'description', 'aNoter', 'caractere'], SEULS = { telephone: 'Téléphone', mail: 'Mail', adresse: 'Adresse', instagram: 'Instagram', snapchat: 'Snapchat', reseau: 'Réseau', couleur: 'Couleur préférée' }, PAS = new Set(['id', 'nature', 'prenom', 'nom', 'surnom', 'autresNoms', 'cree', 'modifie', 'photoMaj', 'supprime', 'figurant']);
const lignes = (v) => [].concat(v ?? []).flatMap((x) => String(x).split('\n')).map((x) => x.trim()).filter(Boolean);
export function reunirContacts(garde, autres) {
  const o = structuredClone(garde), noms = new Set(o.autresNoms ?? []);
  for (const a of autres) {
    const memePrenom = plat(a.prenom) === plat(o.prenom); if (vide(o.nom) && memePrenom && a.nom) o.nom = a.nom;
    if (vide(o.surnom) && (a.surnom || !memePrenom)) o.surnom = a.surnom || nomComplet(a);
    for (const n of [nomComplet(a), a.surnom, ...(a.autresNoms ?? [])]) if (n) noms.add(n);
    for (const [k, v] of Object.entries(a)) {
      if (PAS.has(k) || vide(v)) continue;
      if (vide(o[k])) { o[k] = structuredClone(v); continue; }
      if (TEXTES.includes(k) || k === 'mangeAime' || k === 'mangeAimePas') { const deja = new Set(lignes(o[k]).map(plat)), plus = lignes(v).filter((x) => !deja.has(plat(x))); if (plus.length) o[k] = Array.isArray(o[k]) ? [...o[k], ...plus] : k === 'caractere' ? [o[k], ...plus].join(' - ') : [o[k], ...plus].join('\n'); }
      else if (Array.isArray(v)) { const deja = new Set(o[k].map((x) => JSON.stringify(x))); o[k] = [...o[k], ...v.filter((x) => !deja.has(JSON.stringify(x)))]; }
      else if (SEULS[k]) { if (plat(v) !== plat(o[k])) o.aNoter = [...lignes(o.aNoter), `${SEULS[k]} : ${v}`].join('\n'); }
      else if (typeof v === 'object') for (const [c, x] of Object.entries(v)) if (vide(o[k][c]) && !vide(x)) o[k][c] = x;   // une année de naissance manquante, un budget
    }
    if (a.photo && !o.photo) o.photo = a.photo;
    if (!a.figurant) o.figurant = false; if (a.cree && a.cree < (o.cree ?? Infinity)) o.cree = a.cree;
  }
  noms.delete(nomComplet(o)); if (noms.size) o.autresNoms = [...noms]; return o;
}
export async function fusionnerContacts(garde, ids) {
  const liens = (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'lien'), annuler = await fusionner(garde, ids, reunirContacts); if (!annuler) return null;
  // un lien entre les deux fiches, ou en double, n'a plus de sens ; seuls ceux que la fusion a changés peuvent partir : annuler les remet
  const change = new Set(liens.filter((l) => [l.a, l.b].some((x) => x !== garde && ids.includes(x))).map((l) => l.id)), vus = new Set(), cle = (l) => [[l.a, l.b].sort().join(), l.type, l.debut ?? '', l.fin ?? ''].join('|');
  const apres = (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'lien').sort((x, y) => change.has(x.id) - change.has(y.id));
  for (const l of apres) { if (change.has(l.id) && (l.a === l.b || vus.has(cle(l)))) await supprimerObjet(l.id); else vus.add(cle(l)); }
  return annuler;
}
// La fiche la plus remplie est proposée
const richesse = (c) => (c.figurant ? 0 : 100) + Object.values(c).filter((v) => !vide(v)).length;
export async function ouvrirFusionContacts(svg, contacts, apres) {
  const dlg = preparerFenetre('re-dlg-fusion'), l = [...contacts].sort((a, b) => richesse(b) - richesse(a)); dlg.setAttribute('aria-labelledby', 're-dlg-fusion-t');
  const rangs = await Promise.all(l.map(async (c, i) => `<li><label class="re-fusion-choix"><input type="radio" class="sr" name="garde" value="${echapper(c.id)}"${i ? '' : ' checked'}>${await avatar(c)}<b>${echapper(nomComplet(c))}</b><i>${svg('coche')}</i></label></li>`));
  dlg.innerHTML = `<form method="dialog" class="gr-form"><div class="gr-entete"><h1 id="re-dlg-fusion-t">Quel nom garder ?</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-annuler aria-label="Annuler">${svg('fermer')}</button></div>
    <ul class="re-fusion">${rangs.join('')}</ul><div class="gr-actions"><span></span><button type="submit" class="gr-rond" aria-label="Fusionner">${svg('coche')}</button></div></form>`;
  dlg.querySelector('[data-annuler]').onclick = () => dlg.close();
  dlg.querySelector('form').onsubmit = async (e) => {
    e.preventDefault(); const f = e.target; if (f.dataset.envoi) return; f.dataset.envoi = '1'; const annuler = await fusionnerContacts(f.garde.value, l.map((c) => c.id)); dlg.close(); if (!annuler) return; await apres();
    annulable(`${l.length} contacts fusionnés`, svg, async () => { await annuler(); await apres(); window.dispatchEvent(new Event('gr-synchronise')); }, 8000);
  };
  dlg.showModal();
}
// Rend appliquer(), à rappeler après chaque dessin de la liste. La recherche marche pendant la sélection.
export function brancherChoix(ecran, svg, { lire, recharger }) {
  let choisis = null, minuteur = 0, depart = null, avaler = false; const LIGNE = '#re-liste [data-ouvrir]', ligne = (e) => e.target.closest?.(LIGNE);
  const fermer = () => { choisis = null; appliquer(); };
  function appliquer() {
    if (choisis) { const la = new Set(lire().map((c) => c.id)); for (const id of choisis) if (!la.has(id)) choisis.delete(id); if (!choisis.size) choisis = null; }
    ecran.classList.toggle('fi-choix', !!choisis); ecran.querySelector('.fi-barre-choix')?.remove(); ecran.querySelectorAll(LIGNE).forEach((b) => (choisis ? b.setAttribute('aria-pressed', choisis.has(b.dataset.ouvrir)) : b.removeAttribute('aria-pressed'))); if (!choisis) return;
    const b = document.createElement('div'), n = choisis.size; b.className = 'fi-barre-choix'; b.setAttribute('role', 'toolbar'); b.setAttribute('aria-label', 'Contacts sélectionnés');
    b.innerHTML = `<button type="button" class="gr-icone" data-lot="fermer" aria-label="Annuler la sélection">${svg('fermer')}</button><span aria-live="polite"><b>${n}</b></span><button type="button" class="gr-icone" data-lot="fusion" aria-label="Fusionner" title="Fusionner"${n > 1 ? '' : ' disabled'}>${svg('fusion')}</button>`;
    b.onclick = (e) => { const g = e.target.closest('[data-lot]')?.dataset.lot; if (g === 'fermer') fermer(); if (g === 'fusion') ouvrirFusionContacts(svg, lire().filter((c) => choisis.has(c.id)), async () => { choisis = null; await recharger(); }); }; ecran.append(b);
  }
  const basculer = (id) => { if (!choisis.delete(id)) choisis.add(id); appliquer(); };
  const lacher = () => { clearTimeout(minuteur); depart = null; ecran.querySelector('.fi-appui')?.classList.remove('fi-appui'); };
  ecran.addEventListener('pointerdown', (e) => { avaler = false; const l = ligne(e); if (!l || e.button || choisis) return; lacher(); depart = [e.clientX, e.clientY]; l.classList.add('fi-appui'); const id = l.dataset.ouvrir;
    minuteur = setTimeout(() => { lacher(); avaler = true; choisis = new Set(); try { navigator.vibrate?.(15); } catch { /* ignoré */ } basculer(id); }, APPUI); });
  ecran.addEventListener('pointermove', (e) => { if (depart && Math.hypot(e.clientX - depart[0], e.clientY - depart[1]) > 10) lacher(); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) ecran.addEventListener(t, lacher);
  for (const t of ['contextmenu', 'dragstart']) ecran.addEventListener(t, (e) => { if (ligne(e)) e.preventDefault(); });   // l'appui long n'ouvre pas le menu du téléphone
  ecran.addEventListener('click', (e) => { const l = ligne(e); if (!l || (!choisis && !avaler)) return; e.preventDefault(); e.stopImmediatePropagation(); if (avaler) { avaler = false; return; } basculer(l.dataset.ouvrir); }, true);
  const touche = (e) => { if (!ecran.isConnected) return document.removeEventListener('keydown', touche); if (e.key === 'Escape' && choisis && !document.querySelector('dialog[open]')) fermer(); }; document.addEventListener('keydown', touche);
  return appliquer;
}
