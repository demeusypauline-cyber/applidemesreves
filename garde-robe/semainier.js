// Garde-robe › le semainier des tenues du jour : du lundi au dimanche, les pièces portées en carrés (accessoires, haut, bas, chaussures).
// Un toucher sur un jour ouvre sa fenêtre ; les flèches changent de semaine. Utilisé dans l'onglet Tenues.
import { echapper } from './commun.js';
import { role } from './listes.js';
import { aujourdhui, ouvrirTenueDuJour } from './tenue-du-jour.js';

// Date lisible : Aujourd'hui, Hier, Demain, sinon « jeu. 3 déc. »
function quand(iso) {
  const j = aujourdhui(), d = new Date(iso + 'T12:00'), ecart = Math.round((d - new Date(j + 'T12:00')) / 864e5);
  if (ecart === 0) return 'Aujourd’hui'; if (ecart === -1) return 'Hier'; if (ecart === 1) return 'Demain';
  return d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
}

export function creerSemainier({ svg, photo, ecran }) {
  let decalage = 0, donnees = null;
  const ORDRE_JOUR = ['accessoire', 'haut', 'bas', 'chaussures'];
  const isoLocal = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
  async function journalHtml(journal, parId) {
    donnees = { journal, parId };
    if (!journal.length) return '';   // rien à montrer : pas de barre blanche vide (la tuile « Tenue du jour » suffit)
    const auj = aujourdhui(), lundi = new Date(auj + 'T12:00:00');
    lundi.setDate(lundi.getDate() - ((lundi.getDay() + 6) % 7) + decalage * 7);
    const jours = Array.from({ length: 7 }, (_, i) => { const d = new Date(lundi); d.setDate(d.getDate() + i); return isoLocal(d); });
    const colonne = async (date, i) => {
      const pieces = [...new Set(journal.filter((x) => x.date === date).flatMap((x) => x.pieces ?? []))].map((id) => parId.get(id)).filter(Boolean).sort((a, b) => ORDRE_JOUR.indexOf(role(a.categorie)) - ORDRE_JOUR.indexOf(role(b.categorie)));
      const carres = await Promise.all(pieces.map(async (p) => { const u = await photo(p.id); return `<span class="gr-sem-piece" title="${echapper(p.intitule ?? '')}">${u ? `<img src="${u}" alt="${echapper(p.intitule ?? '')}" loading="lazy">` : svg('garderobe')}</span>`; }));
      const d = new Date(date + 'T12:00:00');
      return `<button type="button" class="gr-sem-jour${date === auj ? ' gr-sem-auj' : ''}" data-date="${date}" aria-label="${echapper(quand(date))}${pieces.length ? ` : ${pieces.length} pièce${pieces.length > 1 ? 's' : ''}` : ' : rien de noté'}">
        <b>${'LMMJVSD'[i]}</b><i>${d.getDate()}</i>${carres.join('') || '<span class="gr-sem-piece gr-sem-vide"></span>'}</button>`;
    };
    const debut = new Date(jours[0] + 'T12:00:00'), fin = new Date(jours[6] + 'T12:00:00');
    const titre = `${debut.getDate()} ${debut.getMonth() === fin.getMonth() ? '' : debut.toLocaleDateString('fr-FR', { month: 'short' }) + ' '}– ${fin.getDate()} ${fin.toLocaleDateString('fr-FR', { month: 'short' })}`;
    return `<section class="gr-stat gr-journal"><div class="gr-marques-tete"><h2>Tenues du jour</h2>
        <button type="button" class="gr-icone gr-icone-discrete" id="gr-noter-jour" aria-label="Tenue du jour">${svg('jour')}</button></div>
      <div class="gr-sem-nav"><button type="button" class="gr-icone gr-icone-discrete" data-semaine="-1" aria-label="Semaine précédente">${svg('monter')}</button><span>${titre}</span><button type="button" class="gr-icone gr-icone-discrete" data-semaine="1" aria-label="Semaine suivante">${svg('monter')}</button></div>
      <div class="gr-semainier">${(await Promise.all(jours.map(colonne))).join('')}</div>
    </section>`;
  }
  ecran.addEventListener('click', async (e) => {
    const sem = e.target.closest('[data-semaine]'); if (!sem || !donnees) return;
    decalage += Number(sem.dataset.semaine);
    const tpl = document.createElement('template'); tpl.innerHTML = await journalHtml(donnees.journal, donnees.parId);
    ecran.querySelector('.gr-journal')?.replaceWith(tpl.content);
  });
  ecran.addEventListener('click', (e) => {
    const b = e.target.closest('.gr-journal [data-date], .gr-journal #gr-noter-jour'); if (!b) return;
    ouvrirTenueDuJour(svg, b.dataset.date ? { date: b.dataset.date } : {});
  });
  return journalHtml;
}
