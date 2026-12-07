// Reine Hilfe für die Bildaufnahme (AE-6, DESIGN.md §7): Überdeckt das Modell das Schriftfeld? Das
// Rechteck kommt über bildAufnehmen(vorgabe).schriftfeld aus export/layout.js (R10, W2) – hier gibt es
// bewusst kein eigenes. Die three.js-Seite (Kamera, Rendern) liegt in ansicht.js.

/** @typedef {{ links_px: number, oben_px: number, breite_px: number, hoehe_px: number }} Rechteck */
/** @typedef {{ x: number, y: number }} BildPunkt */

function kreuz(o, a, b) {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

/** Konvexe Hülle (Monotone Chain); das Bild eines Quaders ist genau die Hülle seiner Ecken. */
function konvexeHuelle(punkte) {
  const sortiert = [...punkte].sort((a, b) => a.x - b.x || a.y - b.y);
  if (sortiert.length < 3) return sortiert;
  const unten = [];
  for (const p of sortiert) {
    while (unten.length >= 2 && kreuz(unten[unten.length - 2], unten[unten.length - 1], p) <= 0) unten.pop();
    unten.push(p);
  }
  const oben = [];
  for (const p of [...sortiert].reverse()) {
    while (oben.length >= 2 && kreuz(oben[oben.length - 2], oben[oben.length - 1], p) <= 0) oben.pop();
    oben.push(p);
  }
  return [...unten.slice(0, -1), ...oben.slice(0, -1)];
}

function spanne(punkte, achse) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of punkte) {
    const wert = p.x * achse.x + p.y * achse.y;
    min = Math.min(min, wert);
    max = Math.max(max, wert);
  }
  return { min, max };
}

/**
 * Überdeckt das Bild des Modells das Schriftfeld? Geprüft wird die konvexe Hülle der projizierten
 * Ecken gegen das Rechteck (Trennachsen-Satz) – so zählt auch eine Modellkante, die quer durchs Feld
 * läuft, ohne dass eine Ecke darin liegt. Bloßes Berühren des Randes zählt nicht.
 * @param {BildPunkt[]} ecken_px  projizierte Ecken des Hüllquaders in Bildpixeln
 * @param {Rechteck} rechteck
 * @returns {boolean}
 */
export function schneidetSchriftfeld(ecken_px, rechteck) {
  const huelle = konvexeHuelle(ecken_px);
  const feld = [
    { x: rechteck.links_px, y: rechteck.oben_px },
    { x: rechteck.links_px + rechteck.breite_px, y: rechteck.oben_px },
    { x: rechteck.links_px + rechteck.breite_px, y: rechteck.oben_px + rechteck.hoehe_px },
    { x: rechteck.links_px, y: rechteck.oben_px + rechteck.hoehe_px },
  ];
  const achsen = [{ x: 1, y: 0 }, { x: 0, y: 1 }];
  for (let i = 0; i < huelle.length; i += 1) {
    const a = huelle[i];
    const b = huelle[(i + 1) % huelle.length];
    if (a.x !== b.x || a.y !== b.y) achsen.push({ x: a.y - b.y, y: b.x - a.x });
  }
  return achsen.every((achse) => {
    const m = spanne(huelle, achse);
    const f = spanne(feld, achse);
    return m.max > f.min && f.max > m.min;
  });
}
