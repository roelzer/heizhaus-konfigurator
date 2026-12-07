// Gemeinsame Hilfen der Zusammenspiel-Tests (jsdom). Keine Tests hier.

/**
 * matchMedia-Attrappe: jsdom kennt matchMedia nicht. `passt(query)` entscheidet, welche Medienabfrage
 * zutrifft (Standard: keine – Maus, keine reduzierte Bewegung, schmales Fenster).
 */
export function setzeMatchMedia(passt = () => false) {
  window.matchMedia = (query) => ({
    matches: passt(query),
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent() { return false; },
  });
}
