// Lesezugriff auf den Gerätekatalog (docs/ARCHITEKTUR.md §6.2, AE-17, AE-24).
// Die Datei geraete.json hält alle Herstellerwerte mit Quelle; hier gibt es keine Logik.
// Nachgeschlagen wird nur über eigene Schlüssel: Namen aus der Adresszeile wie „constructor“
// dürfen keine geerbten Objekte treffen.
import daten from './geraete.json';

/** @typedef {string} Modell  Schlüssel im Katalog, z. B. 'ak150' (dauerhaft, AE-39) */
/** @typedef {{ wert: number, quelle: string, stelle?: string, geschaetzt: boolean, herleitung?: string }} Zahlenwert */

function friereRekursiv(wert) {
  if (wert !== null && typeof wert === 'object' && !Object.isFrozen(wert)) {
    Object.values(wert).forEach(friereRekursiv);
    Object.freeze(wert);
  }
  return wert;
}

const KATALOG = friereRekursiv(daten);
const MODELLE = Object.freeze(Object.keys(KATALOG.geraete));

function istEigen(sammlung, schluessel) {
  return typeof schluessel === 'string' && Object.hasOwn(sammlung, schluessel);
}

/** @returns {ReadonlyArray<Modell>} alle Modelle in der Reihenfolge der Datei */
export function modelle() {
  return MODELLE;
}

/**
 * @param {Modell} modell
 * @returns {object}  eingefrorener Katalogeintrag (Felder laut docs/ARCHITEKTUR.md §6.2)
 * @throws {Error} bei unbekanntem Modell
 */
export function eintrag(modell) {
  if (!istEigen(KATALOG.geraete, modell)) {
    throw new Error(`Unbekanntes Gerät: ${String(modell)}`);
  }
  return KATALOG.geraete[modell];
}

/**
 * @param {string} kuerzel  z. B. 'H-AK150'
 * @returns {{ titel: string, url: string, stand: string }}
 * @throws {Error} bei unbekanntem Kürzel
 */
export function quelle(kuerzel) {
  if (!istEigen(KATALOG.quellen, kuerzel)) {
    throw new Error(`Unbekannte Quelle: ${String(kuerzel)}`);
  }
  return KATALOG.quellen[kuerzel];
}
