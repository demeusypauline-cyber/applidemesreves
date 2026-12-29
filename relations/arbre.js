// Relations › Mon arbre : ma famille dessinée en arbre (liens « Parent »), puis mes amis rangés par période (primaire, collège, lycée…).
// Les figurants ne sont qu'un nom : pas de fiche à remplir. Tout vient des fiches et des liens, rien n'est écrit en dur.
import { echapper } from '../garde-robe/commun.js';
import { contactsVisibles, joueursDansContacts, nomComplet, avatar, ouvrirFiche } from './contacts.js';
import { liensVisibles } from './liens.js';

const L = 74, H = 78, ECART = 8, COUPLE = 16, VPAS = 52, MARGE = 12;   // largeur d'une personne, hauteur, écarts, pas vertical

// Dispose l'arbre : { niveau, x, y } par personne, et les traits. Fonction pure (testée avec des noms fictifs).
export function disposerArbre(ids, parents) {
  // parents : [{ parent, enfant }]
  const valides = parents.filter((p) => ids.includes(p.parent) && ids.includes(p.enfant) && p.parent !== p.enfant);
  const dans = [...new Set(valides.flatMap((p) => [p.parent, p.enfant]))].sort((a, b) => ids.indexOf(a) - ids.indexOf(b));
  const pe = new Map(dans.map((i) => [i, []]));   // parents de chaque personne
  for (const p of valides) if (!pe.get(p.enfant).includes(p.parent)) pe.get(p.enfant).push(p.parent);
  // un « foyer » réunit les parents d'un même enfant
  const racine = new Map(dans.map((i) => [i, i]));
  const trouver = (i) => { while (racine.get(i) !== i) i = racine.get(i); return i; };
  for (const ps of pe.values()) for (const q of ps.slice(1)) racine.set(trouver(q), trouver(ps[0]));
  const foyers = new Map();
  for (const i of dans) { const r = trouver(i); if (!foyers.has(r)) foyers.set(r, []); foyers.get(r).push(i); }
  const foyerDe = new Map(dans.map((i) => [i, trouver(i)]));
  // niveaux : un enfant est sous tous ses parents, les parents d'un même foyer sont sur la même rangée
  const niv = new Map(dans.map((i) => [i, 0]));
  for (let t = 0; t < 30; t++) {
    let change = false;
    for (const [i, ps] of pe) for (const q of ps) if (niv.get(i) <= niv.get(q)) { niv.set(i, niv.get(q) + 1); change = true; }
    for (const m of foyers.values()) { const n = Math.max(...m.map((i) => niv.get(i))); for (const i of m) if (niv.get(i) !== n) { niv.set(i, n); change = true; } }
    if (!change) break;
  }
  const largeurFoyer = (r) => foyers.get(r).length * L + (foyers.get(r).length - 1) * COUPLE;
  const niveaux = [...new Set(niv.values())].sort((a, b) => a - b);
  const rangees = niveaux.map((n) => [...foyers.keys()].filter((r) => niv.get(foyers.get(r)[0]) === n));
  const centre = new Map();   // abscisse du centre de chaque foyer
  const placer = (rangee, voulu) => {
    rangee.sort((a, b) => (voulu.get(a) ?? centre.get(a) ?? 0) - (voulu.get(b) ?? centre.get(b) ?? 0));
    let x = 0;
    for (const r of rangee) { const w = largeurFoyer(r); const v = voulu.get(r); const c = Math.max(x + w / 2, v ?? x + w / 2); centre.set(r, c); x = c + w / 2 + ECART; }
  };
  rangees.forEach((r) => placer(r, new Map()));
  const xPers = (i) => { const r = foyerDe.get(i), m = foyers.get(r); return centre.get(r) - largeurFoyer(r) / 2 + m.indexOf(i) * (L + COUPLE) + L / 2; };
  const moy = (l) => (l.length ? l.reduce((s, v) => s + v, 0) / l.length : null);
  for (let t = 0; t < 6; t++) {
    rangees.forEach((r, k) => { if (!k) return; placer(r, new Map(r.map((f) => [f, moy(foyers.get(f).flatMap((i) => pe.get(i).map(xPers)))]).filter(([, v]) => v !== null))); });
    for (let k = rangees.length - 2; k >= 0; k--) {
      const enfants = (f) => dans.filter((i) => pe.get(i).some((q) => foyerDe.get(q) === f));
      placer(rangees[k], new Map(rangees[k].map((f) => [f, moy(enfants(f).map(xPers))]).filter(([, v]) => v !== null)));
    }
  }
  const min = Math.min(...[...centre].map(([r, c]) => c - largeurFoyer(r) / 2));
  const pos = new Map(dans.map((i) => [i, { x: xPers(i) - min + MARGE, y: MARGE + niveaux.indexOf(niv.get(i)) * (H + VPAS), niveau: niv.get(i) }]));
  const largeur = Math.max(...[...pos.values()].map((p) => p.x)) + L / 2 + MARGE, hauteur = MARGE * 2 + niveaux.length * H + (niveaux.length - 1) * VPAS;
  // traits : par groupe d'enfants ayant les mêmes parents
  const groupes = new Map();
  for (const [i, ps] of pe) if (ps.length) { const k = [...ps].sort().join('|'); if (!groupes.has(k)) groupes.set(k, { ps, enfants: [] }); groupes.get(k).enfants.push(i); }
  const traits = [];
  for (const { ps, enfants } of groupes.values()) {
    const bas = Math.max(...ps.map((q) => pos.get(q).y)) + H;
    const mid = Math.max(...ps.map((q) => pos.get(q).y)) + H / 2;
    const xs = ps.map((q) => pos.get(q).x);
    const sources = xs.length > 1 && new Set(ps.map((q) => foyerDe.get(q))).size === 1 ? [{ x: moy(xs), y: mid }] : xs.map((x) => ({ x, y: bas }));
    if (xs.length > 1 && sources.length === 1) { const g = Math.min(...xs), d = Math.max(...xs); traits.push(`M${g + L / 2} ${mid}H${d - L / 2}`); }
    const bus = bas + VPAS / 2;
    const cx = enfants.map((e) => pos.get(e).x);
    for (const s of sources) traits.push(`M${s.x} ${s.y}V${bus}`);
    traits.push(`M${Math.min(...cx, ...sources.map((s) => s.x))} ${bus}H${Math.max(...cx, ...sources.map((s) => s.x))}`);
    for (const e of enfants) traits.push(`M${pos.get(e).x} ${bus}V${pos.get(e).y}`);
  }
  return { pos, traits, largeur, hauteur };
}

const PERIODES = ['Primaire', 'Collège', 'Lycée', 'Don Bosco'];
const prenomDe = (c) => c.prenom || nomComplet(c);

// Les liens « Parent » utiles pour la fiche d'une personne : ses ancêtres, sa fratrie, ses enfants et petits-enfants, et l'autre parent de ses enfants
export function parentsDe(id, parents) {
  const S = new Set([id]);
  const montee = (i) => { for (const q of parents) if (q.enfant === i && !S.has(q.parent)) { S.add(q.parent); montee(q.parent); } };
  montee(id);
  for (const q of parents) if (S.has(q.parent) && q.enfant !== id && parents.some((r) => r.enfant === id && r.parent === q.parent)) S.add(q.enfant);   // fratrie
  const descente = (i, n) => { if (!n) return; for (const q of parents) if (q.parent === i) { S.add(q.enfant); for (const r of parents) if (r.enfant === q.enfant) S.add(r.parent); descente(q.enfant, n - 1); } };
  descente(id, 2);
  return parents.filter((q) => S.has(q.parent) && S.has(q.enfant));
}
// HTML de l'arbre (défilant, sans la scène autour) ; `focus` : la personne mise en avant
export async function htmlArbre(contacts, parents, focus, svg) {
  const parId = new Map(contacts.map((c) => [c.id, c]));
  const { pos, traits, largeur, hauteur } = disposerArbre(contacts.map((c) => c.id), parents);
  const boite = async (c, p) => `<button type="button" class="re-arbre-pers${c.figurant ? ' re-arbre-figurant' : ''}${c.id === focus ? ' re-arbre-moi' : ''}" data-ouvrir="${c.id}" style="left:${(p.x - L / 2).toFixed(1)}px;top:${p.y}px">
      ${c.figurant ? '' : await avatar(c)}<span>${echapper(prenomDe(c))}</span></button>`;
  const html = pos.size ? `<div class="re-arbre-defile"><div class="re-arbre-toile" style="width:${largeur}px;height:${hauteur}px">
    <svg width="${largeur}" height="${hauteur}" viewBox="0 0 ${largeur} ${hauteur}" aria-hidden="true"><path d="${traits.join('')}" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>${(await Promise.all([...pos].map(([id, p]) => boite(parId.get(id), p)))).join('')}</div></div>` : '';
  return { html, pos };
}
export const lienParents = (liens, contacts) => { const ids = new Set(contacts.map((c) => c.id)); return liens.filter((l) => l.type === 'Parent' && ids.has(l.a) && ids.has(l.b)).map((l) => ({ parent: l.a, enfant: l.b })); };
export const centrer = (ecran, pos, id) => { const d = ecran.querySelector('.re-arbre-defile'), m = pos.get(id); if (d && m) d.scrollLeft = Math.max(0, m.x - d.clientWidth / 2); };

export async function afficherArbre(conteneur, svg) {
  let contacts = await contactsVisibles(), liens = await liensVisibles();
  conteneur.innerHTML = '<div class="gr re re-arbre" id="re-arbre"></div>';
  const ecran = conteneur.querySelector('#re-arbre');
  async function dessiner() {
    if (!contacts.length) { ecran.innerHTML = `<div class="gr-vide"><a class="gr-pilule" href="#/relations/contacts">${svg('plus')}<span>Ma première personne</span></a></div>`; return; }
    const moi = contacts.find((c) => (c.prenom ?? '').trim().toLowerCase() === 'moi');
    const { html, pos } = await htmlArbre(contacts, lienParents(liens, contacts), moi?.id, svg);
    const aPlacer = contacts.filter((c) => !pos.has(c.id) && c.tags?.includes('Famille'));
    const amis = contacts.filter((c) => !pos.has(c.id) && c.id !== moi?.id && !c.tags?.includes('Famille'));
    const groupes = [...PERIODES, null].map((t) => ({ t, l: amis.filter((c) => (t ? PERIODES.find((x) => c.tags?.includes(x)) === t : !PERIODES.some((x) => c.tags?.includes(x)))) })).filter((g) => g.l.length);
    const puce = async (c) => `<li><button type="button" class="re-arbre-ami${c.figurant ? ' re-arbre-figurant' : ''}" data-ouvrir="${c.id}">${c.figurant ? '' : await avatar(c)}<span>${echapper(prenomDe(c))}</span></button></li>`;
    const branches = await Promise.all(groupes.map(async (g) => `<div class="re-arbre-branche"><h3>${echapper(g.t ?? 'Autres')}</h3><ul class="re-arbre-liste">${(await Promise.all(g.l.sort((a, b) => prenomDe(a).localeCompare(prenomDe(b), 'fr')).map(puce))).join('')}</ul></div>`));
    const avant = ecran.querySelector('.re-arbre-defile'), vue = avant && { z: Number(avant.querySelector('.re-arbre-toile')?.style.zoom) || 1, l: avant.scrollLeft, h: avant.scrollTop, focus: document.activeElement === avant };
    ecran.innerHTML = `
      <section class="re-bloc"><h2>${svg('relations')}Ma famille</h2>
        ${html || '<p class="vide">Ajoute des liens « Parent de » depuis une fiche pour dessiner l’arbre.</p>'}
        ${aPlacer.length ? `<h3>À placer</h3><ul class="re-arbre-liste">${(await Promise.all(aPlacer.map(puce))).join('')}</ul>` : ''}</section>
      <section class="re-bloc"><h2>${svg('contacts')}Mes amis</h2>
        ${branches.length ? branches.join('') : '<p class="vide">Pas encore d’amis.</p>'}</section>`;
    const defile = ecran.querySelector('.re-arbre-defile');
    zoomer(defile, vue?.z);
    if (vue && defile) { defile.scrollLeft = vue.l; defile.scrollTop = vue.h; if (vue.focus) defile.focus({ preventScroll: true }); return; }   // redessiné après une synchro ou une fiche : même zoom, même endroit
    if (moi) centrer(ecran, pos, moi.id); else if (defile) {   // sans « Moi » : l'arbre s'ouvre là où il y a le plus de monde
      const l = [...pos.values()], xs = l.map((p) => p.x), w = defile.clientWidth, vus = (g) => { const v = l.filter((p) => p.x - 40 >= g && p.x + 40 <= g + w); return 100 * new Set(v.map((p) => p.y)).size + v.length; };
      defile.scrollLeft = xs.map((x) => x - 44).sort((g, h) => vus(h) - vus(g) || g - h)[0] ?? 0;
    }
  }
  joueursDansContacts().then((n) => { if (n) recharger(); });
  const recharger = async () => { if (!ecran.isConnected) return; contacts = await contactsVisibles(); liens = await liensVisibles(); await dessiner(); };
  ecran.addEventListener('click', (e) => { const o = e.target.closest('[data-ouvrir]'); if (o) ouvrirFiche(svg, contacts.find((c) => c.id === o.dataset.ouvrir), contacts, recharger); });
  window.addEventListener('gr-synchronise', function s() { if (!ecran.isConnected) return window.removeEventListener('gr-synchronise', s); recharger(); });
  await dessiner();
}

// Zoom : deux doigts (ou Ctrl + molette, ou + et - au clavier) ; deux touchers rapides : tout l'arbre, puis taille normale. Le point visé reste sous les doigts. À la souris, on glisse pour se déplacer.
export function zoomer(d, depart = 1) {
  const t = d?.querySelector('.re-arbre-toile'); if (!t || d.dataset.zoom) return; d.dataset.zoom = '1'; d.tabIndex = 0; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Arbre : deux doigts pour zoomer');
  let z = depart; const doigts = new Map(), large = t.offsetWidth, borne = (x) => Math.min(2.5, Math.max(Math.min(1, d.clientWidth / large), x));
  const mettre = (n, x, y) => { n = borne(n); const r = d.getBoundingClientRect(), cx = x - r.left, cy = y - r.top, px = (d.scrollLeft + cx) / z, py = (d.scrollTop + cy) / z; z = n; t.style.zoom = z; d.scrollLeft = px * z - cx; d.scrollTop = py * z - cy; };
  const milieu = () => { const [a, b] = [...doigts.values()]; return { e: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  if (z !== 1) t.style.zoom = z;
  let pince = null, souris = null, bouge = false, dernier = 0;
  d.addEventListener('pointerdown', (e) => { bouge = false; doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (doigts.size === 2) pince = { ...milieu(), z }; else if (e.pointerType === 'mouse' && !e.button) souris = { x: e.clientX, y: e.clientY, l: d.scrollLeft, h: d.scrollTop }; });
  d.addEventListener('pointermove', (e) => {
    if (!doigts.has(e.pointerId)) return; doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pince && doigts.size === 2) { const m = milieu(); bouge = true; mettre(pince.z * m.e / pince.e, m.x, m.y); }
    else if (souris && Math.hypot(e.clientX - souris.x, e.clientY - souris.y) > 5) { bouge = true; d.scrollLeft = souris.l - (e.clientX - souris.x); d.scrollTop = souris.h - (e.clientY - souris.y); }
  });
  const fin = (e) => { doigts.delete(e.pointerId); if (doigts.size < 2) pince = null; souris = null; };
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) d.addEventListener(n, fin);
  d.addEventListener('click', (e) => {
    if (bouge) { e.stopPropagation(); e.preventDefault(); bouge = false; return; }   // je viens de zoomer ou de déplacer : pas une ouverture de fiche
    if (e.target.closest('button')) return; const n = Date.now(); if (n - dernier < 350) { mettre(z < 1 ? 1 : borne(0) < 1 ? borne(0) : 1.8, e.clientX, e.clientY); dernier = 0; } else dernier = n;
  }, true);
  d.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); mettre(z * (e.deltaY < 0 ? 1.12 : 0.89), e.clientX, e.clientY); }, { passive: false });
  d.addEventListener('keydown', (e) => { const f = { '+': 1.2, '=': 1.2, '-': 0.83 }[e.key]; if (!f) return; e.preventDefault(); const r = d.getBoundingClientRect(); mettre(z * f, r.left + r.width / 2, r.top + r.height / 2); });
}
