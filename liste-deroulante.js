// Listes déroulantes aux couleurs de l'appli (18 décembre 2026) : chaque <select> garde sa valeur et ses évènements « change »,
// mais s'affiche comme un bouton arrondi qui ouvre une liste de choix dessinée par l'appli (plus la liste du téléphone).
const FLECHE = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
const descripteur = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
let ouverte = null;
const fermer = () => { if (!ouverte) return; ouverte.liste.hidden = true; ouverte.bouton.setAttribute('aria-expanded', 'false'); ouverte = null; };

function libelle(sel) { const o = sel.options[sel.selectedIndex]; return o ? o.textContent.trim() : ''; }

function ameliorer(sel) {
  if (sel.dataset.ld || sel.multiple || sel.size > 1 || sel.closest('[data-natif]')) return;
  sel.dataset.ld = '1';
  const cadre = document.createElement('div'); cadre.className = 'ld';
  const bouton = document.createElement('button'); bouton.type = 'button'; bouton.className = 'ld-bouton'; bouton.setAttribute('aria-haspopup', 'listbox'); bouton.setAttribute('aria-expanded', 'false');
  const liste = document.createElement('ul'); liste.className = 'ld-liste'; liste.setAttribute('role', 'listbox'); liste.hidden = true;
  sel.before(cadre); cadre.append(bouton, sel, liste);   // le bouton d'abord : c'est lui que le titre du champ (label) active, pas la liste du téléphone
  sel.classList.add('ld-natif'); sel.tabIndex = -1;
  const nom = sel.getAttribute('aria-label') || sel.closest('label')?.textContent.trim();
  if (nom) bouton.setAttribute('aria-label', nom.slice(0, 60));
  const maj = () => {
    bouton.innerHTML = `<span>${libelle(sel).replace(/</g, '&lt;') || '&nbsp;'}</span>${FLECHE}`;
    bouton.disabled = sel.disabled;
    liste.innerHTML = [...sel.options].map((o, i) => `<li role="option" data-i="${i}" aria-selected="${i === sel.selectedIndex}"${o.disabled ? ' aria-disabled="true"' : ''}>${o.textContent.trim().replace(/</g, '&lt;') || '&nbsp;'}</li>`).join('');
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
    cadre.classList.toggle('ld-haut', bouton.getBoundingClientRect().bottom + 260 > innerHeight && bouton.getBoundingClientRect().top > 260);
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

export function ameliorerListes(racine = document) { racine.querySelectorAll('select').forEach(ameliorer); }
ameliorerListes();
new MutationObserver((lots) => { for (const l of lots) for (const n of l.addedNodes) if (n.nodeType === 1) { if (n.tagName === 'SELECT') ameliorer(n); else n.querySelectorAll?.('select').forEach(ameliorer); } }).observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener('click', fermer);
