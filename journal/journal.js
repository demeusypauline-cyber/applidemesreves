// Sphère Journal (mon bullet journal) : Journal, Mémos, Listes.
// Journal : une page par jour (id « page-AAAA-MM-JJ »), celle du jour s'écrit directement, enregistrée au fil de la frappe ;
//   en dessous, les pages déjà écrites, à rouvrir.
// Mémos : des notes rapides (titre facultatif, texte), épinglées en haut.
// Listes : des listes à cocher ; la Bucket list existe au départ. La wishlist n'est pas ici : elle est dans la Garde-robe.
// Rangés avec les objets de la garde-robe (natures « page-journal », « memo », « liste-perso ») : synchronisation Drive et sauvegarde communes.
// Ce que j'écris reste sur l'appareil et dans mon Drive : rien dans le dépôt GitHub.
import { echapper, preparerFenetre, supprimerAnnulable, annulable, suivreSynchro } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet, ecrireObjet, supprimerObjet, nouvelId } from '../garde-robe/donnees.js';
import { visage, HUMEURS } from '../sante/sommeil.js';
import { questionDuJour, lireQuestions, ouvrirQuestions, modele, ouvrirExport } from './aides.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const aujourdhui = () => iso(new Date());
const dateTitre = (d) => { const t = dateLongue(d), rem = innerWidth / parseFloat(getComputedStyle(document.documentElement).fontSize); return rem < 27 && t.length > (rem < 24 ? 14 : 18) ? t.replace(/^(\S{3})\S+/, '$1.') : t; };   // une seule ligne sur téléphone : « mer. 30 septembre »
const dateLongue = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', ...(d.slice(0, 4) === aujourdhui().slice(0, 4) ? {} : { year: 'numeric' }) });
const dateCourte = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const visibles = async (nature) => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === nature);
const debut = (t, n = 140) => { const x = String(t ?? '').replace(/\s+/g, ' ').trim(); return x.length > n ? x.slice(0, n) + '…' : x; };
const paragraphes = (t) => echapper(t ?? '').split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');

// ---------------- Journal ----------------
// Pages écrites le même jour (mois et jour) les années précédentes, de la plus récente à la plus ancienne
export function souvenirs(pages, auj) {
  return pages.filter((p) => p.date < auj && p.date.slice(5) === auj.slice(5) && (p.texte?.trim() || (p.lumieres ?? []).some((x) => x?.trim()))).sort((a, b) => b.date.localeCompare(a.date));
}
export async function afficherJournal(conteneur, svg) {
  const auj = aujourdhui();
  let pages = await visibles('page-journal'), questions = await lireQuestions();
  const humeurs = new Map((await visibles('sante-jour')).filter((x) => x.humeur).map((x) => [x.date, x.humeur]));   // lecture seule : elle se note dans Santé
  const humeur = (d) => (humeurs.has(d) ? `<span class="jo-humeur" role="img" aria-label="Humeur : ${HUMEURS[humeurs.get(d) - 1]}" title="${HUMEURS[humeurs.get(d) - 1]}">${visage(humeurs.get(d))}</span>` : '');
  const id = 'page-' + auj;
  let page = pages.find((p) => p.id === id) ?? { id, nature: 'page-journal', date: auj, texte: '', cree: Date.now() };
  conteneur.innerHTML = `<div class="gr jo"><section class="gr-tuiles" id="jo-resume"></section>
    <section class="jo-page"><div class="jo-page-tete"><h2>${dateTitre(auj)}</h2>${humeur(auj)}<button type="button" class="gr-icone gr-icone-discrete" data-modele="gratitude" aria-label="Modèle gratitude" title="Gratitude">${svg('coeur')}</button><button type="button" class="gr-icone gr-icone-discrete" data-modele="semaine" aria-label="Modèle bilan de semaine" title="Bilan de semaine">${svg('planning')}</button><button type="button" class="gr-icone gr-icone-discrete" id="jo-autre-jour" aria-label="Écrire un autre jour" title="Écrire un autre jour">${svg('jour')}</button></div>
      <div class="jo-question"><button type="button" id="jo-question"></button><button type="button" class="gr-icone gr-icone-discrete" id="jo-questions" aria-label="Changer mes questions" title="Changer mes questions">${svg('crayon')}</button></div>
      <label class="gr-champ"><span class="sr">Ma page du jour</span><textarea id="jo-aujourdhui" rows="8" placeholder="Ce que j’ai vécu, pensé, ressenti aujourd’hui">${echapper(page.texte)}</textarea></label>
      <fieldset class="jo-lumieres"><legend>${svg('etoile')}<span class="sr">Trois lumières du jour</span></legend>${[0, 1, 2].map((i) => `<input class="jo-lumiere" data-i="${i}" autocomplete="off" maxlength="140" aria-label="Lumière ${i + 1}" value="${echapper(page.lumieres?.[i] ?? '')}">`).join('')}</fieldset>
      <p class="jo-etat" id="jo-etat" aria-live="polite"></p></section>
    <div id="jo-souvenirs"></div>
    <div id="jo-pages"></div></div>`;
  const ecran = conteneur.querySelector('.jo');

  function dessiner() {
    const mois = auj.slice(0, 7);
    const ecrites = pages.filter((p) => p.texte?.trim() || (p.lumieres ?? []).some((x) => x?.trim()));
    const ceMois = ecrites.filter((p) => p.date.startsWith(mois)).length;
    // jours d'affilée jusqu'à aujourd'hui (ou hier si la page du jour n'est pas encore écrite)
    const dates = new Set(ecrites.map((p) => p.date));
    let serie = 0; const d = new Date(auj + 'T12:00:00'); if (!dates.has(auj)) d.setDate(d.getDate() - 1);
    while (dates.has(iso(d))) { serie++; d.setDate(d.getDate() - 1); }
    ecran.querySelector('#jo-resume').innerHTML = `
      <div class="gr-tuile gr-tuile-teinte" style="--t:var(--rose-doux)"><span class="gr-tuile-icone">${svg('crayon')}</span><h2>Ce mois</h2><b>${ceMois}</b><span>jour${ceMois > 1 ? 's' : ''} écrit${ceMois > 1 ? 's' : ''}</span></div>
      <div class="gr-tuile gr-tuile-teinte" style="--t:var(--jaune-beurre)"><span class="gr-tuile-icone">${svg('etoile')}</span><h2>D’affilée</h2><b>${serie}</b><span>jour${serie > 1 ? 's' : ''}</span></div>`;
    const sv = souvenirs(pages, auj);
    ecran.querySelector('#jo-souvenirs').innerHTML = sv.length ? `<section class="gr-stat jo-souvenirs"><div class="gr-titre-groupe"><h2>${svg('journal')}<span class="sr">À cette date</span></h2></div><ul>${sv.map((p) => `<li><button type="button" class="lo-ouvrir" data-page="${p.id}"><b>${p.date.slice(0, 4)}</b><span>${echapper(debut(p.texte || (p.lumieres ?? []).filter(Boolean).join(' · '), 120))}</span></button></li>`).join('')}</ul></section>` : '';
    const anciennes = ecrites.filter((p) => p.date !== auj).sort((a, b) => b.date.localeCompare(a.date));
    ecran.querySelector('#jo-pages').innerHTML = anciennes.length ? `<h2 class="jo-titre">Mes pages <small>${anciennes.length}</small><button type="button" class="gr-icone gr-icone-discrete" id="jo-exporter" aria-label="Exporter une période" title="Exporter une période">${svg('exporter')}</button></h2>
      <ul class="lo-cartes">${anciennes.map((p) => `<li class="gr-stat lo-carte"><button type="button" class="lo-ouvrir" data-page="${p.id}"><span class="lo-texte"><b>${echapper(dateCourte(p.date))}</b><small>${echapper(debut(p.texte))}</small></span></button>${humeur(p.date)}</li>`).join('')}</ul>` : '';
    ecran.querySelector('#jo-question').textContent = questionDuJour(questions, auj); ecran.querySelector('.jo-question').toggleAttribute('data-vide', !questions.length);
  }

  // enregistrement au fil de la frappe
  let minuteur = null;
  const zone = ecran.querySelector('#jo-aujourdhui'), etat = ecran.querySelector('#jo-etat');
  const garder = async () => {
    clearTimeout(minuteur); minuteur = null;
    const lumieres = [...ecran.querySelectorAll('.jo-lumiere')].map((x) => x.value.trim());
    if ((page.texte ?? '') === zone.value && (page.lumieres ?? ['', '', '']).join('|') === lumieres.join('|')) return;
    // ma page a pu être écrite aussi sur l'autre appareil pendant ce temps : rien ne se perd, mon ajout vient à la suite
    const base = page, la = (await tousLesObjets()).find((o) => o.id === id && !o.supprime) ?? page;
    if ((la.texte ?? '') !== (base.texte ?? '') && zone.value !== (la.texte ?? '')) {
      const debutMien = base.texte ?? '', mien = zone.value.startsWith(debutMien) ? zone.value.slice(debutMien.length).replace(/^\s+/, '') : zone.value, tout = [String(la.texte ?? '').trimEnd(), mien].filter(Boolean).join('\n\n');
      const fin = zone.value.length - zone.selectionEnd, actif = document.activeElement === zone; zone.value = tout; if (actif) zone.setSelectionRange(tout.length - fin, tout.length - fin);
    }
    lumieres.forEach((x, i) => { if (x === (base.lumieres?.[i] ?? '') && la.lumieres?.[i]) lumieres[i] = la.lumieres[i]; });
    page = { ...la, texte: zone.value, lumieres, modifie: Date.now() };
    await enregistrerObjet(page);
    pages = [...pages.filter((p) => p.id !== page.id), page];
    etat.textContent = 'Enregistré'; dessiner();
  };
  const saisie = () => { etat.textContent = ''; clearTimeout(minuteur); minuteur = setTimeout(garder, 600); };
  zone.addEventListener('input', saisie);
  ecran.querySelectorAll('.jo-lumiere').forEach((x) => { x.addEventListener('input', saisie); x.addEventListener('blur', garder); });
  zone.addEventListener('blur', garder);
  document.addEventListener('visibilitychange', function partir() { if (!zone.isConnected) return document.removeEventListener('visibilitychange', partir); if (document.hidden && minuteur) garder(); });   // appli fermée en pleine phrase

  // ajoute à la suite de ce que j'ai déjà écrit, le curseur prêt à continuer
  const ajouter = (texte, place = texte.length) => { const avant = zone.value.trimEnd(); zone.value = (avant ? avant + '\n\n' : '') + texte; const p = (avant ? avant.length + 2 : 0) + place; zone.focus(); zone.setSelectionRange(p, p); saisie(); };
  ecran.addEventListener('click', async (e) => {
    if (e.target.closest('#jo-question')) return ajouter(questionDuJour(questions, auj) + '\n');
    if (e.target.closest('#jo-questions')) return ouvrirQuestions(svg, questions, async () => { questions = await lireQuestions(); dessiner(); });
    if (e.target.closest('#jo-exporter')) { await garder(); return ouvrirExport(svg, pages, auj); }
    const mo = e.target.closest('[data-modele]'); if (mo) { const t = modele(mo.dataset.modele, await tousLesObjets(), auj); return ajouter(t, mo.dataset.modele === 'gratitude' ? t.indexOf('• ') + 2 : t.indexOf('bien :') + 7); }
    const apresPage = async () => { pages = await visibles('page-journal'); dessiner(); };
    if (e.target.closest('#jo-autre-jour')) { await garder(); return ouvrirPage(svg, null, apresPage, pages); }
    const b = e.target.closest('[data-page]'); if (!b) return;
    ouvrirPage(svg, pages.find((p) => p.id === b.dataset.page), async () => { pages = await visibles('page-journal'); dessiner(); });
  });
  dessiner();
  suivreSynchro(conteneur, async () => {   // la page du jour écrite sur l'autre appareil arrive ici, sauf si je suis en train d'écrire
    pages = await visibles('page-journal'); questions = await lireQuestions();
    const la = pages.find((p) => p.id === id);
    if (la && !minuteur) { page = la; if (zone.value !== (la.texte ?? '')) zone.value = la.texte ?? ''; ecran.querySelectorAll('.jo-lumiere').forEach((x, i) => { x.value = la.lumieres?.[i] ?? ''; }); }
    dessiner();
  });
}

// Une page déjà écrite, ou (page = null) celle d'un jour oublié, dont on choisit la date
function ouvrirPage(svg, page, apres, pages = []) {
  const dlg = preparerFenetre('jo-dlg-page'), neuve = !page, hier = new Date(aujourdhui() + 'T12:00:00'); hier.setDate(hier.getDate() - 1);
  const vierge = (date) => pages.find((p) => p.date === date) ?? { id: 'page-' + date, nature: 'page-journal', date, texte: '', cree: Date.now() };
  if (neuve) page = vierge(iso(hier));
  dlg.setAttribute('aria-labelledby', 'jo-titre-page');
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="jo-titre-page">${neuve ? 'Un autre jour' : new Date(page.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    ${neuve ? `<label class="gr-champ">Jour<input name="date" type="date" required max="${aujourdhui()}" value="${page.date}"></label>` : ''}
    <label class="gr-champ"><span class="sr">Ma page</span><textarea name="texte" rows="10">${echapper(page.texte ?? '')}</textarea></label>
    <fieldset class="jo-lumieres"><legend>${svg('etoile')}<span class="sr">Trois lumières du jour</span></legend>${[0, 1, 2].map((i) => `<label class="gr-champ"><span class="sr">Lumière ${i + 1}</span><input name="lumiere" autocomplete="off" maxlength="140" value="${echapper(page.lumieres?.[i] ?? '')}"></label>`).join('')}</fieldset>
    <div class="gr-actions">${neuve ? '<span></span>' : `<button type="button" class="gr-icone gr-icone-discrete" id="jo-supprimer-page" aria-label="Supprimer la page">${svg('corbeille')}</button>`}<span></span>
      <button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const form = dlg.querySelector('form');
  form.addEventListener('submit', async (e) => { e.preventDefault(); const lumieres = [...form.querySelectorAll('[name=lumiere]')].map((x) => x.value.trim()); if (!neuve || form.texte.value.trim() || lumieres.some(Boolean)) await enregistrerObjet({ ...page, texte: form.texte.value, lumieres, modifie: Date.now() }); dlg.close(); if (neuve && page.date === aujourdhui()) return location.reload(); apres(); });
  form.date?.addEventListener('change', () => {   // ce jour a déjà une page : on la continue
    const d = form.date.value; if (!d || d > aujourdhui()) return; const ecrit = form.texte.value.trim() && form.texte.value !== (page.texte ?? '');
    page = vierge(d); if (page.texte && ecrit) form.texte.value = page.texte + '\n\n' + form.texte.value; else if (!ecrit) form.texte.value = page.texte ?? '';
    form.querySelectorAll('[name=lumiere]').forEach((x, i) => { x.value = page.lumieres?.[i] || x.value; });
  });
  dlg.querySelector('#jo-supprimer-page')?.addEventListener('click', async () => { dlg.close(); await supprimerAnnulable(page, 'Page', svg); apres(); });
  dlg.showModal();
}

// ---------------- Mémos ----------------
export async function afficherMemos(conteneur, svg) {
  let memos = await visibles('memo');
  let cherche = '';
  conteneur.innerHTML = `<div class="gr jo"><form class="jo-ajout jo-rapide" id="jo-rapide" hidden><label class="gr-champ"><span class="sr">Mémo rapide</span><input name="texte" autocomplete="off" placeholder="Mémo" enterkeyhint="done"></label><button type="submit" class="gr-rond" aria-label="Ajouter ce mémo">${svg('coche')}</button></form><div id="jo-outils"></div><div id="jo-memos"></div>
    <button type="button" class="gr-plus" id="jo-nouveau-memo" aria-label="Nouveau mémo">${svg('plus')}</button></div>`;
  const ecran = conteneur.querySelector('.jo');
  const auj = aujourdhui();
  const carte = (m) => { const l = String(m.texte ?? '').split('\n').map((t, i) => ({ t, i })), cases = l.filter((x) => CASE.test(x.t)), libre = l.filter((x) => !CASE.test(x.t)).map((x) => x.t).join('\n').trim(), du = m.rappel && m.rappel <= auj;
    return `<li class="gr-stat jo-memo${m.epingle ? ' jo-epingle' : ''}"${m.teinte ? ` data-teinte="${m.teinte}"` : ''}><button type="button" class="jo-ouvrir-memo" data-memo="${m.id}"${m.titre || libre ? '' : ' aria-label="Mémo"'}>
      ${m.epingle ? `<span class="jo-punaise" aria-label="Épinglé">${svg('epingle')}</span>` : ''}
      ${m.titre ? `<b>${echapper(m.titre)}</b>` : ''}${libre ? `<span class="jo-memo-texte">${paragraphes(debut(libre, 280))}</span>` : ''}${m.rappel || !cases.length ? `<small>${m.rappel ? svg('cloche') : ''}${echapper(dateCourte(m.rappel || iso(m.modifie ?? m.cree)))}</small>` : ''}</button>
      ${cases.length ? `<ul class="jo-cases">${cases.map((x) => `<li><button type="button" data-case="${x.i}" data-de="${m.id}" role="checkbox" aria-checked="${x.t.startsWith('☑')}"><i>${svg('coche')}</i><span>${echapper(x.t.replace(CASE, ''))}</span></button></li>`).join('')}</ul>` : ''}
      ${du ? `<button type="button" class="gr-icone gr-icone-discrete jo-vu" data-vu="${m.id}" aria-label="Rappel vu : ${echapper(m.titre || 'mémo')}" title="Rappel vu">${svg('coche')}</button>` : ''}</li>`; };
  function dessiner() {
    ecran.querySelector('#jo-rapide').hidden = !memos.length;
    ecran.querySelector('#jo-outils').innerHTML = memos.length > 5 ? `<label class="gr-recherche re-recherche"><span class="sr">Chercher</span>${svg('recherche')}<input type="search" id="jo-chercher" placeholder="Rechercher" autocomplete="off" value="${echapper(cherche)}"></label>` : '';
    dessinerListe();
  }
  function dessinerListe() {
    const plat = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), mot = plat(cherche.trim());
    const liste = memos.filter((m) => !mot || plat(`${m.titre ?? ''} ${m.texte ?? ''}`).includes(mot))
      .sort((a, b) => (b.epingle ? 1 : 0) - (a.epingle ? 1 : 0) || (b.modifie ?? b.cree) - (a.modifie ?? a.cree));
    ecran.querySelector('#jo-memos').innerHTML = !memos.length
      ? `<div class="gr-vide"><button type="button" class="gr-pilule" data-ajouter>${svg('plus')}<span>Mon premier mémo</span></button></div>`
      : `<ul class="jo-memos">${liste.map(carte).join('')}</ul>`;
  }
  const recharger = async () => { if (!ecran.isConnected) return; memos = await visibles('memo'); dessiner(); };
  ecran.addEventListener('input', (e) => { if (e.target.id === 'jo-chercher') { cherche = e.target.value; dessinerListe(); } });
  ecran.addEventListener('submit', async (e) => {
    if (e.target.id !== 'jo-rapide') return; e.preventDefault(); const texte = e.target.texte.value.trim(); if (!texte) return;
    e.target.reset(); await enregistrerObjet({ id: nouvelId(), nature: 'memo', titre: '', texte, epingle: false, cree: Date.now(), modifie: Date.now() }); await recharger(); ecran.querySelector('#jo-rapide input').focus();
  });
  const changer = async (id, f) => { const m = memos.find((x) => x.id === id); if (m) { await enregistrerObjet({ ...m, ...f(m) }); await recharger(); } };   // la date du mémo ne bouge pas : il reste à sa place
  ecran.addEventListener('click', (e) => {
    const c = e.target.closest('[data-case]'); if (c) return changer(c.dataset.de, (m) => ({ texte: m.texte.split('\n').map((t, i) => (i === Number(c.dataset.case) ? (t.startsWith('☑') ? '☐' : '☑') + t.slice(1) : t)).join('\n'), modifie: (m.modifie ?? m.cree) + 1 }));
    const v = e.target.closest('[data-vu]'); if (v) return changer(v.dataset.vu, (m) => ({ rappel: null, modifie: Date.now() }));
    if (e.target.closest('#jo-nouveau-memo, [data-ajouter]')) return ouvrirMemo(svg, null, recharger);
    const m = e.target.closest('[data-memo]'); if (m) ouvrirMemo(svg, memos.find((x) => x.id === m.dataset.memo), recharger);
  });
  dessiner(); suivreSynchro(conteneur, recharger);
}

const CASE = /^[☐☑]\s?/;
const TEINTES_MEMO = [['', 'Aucune'], ['blush', 'Blush'], ['rose', 'Rose doux'], ['beurre', 'Jaune beurre'], ['framboise', 'Framboise'], ['wine', 'Wine']];
function ouvrirMemo(svg, memo, apres) {
  const dlg = preparerFenetre('jo-dlg-memo');
  const m = memo ?? { id: nouvelId(), nature: 'memo', titre: '', texte: '', epingle: false, cree: Date.now() };
  let epingle = !!m.epingle;
  dlg.setAttribute('aria-labelledby', 'jo-titre-memo');
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="jo-titre-memo">${memo ? 'Mémo' : 'Nouveau mémo'}</h1><span></span>
      <button type="button" class="gr-icone gr-icone-discrete" id="jo-epingler" aria-pressed="${epingle}" aria-label="Épingler en haut">${svg('epingle')}</button>
      <button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Titre<input name="titre" autocomplete="off" value="${echapper(m.titre ?? '')}"></label>
    <label class="gr-champ"><span class="sr">Texte</span><textarea name="texte" rows="8" placeholder="Mon mémo">${echapper(m.texte ?? '')}</textarea></label>
    <div class="jo-memo-options"><button type="button" class="gr-icone gr-icone-discrete" id="jo-cases" aria-label="Cases à cocher" title="Cases à cocher">${svg('afaire')}</button>
      <div class="jo-teintes" role="radiogroup" aria-label="Couleur">${TEINTES_MEMO.map(([k, n]) => `<label title="${n}" data-teinte="${k}"><input type="radio" name="teinte" value="${k}" ${(m.teinte ?? '') === k ? 'checked' : ''}><span class="sr">${n}</span></label>`).join('')}</div></div>
    <label class="gr-champ">Me le rappeler le<input name="rappel" type="date" value="${m.rappel ?? ''}"></label>
    <div class="gr-actions">${memo ? `<button type="button" class="gr-icone gr-icone-discrete" id="jo-supprimer-memo" aria-label="Supprimer">${svg('corbeille')}</button>` : '<span></span>'}<span></span>
      <button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const form = dlg.querySelector('form');
  const bouton = dlg.querySelector('#jo-epingler');
  // cases : la ligne du curseur devient une case (ou redevient du texte) ; Entrée continue la liste
  const zone = form.texte, ligneDe = (p) => { const a = zone.value.lastIndexOf('\n', p - 1) + 1, b = zone.value.indexOf('\n', p); return [a, b < 0 ? zone.value.length : b]; };
  dlg.querySelector('#jo-cases').addEventListener('click', () => { const [a, b] = ligneDe(zone.selectionStart), t = zone.value.slice(a, b); zone.setRangeText(CASE.test(t) ? t.replace(CASE, '') : '☐ ' + t, a, b, 'end'); zone.focus(); });
  zone.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return; const [a, b] = ligneDe(zone.selectionStart), t = zone.value.slice(a, b); if (!CASE.test(t)) return;
    e.preventDefault(); if (!t.replace(CASE, '').trim()) zone.setRangeText('', a, b, 'end'); else zone.setRangeText('\n☐ ', zone.selectionStart, zone.selectionEnd, 'end');
  });
  bouton.addEventListener('click', () => { epingle = !epingle; bouton.setAttribute('aria-pressed', String(epingle)); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const titre = form.titre.value.trim(), texte = form.texte.value.trim();
    if (!titre && !texte) return;
    await enregistrerObjet({ ...m, titre, texte, epingle, teinte: form.teinte.value || null, rappel: form.rappel.value || null, modifie: Date.now() }); dlg.close(); apres();
  });
  dlg.querySelector('#jo-supprimer-memo')?.addEventListener('click', async () => { dlg.close(); await supprimerAnnulable(m, 'Mémo', svg); apres(); });
  dlg.showModal();
  if (!memo) form.texte.focus();
}

// ---------------- Listes ----------------
// La Bucket list existe au départ (créée une seule fois : supprimée, elle ne revient pas).
async function listeDeDepart() {
  const t = Date.now();
  if (!(await tousLesObjets()).some((o) => o.id === 'liste-bucket-list')) await ecrireObjet({ id: 'liste-bucket-list', nature: 'liste-perso', nom: 'Bucket list', elements: [], cree: t, modifie: t });
}

export async function afficherListes(conteneur, svg) {
  await listeDeDepart();
  let listes = await visibles('liste-perso');
  conteneur.innerHTML = `<div class="gr jo"><div id="jo-listes"></div>
    <button type="button" class="gr-plus" id="jo-nouvelle-liste" aria-label="Nouvelle liste">${svg('plus')}</button></div>`;
  const ecran = conteneur.querySelector('.jo');
  function dessiner() {
    const triees = [...listes].sort((a, b) => (a.cree ?? 0) - (b.cree ?? 0));
    ecran.querySelector('#jo-listes').innerHTML = !listes.length
      ? `<div class="gr-vide"><button type="button" class="gr-pilule" data-ajouter>${svg('plus')}<span>Ma première liste</span></button></div>`
      : `<ul class="lo-cartes">${triees.map((l) => { const n = (l.elements ?? []).length, f = (l.elements ?? []).filter((x) => x.fait).length;
        return `<li class="gr-stat lo-carte"><button type="button" class="lo-ouvrir" data-liste="${l.id}"><span class="lo-icone">${svg('afaire')}</span><span class="lo-texte"><b>${echapper(l.nom)}</b><small>${n ? `${f} / ${n} fait${f > 1 ? 's' : ''}` : 'vide'}</small></span></button></li>`; }).join('')}</ul>`;
  }
  const recharger = async () => { if (!ecran.isConnected) return; listes = await visibles('liste-perso'); dessiner(); };
  ecran.addEventListener('click', (e) => {
    if (e.target.closest('#jo-nouvelle-liste, [data-ajouter]')) return nommerListe(svg, null, async (l) => { await recharger(); if (l) ouvrirListe(svg, l, recharger); });
    const b = e.target.closest('[data-liste]'); if (b) ouvrirListe(svg, listes.find((l) => l.id === b.dataset.liste), recharger);
  });
  dessiner(); suivreSynchro(conteneur, recharger);
}

function nommerListe(svg, liste, apres) {
  const dlg = preparerFenetre('jo-dlg-nom');
  dlg.setAttribute('aria-labelledby', 'jo-titre-nom');
  dlg.innerHTML = `<form method="dialog" class="gr-form">
    <div class="gr-entete"><h1 id="jo-titre-nom">${liste ? 'Renommer' : 'Nouvelle liste'}</h1><span></span><button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
    <label class="gr-champ">Nom<input name="nom" required autocomplete="off" placeholder="Ex. Restaurants à tester" value="${echapper(liste?.nom ?? '')}"></label>
    <div class="gr-actions"><span></span><span></span><button type="submit" class="gr-rond" aria-label="Enregistrer">${svg('coche')}</button></div></form>`;
  const form = dlg.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nom = form.nom.value.trim(); if (!nom) return;
    const l = liste ? { ...liste, nom, modifie: Date.now() } : { id: nouvelId(), nature: 'liste-perso', nom, elements: [], cree: Date.now(), modifie: Date.now() };
    await enregistrerObjet(l); dlg.close(); apres(l);
  });
  dlg.showModal(); form.nom.focus();
}

async function ouvrirListe(svg, liste, apres) {
  const dlg = preparerFenetre('jo-dlg-liste');
  let l = liste;
  dlg.setAttribute('aria-labelledby', 'jo-titre-liste');
  // la liste est relue avant chaque geste : ce que l'autre appareil a ajouté entre-temps reste
  const garder = async (f) => { l = (await tousLesObjets()).find((o) => o.id === l.id && !o.supprime) ?? l; l = { ...l, elements: f(l.elements ?? []), modifie: Date.now() }; await enregistrerObjet(l); dessiner(); apres(); };
  function dessiner() {
    const el = l.elements ?? [];
    const ouverts = el.filter((x) => !x.fait), faits = el.filter((x) => x.fait);
    const ligne = (x) => `<li class="jo-element${x.fait ? ' jo-fait' : ''}"><label><input type="checkbox" data-cocher="${x.id}" ${x.fait ? 'checked' : ''}><span>${echapper(x.texte)}</span></label>
      <button type="button" class="gr-icone gr-icone-discrete" data-retirer="${x.id}" aria-label="Retirer : ${echapper(x.texte)}">${svg('fermer')}</button></li>`;
    dlg.innerHTML = `<div class="gr-form">
      <div class="gr-entete"><h1 id="jo-titre-liste">${echapper(l.nom)}</h1><b class="gr-compte">${faits.length} / ${el.length}</b>
        <button type="button" class="gr-icone gr-icone-discrete" data-fermer aria-label="Fermer">${svg('fermer')}</button></div>
      <form id="jo-form-element" class="jo-ajout"><label class="gr-champ"><span class="sr">Ajouter</span><input name="texte" autocomplete="off" placeholder="Ajouter" enterkeyhint="done"></label>
        <button type="submit" class="gr-rond" aria-label="Ajouter">${svg('plus')}</button></form>
      <ul class="jo-elements">${ouverts.map(ligne).join('')}</ul>
      ${faits.length ? `<h2 class="jo-titre">${svg('coche')}Faits <small>${faits.length}</small></h2><ul class="jo-elements">${faits.map(ligne).join('')}</ul>` : ''}
      <div class="gr-actions"><button type="button" class="gr-icone gr-icone-discrete" id="jo-supprimer-liste" aria-label="Supprimer la liste">${svg('corbeille')}</button>
        <button type="button" class="gr-icone gr-icone-discrete" id="jo-renommer" aria-label="Renommer">${svg('crayon')}</button><span></span></div></div>`;
  }
  dlg.onsubmit = async (e) => {
    if (e.target.id !== 'jo-form-element') return;
    e.preventDefault();
    const texte = e.target.texte.value.trim(); if (!texte) return;
    await garder((el) => [...el, { id: nouvelId(), texte, fait: false }]);
    dlg.querySelector('#jo-form-element [name=texte]').focus();
  };
  dlg.onchange = (e) => { const c = e.target.closest('[data-cocher]'); if (c) { const fait = c.checked; garder((el) => el.map((x) => (x.id === c.dataset.cocher ? { ...x, fait } : x))); } };
  dlg.onclick = async (e) => {
    const r = e.target.closest('[data-retirer]'); if (r) { const avant = l.elements, x = avant.find((y) => y.id === r.dataset.retirer); await garder((el) => el.filter((y) => y.id !== x.id)); return annulable(`${x.texte} retiré`, svg, () => garder((el) => [...el.slice(0, avant.indexOf(x)), x, ...el.slice(avant.indexOf(x))])); }
    if (e.target.closest('#jo-renommer')) { dlg.close(); return nommerListe(svg, l, async (n) => { await apres(); ouvrirListe(svg, n, apres); }); }
    if (e.target.closest('#jo-supprimer-liste')) { dlg.close(); await supprimerAnnulable(l, 'Liste', svg); apres(); }
  };
  dessiner();
  dlg.showModal();
}
