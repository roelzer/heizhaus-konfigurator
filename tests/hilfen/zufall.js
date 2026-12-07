// Zufallszahlen mit festem Startwert (mulberry32), damit Eigenschaftstests bei jedem Lauf dieselben Fälle prüfen.

/**
 * @param {number} start  ganzzahliger Startwert
 * @returns {() => number}  liefert bei jedem Aufruf eine Zahl in [0, 1)
 */
export function erzeugeZufall(start) {
  let zustand = start >>> 0;
  return () => {
    zustand = (zustand + 0x6d2b79f5) >>> 0;
    let t = zustand;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
