// Santé › Corps : poids, taille et pas du jour. Une fiche par jour (id « corps-AAAA-MM-JJ », nature « corps »),
// rangée avec les objets de la garde-robe : synchronisation Drive et sauvegarde communes. Rien n'est envoyé ailleurs.
import { echapper } from '../garde-robe/commun.js';
import { tousLesObjets, enregistrerObjet } from '../garde-robe/donnees.js';

const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const aujourdhui = () => iso(new Date());
const nombre = (v) => { const n = Number(String(v).replace(',', '.')); return v !== '' && Number.isFinite(n) && n > 0 ? n : null; };
const fr = (n, d = 1) => n.toLocaleString('fr-FR', { maximumFractionDigits: d });
const dateCourte = (date) => new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });

export const imc = (kg, cm) => (kg && cm ? kg / ((cm / 100) ** 2) : null);

// courbe simple du poids : noir sur fond transparent, un point par jour pesé
function courbe(points) {
  if (points.length < 2) return '';
  const L = 300, H = 90, m = 8;
  const min = Math.min(...points.map((p) => p.poids)), max = Math.max(...points.map((p) => p.poids)), pas = max - min || 1;
  const xy = points.map((p, i) => [m + (i * (L - 2 * m)) / (points.length - 1), H - m - ((p.poids - min) / pas) * (H - 2 * m)]);
  return `<svg class="co-courbe" viewBox="0 0 ${L} ${H}" role="img" aria-label="Courbe du poids"><polyline fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${xy.map((p) => p.join(',')).join(' ')}"/>${xy.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="currentColor"/>`).join('')}</svg>`;
}

export async function afficherCorps(conteneur, svg) {
  const lire = async () => (await tousLesObjets()).filter((o) => !o.supprime && o.nature === 'corps');
  async function dessiner() {
    const tout = await lire();
    const profil = tout.find((o) => o.id === 'corps-profil') ?? { id: 'corps-profil', nature: 'corps', taille: null };
    const jours = tout.filter((o) => o.id !== 'corps-profil').sort((a, b) => (a.date < b.date ? 1 : -1));
    const auj = jours.find((j) => j.date === aujourdhui()) ?? {};
    const pesees = jours.filter((j) => j.poids).slice(0, 30).reverse();
    const dernier = pesees.at(-1);
    const valeur = imc(dernier?.poids, profil.taille);
    conteneur.innerHTML = `<div class="panneau co">
      <form class="gr-pile" id="co-form">
        <div class="gr-deux">
          <label class="gr-champ">Poids (kg)<input name="poids" inputmode="decimal" autocomplete="off" value="${auj.poids ?? ''}"></label>
          <label class="gr-champ">Pas aujourd’hui<input name="pas" inputmode="numeric" autocomplete="off" value="${auj.pas ?? ''}"></label>
        </div>
        <label class="gr-champ co-taille">Taille (cm)<input name="taille" inputmode="numeric" autocomplete="off" value="${profil.taille ?? ''}"></label>
        <div class="gr-actions"><span></span><button type="submit" class="gr-pilule">Enregistrer</button></div>
      </form>
      ${dernier ? `<div class="co-carte"><b>${fr(dernier.poids)} kg</b>${valeur ? `<span>IMC ${fr(valeur)}</span>` : ''}</div>${courbe(pesees)}` : ''}
      ${jours.length ? `<ul class="co-liste">${jours.slice(0, 30).map((j) => `<li><span>${dateCourte(j.date)}</span><span>${j.poids ? fr(j.poids) + ' kg' : ''}</span><span>${j.pas ? fr(j.pas, 0) + ' pas' : ''}</span></li>`).join('')}</ul>` : ''}
    </div>`;
    conteneur.querySelector('#co-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const f = ev.target, t = Date.now();
      const taille = nombre(f.taille.value);
      if (taille !== (profil.taille ?? null)) await enregistrerObjet({ ...profil, taille, cree: profil.cree ?? t, modifie: t });
      const poids = nombre(f.poids.value), pas = nombre(f.pas.value);
      if (poids || pas) await enregistrerObjet({ id: 'corps-' + aujourdhui(), nature: 'corps', date: aujourdhui(), poids, pas: pas ? Math.round(pas) : null, cree: auj.cree ?? t, modifie: t });
      dessiner();
    });
  }
  await dessiner();
}
