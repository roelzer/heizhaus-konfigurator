// Gemeinsame Bausteine der Export-Tests: feste Beispielzeilen (kein Import aus logik/),
// ein Zeichenflächen-Ersatz und das Zurücklesen des Titels aus einem fertigen PDF.

// 1×1-Pixel-PNG, von Hand als Base64 festgehalten.
export const PNG_1X1 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

export const KOPF = {
  projekt: 'Heizhaus Nahwärme Nord',
  datum: '02.12.2026',
  kennung: '2\u202F×\u202F1',
  fusszeile: 'Skizze, unverbindlich · Außenmaße nach ISO 668 (20′) · Wand 6,058\u202F×\u202F2,591\u202Fm',
};

export const KOPF_STANDARD = { ...KOPF, projekt: 'Heizhaus – Konfiguration' };

function zeile(schluessel, bezeichnung, zahl, einheit) {
  return { schluessel, bezeichnung, zahl, einheit, wert: einheit ? `${zahl}\u202F${einheit}` : zahl };
}

export const ZEILEN_2X1 = [
  zeile('plattenmass', 'Plattenmaß', '12,116\u202F×\u202F6,058', 'm'),
  zeile('waende', 'Wände', '6 / 6', ''),
  zeile('grundflaeche', 'Grundfläche', '73,40', 'm²'),
  zeile('dachflaeche', 'Dachfläche', '73,40', 'm²'),
  zeile('umbauterRaum', 'Umbauter Raum (brutto)', '229,84', 'm³'),
  zeile('innenraum', 'Innenraum (lichte Maße)', '156,48', 'm³'),
  zeile('flachdach', 'Flachdach', 'ja', ''),
];

export const ZEILEN_4X4 = [
  zeile('plattenmass', 'Plattenmaß', '24,232\u202F×\u202F24,232', 'm'),
  zeile('waende', 'Wände', '16 / 16', ''),
  zeile('grundflaeche', 'Grundfläche', '587,19', 'm²'),
  zeile('dachflaeche', 'Dachfläche', '587,19', 'm²'),
  zeile('umbauterRaum', 'Umbauter Raum (brutto)', '1.840,72', 'm³'),
  zeile('innenraum', 'Innenraum (lichte Maße)', '1.317,30', 'm³'),
  zeile('flachdach', 'Flachdach', 'ja', ''),
];

export const FLAECHE = { links_px: 1040, oben_px: 568, breite_px: 520, hoehe_px: 392 };

/**
 * Zeichenfläche (2D-Kontext) zum Mitschreiben. Textbreite = Zeichenzahl × Schriftgröße × `breiteProPixel`
 * (so wächst die Breite mit der Schrift wie in einem Browser).
 */
export function erzeugeFakeKontext({ breiteProPixel = 0.5, pixel = null } = {}) {
  const ctx = {
    texte: [],
    rechtecke: [],
    gesetzteFarben: [],
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    _fuellung: '',
    _strich: '',
    get fillStyle() {
      return this._fuellung;
    },
    set fillStyle(wert) {
      this.gesetzteFarben.push(wert);
      this._fuellung = wert;
    },
    get strokeStyle() {
      return this._strich;
    },
    set strokeStyle(wert) {
      this.gesetzteFarben.push(wert);
      this._strich = wert;
    },
    measureText(text) {
      const groesse = Number(/(\d+(?:\.\d+)?)px/.exec(this.font)?.[1] ?? 0);
      return { width: [...text].length * groesse * breiteProPixel };
    },
    fillRect(x, y, breite, hoehe) {
      this.rechtecke.push({ x, y, breite, hoehe, farbe: this._fuellung });
    },
    fillText(text, x, y) {
      const breite = this.measureText(text).width;
      const links = this.textAlign === 'right' ? x - breite : this.textAlign === 'center' ? x - breite / 2 : x;
      this.texte.push({ text, x, y, links, rechts: links + breite, breite, font: this.font, ausrichtung: this.textAlign, farbe: this._fuellung });
    },
    drawImage(...argumente) {
      this.bilder.push(argumente);
    },
    bilder: [],
    getImageData(x, y, breite, hoehe) {
      this.abgefragt = { x, y, breite, hoehe };
      return { data: pixel };
    },
  };
  return ctx;
}

/**
 * Zerlegt den Info-Eintrag `/Title (…)` eines PDF: der Titel mit rückgängig gemachter Maskierung und
 * der übrige PDF-Text ohne den Titel-String (zum Suchen nach eingeschleusten Einträgen).
 */
function zerlegeTitel(bytes) {
  const text = Buffer.from(bytes).toString('latin1');
  const treffer = [...text.matchAll(/^\/Title \(/gm)];
  if (treffer.length !== 1) throw new Error(`erwartet genau einen /Title-Eintrag, gefunden: ${treffer.length}`);
  const anfang = treffer[0].index + '/Title ('.length;
  const roh = [];
  let i = anfang;
  for (; i < text.length; i++) {
    const zeichen = text[i];
    if (zeichen === '\\') {
      roh.push(text.charCodeAt(++i));
    } else if (zeichen === ')') {
      break;
    } else {
      roh.push(text.charCodeAt(i));
    }
  }
  const daten = Uint8Array.from(roh);
  const titel =
    daten[0] === 0xfe && daten[1] === 0xff
      ? new TextDecoder('utf-16be').decode(daten.slice(2))
      : new TextDecoder('latin1').decode(daten);
  return { titel, ohneTitel: text.slice(0, anfang) + text.slice(i) };
}

/** Liest den Titel aus den Bytes eines PDF, mit Rückgängigmachen der Maskierung. */
export function leseTitel(bytes) {
  return zerlegeTitel(bytes).titel;
}

/** Der PDF-Text ohne den Inhalt des Titel-Strings: Was hier auftaucht, steht außerhalb des Titels. */
export function pdfOhneTitel(bytes) {
  return zerlegeTitel(bytes).ohneTitel;
}
