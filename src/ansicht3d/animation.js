// Zeitverlauf der Animationen (DESIGN.md §4, tokens.bewegung). Rein: kein three.js, keine Uhr –
// ansicht.js misst die Zeit und wendet den Fortschritt an.
import tokens from '../../design/tokens.json';

/** Genauigkeit beim Umkehren der Kurve: 50 Halbierungen liegen weit unter einem Bildpunkt. */
const HALBIERUNGEN = 50;

function liesKurve(text) {
  const treffer = /^cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)$/.exec(text);
  if (treffer === null) {
    throw new Error(`Bewegungskurve „${text}“ in design/tokens.json ist kein cubic-bezier(…).`);
  }
  const [x1, y1, x2, y2] = treffer.slice(1).map(Number);
  if (!(x1 >= 0 && x1 <= 1 && x2 >= 0 && x2 <= 1)) {
    throw new Error(`Bewegungskurve „${text}“: x-Werte müssen zwischen 0 und 1 liegen.`);
  }
  return { x1, y1, x2, y2 };
}

const KURVE = liesKurve(tokens.bewegung.kurve);

function bezier(t, p1, p2) {
  const u = 1 - t;
  return 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t;
}

/** Wie CSS: Zeitanteil x → Kurvenparameter t (x(t) steigt monoton, weil x1, x2 in [0, 1]) → y(t). */
function kurve(x) {
  let unten = 0;
  let oben = 1;
  for (let i = 0; i < HALBIERUNGEN; i += 1) {
    const mitte = (unten + oben) / 2;
    if (bezier(mitte, KURVE.x1, KURVE.x2) < x) unten = mitte;
    else oben = mitte;
  }
  return bezier((unten + oben) / 2, KURVE.y1, KURVE.y2);
}

/**
 * Fortschritt einer Animation.
 * @param {number} vergangen_ms  Zeit seit dem Start
 * @param {number} dauer_ms
 * @param {boolean} reduziert  prefers-reduced-motion: sofort am Ende
 * @returns {number}  0 … 1
 */
export function fortschritt(vergangen_ms, dauer_ms, reduziert) {
  if (reduziert || dauer_ms <= 0 || vergangen_ms >= dauer_ms) return 1;
  if (vergangen_ms <= 0) return 0;
  return kurve(vergangen_ms / dauer_ms);
}
