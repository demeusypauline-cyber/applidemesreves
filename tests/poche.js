// Pour les tests qui parlent d'autre chose : avant la coche, je choisis le premier portefeuille s'il manque. La règle elle-même est vérifiée dans portefeuille.js.
module.exports = (page) => page.addInitScript(() => {
  addEventListener('click', (e) => { const f = e.target.closest?.('[type=submit]')?.form; if (f) for (const s of f.querySelectorAll('select[data-exige]')) if (!s.value && s.closest('.gr-champ').getClientRects().length) { s.value = [...s.options].find((o) => o.value && (s.name !== 'vers' || o.value !== f.de.value)).value; s.dispatchEvent(new Event('change', { bubbles: true })); } }, true);
  new MutationObserver(() => document.querySelector('#fi-dlg-poche[open] [data-poche]')?.click()).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
});
