// Gesten-Zustand der 3D-Fläche (DESIGN.md §4 A2/A3, §6.2) als reine Zustandsübergänge: Aus jedem
// Zeiger-Ereignis entstehen ein neuer Zustand und eine Liste von Aktionen, die ansicht.js mit
// three.js ausführt. So sind Tipp-Erkennung, Druck-Vorschau und Schweben ohne Browser prüfbar.
import { istTipp } from './treffer.js';

/**
 * @typedef {'schweben'|'druckVorschau'|'vorschauAus'|'schildAus'|'tipp'} Aktion
 *  schweben: Maus-Position prüfen (Vorschau und Schild); druckVorschau: Vorschau unter dem Finger;
 *  vorschauAus: 3D-Vorschau weg; schildAus: Mauszeiger-Schild weg; tipp: Klick auswerten.
 */
/**
 * @typedef {Object} ZeigerEreignis
 * @property {'runter'|'bewegung'|'hoch'|'abbruch'|'raus'} typ
 * @property {number} pointerId
 * @property {string} [pointerType]
 * @property {number} taste  Maustaste (0 = links)
 * @property {number} x_px
 * @property {number} y_px
 * @property {number} zeit_ms
 */
/**
 * @typedef {{ aktiv: readonly number[], geste: null | Readonly<{ pointerId: number, startX_px: number,
 *   startY_px: number, startZeit_ms: number, bewegung_px: number, fingerAnzahl: number }> }} GestenZustand
 */

const BEKANNT = new Set(['mouse', 'pen', 'touch']);

/**
 * Zeigerart aus dem Browser. Leer bedeutet laut Pointer-Events-Spezifikation „Gerät unbekannt“;
 * unbekannte Arten behandeln wir ebenfalls wie die Maus, statt die Bedienung abzubrechen.
 * @param {string | undefined} pointerType
 * @returns {'mouse'|'pen'|'touch'}
 */
export function zeigerArt(pointerType) {
  return BEKANNT.has(pointerType) ? pointerType : 'mouse';
}

/** @returns {GestenZustand} */
export function leererGestenZustand() {
  return Object.freeze({ aktiv: Object.freeze([]), geste: null });
}

function zustand(aktiv, geste) {
  return Object.freeze({ aktiv: Object.freeze(aktiv), geste: geste === null ? null : Object.freeze(geste) });
}

/**
 * Ein Zeiger-Ereignis verarbeiten.
 * @param {GestenZustand} z
 * @param {ZeigerEreignis} e
 * @returns {{ zustand: GestenZustand, aktionen: Aktion[] }}
 */
export function verarbeiteZeiger(z, e) {
  const art = zeigerArt(e.pointerType);
  const ohne = z.aktiv.filter((id) => id !== e.pointerId);
  const eigeneGeste = z.geste !== null && z.geste.pointerId === e.pointerId;

  switch (e.typ) {
    case 'runter': {
      const aktiv = [...ohne, e.pointerId];
      if (z.geste !== null) {
        // Ein weiterer Finger macht die Geste zur Kamerabewegung; zwei Finger setzen nie etwas.
        const geste = { ...z.geste, fingerAnzahl: Math.max(z.geste.fingerAnzahl, aktiv.length) };
        return { zustand: zustand(aktiv, geste), aktionen: ['vorschauAus', 'schildAus'] };
      }
      const schild = art === 'mouse' ? [] : ['schildAus'];
      if (aktiv.length !== 1 || e.taste !== 0) return { zustand: zustand(aktiv, null), aktionen: schild };
      const geste = {
        pointerId: e.pointerId,
        startX_px: e.x_px,
        startY_px: e.y_px,
        startZeit_ms: e.zeit_ms,
        bewegung_px: 0,
        fingerAnzahl: 1,
      };
      // Ohne Hover zeigt der Druck-Zustand vor dem Loslassen, was passieren wird.
      return { zustand: zustand(aktiv, geste), aktionen: art === 'mouse' ? [] : [...schild, 'druckVorschau'] };
    }

    case 'bewegung': {
      if (eigeneGeste) {
        const strecke_px = Math.hypot(e.x_px - z.geste.startX_px, e.y_px - z.geste.startY_px);
        const geste = { ...z.geste, bewegung_px: Math.max(z.geste.bewegung_px, strecke_px) };
        const ruhig = istTipp({ bewegung_px: geste.bewegung_px, dauer_ms: 0, fingerAnzahl: geste.fingerAnzahl });
        return { zustand: zustand(z.aktiv, geste), aktionen: ruhig ? [] : ['vorschauAus'] };
      }
      if (art !== 'mouse') return { zustand: z, aktionen: ['schildAus'] };
      return { zustand: z, aktionen: z.aktiv.length === 0 ? ['schweben'] : [] };
    }

    case 'hoch': {
      if (!eigeneGeste) return { zustand: zustand(ohne, z.geste), aktionen: [] };
      const g = z.geste;
      const tipp = istTipp({ bewegung_px: g.bewegung_px, dauer_ms: e.zeit_ms - g.startZeit_ms, fingerAnzahl: g.fingerAnzahl });
      const aktionen = [];
      if (art !== 'mouse') aktionen.push('vorschauAus');
      if (tipp) aktionen.push('tipp');
      // Nach dem Klick steht unter der Maus evtl. eine andere Aktion an (z. B. jetzt „entfernen“).
      if (art === 'mouse') aktionen.push('schweben');
      return { zustand: zustand(ohne, null), aktionen };
    }

    case 'abbruch':
      return { zustand: zustand(ohne, eigeneGeste ? null : z.geste), aktionen: ['vorschauAus', 'schildAus'] };

    case 'raus':
      return { zustand: z, aktionen: art === 'mouse' && z.aktiv.length === 0 ? ['vorschauAus', 'schildAus'] : [] };

    default:
      throw new Error(`Unbekanntes Zeiger-Ereignis „${String(e.typ)}“.`);
  }
}
