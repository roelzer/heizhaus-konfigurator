// Zusatzangaben fürs Export-Schriftfeld aus der Konfiguration (DESIGN §16.5, §20.6, §22.6).
import { wandLagen, geraeteListe } from '../logik/konfiguration.js';
import { pruefhinweise } from '../logik/aufstellung.js';
import {
  berechneStueckliste, wandlagenZeile, geraeteZeilen, ausbauZeilen,
} from '../logik/stueckliste.js';
import { geraeteNamen } from './ausbau-texte.js';

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */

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
    ausbauZeilen: ausbau,
    pruefgrenzen,
  };
}
