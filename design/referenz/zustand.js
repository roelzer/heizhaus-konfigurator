// Nur Referenz: Zustand aus der Adresse (#leer, #fehler, #dialog, #menue; sonst gefüllt).
const zustand = (location.hash || '#gefuellt').slice(1);
document.body.dataset.zustand = zustand;
for (const el of document.querySelectorAll('[data-nur]')) el.classList.toggle('an', el.dataset.nur.split(' ').includes(zustand));
addEventListener('hashchange', () => location.reload());
