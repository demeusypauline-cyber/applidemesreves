// Contenance d'un produit et prix aux 100 ml (ou 100 g) : le même calcul pour les parfums, le skin care et le maquillage.
const euros = (n) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
export function prixAux100({ prix, contenance, unite = 'ml' } = {}) { return prix > 0 && contenance > 0 ? `${euros(prix / contenance * 100)} / 100 ${unite === 'g' ? 'g' : 'mL'}` : ''; }
export const champContenance = (o) => `<div class="bt-contenance"><label class="gr-champ">Contenance<input name="contenance" type="number" inputmode="decimal" min="0" step="any" value="${o.contenance ?? ''}"></label>
  <div class="gr-puces" role="radiogroup" aria-label="Unité">${[['ml', 'mL'], ['g', 'g']].map(([v, t]) => `<label class="gr-puce"><input type="radio" name="unite" value="${v}" ${(o.unite ?? 'ml') === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div><output class="bt-prix100" aria-live="polite"></output></div>`;
export function brancherContenance(form) {
  const dire = () => { form.querySelector('.bt-prix100').textContent = prixAux100({ prix: Number(form.prix.value), contenance: Number(form.contenance.value), unite: form.unite.value }); };
  form.addEventListener('input', dire); form.addEventListener('change', dire); dire();
}
// « 50 ml », « 1.7 fl. oz / 50 ml », « 3 x 40 g » n'est pas lu (trop incertain)
export function contenanceDuTexte(texte) {
  const l = [...String(texte ?? '').matchAll(/(?<![\d.,x×]\s?)(\d{1,4}(?:[.,]\d+)?)\s?(m[il1|]l?|cl|gr?)(?![\p{L}\d])/giu)].map((m) => ({ n: Number(m[1].replace(',', '.')) * (/cl/i.test(m[2]) ? 10 : 1), u: /^g/i.test(m[2]) ? 'g' : 'ml' })).filter((x) => x.n >= 1 && x.n <= 2000);
  return l.length && l.every((x) => x.n === l[0].n && x.u === l[0].u) ? l[0] : null;   // plusieurs contenances : je ne devine pas
}
