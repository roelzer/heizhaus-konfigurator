// Treffer-Entscheidung ohne three.js (AE-11, DESIGN.md §6.2): three.js liefert nur Strahltreffer
// und Bildschirmabstände, entschieden wird hier – so ist die Regel ohne WebGL prüfbar.
import tokens from '../../design/tokens.json';

const {
  tippBewegungMax_px,
  tippDauerMax_ms,
  trefferToleranzFinger_px,
  trefferToleranzMaus_px,
  trefferMehrdeutig_px,
} = tokens.masse;

/** Körper verdecken alles dahinter; Band und Geist sind unsichtbare Trefferflächen. */
const KOERPER = new Set(['wand', 'platte', 'dach']);

const TOLERANZ_px = Object.freeze({
  touch: trefferToleranzFinger_px,
  mouse: trefferToleranzMaus_px,
  pen: trefferToleranzMaus_px,
});

/** @typedef {import('../logik/konfiguration.js').KantenId} KantenId */

/**
 * Zählt eine Berührung als Tipp (statt als Kamerabewegung)?
 * @param {{ bewegung_px: number, dauer_ms: number, fingerAnzahl: number }} zeiger
 * @returns {boolean}
 */
export function istTipp({ bewegung_px, dauer_ms, fingerAnzahl }) {
  return fingerAnzahl === 1 && bewegung_px <= tippBewegungMax_px && dauer_ms <= tippDauerMax_ms;
}

/**
 * Wählt aus allen Strahltreffern die gemeinte Kante (AE-11).
 * @param {Array<{ art: 'band'|'geist'|'wand'|'platte'|'dach', kantenId?: KantenId, abstand_m: number }>} treffer
 * @returns {KantenId | 'blockiert' | null}
 */
export function waehleStrahlTreffer(treffer) {
  const sortiert = [...treffer].sort((a, b) => a.abstand_m - b.abstand_m);
  const koerperIndex = sortiert.findIndex((t) => KOERPER.has(t.art));
  const koerper = koerperIndex === -1 ? null : sortiert[koerperIndex];
  const davor = koerperIndex === -1 ? sortiert : sortiert.slice(0, koerperIndex);
  const band = davor.find((t) => t.art === 'band');
  if (band) return band.kantenId;
  const geist = davor.find((t) => t.art === 'geist');
  if (geist) return geist.kantenId;
  if (koerper === null) return null;
  if (koerper.art === 'wand') return koerper.kantenId;
  return 'blockiert';
}

/** Unsichtbare Trefferflächen der Kanten: Sie liegen vor oder um Geräte, verdecken sie aber nicht. */
const UNSICHTBAR = new Set(['band', 'geist']);

/**
 * Welches Gerät liegt unter dem Strahl? Das nächste sichtbare Ding entscheidet: Ist es ein Gerät, gilt es;
 * eine Wand, die Platte oder das Dach davor verdeckt es.
 * @param {Array<{ art: string, geraetIndex?: number, abstand_m: number }>} treffer
 * @returns {number | null}  Index des Geräts, sonst null
 */
export function waehleGeraetTreffer(treffer) {
  const naechster = [...treffer]
    .filter((t) => !UNSICHTBAR.has(t.art))
    .sort((a, b) => a.abstand_m - b.abstand_m)[0];
  return naechster !== undefined && naechster.art === 'geraet' ? naechster.geraetIndex : null;
}

/**
 * Endgültige Entscheidung: direkter Strahltreffer, sonst nächste Abschnitts-Mittellinie auf dem
 * Bildschirm innerhalb der Toleranz; zwei fast gleich nahe Abschnitte → mehrdeutig (M11).
 * @param {{ direkt: KantenId | 'blockiert' | null, abstaende: Array<{ kantenId: KantenId, abstand_px: number }>, zeiger: 'touch'|'mouse'|'pen' }} eingabe
 * @returns {{ art: 'kante', kantenId: KantenId } | { art: 'mehrdeutig' } | { art: 'nichts' }}
 * @throws {Error} bei unbekannter Zeigerart
 */
export function entscheideTreffer({ direkt, abstaende, zeiger }) {
  const toleranz_px = TOLERANZ_px[zeiger];
  if (toleranz_px === undefined) {
    throw new Error(`Unbekannte Zeigerart „${String(zeiger)}“.`);
  }
  if (direkt === 'blockiert') return { art: 'nichts' };
  if (direkt !== null) return { art: 'kante', kantenId: direkt };
  const nahe = abstaende
    .filter((a) => a.abstand_px <= toleranz_px)
    .sort((a, b) => a.abstand_px - b.abstand_px);
  if (nahe.length === 0) return { art: 'nichts' };
  if (nahe.length > 1 && nahe[1].abstand_px - nahe[0].abstand_px <= trefferMehrdeutig_px) {
    return { art: 'mehrdeutig' };
  }
  return { art: 'kante', kantenId: nahe[0].kantenId };
}

/**
 * Aktion, die ein Klick auf die Kante auslösen würde (Mauszeiger-Schild).
 * @param {boolean} istWandGesetzt
 * @returns {'entfernen' | 'setzen'}
 */
export function vorschauArt(istWandGesetzt) {
  return istWandGesetzt ? 'entfernen' : 'setzen';
}

/**
 * Kante für die Vorschau: nur ein eindeutiger Treffer; mehrdeutig oder nichts zeigt keine Vorschau.
 * @param {{ art: 'kante', kantenId: KantenId } | { art: 'mehrdeutig' } | { art: 'nichts' }} ergebnis
 * @returns {KantenId | null}
 */
export function vorschauKante(ergebnis) {
  return ergebnis.art === 'kante' ? ergebnis.kantenId : null;
}
