// Texte zu Auftrag 3 (DESIGN §22.6, ARCHITEKTUR AE-45) als reine Funktionen der Konfiguration.
import { geraeteTeile } from '../logik/aufstellung.js';
import { geraeteZeilen } from '../logik/stueckliste.js';
import { bauhinweise } from '../logik/bauhinweise.js';
import { oeffnungLage } from '../logik/innenausbau.js';
import { formatiereZahl, SCHMAL } from '../logik/format.js';
import { typName } from './geraete-auswahl.js';

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */

/** Feste Beschriftungen zu Auftrag 3 (DESIGN §22.6). */
export const AUSBAU_TEXT = Object.freeze({
  innenausbau: 'Innenausbau',
  bauhinweise: 'Bauhinweise',
  bauhinweiseGrenze: 'Nur Hinweise nach Musterverordnung – Landesrecht prüfen.',
  rauchrohre: 'Rauchrohre',
  rohrhoehe: 'Rohrhöhe (Achse)',
  tiefer: 'Rohr 10 cm tiefer',
  hoeher: 'Rohr 10 cm höher',
  kamin: 'Kamin',
  kaminUeberDach: 'Kamin über fiktivem First',
  automatischFuehren: 'Automatisch führen',
  kaminSchieben: Object.freeze({
    links: 'Kamin nach links', hinten: 'Kamin nach hinten', rechts: 'Kamin nach rechts', vorne: 'Kamin nach vorne',
  }),
  abschnittInnenausbau: '5 Innenausbau',
  titelInnenwaende: 'Innenwände',
  wandZiehen: 'Wand ziehen',
  wandUeberMasse: 'Wand über Maße einfügen',
  startX: 'Start x',
  startZ: 'Start z',
  laenge: 'Länge',
  richtung: 'Richtung',
  nachRechts: 'nach rechts',
  nachHinten: 'nach hinten',
  vonInnenecke: 'von der Innenecke vorne links',
  wandEinfuegen: 'Wand einfügen',
  titelOeffnungen: 'Öffnungen',
  oeffnungWaehlen: 'Öffnung wählen',
  anWandSetzen: 'An Wand setzen',
  wand: 'Wand',
  hierSetzen: 'Hier setzen',
  entlangDerWand: 'Entlang der Wand',
  abstandVomModulrand: 'Abstand vom Modulrand',
  nachLinksSchieben: 'Nach links schieben',
  nachRechtsSchieben: 'Nach rechts schieben',
  zweiLagenNoetig: '(2 Wandlagen nötig)',
  gruppen: Object.freeze({ tore: 'Tore', tueren: 'Türen', lueftung: 'Lüftung' }),
  leerInnenwaende: 'Noch keine Innenwände. Ziehen Sie eine Wand im Grundriss oder in 3D.',
  leerOeffnungen: 'Noch keine Tore, Türen oder Lüftungsöffnungen.',
  hilfeStart: 'Klicken Sie auf den Startpunkt. Esc bricht ab.',
  hilfeEnde: 'Klicken Sie auf den Endpunkt. Esc bricht ab.',
  hilfeWand: 'Klicken Sie auf eine Wand. Esc bricht ab.',
  feldZahl: 'Bitte eine Zahl in Metern eingeben, z. B. 2,40.',
  wandZiehenBeendet: 'Wand ziehen beendet.',
  bisZurWand: 'Bis zur Wand',
  drehen90: '90° drehen',
});

/**
 * Name jedes Geräts in Geräte-Reihenfolge. Gleiche Heizkessel werden gezählt: der erste heißt
 * „Heizkessel 150 kW“, der zweite „Heizkessel 150 kW (2)“ (§22.6). Andere Geräte bleiben ungezählt
 * (Entscheidung 2026-12-07), damit Liste und Meldungen bei gleichen Aschebehältern wie bisher lauten.
 * @param {Konfiguration} konfig
 * @returns {string[]}
 */
export function geraeteNamen(konfig) {
  const teile = geraeteTeile(konfig);
  const gezaehlt = new Map();
  return geraeteZeilen(konfig).map((zeile, index) => {
    const name = typName(zeile);
    if (teile[index].typ !== 'kessel') return name;
    const nummer = (gezaehlt.get(name) ?? 0) + 1;
    gezaehlt.set(name, nummer);
    return nummer === 1 ? name : `${name} (${nummer})`;
  });
}

/**
 * Schriftfeld-Zeile am Bildschirm (§22.6): „Innenausbau {k} Wände · {o} Öffnungen“, bei 1 in Einzahl
 * (wie „1 Bogen“, Entscheidung 2026-12-07).
 * @param {number} innenwandAnzahl
 * @param {number} oeffnungen
 * @returns {string}
 */
export function innenausbauZeile(innenwandAnzahl, oeffnungen) {
  const wandText = innenwandAnzahl === 1 ? '1 Wand' : `${innenwandAnzahl} Wände`;
  const oeffnungenText = oeffnungen === 1 ? '1 Öffnung' : `${oeffnungen} Öffnungen`;
  return `${AUSBAU_TEXT.innenausbau} ${wandText} · ${oeffnungenText}`;
}

// Die Nummer an Titeln hängt der Export genauso an wie die Oberfläche: eine Stelle für beide.
export { nummerierterTitel } from '../export/schriftfeld.js';

const cm2 = (wert) => `${formatiereZahl(wert, 0)}${SCHMAL}cm²`;
const kw = (wert) => `${formatiereZahl(wert, 0)}${SCHMAL}kW`;
const meter = (wert_m) => `${formatiereZahl(wert_m, 2)}${SCHMAL}m`;
/** Mindesthöhen auf volle Zentimeter aufgerundet, damit der gezeigte Wert nie zu klein ist. */
const meterAufgerundet = (wert_m) => meter(Math.ceil(wert_m * 100 - 1e-6) / 100);

/** Zuluft liegt unten, Abluft oben (F13). */
const LUFT = Object.freeze({
  zuluft: { name: 'Zuluft', lage: 'unten' },
  abluft: { name: 'Abluft', lage: 'oben' },
});

function stossZiel(namen, h) {
  switch (h.mit) {
    case 'geraet': return namen[h.index];
    case 'innenwand': return `Innenwand ${h.index + 1}`;
    case 'aussenwand': return 'die Außenwand';
    default: throw new Error(`Unbekannter Stoß: ${String(h.mit)}`);
  }
}

/**
 * Text eines Bauhinweises aus `bauhinweise(konfig)` (DESIGN §22.6; P15/P16 und „Über 200 kW“ laut Bauplan A3-T3).
 * @param {Konfiguration} konfig
 * @param {import('../logik/bauhinweise.js').Bauhinweis} h
 * @returns {{ nr: string, art: 'warnung'|'hinweis', text: string }}
 * @throws {Error} bei unbekannter Nummer oder unbekanntem Stoß
 */
export function bauhinweisText(konfig, h) {
  const namen = geraeteNamen(konfig);
  const warnung = (text) => ({ nr: h.nr, art: 'warnung', text });
  const hinweis = (text) => ({ nr: h.nr, art: 'hinweis', text });
  switch (h.nr) {
    case 'P8':
      return warnung(`Rauchrohr ${namen[h.kessel]} stößt an ${stossZiel(namen, h)}.`);
    case 'P9':
      return hinweis(`Kamin ${namen[h.kessel]}: Über 200 kW gilt VDI 3781 Blatt 4 – Mündungshöhe vom Schornsteinfeger prüfen lassen.`);
    case 'P16':
      return warnung(`Rauchrohr ${namen[h.kessel]}: Das Ziel liegt nicht hinter dem Gebläse – kein Rohr geführt.`);
    case 'P17':
      return hinweis(`Kamin ${namen[h.kessel]}: Über 400 kW mit 1,0 m statt 0,4 m über dem fiktiven First gerechnet (VDI 3781 Blatt 4). Nachbargebäude, Hang oder Fenster können mehr verlangen, vom Schornsteinfeger prüfen lassen.`);
    case 'P19':
      return warnung(`Kamin ${namen[h.kessel]}: Feuerungswärmeleistung geschätzt um 1 MW. Ab 1 MW verlangt VDI 3781 Blatt 4 einen Zuschlag von 3,0 m, und es gilt die 44. BImSchV. Gerechnet ist mit 1,0 m, die Mündung kann zu niedrig sein, Höhe von einem Gutachter festlegen lassen.`);
    case 'P18': {
      const hoeher = h.muendungAb_m === null ? '' : `, die Mündung höher als ${meterAufgerundet(h.muendungAb_m)} über der Bodenplatte planen`;
      return warnung(`Kamin ${namen[h.kessel]}: ${meter(h.abstandFirst_m)} vom First entfernt, nicht firstnah (1. BImSchV § 19). Auf weniger als ${meter(h.abstandUnter_m)} an den First rücken${hoeher} oder Nachweis nach VDI 3781 Blatt 4 durch den Schornsteinfeger.`);
    }
    case 'P10': {
      const bedarf = `mind. ${cm2(h.noetig_cm2)} bei ${kw(h.leistung_kw)}`;
      if (h.art === 'beide') {
        return warnung(`Zuluft fehlt: Der Heizraum braucht eine Öffnung ins Freie unten und eine oben (je ${bedarf}).`);
      }
      const { name, lage } = LUFT[h.art];
      return warnung(`${name} ${lage} fehlt: Der Heizraum braucht eine Öffnung ins Freie ${lage} (${bedarf}).`);
    }
    case 'P11':
      return warnung(`${LUFT[h.art].name} zu klein: ${cm2(h.ist_cm2)}, nötig sind mind. ${cm2(h.noetig_cm2)} bei ${kw(h.leistung_kw)}.`);
    case 'P14':
      return hinweis('Öffnung zwischen Heizraum und Nebenraum: feuerhemmend und selbstschließend ausführen.');
    case 'P15':
      return warnung(`${oeffnungLage(konfig, h.oeffnung).bezeichnung} ist höher als die lichte Raumhöhe (${meter(h.lichteHoehe_m)}) – 2 Wandlagen wählen.`);
    default:
      throw new Error(`Unbekannter Bauhinweis: ${String(h.nr)}`);
  }
}

/**
 * Alle Bauhinweise des Hauses als Texte, in der Reihenfolge von `bauhinweise` (AE-45).
 * @param {Konfiguration} konfig
 * @returns {Array<{ nr: string, art: 'warnung'|'hinweis', text: string }>}
 */
export function bauhinweisTexte(konfig) {
  return bauhinweise(konfig).map((h) => bauhinweisText(konfig, h));
}

/**
 * Zeile der Liste „Rauchrohre“ (§22.4): „Ø 300 mm · 3,30 m · 0 Bögen · Kamin 2,65 m“; ohne Rohr (P16) „kein Rohr“.
 * @param {import('../logik/rauchrohr.js').RauchrohrFuehrung} f
 * @returns {string}
 */
export function rauchrohrMasse(f) {
  const rohr = f.rohr === null
    ? 'kein Rohr'
    : `${meter(f.rohr.laenge_m)} · ${f.rohr.boegen} ${f.rohr.boegen === 1 ? 'Bogen' : 'Bögen'}`;
  return `Ø ${f.durchmesser_mm}${SCHMAL}mm · ${rohr} · Kamin ${meter(f.kamin.laenge_m)}`;
}

/** @param {string} name Kesselname aus `geraeteNamen` @returns {string} */
export const rauchrohrTitel = (name) => `Rauchrohr ${name}`;
/** @param {string} name @returns {string} Ansage §22.6 */
export const ansageRauchrohrGewaehlt = (name) => `Rauchrohr ${name} ausgewählt.`;
/** @param {number} hoehe_m @returns {string} Ansage §22.6 */
export const ansageRohrhoehe = (hoehe_m) => `Rohrhöhe ${meter(hoehe_m)}.`;
/**
 * Zeile unter dem Kamin-Steuerkreuz (§22.4, wie die Position der Geräte): „Abstand links 1,20 m · vorne 0,50 m“.
 * @param {{ links_m: number, vorne_m: number }} abstand  aus `kaminAbstand`
 * @returns {string}
 */
export const kaminAbstandText = ({ links_m, vorne_m }) => `Abstand links ${meter(links_m)} · vorne ${meter(vorne_m)}`;
/** @param {{ links_m: number, vorne_m: number }} abstand @returns {string} Ansage nach dem Verschieben des Kamins */
export const ansageKamin = (abstand) => `Kamin: ${kaminAbstandText(abstand)}.`;
/** @param {string} name @returns {string} Meldung nach „Automatisch führen“ (§22.4, M17-artig) */
export const rauchrohrNeuGefuehrt = (name) => `Rauchrohr ${name} neu geführt.`;
/** @param {number} wert_m @returns {string} */
export const meterText = meter;

const SEITE_KLEIN = Object.freeze({
  vorne: 'vorne', hinten: 'hinten', links: 'links', rechts: 'rechts',
});
const INNEN = /^innen-(0|[1-9]\d*)$/;

/**
 * Name einer Wand für Auswahl und Liste (§22.3): „Außenwand vorne, Modul 2“ bzw. „Innenwand 1“.
 * @param {string} wandId  Kanten-Id wie 'vorne-1' oder 'innen-0'
 * @returns {string}
 * @throws {RangeError} bei unbekannter Wand-Id
 */
export function wandName(wandId) {
  const innen = INNEN.exec(wandId);
  if (innen !== null) return `Innenwand ${Number(innen[1]) + 1}`;
  const [seite, nummer] = String(wandId).split('-');
  if (!Object.hasOwn(SEITE_KLEIN, seite) || !/^(0|[1-9]\d*)$/.test(nummer ?? '')) throw new RangeError(`Unbekannte Wand: ${String(wandId)}`);
  return `Außenwand ${SEITE_KLEIN[seite]}, Modul ${Number(nummer) + 1}`;
}

/** @param {number} laenge_m @param {number} breite_m Innenmaße @returns {string} Feldfehler §22.6 */
export const feldAusserhalb = (laenge_m, breite_m) => `Der Startpunkt liegt außerhalb des Raums (innen ${formatiereZahl(laenge_m, 2)} × ${formatiereZahl(breite_m, 2)} m).`;
/** @param {number} max_m @returns {string} Feldfehler §22.6 */
export const feldZuLang = (max_m) => `Die Wand würde aus dem Raum ragen – höchstens ${formatiereZahl(max_m, 2)} m.`;
/** @param {number} min_m @returns {string} Feldfehler §22.6 */
export const feldMindestens = (min_m) => `Mindestens ${formatiereZahl(min_m, 2)} m.`;

/**
 * Kurztext im Grundriss (§22.3.6): Tore „RT 3,50“ / „ST 3,50“, Lüftung „ZL“ / „AL“, Türen ohne Text.
 * @param {{ typ: string, breite_m: number }} lage  aus `oeffnungLage`
 * @returns {string}
 */
export function oeffnungKurz(lage) {
  switch (lage.typ) {
    case 'rolltor': return `RT ${formatiereZahl(lage.breite_m, 2)}`;
    case 'sektionaltor': return `ST ${formatiereZahl(lage.breite_m, 2)}`;
    case 'zuluft': return 'ZL';
    case 'abluft': return 'AL';
    case 'tuer': return '';
    default: throw new Error(`Unbekannte Öffnungsart: ${String(lage.typ)}`);
  }
}

/** @param {number} index @returns {string} „Innenwand {n}“ */
export const innenwandTitel = (index) => `Innenwand ${index + 1}`;

/**
 * Unterzeile der Liste „Innenwände“ (§22.2): „{l} m · {quer|längs} · ab x {x} m, z {z} m“; Lage des vorderen
 * linken Endes ab Innenecke vorne links (wie die Felder „Start x/z“). Längs = entlang der Hauslänge (x).
 * @param {import('../logik/ausbau-daten.js').Innenwand} wand
 * @param {{ minX_m: number, maxZ_m: number }} innen  Innenfläche
 * @returns {string}
 */
export function innenwandMasse(wand, innen) {
  const laengs = wand.z1_dm === wand.z2_dm;
  const laenge_m = (wand.x2_dm - wand.x1_dm + wand.z2_dm - wand.z1_dm) / 10;
  return `${meter(laenge_m)} · ${laengs ? 'längs' : 'quer'} · ab x ${meter(wand.x1_dm / 10 - innen.minX_m)}, z ${meter(innen.maxZ_m - wand.z2_dm / 10)}`;
}

/** @param {string} wandText aus `wandName` @param {number} abstand_m @returns {string} Unterzeile der Liste „Öffnungen“ */
export const oeffnungMasse = (wandText, abstand_m) => `${wandText} · Abstand ${meter(abstand_m)}`;

/** @param {number} index @param {number} laenge_m @returns {string} Ansage §22.6 */
export const ansageInnenwandEingefuegt = (index, laenge_m) => `Innenwand ${index + 1}, ${meter(laenge_m)}, eingefügt.`;
/** @param {string} bezeichnung @returns {string} Ansage §22.6 */
export const ansageOeffnungGesetzt = (bezeichnung) => `${bezeichnung} gesetzt.`;

/**
 * M19 nach einer abgewiesenen Innenwand (§22.6; Innenwände untereinander nur bei Längsüberlappung, AE-51).
 * @param {{ grund: string, mit?: number | null }} ergebnis  aus der Logik; zusätzlich 'kurz' aus der Oberfläche
 * @param {string[]} namen  aus `geraeteNamen`; bei 'innenwand' ist `mit` die Nummer der Innenwand (0-basiert)
 * @param {number} max  Höchstzahl der Innenwände
 * @param {number} min_m  Mindestlänge
 * @returns {{ nr: 'M19', art: 'warnung', text: string }}
 * @throws {Error} bei unbekanntem Grund
 */
export function meldungInnenwand(ergebnis, namen, max, min_m) {
  const texte = {
    geraet: () => `Geht nicht: Die Wand würde ${namen[ergebnis.mit]} schneiden.`,
    innenwand: () => `Geht nicht: Die Wand würde Innenwand ${ergebnis.mit + 1} längs überlappen.`,
    oeffnung: () => 'Geht nicht: Die Wand würde eine Öffnung verdecken.',
    aussen: () => 'Geht nicht: Die Wand würde aus dem Raum ragen.',
    kurz: () => `Geht nicht: ${feldMindestens(min_m)}`,
    'zu-viele': () => `Höchstens ${max} Innenwände je Haus.`,
  };
  if (!Object.hasOwn(texte, ergebnis.grund)) throw new Error(`Unbekannter Grund: ${String(ergebnis.grund)}`);
  return { nr: 'M19', art: 'warnung', text: texte[ergebnis.grund]() };
}

/**
 * M20 nach einer abgewiesenen Öffnung (§22.6; Bauplan A3-T3 „Nutzt“).
 * @param {{ grund: string, mit?: number | null }} ergebnis
 * @param {string} bezeichnung  der Öffnung, die nicht passt
 * @param {string[]} andere  Bezeichnungen der Öffnungen im Haus (für 'oeffnung')
 * @param {number} max  Höchstzahl der Öffnungen
 * @returns {{ nr: 'M20', art: 'warnung', text: string }}
 * @throws {Error} bei unbekanntem Grund
 */
export function meldungOeffnung(ergebnis, bezeichnung, andere, max) {
  const gruende = {
    aussen: () => 'das Wandmodul ist zu kurz',
    oeffnung: () => `sie überlappt ${andere[ergebnis.mit]}`,
    'keine-wand': () => 'an dieser Kante steht keine Wand',
  };
  if (ergebnis.grund === 'zu-viele') return { nr: 'M20', art: 'warnung', text: `Höchstens ${max} Öffnungen je Haus.` };
  if (!Object.hasOwn(gruende, ergebnis.grund)) throw new Error(`Unbekannter Grund: ${String(ergebnis.grund)}`);
  return { nr: 'M20', art: 'warnung', text: `Geht nicht: ${bezeichnung} passt hier nicht – ${gruende[ergebnis.grund]()}.` };
}

/** @param {number} index @param {number} oeffnungen mitentfernt @returns {{ nr: 'M17', art: 'erfolg', text: string }} */
export function meldungInnenwandEntfernt(index, oeffnungen) {
  if (oeffnungen === 0) return { nr: 'M17', art: 'erfolg', text: `Innenwand ${index + 1} entfernt.` };
  return { nr: 'M17', art: 'erfolg', text: `Innenwand ${index + 1} mit ${oeffnungen} ${oeffnungen === 1 ? 'Öffnung' : 'Öffnungen'} entfernt.` };
}

/**
 * Nach „Bis zur Wand“ bzw. „90° drehen“.
 * @param {number} index
 * @param {number} laenge_m  neue Länge der Mittellinie
 * @param {boolean} gedreht
 * @param {boolean} geaendert  false: Wand lag schon bündig („Bis zur Wand“ ohne Wirkung)
 * @returns {{ nr: 'M17', art: 'erfolg', text: string }}
 */
export function meldungInnenwandEingepasst(index, laenge_m, gedreht, geaendert) {
  if (!geaendert) return { nr: 'M17', art: 'erfolg', text: `Innenwand ${index + 1} liegt schon bündig an.` };
  return { nr: 'M17', art: 'erfolg', text: `Innenwand ${index + 1} ${gedreht ? 'gedreht' : 'bis zur Wand gezogen'}, ${meter(laenge_m)}.` };
}

/** @param {string} bezeichnung @returns {{ nr: 'M17', art: 'erfolg', text: string }} */
export const meldungOeffnungEntfernt = (bezeichnung) => ({ nr: 'M17', art: 'erfolg', text: `${bezeichnung} entfernt.` });

/**
 * M22 nach einer Plattenänderung, wenn Innenwände/Öffnungen entfallen sind (Vergleich der Listenlängen).
 * @param {number} entfallen
 * @returns {{ nr: 'M22', art: 'warnung', text: string } | null}
 */
export function meldungAusbauEntfallen(entfallen) {
  if (entfallen === 0) return null;
  return { nr: 'M22', art: 'warnung', text: `Plattengröße geändert. ${entfallen} Innenwände/Öffnungen wurden entfernt, weil sie nicht mehr ins Haus passen.` };
}
