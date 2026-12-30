// Petite fête : des ronds de la palette partent de l'élément quand un objectif ou un jalon est atteint. Rien si les animations sont réduites.
const COULEURS = ['#D81B66', '#FF7FAE', '#FFC2B8', '#5E1B3B', '#FFDFEA'];
export const sansMouvement = () => document.documentElement.dataset.mouvement === 'non' || matchMedia('(prefers-reduced-motion: reduce)').matches;
export function feter(element) {
  navigator.vibrate?.([20, 40, 20]); if (sansMouvement() || !element) return;
  const r = element.getBoundingClientRect(), hote = element.closest('dialog') ?? document.body, z = document.createElement('div'); z.className = 'fete'; z.setAttribute('aria-hidden', 'true');
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  for (let i = 0; i < 18; i++) {
    const p = document.createElement('i'), a = i / 18 * 2 * Math.PI, d = 60 + (i * 37) % 70; p.style.cssText = `left:${x}px;top:${y}px;background:${COULEURS[i % 5]}`; z.append(p);
    p.animate([{ transform: 'translate(-50%, -50%) scale(.4)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d + 30}px)) scale(1)`, opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.2, .7, .3, 1)', fill: 'forwards' });
  }
  hote.append(z); setTimeout(() => z.remove(), 950);
}
