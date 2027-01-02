// Listes déroulantes de l'appli : chaque <select> garde sa valeur et ses évènements « change ».
// Peu de choix : un bouton arrondi qui ouvre une liste dessinée par l'appli. Beaucoup de choix (plus de 8, ou data-recherche) : une recherche comme pour les labels,
// ce qui existe apparaît pendant que j'écris ; avec data-creer, ce qui n'existe pas se crée (« texte » : la valeur est le texte ; « contact » : « nouveau:Nom », créé à l'enregistrement).
// data-liste : toujours en liste (mois, statuts). Les champs avec suggestions (<input list>) montrent les leurs de la même façon.
import { icones } from './icones.js';
const FLECHE = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
const descripteur = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
let ouverte = null;
const fermer = () => { if (!ouverte) return; ouverte.liste.hidden = true; if (ouverte.fenetre) ouverte.fenetre.style.minBlockSize = ''; ouverte.bouton.setAttribute('aria-expanded', 'false'); ouverte = null; };

// un choix peut porter son dessin : <option data-icone="billets">
const dessin = (o) => { const n = o?.dataset.icone; return n && icones[n] ? `<svg class="ld-icone" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icones[n]}</svg>` : ''; };
function libelle(sel) { const o = sel.options[sel.selectedIndex]; return o ? o.textContent.trim() : ''; }

function ameliorer(sel) {
  if (sel.dataset.ld || (sel.multiple && !('recherche' in sel.dataset)) || sel.size > 1 || sel.closest('[data-natif]')) return;
  if (!document.documentElement.classList.contains('integre') && aChercher(sel)) return rechercher(sel);
  sel.dataset.ld = '1';
  const cadre = document.createElement('div'); cadre.className = 'ld';
  const bouton = document.createElement('button'); bouton.type = 'button'; bouton.className = 'ld-bouton'; bouton.setAttribute('aria-haspopup', 'listbox'); bouton.setAttribute('aria-expanded', 'false');
  const liste = document.createElement('ul'); liste.className = 'ld-liste'; liste.setAttribute('role', 'listbox'); liste.hidden = true;
  sel.before(cadre); cadre.append(bouton, sel, liste);   // le bouton d'abord : c'est lui que le titre du champ (label) active, pas la liste du téléphone
  sel.classList.add('ld-natif'); sel.tabIndex = -1;
  const nom = sel.getAttribute('aria-label') || sel.closest('label')?.textContent.trim();
  if (nom) bouton.setAttribute('aria-label', nom.slice(0, 60));
  const maj = () => {
    bouton.innerHTML = `${dessin(sel.options[sel.selectedIndex])}<span>${libelle(sel).replace(/</g, '&lt;') || '&nbsp;'}</span>${FLECHE}`;
    bouton.disabled = sel.disabled;
    liste.innerHTML = [...sel.options].map((o, i) => o.hidden ? '' : `<li role="option" data-i="${i}" aria-selected="${i === sel.selectedIndex}"${o.disabled ? ' aria-disabled="true"' : ''}>${dessin(o)}${o.textContent.trim().replace(/</g, '&lt;') || '&nbsp;'}</li>`).join('');
  };
  maj();
  // une valeur changée par le code met aussi l'affichage à jour
  Object.defineProperty(sel, 'value', { get() { return descripteur.get.call(this); }, set(v) { descripteur.set.call(this, v); maj(); }, configurable: true });
  Object.defineProperty(sel, 'selectedIndex', { get() { return Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex').get.call(this); }, set(v) { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex').set.call(this, v); maj(); }, configurable: true });
  new MutationObserver(maj).observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'selected'] });
  sel.addEventListener('change', maj);
  const choisir = (i) => { if (sel.options[i]?.disabled) return; sel.selectedIndex = i; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); fermer(); bouton.focus(); };
  const ouvrir = () => {
    fermer(); maj(); liste.hidden = false; bouton.setAttribute('aria-expanded', 'true'); ouverte = { liste, bouton };
    const fenetre = bouton.closest('dialog.gr-fenetre')?.querySelector(':scope > .gr-form'), place = bouton.getBoundingClientRect(), cadreHaut = Math.max(0, fenetre?.getBoundingClientRect().top ?? 0);
    cadre.classList.toggle('ld-haut', place.bottom + 260 > innerHeight && place.top - cadreHaut > 260);
    // la fenêtre a la hauteur de son contenu : elle s'agrandit le temps de montrer la liste entière
    if (fenetre && !cadre.classList.contains('ld-haut')) { const f = fenetre.getBoundingClientRect(), manque = liste.getBoundingClientRect().bottom + 16 - f.bottom; if (manque > 0) { fenetre.style.minBlockSize = `${Math.ceil(f.height + manque)}px`; ouverte.fenetre = fenetre; } }
    liste.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  };
  for (const t of ['mousedown', 'pointerdown', 'click', 'keydown']) sel.addEventListener(t, (e) => { e.preventDefault(); e.stopPropagation(); });   // jamais la liste du téléphone
  bouton.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); liste.hidden ? ouvrir() : fermer(); });
  liste.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation();   // sans preventDefault, le label transmettait le toucher à la liste du téléphone
    const li = e.target.closest('li[data-i]'); if (li) choisir(Number(li.dataset.i)); });
  bouton.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (!liste.hidden) { e.stopPropagation(); fermer(); } return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = sel.selectedIndex + (e.key === 'ArrowDown' ? 1 : -1); if (n >= 0 && n < sel.options.length && !sel.options[n].disabled) choisir(n); }
  });
}

// ---------- Beaucoup de choix : la recherche ----------
const plat = (t) => String(t ?? '').toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const contient = (texte, mots) => mots.split(' ').every((m) => plat(texte).includes(m));
const aChercher = (sel) => !('liste' in sel.dataset) && ('recherche' in sel.dataset || [...sel.options].filter((o) => o.value && o.textContent.trim()).length > 8);
const bouton = (texte, classe) => { const b = document.createElement('button'); b.type = 'button'; b.className = classe; b.textContent = texte; return b; };
const MAX = 12;   // propositions montrées à la fois

function rechercher(sel) {
  sel.dataset.ld = '1';
  const cadre = document.createElement('div'); cadre.className = 'ld ld-cherche';
  const creable = sel.dataset.creer, invite = creable === 'texte' && !sel.closest('.gr-deux') ? 'Chercher ou ajouter' : 'Chercher';
  cadre.innerHTML = `<span class="gr-recherche lo-cherche-champ"><svg viewBox="0 0 24 24" aria-hidden="true">${icones.recherche}</svg><input type="search" class="lo-cherche" autocomplete="off" placeholder="${invite}"></span><span class="gr-puces ld-puces"></span>`;
  const champ = cadre.querySelector('input'), zone = cadre.lastElementChild;
  champ.setAttribute('aria-label', `${invite} : ${(sel.getAttribute('aria-label') || sel.closest('label')?.firstChild?.textContent.trim() || '').slice(0, 60)}`);
  sel.before(cadre); cadre.append(sel); sel.classList.add('ld-natif'); sel.tabIndex = -1;
  const choix = () => [...sel.options].filter((o) => o.value && o.textContent.trim());
  const trouves = () => { const m = plat(champ.value); return m ? choix().filter((o) => !o.disabled && contient(o.textContent, m)).sort((a, b) => plat(b.textContent).startsWith(m) - plat(a.textContent).startsWith(m)) : []; };
  const exact = () => choix().find((o) => plat(o.textContent) === plat(champ.value));
  const plusieurs = sel.multiple, choisis = () => [...sel.selectedOptions].filter((o) => o.value);   // « multiple » : chaque toucher ajoute ou retire une personne
  const prendre = (valeur, oui = true) => { champ.value = ''; if (plusieurs) { const o = [...sel.options].find((x) => x.value === valeur); if (o) o.selected = oui; } else descripteur.set.call(sel, valeur); sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); };
  const creer = () => { const nom = champ.value.trim().replace(/\s+/g, ' '), v = creable === 'contact' ? 'nouveau:' + nom : nom; sel.add(new Option(nom, v)); prendre(v); };
  const maj = () => {
    const vus = choisis(), l = trouves().filter((o) => !vus.includes(o)).slice(0, MAX);
    zone.replaceChildren(...[...vus, ...l].map((o) => { const b = bouton(o.textContent.trim(), 'gr-puce'); b.dataset.v = o.value; b.setAttribute('aria-pressed', String(vus.includes(o))); return b; }));
    if (creable && champ.value.trim() && !exact()) { const b = bouton('', 'lo-creer'); b.dataset.creer = ''; b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" stroke-width="2" stroke-linecap="round">${icones.plus}</svg><span></span>`; b.lastChild.textContent = champ.value.trim(); b.setAttribute('aria-label', `Ajouter ${champ.value.trim()}`); zone.append(b); }
    zone.hidden = !zone.children.length; champ.disabled = sel.disabled;
  };
  // ce qui est écrit mais pas touché : pris s'il existe, créé s'il n'existe rien d'approchant (Entrée, ou enregistrement)
  const conclure = () => { if (!champ.value.trim()) return; const e = exact(), t = trouves(); if (e) prendre(e.value); else if (t.length === 1) prendre(t[0].value); else if (!t.length && creable) creer(); };
  sel.conclure = conclure;   // pour une fenêtre sans formulaire
  maj();
  for (const p of ['value', 'selectedIndex']) { const d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, p); Object.defineProperty(sel, p, { get() { return d.get.call(this); }, set(v) { d.set.call(this, v); maj(); }, configurable: true }); }
  new MutationObserver(maj).observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'selected'] });
  sel.addEventListener('change', maj);
  for (const t of ['mousedown', 'pointerdown', 'click', 'keydown']) sel.addEventListener(t, (e) => { e.preventDefault(); e.stopPropagation(); });
  for (const t of ['input', 'change']) champ.addEventListener(t, (e) => { e.stopPropagation(); if (t === 'input') maj(); });   // le formulaire n'entend que le vrai choix
  champ.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); conclure(); } else if (e.key === 'Escape' && champ.value) { e.stopPropagation(); e.preventDefault(); champ.value = ''; maj(); } });
  zone.addEventListener('click', (e) => {
    e.preventDefault(); if (e.target.closest('[data-creer]')) return creer();
    const b = e.target.closest('[data-v]'); if (!b) return;
    if (b.getAttribute('aria-pressed') !== 'true') prendre(b.dataset.v); else if (plusieurs) prendre(b.dataset.v, false); else if ([...sel.options].some((o) => !o.value)) prendre('');   // retoucher le choix le retire, si le champ peut rester vide
  });
  sel.form?.addEventListener('submit', () => { if (sel.isConnected) conclure(); }, true);
}

// Champ libre avec suggestions : les miennes à la place de celles du téléphone. Ce que j'écris reste toujours valable.
function suggerer(champ) {
  const id = champ.getAttribute('list'); champ.removeAttribute('list'); champ.autocomplete = 'off';
  const zone = document.createElement('span'); zone.className = 'gr-puces ld-puces'; zone.hidden = true; champ.after(zone);
  const maj = () => {
    const m = plat(champ.value), l = m ? [...(document.getElementById(id)?.options ?? [])].map((o) => o.value).filter((v) => contient(v, m)).sort((a, b) => plat(b).startsWith(m) - plat(a).startsWith(m)).slice(0, MAX) : [];
    zone.replaceChildren(...(l.some((v) => v === champ.value.trim()) ? [] : l).map((v) => { const b = bouton(v, 'gr-puce'); b.dataset.v = v; return b; })); zone.hidden = !zone.children.length;
  };
  champ.addEventListener('input', maj);
  champ.addEventListener('blur', () => setTimeout(() => { if (!zone.contains(document.activeElement)) zone.hidden = true; }, 200));
  zone.addEventListener('pointerdown', (e) => e.preventDefault());   // le champ garde la main pendant le toucher
  zone.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; e.preventDefault(); champ.value = b.dataset.v; champ.dispatchEvent(new Event('input', { bubbles: true })); champ.dispatchEvent(new Event('change', { bubbles: true })); zone.hidden = true; });
}

const CIBLES = 'select, input[list]';
const traiter = (e) => (e.tagName === 'INPUT' ? suggerer(e) : ameliorer(e));
export function ameliorerListes(racine = document) { racine.querySelectorAll(CIBLES).forEach(traiter); }
ameliorerListes();
new MutationObserver((lots) => { for (const l of lots) for (const n of l.addedNodes) if (n.nodeType === 1) { if (n.matches(CIBLES)) traiter(n); else n.querySelectorAll(CIBLES).forEach(traiter); } }).observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener('click', fermer);
