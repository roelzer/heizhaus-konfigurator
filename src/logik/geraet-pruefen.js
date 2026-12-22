// Prüfung eines Geräts aus fremder Hand (Adresse, Rückgängig, Oberfläche) und der eigenen Maße eines Verteilers
// aus der Verteiler-Planung (Simon, 21.12.2026). Aus konfiguration.js ausgelagert (Größengrenze AE-49).
import {
  verteilerLaengeMin_cm, verteilerLaengeMax_cm, verteilerTiefeMin_cm, verteilerTiefeMax_cm,
  verteilerHoeheMin_cm, verteilerHoeheMax_cm,
} from '../masse.js';
import { eintrag } from '../katalog/katalog.js';
import { normiereRauchrohr } from './rauchrohr.js';

/** @typedef {import('./konfiguration.js').VerteilerMasse} VerteilerMasse */
/** @typedef {import('./konfiguration.js').Geraet} Geraet */

const VERTEILER_GRENZEN = Object.freeze({
  laenge_cm: [verteilerLaengeMin_cm, verteilerLaengeMax_cm],
  breite_cm: [verteilerTiefeMin_cm, verteilerTiefeMax_cm],
  hoehe_cm: [verteilerHoeheMin_cm, verteilerHoeheMax_cm],
});

/**
 * Prüft die Maße eines Verteilers aus der Verteiler-Planung (ganze Zentimeter, in den Grenzen aus masse.js).
 * @param {string} modell
 * @param {unknown} masse
 * @returns {Readonly<VerteilerMasse>}
 * @throws {TypeError} wenn das Gerät kein Verteiler ist oder die Maße kein Objekt; {RangeError} bei ungültigen Werten
 */
export function normiereVerteilerMasse(modell, masse) {
  if (eintrag(modell).typ !== 'verteiler') throw new TypeError(`Eigene Maße hat nur ein Verteiler (Modell ${modell}).`);
  if (masse === null || typeof masse !== 'object') throw new TypeError('Die Verteiler-Maße müssen ein Objekt sein.');
  const fremd = Object.keys(masse).filter((k) => !Object.hasOwn(VERTEILER_GRENZEN, k));
  if (fremd.length > 0) throw new RangeError(`Unbekannte Angabe am Verteiler: ${fremd.join(', ')}.`);
  const neu = {};
  for (const [name, [min, max]] of Object.entries(VERTEILER_GRENZEN)) {
    const wert = masse[name];
    if (!Number.isInteger(wert) || wert < min || wert > max) {
      throw new RangeError(`${name} muss eine ganze Zahl von ${min} bis ${max} (Zentimeter) sein (erhalten: ${String(wert)}).`);
    }
    neu[name] = wert + 0;
  }
  return Object.freeze(neu);
}

const DREHUNGEN = [0, 90, 180, 270];

/** Prüft ein Gerät aus fremder Hand und liefert die eingefrorene, vollständige Fassung. */
export function normiereGeraet(geraet) {
  if (geraet === null || typeof geraet !== 'object') {
    throw new TypeError('Ein Gerät muss ein Objekt mit Modell, Lage und Drehung sein.');
  }
  eintrag(geraet.modell); // wirft bei unbekanntem Modell
  for (const name of ['x_dm', 'z_dm']) {
    if (!Number.isInteger(geraet[name])) {
      throw new RangeError(`${name} muss eine ganze Zahl (Dezimeter) sein (erhalten: ${String(geraet[name])}).`);
    }
  }
  if (!DREHUNGEN.includes(geraet.drehung)) {
    throw new RangeError(`Die Drehung muss 0, 90, 180 oder 270 sein (erhalten: ${String(geraet.drehung)}).`);
  }
  const gespiegelt = geraet.gespiegelt ?? false;
  if (typeof gespiegelt !== 'boolean') throw new TypeError('gespiegelt muss true oder false sein.');
  const rauchrohr = geraet.rauchrohr === undefined ? undefined : normiereRauchrohr(geraet.modell, geraet.rauchrohr);
  const masse = geraet.masse === undefined ? undefined : normiereVerteilerMasse(geraet.modell, geraet.masse);
  const neu = { modell: geraet.modell, x_dm: geraet.x_dm + 0, z_dm: geraet.z_dm + 0, drehung: geraet.drehung, gespiegelt };
  if (rauchrohr !== undefined) neu.rauchrohr = rauchrohr;
  if (masse !== undefined) neu.masse = masse;
  return Object.freeze(neu);
}
