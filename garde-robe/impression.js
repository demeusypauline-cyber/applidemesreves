// Imprimer (ou enregistrer en PDF depuis la fenêtre d'impression du téléphone) un document préparé par l'appli. Rien n'est envoyé.
export function imprimer(titre, html) {
  document.getElementById('gr-impression')?.remove();
  const z = document.createElement('div'); z.id = 'gr-impression'; z.innerHTML = html; document.body.append(z);
  const avant = document.title; document.title = titre; document.documentElement.classList.add('imprime');
  const fin = () => { document.title = avant; document.documentElement.classList.remove('imprime'); z.remove(); };
  window.addEventListener('afterprint', fin, { once: true });
  setTimeout(() => window.print(), 50);
}
export function telecharger(nom, texte, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texte], { type })); a.download = nom; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
