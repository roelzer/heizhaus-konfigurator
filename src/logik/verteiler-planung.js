// Verteiler aus der Verteiler-Planung ins Heizhaus (Simon, 21.12.2026: „wenn ich den Verteiler auch hab, dass
// ich den in der Heizhaus-Ansicht dann auch drinnen platzieren kann“). Der Verteiler-Konfigurator legt die
// Außenmaße seines Verteilers im Browser-Speicher ab; hier werden sie gelesen, geprüft und eingesetzt.
// Reine Rechnung: Lesen aus dem Speicher macht die Oberfläche.
import { eintrag } from '../katalog/katalog.js';
import { geraeteListe, fuegeGeraetEin, entferneGeraet } from './konfiguration.js';
import { freieLage, pruefeLage, innenflaeche, geraetGrundflaeche } from './aufstellung.js';
import { normiereVerteilerMasse } from './geraet-pruefen.js';

/** Kennung im Browser-Speicher; schreibt der Verteiler-Konfigurator (verteiler/src/kern/kopplung.ts). */
export const VERTEILER_MASSE_ART = 'verteiler-konfigurator:masse';
/** Platzhalter-Modell, das die eigenen Maße trägt (Katalog-Schlüssel sind dauerhaft, AE-39). */
const MODELL = 'vt2000';
const NAME_MAX = 80;

/**
 * Liest die abgelegten Maße (JSON-Text von außen) streng; null bei allem, was nicht passt.
 * @param {unknown} text
 * @returns {{ name: string, masse: import('./konfiguration.js').VerteilerMasse } | null}
 */
export function liesVerteilerMasse(text) {
  if (typeof text !== 'string' || text.length > 2000) return null;
  let roh;
  try { roh = JSON.parse(text); } catch { return null; }
  if (roh === null || typeof roh !== 'object' || roh.art !== VERTEILER_MASSE_ART || roh.version !== 1) return null;
  const cm = (wert_mm) => (Number.isFinite(wert_mm) ? Math.ceil(wert_mm / 10) : NaN);
  try {
    const masse = normiereVerteilerMasse(MODELL, { laenge_cm: cm(roh.laenge_mm), breite_cm: cm(roh.tiefe_mm), hoehe_cm: cm(roh.hoehe_mm) });
    const name = typeof roh.name === 'string' ? roh.name.slice(0, NAME_MAX) : '';
    return { name, masse };
  } catch {
    return null;
  }
}

/** Gerät so weit in ganzen Dezimetern verschoben, dass seine Grundfläche in der Innenfläche liegt (wenn möglich). */
function eingerueckt(konfig, g) {
  const innen = innenflaeche(konfig);
  const f = geraetGrundflaeche(g);
  const schub_dm = (min, max, innenMin, innenMax) => {
    if (min < innenMin) return Math.ceil((innenMin - min) * 10 - 1e-6);
    if (max > innenMax) return -Math.ceil((max - innenMax) * 10 - 1e-6);
    return 0;
  };
  return {
    ...g,
    x_dm: g.x_dm + schub_dm(f.minX_m, f.maxX_m, innen.minX_m, innen.maxX_m),
    z_dm: g.z_dm + schub_dm(f.minZ_m, f.maxZ_m, innen.minZ_m, innen.maxZ_m),
  };
}

/**
 * Setzt den Verteiler mit den Maßen aus der Planung ein. Steht schon ein Verteiler im Haus, bekommt der erste die
 * neuen Maße und bleibt mit seiner Mitte stehen; passt er dort nicht mehr, rückt er an die erste freie Stelle.
 * @param {import('./konfiguration.js').Konfiguration} konfig
 * @param {import('./konfiguration.js').VerteilerMasse} masse
 * @returns {{ ok: true, konfig: object, index: number, ersetzt: boolean } | { ok: false, grund: 'kein-platz' | 'zu-viele', konfig: object }}
 * @throws {TypeError | RangeError} bei ungültigen Maßen
 */
export function setzeVerteilerAusPlanung(konfig, masse) {
  const geprueft = normiereVerteilerMasse(MODELL, masse);
  const liste = geraeteListe(konfig);
  const vorhanden = liste.findIndex((g) => eintrag(g.modell).typ === 'verteiler');
  const index = vorhanden >= 0 ? vorhanden : liste.length;
  const ohne = vorhanden >= 0 ? entferneGeraet(konfig, vorhanden) : konfig;
  if (vorhanden >= 0) {
    // Erst an derselben Stelle, dann so weit verschoben, dass er wieder in den Raum passt (bleibt an seiner Wand).
    const neu = { ...liste[vorhanden], modell: MODELL, masse: geprueft };
    for (const versuch of [neu, eingerueckt(ohne, neu)]) {
      if (!pruefeLage(ohne, null, versuch).ok) continue;
      const ergebnis = fuegeGeraetEin(ohne, versuch, index);
      if (ergebnis.ok) return { ok: true, konfig: ergebnis.konfig, index, ersetzt: true };
    }
  }
  const lage = freieLage(ohne, MODELL, geprueft);
  if (lage === null) return { ok: false, grund: 'kein-platz', konfig };
  const basis = vorhanden >= 0 ? liste[vorhanden] : { gespiegelt: false };
  const ergebnis = fuegeGeraetEin(ohne, { ...basis, modell: MODELL, ...lage, masse: geprueft }, index);
  if (!ergebnis.ok) return { ok: false, grund: ergebnis.grund === 'zu-viele' ? 'zu-viele' : 'kein-platz', konfig };
  return { ok: true, konfig: ergebnis.konfig, index, ersetzt: vorhanden >= 0 };
}
