// Mon année : la rétrospective. Rien à remplir, tout vient de ce qui est déjà noté dans les autres sphères ; rien n'est enregistré.
// Un bloc n'apparaît que s'il a quelque chose à dire. Adresse : #/annee/bilan (année en cours) ou #/annee/bilan/2025.
import { echapper, suivreSynchro } from '../garde-robe/commun.js';
import { tousLesObjets, lirePhoto } from '../garde-robe/donnees.js';
import { GENRES, livresSepares, noteGlobale } from '../loisir/collection.js';
import { partenaires, calculer } from '../sport/classement.js';
import { joursParSport } from '../sport/index.js';
import { HUMEURS, visage } from '../sante/sommeil.js';

const nb = (n) => n.toLocaleString('fr-FR');
const virgule = (n) => String(n).replace('.', ',');
const s = (n, mot, pluriel = mot + 's') => (n > 1 ? pluriel : mot);
const heures = (h) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };

// Les blocs d'une année, du plus parlant au plus discret. Fonction pure : { cle, titre, lien, grand, sous, icone, rangs: [{ nom, valeur, photo }] }
export function bilan(objets, annee) {
  const la = objets.filter((o) => !o.supprime), de = (n) => la.filter((o) => o.nature === n), dans = (d) => String(d ?? '').startsWith(annee + '-'), blocs = [];
  const meilleurs = (l, note) => [...l].sort((a, b) => (note(b) ?? 0) - (note(a) ?? 0) || String(b.fin ?? '').localeCompare(String(a.fin ?? ''))).slice(0, 5);

  const ports = de('port').filter((p) => dans(p.date) && p.pieces?.length), vetements = new Map(la.filter((o) => !o.nature).map((o) => [o.id, o])), compte = new Map();
  // comme dans les Stats : un habit porté dans plusieurs tenues le même jour ne compte qu'une fois
  const parJour = new Map(); for (const p of ports) parJour.set(p.date, new Set([...(parJour.get(p.date) ?? []), ...p.pieces]));
  for (const ids of parJour.values()) for (const id of ids) if (vetements.has(id)) compte.set(id, (compte.get(id) ?? 0) + 1);
  if (ports.length) blocs.push({ cle: 'tenues', titre: 'Mes tenues', lien: 'garde-robe/stats', icone: 'garderobe', grand: nb(parJour.size), sous: `${s(parJour.size, 'jour noté', 'jours notés')}, ${nb(compte.size)} ${s(compte.size, 'pièce portée', 'pièces portées')}`,
    rangs: [...compte].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => ({ nom: vetements.get(id).intitule, valeur: n + ' fois', photo: id })) });

  const vus = de('film').filter((f) => f.statut === 'Vu' && dans(f.fin));
  if (vus.length) { const films = vus.filter((f) => (f.type ?? 'Film') === 'Film').length, series = vus.length - films;
    blocs.push({ cle: 'films', titre: 'Mes films et séries', lien: 'cinematheque/films', icone: 'film', grand: nb(vus.length), sous: [films && `${films} ${s(films, 'film')}`, series && `${series} ${s(series, 'série ou animé', 'séries et animés')}`].filter(Boolean).join(', '),
      rangs: meilleurs(vus, noteGlobale).map((f) => ({ nom: f.titre, note: noteGlobale(f), photo: f.id })) }); }

  const lus = de('livre').flatMap((l) => livresSepares(l, GENRES.livres)).filter((l) => l.statut === 'Lu' && dans(l.fin));
  if (lus.length) { const pages = lus.reduce((t, l) => t + (Number(l.pagesTotales) || 0), 0);
    blocs.push({ cle: 'livres', titre: 'Mes livres', lien: 'cinematheque/livres', icone: 'livre', grand: nb(lus.length), sous: s(lus.length, 'livre lu', 'livres lus') + (pages && lus.length === 1 ? `, ${nb(pages)} pages` : ''),
      rangs: meilleurs(lus, (l) => l.note).map((l) => ({ nom: l.etiquette ?? l.titre, note: l.note || null, photo: l.couv ?? l.id })) }); }

  const lusW = de('webtoon').filter((w) => (w.statut === 'Lu' && dans(w.fin)) || dans(w.dernierLu));
  if (lusW.length) blocs.push({ cle: 'webtoons', titre: 'Mes webtoons', lien: 'cinematheque/webtoons', icone: 'webtoon', grand: nb(lusW.length), sous: s(lusW.length, 'webtoon suivi', 'webtoons suivis'), rangs: meilleurs(lusW, noteGlobale).map((w) => ({ nom: w.titre, note: noteGlobale(w), photo: w.id })) });

  const jours = new Set([...joursParSport(la).values()].flatMap((x) => [...x]).filter(dans)), matchs = de('seance').filter((m) => dans(m.date) && m.type === 'Match');
  if (jours.size) { const g = matchs.filter((m) => m.resultat === 'Gagné').length, joues = matchs.filter((m) => m.resultat === 'Gagné' || m.resultat === 'Perdu').length;
    calculer(matchs); blocs.push({ cle: 'sport', titre: 'Mon sport', lien: 'sport/sports', icone: 'badminton', grand: nb(jours.size), sous: s(jours.size, 'jour de sport', 'jours de sport') + (joues ? `, ${g} ${s(g, 'match gagné', 'matchs gagnés')} sur ${joues}` : ''),
      rangs: partenaires(matchs).slice(0, 5).map((x) => ({ nom: x.nom, valeur: `${x.joues} ${s(x.joues, 'match')}` })) }); }

  const fiches = de('sante-jour').filter((f) => dans(f.date)), humeurs = fiches.map((f) => f.humeur).filter(Boolean), nuits = fiches.map((f) => f.sommeil).filter((x) => x > 0);
  if (humeurs.length >= 5 || nuits.length >= 5) { const parH = [1, 2, 3, 4, 5].map((n) => ({ n, c: humeurs.filter((h) => h === n).length })), top = [...parH].sort((a, b) => b.c - a.c || b.n - a.n)[0];
    blocs.push({ cle: 'moi', titre: 'Mon sommeil et mon humeur', lien: 'sante/cycle', icone: 'sante', grand: nuits.length >= 5 ? heures(nuits.reduce((t, x) => t + x, 0) / nuits.length) : HUMEURS[top.n - 1], sous: nuits.length >= 5 ? 'par nuit en moyenne' : 'mon humeur la plus fréquente',
      humeurs: humeurs.length >= 5 ? parH.reverse().map((x) => ({ ...x, part: Math.round(x.c / Math.max(...parH.map((y) => y.c)) * 100) })) : null, rangs: [] }); }

  const recus = de('envie-idee').filter((i) => dans(i.offertLe));
  if (recus.length) blocs.push({ cle: 'cadeaux', titre: 'Ma wishlist réalisée', lien: 'relations/wishlist', icone: 'cadeau', grand: nb(recus.length), sous: s(recus.length, 'envie devenue vraie', 'envies devenues vraies'), rangs: recus.sort((a, b) => b.offertLe.localeCompare(a.offertLe)).slice(0, 5).map((i) => ({ nom: i.titre, valeur: i.offertPar || '', photo: i.id })) });

  const ventes = [...vetements.values()].filter((o) => o.statut === 'Vendu' && dans(o.dateVente)), gain = ventes.reduce((t, o) => t + (Number(o.prixVente) || 0), 0);
  if (ventes.length) blocs.push({ cle: 'ventes', titre: 'Mes ventes', lien: 'garde-robe/vente', icone: 'vente', grand: `${gain.toFixed(Number.isInteger(gain) ? 0 : 2).replace('.', ',')} €`, sous: `${ventes.length} ${s(ventes.length, 'pièce vendue', 'pièces vendues')}`, rangs: ventes.sort((a, b) => (b.prixVente ?? 0) - (a.prixVente ?? 0)).slice(0, 5).map((o) => ({ nom: o.intitule, valeur: o.prixVente ? `${virgule(o.prixVente)} €` : '', photo: o.id })) });

  const pages = de('page-journal').filter((p) => dans(p.date) && (p.texte?.trim() || p.lumieres?.some((x) => x?.trim()))), souv = de('souvenir').filter((x) => dans(x.date));
  if (pages.length || souv.length) blocs.push({ cle: 'journal', titre: 'Mes souvenirs', lien: 'journal/souvenirs', icone: 'journal', grand: nb(souv.length || pages.length), sous: souv.length ? s(souv.length, 'photo gardée', 'photos gardées') + (pages.length ? `, ${pages.length} ${s(pages.length, 'page écrite', 'pages écrites')}` : '') : s(pages.length, 'page écrite', 'pages écrites'),
    photos: souv.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6).map((x) => x.id), rangs: [] });
  return blocs;
}
// Années où il y a quelque chose à raconter
export const anneesDe = (objets) => { const l = new Set(objets.filter((o) => !o.supprime).flatMap((o) => [o.date, o.fin, o.offertLe, o.dateVente]).map((d) => String(d ?? '').slice(0, 4)).filter((a) => /^20\d\d$/.test(a) && a <= String(new Date().getFullYear()))); return [...l].sort().filter((a) => bilan(objets, a).length); };

export async function afficherAnnee(conteneur, svg) {
  let objets = await tousLesObjets(), annees = anneesDe(objets); const voulue = location.hash.split('/')[3];
  let annee = annees.includes(voulue) ? voulue : annees.at(-1); const urls = [];
  const rang = (r, i, b) => `<li>${b.icone && r.photo ? `<span class="an-photo" data-photo="${echapper(r.photo)}">${svg(b.icone)}</span>` : `<span class="an-rang">${i + 1}</span>`}<b>${echapper(r.nom)}</b>${r.note ? `<small aria-label="${virgule(r.note)} sur 5">${virgule(r.note)}${svg('etoile')}</small>` : r.valeur ? `<small>${echapper(r.valeur)}</small>` : ''}</li>`;
  async function dessiner() {
    urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
    if (!annee) { conteneur.innerHTML = `<div class="gr an"><div class="gr-vide">${svg('etoile')}<p>Mon année se remplit toute seule.</p></div></div>`; return; }
    const blocs = bilan(objets, annee), i = annees.indexOf(annee);
    conteneur.innerHTML = `<div class="gr an"><div class="an-tete"><button type="button" class="gr-icone gr-icone-discrete an-avant" data-vers="${annees[i - 1] ?? ''}" aria-label="Année précédente" ${i > 0 ? '' : 'disabled'}>${svg('monter')}</button><h2>${annee}</h2><button type="button" class="gr-icone gr-icone-discrete an-apres" data-vers="${annees[i + 1] ?? ''}" aria-label="Année suivante" ${i < annees.length - 1 ? '' : 'disabled'}>${svg('monter')}</button></div>
      <div class="an-blocs">${blocs.map((b) => `<section class="an-bloc" data-bloc="${b.cle}"><a class="an-lien" href="#/${b.lien}"><h3>${b.titre}</h3></a><strong>${b.grand}</strong><p>${b.sous}</p>
        ${b.rangs.length ? `<ol>${b.rangs.map((r, k) => rang(r, k, b)).join('')}</ol>` : ''}${b.humeurs ? `<ul class="an-humeurs">${b.humeurs.map((h) => `<li class="so-p${h.n}">${visage(h.n)}<span class="an-piste"><i style="inline-size:${h.part}%;background:var(--vf)!important"></i></span><small>${h.c}</small><span class="sr">${HUMEURS[h.n - 1]}</span></li>`).join('')}</ul>` : ''}
        ${b.photos?.length ? `<div class="an-photos">${b.photos.map((id) => `<span class="an-photo" data-photo="${echapper(id)}">${svg('photo')}</span>`).join('')}</div>` : ''}</section>`).join('')}</div></div>`;
    for (const e of conteneur.querySelectorAll('[data-photo]')) { const p = await lirePhoto(e.dataset.photo).catch(() => null); if (!e.isConnected) return; if (p) { const u = URL.createObjectURL(p); urls.push(u); e.innerHTML = `<img src="${u}" alt="">`; } }
  }
  conteneur.addEventListener('click', (e) => { const b = e.target.closest('[data-vers]'); if (!b?.dataset.vers || !b.closest('.an')) return; annee = b.dataset.vers; history.replaceState(history.state, '', '#/annee/bilan/' + annee); dessiner(); });
  await dessiner(); suivreSynchro(conteneur, async () => { objets = await tousLesObjets(); annees = anneesDe(objets); if (!annees.includes(annee)) annee = annees.at(-1); await dessiner(); });
}
