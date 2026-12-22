// Zusatzangaben fürs Export-Schriftfeld aus der Konfiguration (DESIGN §16.5, §20.6, §22.6).
import { wandLagen, geraeteListe } from '../logik/konfiguration.js';
import { pruefhinweise } from '../logik/aufstellung.js';
import {
  berechneStueckliste, wandlagenZeile, geraeteZeilen, ausbauZeilen,
} from '../logik/stueckliste.js';
import { bauhinweise } from '../logik/bauhinweise.js';
import { geraeteNamen, bauhinweisText } from './ausbau-texte.js';

/** Bauhinweise zur Kaminhöhe (P9 über 200 kW, P17 über 400 kW, P18 nicht firstnah, P19 ab 1 MW). */
const KAMIN_HINWEISE = ['P9', 'P17', 'P18', 'P19'];

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */

/**
 * Kamin-Hinweise für den Export: Die Kamin-Zeile im Schriftfeld (PNG und PDF) bekommt „– Höhe prüfen“, der Volltext
 * steht im PDF auf einer eigenen Seite. Ohne Hinweis bleiben die Zeilen unverändert.
 */
function mitKaminHinweisen(konfig, ausbau) {
  const hinweise = bauhinweise(konfig).filter((h) => KAMIN_HINWEISE.includes(h.nr));
  if (hinweise.length === 0) return { ausbauZeilen: ausbau };
  const betroffen = new Set(hinweise.map((h) => `kamin-${h.kessel}`));
  return {
    ausbauZeilen: ausbau.map((z) => (betroffen.has(z.schluessel) ? { ...z, text: `${z.text} – Höhe prüfen`, hoehePruefen: true } : z)),
    hinweise: { titel: 'Hinweise zum Kamin', texte: hinweise.map((h) => bauhinweisText(konfig, h).text) },
  };
}

/**
 * Zusatz des Exports: Wandlagen, Geräteblock (mit Namen gleicher Kessel „… (2)“), Prüfhinweise, Innenausbau-Zeilen
 * und Prüfgrenzen. Der Prüfgrenzen-Text steht immer drin; beim einfachsten Haus (eine Lage, keine Geräte)
 * kommen nur noch vorhandene Innenausbau-Zeilen dazu.
 * @param {Konfiguration} konfig
 * @param {string} pruefgrenzen  fester Hinweistext zu den Prüfgrenzen
 * @param {ReadonlyArray<string>} [projektZeilen]  Projektangaben aus dem Projektkopf (leer → kein Block)
 * @returns {import('../export/layout.js').ExportZusatz}
 */
export function exportZusatz(konfig, pruefgrenzen, projektZeilen = []) {
  const projekt = projektZeilen.length > 0 ? { projektZeilen: [...projektZeilen] } : {};
  const ausbau = ausbauZeilen(konfig);
  if (wandLagen(konfig) === 1 && geraeteListe(konfig).length === 0) {
    return ausbau.length === 0 ? { ...projekt, pruefgrenzen } : { ...projekt, ausbauZeilen: ausbau, pruefgrenzen };
  }
  return {
    ...projekt,
    wandlagenZeile: wandlagenZeile(berechneStueckliste(konfig)),
    geraeteZeilen: geraeteZeilen(konfig),
    geraeteNamen: geraeteNamen(konfig),
    pruefhinweise: pruefhinweise(konfig).length,
    ...mitKaminHinweisen(konfig, ausbau),
    pruefgrenzen,
  };
}
