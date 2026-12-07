// Alle Texte der Oberfläche als reine Funktionen (docs/DESIGN.md §8 wörtlich, ARCHITEKTUR.md AE-12).
// Maße und Kennungen kommen aus logik/ (dort entsteht das schmale Leerzeichen U+202F), nie als Literal.
import {
  kantenAbschnitte, istKante, alleWaendeGesetzt, anzahlWaende, startKonfiguration, geraeteListe, geraeteMaxAnzahl,
} from '../logik/konfiguration.js';
import { pruefhinweise } from '../logik/aufstellung.js';
import { geraeteZeilen } from '../logik/stueckliste.js';
import { formatiereKennung, formatiereZahl, SCHMAL } from '../logik/format.js';
import { typName, modellInfo } from './geraete-auswahl.js';
import { geraeteNamen } from './ausbau-texte.js';
import tokens from '../../design/tokens.json';

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {import('../logik/konfiguration.js').KantenId} KantenId */
/**
 * @typedef {Object} Meldung
 * @property {'M2'|'M3'|'M4a'|'M4b'|'M5'|'M6'|'M7'|'M11'|'M13'|'M14'|'M15'|'M16'|'M17'|'M18'} nr
 * @property {'erfolg'|'warnung'|'fehler'} art
 * @property {string} text
 */

const SEITENNAMEN = Object.freeze({
  vorne: 'Vorne', rechts: 'Rechts', hinten: 'Hinten', links: 'Links',
});

/**
 * Steuerzeichen (Cc), unsichtbare Formatzeichen (Cf, u. a. Schreibrichtungs-Umkehr, weiches
 * Trennzeichen, Tag-Zeichen) sowie Zeilen- und Absatztrenner (Sicherheitsprüfer B1). Die Bereiche
 * U+2060–U+2069 und U+E0000–U+E007F stehen zusätzlich ausdrücklich da, weil sie auch noch nicht
 * vergebene Codepunkte enthalten, die die Kategorie Cf nicht erfasst. U+202F und U+00A0 (Zs) bleiben.
 */
const STEUER_UND_FORMATZEICHEN = /[\p{Cc}\p{Cf}\u2028\u2029\u2060-\u2069\u{E0000}-\u{E007F}]/gu;

function abschnittVon(konfig, kantenId) {
  if (!istKante(konfig, kantenId)) {
    throw new Error(`Unbekannter Kantenabschnitt: ${String(kantenId)}`);
  }
  return kantenAbschnitte(konfig).find((a) => a.id === kantenId);
}

/**
 * Kurzer Name für Menschen, z. B. „Vorne 2“ (Nummer = Index + 1).
 * @param {Konfiguration} konfig
 * @param {KantenId} kantenId
 * @returns {string}
 * @throws {Error} bei unbekannter Kante
 */
export function kantenName(konfig, kantenId) {
  const { seite, index } = abschnittVon(konfig, kantenId);
  return `${SEITENNAMEN[seite]} ${index + 1}`;
}

/**
 * Langer Name für Bildschirmleser, z. B. „Vorne, Abschnitt 2 von 2“.
 * @param {Konfiguration} konfig
 * @param {KantenId} kantenId
 * @returns {string}
 * @throws {Error} bei unbekannter Kante
 */
export function kantenNameLang(konfig, kantenId) {
  const { seite, index } = abschnittVon(konfig, kantenId);
  const proSeite = kantenAbschnitte(konfig).filter((a) => a.seite === seite).length;
  return `${SEITENNAMEN[seite]}, Abschnitt ${index + 1} von ${proSeite}`;
}

/**
 * Schild am Mauszeiger über der 3D-Fläche, z. B. „Vorne 2 – Wand setzen“.
 * @param {Konfiguration} konfig
 * @param {KantenId} kantenId
 * @param {'setzen'|'entfernen'} art
 * @returns {string}
 * @throws {RangeError} bei einer anderen Art
 * @throws {Error} bei unbekannter Kante
 */
export function schildText(konfig, kantenId, art) {
  if (art !== 'setzen' && art !== 'entfernen') {
    throw new RangeError(`Unbekannte Vorschau-Art: ${String(art)}`);
  }
  return `${kantenName(konfig, kantenId)} – Wand ${art}`;
}

/**
 * Text für `aria-label` der 3D-Fläche.
 * @param {Konfiguration} konfig
 * @returns {string}
 */
export function ansichtBeschreibung(konfig) {
  const gesamt = kantenAbschnitte(konfig).length;
  const dach = konfig.dach ? 'mit Dach' : 'ohne Dach';
  return `Heizhaus ${formatiereKennung(konfig.rasterX, konfig.rasterZ)}, ${anzahlWaende(konfig)} von ${gesamt} Wänden, ${dach}`;
}

/**
 * Hinweisleiste „Nächster Schritt“, Dach-Knopf und „Alle Wände setzen“ für eine Konfiguration.
 * @param {Konfiguration} konfig
 * @param {{ ohne3d: boolean }} optionen  ohne3d: 3D-Ansicht nicht verfügbar
 * @returns {{
 *   zustand: 'Z0'|'Z1'|'Z2'|'Z3', art: 'akzent'|'erfolg', text: string,
 *   dachKnopf: { aktiv: boolean, beschriftung: string, variante: 'naechsterSchritt'|'sekundaer'|'gesperrt', hinweis: string|null },
 *   alleWaende: { aktiv: boolean, hinweis: string|null }
 * }}
 */
export function statusAnzeige(konfig, { ohne3d }) {
  const gesamt = kantenAbschnitte(konfig).length;
  const gesetzt = anzahlWaende(konfig);
  const frei = gesamt - gesetzt;
  const alleWaende = frei > 0
    ? { aktiv: true, hinweis: null }
    : { aktiv: false, hinweis: 'Alle Kanten haben eine Wand.' };

  if (konfig.dach) {
    return {
      zustand: 'Z3',
      art: 'erfolg',
      text: ohne3d
        ? 'Fertig. Bild-Export braucht die 3D-Ansicht.'
        : 'Fertig. Speichern Sie die Ansicht als PNG oder PDF.',
      dachKnopf: { aktiv: true, beschriftung: 'Flachdach abnehmen', variante: 'sekundaer', hinweis: null },
      alleWaende,
    };
  }
  if (alleWaendeGesetzt(konfig)) {
    return {
      zustand: 'Z2',
      art: 'erfolg',
      text: 'Umfang geschlossen – Flachdach kann aufgesetzt werden.',
      dachKnopf: { aktiv: true, beschriftung: 'Flachdach aufsetzen', variante: 'naechsterSchritt', hinweis: null },
      alleWaende,
    };
  }
  return {
    zustand: gesetzt === 0 ? 'Z0' : 'Z1',
    art: 'akzent',
    text: `Setzen Sie Wände an die orangen Kanten. ${gesetzt} von ${gesamt} Wänden.`,
    dachKnopf: {
      aktiv: false,
      beschriftung: 'Flachdach aufsetzen',
      variante: 'gesperrt',
      hinweis: frei === 1 ? 'Noch 1 Kante ohne Wand.' : `Noch ${frei} Kanten ohne Wand.`,
    },
    alleWaende,
  };
}

/**
 * Meldung nach einer Größenänderung (AE-4): was ist dabei entfallen?
 * @param {Konfiguration} vorher
 * @param {Konfiguration} nachher
 * @returns {Meldung | null}  null, wenn nichts entfallen ist
 */
export function meldungNachRasterwechsel(vorher, nachher) {
  const entfallen = anzahlWaende(vorher) - anzahlWaende(nachher);
  const dachWeg = vorher.dach && !nachher.dach;
  if (entfallen > 0 && dachWeg) {
    const anzahlText = entfallen === 1 ? '1 Wand' : `${entfallen} Wände`;
    return { nr: 'M4b', art: 'warnung', text: `Plattengröße geändert. ${anzahlText} und das Flachdach wurden entfernt.` };
  }
  if (entfallen > 0) {
    const text = entfallen === 1
      ? 'Plattengröße geändert. 1 Wand wurde entfernt, weil es ihren Abschnitt nicht mehr gibt.'
      : `Plattengröße geändert. ${entfallen} Wände wurden entfernt, weil es ihre Abschnitte nicht mehr gibt.`;
    return { nr: 'M4a', art: 'warnung', text };
  }
  if (dachWeg) {
    return { nr: 'M3', art: 'warnung', text: 'Plattengröße geändert. Das Flachdach wurde entfernt.' };
  }
  return null;
}

/**
 * Meldung nach dem Setzen oder Entfernen einer Wand: verschwindet dabei das Dach (M2)?
 * @param {Konfiguration} vorher
 * @param {Konfiguration} nachher
 * @param {KantenId} kantenId  die geschaltete Kante
 * @returns {Meldung | null}
 */
export function meldungNachWandwechsel(vorher, nachher, kantenId) {
  if (vorher.dach && !nachher.dach) {
    return {
      nr: 'M2',
      art: 'warnung',
      text: `Flachdach entfernt – an ${kantenName(vorher, kantenId)} fehlt jetzt eine Wand.`,
    };
  }
  return null;
}

/**
 * Meldung nach einem Exportversuch.
 * @param {{ ok: boolean, art: 'png'|'pdf', dateiname?: string, code?: string }} ergebnis
 * @returns {Meldung}  ok → M5; `BILD_LEER` → M7; sonst, auch ohne `code` → M6 der Art
 * @throws {TypeError} bei `ok` ohne Dateiname
 */
export function meldungNachExport({ ok, art, dateiname, code }) {
  const format = art === 'pdf' ? 'PDF' : 'PNG';
  if (ok) {
    if (typeof dateiname !== 'string' || dateiname === '') {
      throw new TypeError('Für die Erfolgsmeldung fehlt der Dateiname.');
    }
    return { nr: 'M5', art: 'erfolg', text: `${format} gespeichert: ${dateiname} (Ordner ‚Downloads‘).` };
  }
  if (code === 'BILD_LEER') {
    return { nr: 'M7', art: 'fehler', text: 'Das Bild war leer und wurde nicht gespeichert. Bitte noch einmal versuchen.' };
  }
  return {
    nr: 'M6',
    art: 'fehler',
    text: `Das ${format} konnte nicht erstellt werden. Ihre Konfiguration ist unverändert. Bitte noch einmal versuchen.`,
  };
}

/**
 * Fehlermeldung für einen Fehler aus der Konfigurationslogik (M13).
 * @param {Error} fehler
 * @returns {Meldung}
 */
export function meldungNachLogikFehler(fehler) {
  const roh = fehler instanceof Error ? fehler.message.trim() : String(fehler).trim();
  const fehlertext = roh === '' ? 'Unbekannter Fehler' : roh;
  const mitPunkt = fehlertext.endsWith('.') ? fehlertext : `${fehlertext}.`;
  return {
    nr: 'M13',
    art: 'fehler',
    text: `Das hat nicht geklappt: ${mitPunkt} Ihre bisherige Konfiguration ist unverändert.`,
  };
}

/**
 * Hinweis, wenn ein Klick oder Tipp keine einzelne Kante eindeutig trifft (M11).
 * Die Anzeigedauer (4 s) gehört zur Oberfläche, der Meldungstyp trägt sie nicht.
 * @returns {Meldung}
 */
export function meldungMehrdeutig() {
  return {
    nr: 'M11',
    art: 'warnung',
    text: 'Nicht eindeutig getroffen. Bitte näher heranzoomen oder den Abschnitt im Grundriss wählen.',
  };
}

/**
 * Meldung zum Lesen der Adresszeile (A11): ein unbrauchbarer Stand (M14) oder ausgemusterte HSK-RA-Kessel
 * aus einem alten Link, die beim Lesen weggefallen sind (M23, AE-41).
 * @param {'leer'|'ok'|'ungueltig'} status
 * @param {ReadonlyArray<string>} [entfallen=[]]  Modelle aus `liesKonfiguration(...).entfallen`
 * @returns {Meldung | null}
 */
export function meldungNachAdresse(status, entfallen = []) {
  if (status === 'ok' && entfallen.length > 0) {
    const anzahl = entfallen.length === 1 ? '' : `${entfallen.length} `;
    return { nr: 'M23', art: 'warnung', text: `HSK-RA-Kessel gibt es nicht mehr – ${anzahl}entfernt.` };
  }
  if (status !== 'ungueltig') return null;
  const start = startKonfiguration();
  return {
    nr: 'M14',
    art: 'warnung',
    text: `Der gemerkte Stand in der Adresszeile war unvollständig oder ungültig. Der Konfigurator startet neu mit ${formatiereKennung(start.rasterX, start.rasterZ)} ohne Wände.`,
  };
}

/**
 * Macht den Projektnamen anzeigefähig. Feste Reihenfolge: (1) Steuer- und unsichtbare
 * Formatzeichen durch Leerzeichen ersetzen, (2) trimmen, (3) auf `projektMaxZeichen`
 * Codepunkte kürzen, (4) erneut trimmen. Trimmen vor dem Kürzen verhindert, dass Randleerzeichen
 * Zeichen kosten; das zweite Trimmen entfernt ein Leerzeichen, auf dem der Schnitt landet.
 * @param {string} eingabe
 * @returns {string}
 */
export function normiereProjektname(eingabe) {
  const ersetzt = eingabe.replace(STEUER_UND_FORMATZEICHEN, ' ').trim();
  const gekuerzt = Array.from(ersetzt).slice(0, tokens.masse.projektMaxZeichen).join('');
  return gekuerzt.trim();
}

// ---------------------------------------------------------------- Auftrag 2: Heiztechnik (DESIGN.md §16)

/** @typedef {import('../logik/konfiguration.js').Geraet} Geraet */

/** Meter mit zwei Nachkommastellen und schmalem Leerzeichen, z. B. „1,60 m“. */
const meter = (wert_m) => `${formatiereZahl(wert_m, 2)}${SCHMAL}m`;

const hoechstzahlText = () => `Höchstens ${geraeteMaxAnzahl()} Geräte je Haus.`;

/**
 * Zustand des Knopfes „Ins Haus setzen“ (H11): bei der Höchstzahl gesperrt, mit Hinweis darunter.
 * @param {Konfiguration} konfig
 * @returns {{ aktiv: boolean, hinweis: string | null }}
 */
export function einsetzenKnopf(konfig) {
  if (geraeteListe(konfig).length >= geraeteMaxAnzahl()) return { aktiv: false, hinweis: hoechstzahlText() };
  return { aktiv: true, hinweis: null };
}

/**
 * Meldung nach dem Verschieben, Drehen oder Einsetzen eines Geräts (M15, M16).
 * @param {Konfiguration} konfig  der Stand, auf den sich die Aktion bezog (`mit` zeigt in diese Geräteliste)
 * @param {{ ok: boolean, grund?: string, mit?: number | null }} ergebnis  Ergebnis der Logik-Funktion
 * @param {'verschieben'|'drehen'|'einsetzen'} art
 * @param {string} typ  Typname des betroffenen Geräts, z. B. „RHK-AK 150 P“ (das Ergebnis kennt es nicht)
 * @returns {Meldung | null}  null, wenn die Aktion gelungen ist
 * @throws {TypeError} ohne Typname
 * @throws {Error} bei unbekanntem Grund
 */
export function meldungNachGeraeteAktion(konfig, ergebnis, art, typ) {
  if (ergebnis.ok) return null;
  if (typeof typ !== 'string' || typ === '') throw new TypeError('Für die Meldung fehlt der Typname des Geräts.');
  const anfang = art === 'drehen' ? 'Drehen geht nicht:' : 'Geht nicht:';
  switch (ergebnis.grund) {
    case 'wand': {
      // Innenwände nennt die Logik mit Index (`mit`), die Außenwand mit null (DESIGN §22.5).
      const wand = ergebnis.mit === null || ergebnis.mit === undefined ? 'die Wand' : `die Innenwand ${ergebnis.mit + 1}`;
      return { nr: 'M15', art: 'warnung', text: `${anfang} ${typ} würde in ${wand} ragen.` };
    }
    case 'aussen':
      return { nr: 'M15', art: 'warnung', text: `${anfang} ${typ} würde aus dem Haus ragen.` };
    case 'geraet': {
      const anderes = geraeteZeilen(konfig)[ergebnis.mit];
      if (anderes === undefined) throw new Error(`Das überlappte Gerät ${String(ergebnis.mit)} gibt es nicht.`);
      return { nr: 'M15', art: 'warnung', text: `${anfang} ${typ} würde ${typName(anderes)} überlappen.` };
    }
    case 'kein-platz':
      return {
        nr: 'M16',
        art: 'warnung',
        text: `Für ${typ} ist im Haus kein freier Platz. Vergrößern Sie die Bodenplatte oder verschieben Sie andere Geräte.`,
      };
    case 'zu-viele':
      return { nr: 'M16', art: 'warnung', text: hoechstzahlText() };
    default:
      throw new Error(`Unbekannter Grund für eine abgewiesene Geräte-Aktion: ${String(ergebnis.grund)}`);
  }
}

/**
 * @param {string} typ  Typname des entfernten Geräts
 * @returns {Meldung}  M17 (mit Knopf „Rückgängig“, den die Oberfläche anfügt)
 */
export function meldungGeraetEntfernt(typ) {
  return { nr: 'M17', art: 'erfolg', text: `${typ} entfernt.` };
}

function gleichesGeraet(a, b) {
  return a.modell === b.modell && a.x_dm === b.x_dm && a.z_dm === b.z_dm && a.drehung === b.drehung && a.gespiegelt === b.gespiegelt;
}

/**
 * Meldung nach einer Größenänderung, wenn Geräte nicht mehr ins Haus passen (M18).
 * `nachher` enthält nur Geräte aus `vorher`, in derselben Reihenfolge (so entfällt `aendereRaster`).
 * @param {Konfiguration} vorher
 * @param {Konfiguration} nachher
 * @returns {Meldung | null}  null, wenn kein Gerät entfallen ist
 * @throws {Error} wenn `nachher` kein Rest von `vorher` ist
 */
export function meldungGeraeteEntfallen(vorher, nachher) {
  const alt = geraeteListe(vorher);
  const neu = geraeteListe(nachher);
  const entfallen = alt.length - neu.length;
  if (entfallen <= 0) return null;
  if (entfallen > 1) {
    return { nr: 'M18', art: 'warnung', text: `Plattengröße geändert. ${entfallen} Geräte wurden entfernt, weil sie nicht mehr ins Haus passen.` };
  }
  let naechstes = 0;
  const indizes = [];
  alt.forEach((geraet, index) => {
    if (naechstes < neu.length && gleichesGeraet(geraet, neu[naechstes])) naechstes += 1;
    else indizes.push(index);
  });
  if (indizes.length !== 1) throw new Error('Die Geräte nach der Größenänderung sind kein Rest der Geräte davor.');
  const typ = typName(geraeteZeilen(vorher)[indizes[0]]);
  return { nr: 'M18', art: 'warnung', text: `Plattengröße geändert. ${typ} wurde entfernt, weil es nicht mehr ins Haus passt.` };
}

const WARTUNGSSEITE = Object.freeze({
  einschub: 'an der Einschubseite', geblaese: 'an der Gebläseseite', aschetuer: 'vor der Aschetür',
});

/**
 * Prüfhinweise P1 bis P6 als Sätze, je Gerät in der Reihenfolge der Geräteliste (DESIGN.md §16.3).
 * P1, P2 und P6 sind Warnungen, P3 bis P5 Hinweise. Der Zusatzsatz „Oder spiegeln Sie den Kessel.“
 * gehört zu P6 (Entscheidung D1).
 * @param {Konfiguration} konfig
 * @returns {Array<{
 *   nr: 'P1'|'P2'|'P3'|'P4'|'P5'|'P6', index: number, art: 'warnung'|'hinweis', text: string,
 *   aktion: null | { art: 'zwei-lagen'|'multizyklon'|'aschebehaelter', text: string }
 * }>}
 */
export function pruefhinweisTexte(konfig) {
  const geraete = geraeteListe(konfig);
  const namen = geraeteNamen(konfig);
  const ursache = (durch) => (durch === 'wand' ? 'Wand' : namen[durch]);
  return pruefhinweise(konfig).map((h) => {
    const typ = namen[h.index];
    const eintrag = { nr: h.nr, index: h.index, art: 'warnung', aktion: null };
    switch (h.nr) {
      case 'P1':
        return { ...eintrag, text: `${typ}: Wartungsfläche ${WARTUNGSSEITE[h.art]} ist verstellt (durch ${ursache(h.durch)}).` };
      case 'P2':
        return {
          ...eintrag,
          text: `${typ} braucht mind. ${meter(h.noetig_m)} Raumhöhe, das Haus hat innen ${meter(h.lichteHoehe_m)}.`,
          aktion: h.mitZweiLagenOk ? { art: 'zwei-lagen', text: 'Auf 2 Wandlagen umstellen' } : null,
        };
      case 'P3': {
        const zyklon = typName(modellInfo(modellInfo(geraete[h.index].modell).multizyklon).zeile);
        return { ...eintrag, art: 'hinweis', text: `Für ${typ} ist ein Multizyklon ${zyklon} vorgesehen.`, aktion: { art: 'multizyklon', text: `${zyklon} hinzufügen` } };
      }
      case 'P4': {
        const behaelter = modellInfo(modellInfo(geraete[h.index].modell).aschebehaelter);
        return {
          ...eintrag,
          art: 'hinweis',
          text: `Für ${typ} fehlt ein Aschebehälter (${behaelter.zeile.kennwert}).`,
          aktion: { art: 'aschebehaelter', text: `${behaelter.titel} hinzufügen` },
        };
      }
      case 'P5':
        return { ...eintrag, art: 'hinweis', text: `${namen[h.multizyklon]} steht nicht in Verlängerung der Kesselachse von ${typ} (Gebläseseite).` };
      case 'P6': {
        const bis = h.durch === 'wand' ? 'zur Wand' : namen[h.durch];
        const schluss = h.durch === 'wand' ? 'Schieben Sie den Kessel von der Wand weg.' : 'Schieben Sie eines der beiden Geräte weg.';
        return {
          ...eintrag,
          text: `${typ}: An der Ascheseite sind nur ${meter(h.frei_m)} frei, nötig sind mind. ${meter(h.noetig_m)} bis ${bis}. ${schluss} Oder spiegeln Sie den Kessel.`,
        };
      }
      default:
        throw new Error(`Unbekannter Prüfhinweis: ${String(h.nr)}`);
    }
  });
}
