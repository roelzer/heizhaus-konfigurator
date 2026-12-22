// Zweiter der beiden Textorte (ARCHITEKTUR.md AE-12, §5), Texte wörtlich aus docs/DESIGN.md §8:
// feste Beschriftungen (TEXT), Ansagen und zugängliche Namen für Bildschirmleser (ansageWand,
// ansageAlleWaende, ansageRaster, schemaKurzname, schemaKnopfName) und reine Anzeigeformeln
// (untertitel, plattenMassText, projektZaehler). Texte, die über eine Meldung oder einen Knopf-Zustand
// entscheiden (Statusleiste, Meldungen, Kantennamen, Schild, Projektname), stehen in texte.js.
// Diese Datei darf texte.js benutzen, nicht umgekehrt. Maße und Kennungen kommen aus logik/.
import {
  kantenAbschnitte, anzahlWaende, istWand, wandLagen,
} from '../logik/konfiguration.js';
import { formatiereKennung, formatiereMassPaar, wandMassText, formatiereLaenge, formatiereZahl, SCHMAL } from '../logik/format.js';
import { berechneStueckliste, geraeteZeilen, pufferEmpfehlung_l } from '../logik/stueckliste.js';
import { wandKoerper } from '../logik/geometrie.js';
import { zuordnung, pruefhinweise, abstandZumInnenrand, geraeteTeile } from '../logik/aufstellung.js';
import { geraeteTitel } from '../export/schriftfeld.js';
import { pvBelegung } from '../logik/pv.js';
import { typName } from './geraete-auswahl.js';
import { geraeteNamen, nummerierterTitel } from './ausbau-texte.js';
import { kantenName, kantenNameLang } from './texte.js';
import tokens from '../../design/tokens.json';

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {import('../logik/konfiguration.js').KantenId} KantenId */

export const TEXT = Object.freeze({
  titel: 'Heizhaus-Konfigurator',
  abschnittBodenplatte: '1 Bodenplatte',
  abschnittWaende: '2 Wände',
  abschnittSpeichern: '3 Speichern',
  abschnittHeiztechnik: '4 Heiztechnik',
  stepperLaenge: 'Länge (Wandlängen)',
  stepperBreite: 'Breite (Wandlängen)',
  schemaHilfe: 'Abschnitt wählen = Wand setzen oder entfernen',
  naechsterSchritt: 'Nächster Schritt',
  alleWaende: 'Alle Wände setzen',
  projektBeschriftung: 'Projekt',
  projektPlatzhalter: 'z. B. Heizhaus Nahwärme Nord',
  projektHilfe: 'Erscheint im Schriftfeld und im Export. Wird beim Neuladen nicht gemerkt.',
  pngSpeichern: 'PNG speichern',
  pdfSpeichern: 'PDF speichern',
  pngLaeuft: 'PNG wird erstellt …',
  pdfLaeuft: 'PDF wird erstellt …',
  exportOhne3d: 'Bild-Export braucht die 3D-Ansicht.',
  exportLaden: 'Erst wenn die 3D-Ansicht bereit ist.',
  ansichtZuruecksetzen: 'Ansicht zurücksetzen',
  draufsicht: 'Draufsicht',
  hilfeBedienung: 'Hilfe zur Bedienung',
  laengeVerringern: 'Länge verringern',
  laengeErhoehen: 'Länge erhöhen',
  breiteVerringern: 'Breite verringern',
  breiteErhoehen: 'Breite erhöhen',
  meldungSchliessen: 'Meldung schließen',
  bedienhinweisMaus: 'Linke Maustaste: drehen · Rechte: verschieben · Rad: zoomen',
  bedienhinweisTouch: '1 Finger: drehen · 2 Finger: zoomen/verschieben · Tippen: Wand',
  laden: '3D-Ansicht wird vorbereitet …',
  keinWebglDesktop: '3D-Ansicht nicht verfügbar. Ihr Browser kann hier keine 3D-Grafik anzeigen (WebGL ist ausgeschaltet oder wird nicht unterstützt). Sie können trotzdem planen: Wände im Grundriss rechts setzen, die Stückliste rechnet mit. Für die 3D-Ansicht die Seite in aktuellem Chrome, Edge, Firefox oder Safari öffnen.',
  keinWebglHandy: '3D-Ansicht nicht verfügbar. Ihr Browser kann hier keine 3D-Grafik anzeigen (WebGL ist ausgeschaltet oder wird nicht unterstützt). Sie können trotzdem planen: Wände im Grundriss unten setzen, die Stückliste rechnet mit. Für die 3D-Ansicht die Seite in aktuellem Chrome, Edge, Firefox oder Safari öffnen.',
  verloren: 'Die 3D-Ansicht wurde vom Browser beendet (zu wenig Grafikspeicher). Ihre Konfiguration ist erhalten.',
  neustart: '3D-Ansicht neu starten',
  dachAufgesetzt: 'Flachdach aufgesetzt.',
  pvTitel: 'PV-Module auf dem Dach',
  dachAbgenommen: 'Flachdach abgenommen.',
  hilfe: Object.freeze([
    'Drehen: linke Maustaste ziehen / 1 Finger',
    'Verschieben: rechte Maustaste / 2 Finger',
    'Zoomen: Mausrad / 2 Finger kneifen',
    'Wände: orange Kante anklicken oder antippen oder im Grundriss wählen. Nochmals wählen entfernt die Wand.',
    'Ihr Stand steht in der Adresszeile: Lesezeichen setzen oder Link kopieren, um ihn wiederzufinden. Der Projektname wird nicht gemerkt.',
  ]),
  // §8 nennt für den Hilfe-Dialog nur Esc; der sichtbare Schließen-Knopf braucht für Touch einen Namen.
  hilfeSchliessen: 'Hilfe schließen',
  // Auftrag 2 (DESIGN.md §16.1, §19, §20.6)
  zuSpeichern: 'Zu Speichern ↑',
  zuSpeichernAria: 'Zu Abschnitt 3 Speichern springen',
  wandlagen: 'Wandlagen',
  wandlageEine: '1 Wandlage',
  wandlagenZwei: '2 Wandlagen',
  geraetWaehlen: 'Gerät wählen',
  insHausSetzen: 'Ins Haus setzen',
  drehen: 'Drehen 90°',
  spiegeln: 'Spiegeln',
  spiegelnTooltip: 'Ascheseite wechseln (S)',
  entfernen: 'Entfernen',
  geraeteEntfernen: 'Geräte entfernen',
  rueckgaengig: 'Rückgängig',
  schieben: Object.freeze({
    links: 'Nach links schieben', hinten: 'Nach hinten schieben', rechts: 'Nach rechts schieben', vorne: 'Nach vorne schieben',
  }),
  geraeteLeer: 'Noch keine Heiztechnik im Haus. Wählen Sie ein Gerät und setzen Sie es ins Haus.',
  wartungZeigen: 'Wartungsflächen zeigen',
  geraeteListe: 'Geräte im Haus',
  geschaetzt: 'geschätzt',
  geschaetztHinweis: 'Maße vom Hersteller nicht veröffentlicht – im Modell geschätzt.',
  ascheseite: 'Ascheseite',
  ascheseiteTooltip: 'Rechts oder links, gesehen vom Einschub zum Gebläse.',
  pruefgrenzen: 'Einbringweg, Kamin, Zuluft, Brandschutz und Statik nicht geprüft. Herstellerangaben ohne Gewähr, keine Verbindung zum Hersteller.',
  geraeteGrundriss: 'Geräte im Grundriss',
  wartungPruefhinweise: 'Prüfhinweise',
  heiztechnikKopf: 'Heiztechnik',
});

/**
 * Zugänglicher Name des Knopfes „Spiegeln“ (DESIGN.md §19).
 * @param {string} typ
 * @returns {string}
 */
export const spiegelnName = (typ) => `${typ} spiegeln: Ascheseite und Schaltkasten auf die andere Längsseite`;

/**
 * Zugänglicher Name und Tooltip der Knöpfe „Gerät entfernen“ (DESIGN.md §21.3).
 * @param {string} typ
 * @returns {string}
 */
export const entfernenName = (typ) => `${typ} entfernen`;

/** @param {number} anzahl nicht aufgeführte Geräte @returns {string} */
export const weitereText = (anzahl) => `und ${anzahl} weitere`;

/** @param {number} anzahl offene Prüfhinweise @returns {string} */
export const offenText = (anzahl) => `${anzahl} offen`;

/**
 * Zähler unter dem Projekt-Feld, erst ab `projektZaehlerAb` Zeichen.
 * @param {number} anzahl
 * @returns {string}  leer unterhalb der Schwelle
 */
export function projektZaehler(anzahl) {
  if (anzahl < tokens.masse.projektZaehlerAb) return '';
  return `${anzahl} / ${tokens.masse.projektMaxZeichen}`;
}

/** @returns {string} Kopfleisten-Untertitel mit den Wandmaßen aus der Logik. */
export function untertitel() {
  return `Container-Wandmodule ${wandMassText()} (ISO 20′)`;
}

/**
 * Kurzname im Grundriss, z. B. „V2“ (Seitenbuchstabe wie in der 3D-Ansicht und Nummer).
 * @param {Konfiguration} konfig
 * @param {KantenId} kantenId
 * @returns {string}
 */
export function schemaKurzname(konfig, kantenId) {
  const [seite, nummer] = kantenName(konfig, kantenId).split(' ');
  return `${seite[0]}${nummer}`;
}

/**
 * Zugänglicher Name eines Abschnitts-Knopfs, z. B. „Vorne, Abschnitt 2 von 2: frei – Wand setzen“.
 * @param {Konfiguration} konfig
 * @param {KantenId} kantenId
 * @returns {string}
 */
export function schemaKnopfName(konfig, kantenId) {
  const zustand = istWand(konfig, kantenId) ? 'Wand – Wand entfernen' : 'frei – Wand setzen';
  return `${kantenNameLang(konfig, kantenId)}: ${zustand}`;
}

/**
 * Plattenmaß als Maßpaar für die Innenfläche des Grundrisses, z. B. „12,116 × 6,058 m“.
 * @param {Konfiguration} konfig
 * @returns {string}
 */
export function plattenMassText(konfig) {
  const s = berechneStueckliste(konfig);
  return formatiereMassPaar(s.plattenLaenge_m, s.plattenBreite_m);
}

/**
 * Ansage nach dem Setzen oder Entfernen einer Wand.
 * @param {Konfiguration} nachher
 * @param {KantenId} kantenId
 * @returns {string}
 */
export function ansageWand(nachher, kantenId) {
  const aktion = istWand(nachher, kantenId) ? 'Wand gesetzt' : 'Wand entfernt';
  const gesamt = kantenAbschnitte(nachher).length;
  return `${kantenName(nachher, kantenId)}: ${aktion}. ${anzahlWaende(nachher)} von ${gesamt} Wänden.`;
}

/**
 * Ansage nach „Alle Wände setzen“.
 * @param {number} neu  Anzahl neu gesetzter Wände
 * @param {Konfiguration} nachher
 * @returns {string}
 */
export function ansageAlleWaende(neu, nachher) {
  const anzahl = neu === 1 ? '1 Wand' : `${neu} Wände`;
  return `${anzahl} gesetzt. Alle ${kantenAbschnitte(nachher).length} Kanten haben eine Wand.`;
}

/**
 * Ansage nach einer Größenänderung, z. B. „Platte jetzt 3 × 1 Wandlängen, 18,174 × 6,058 m.“
 * @param {Konfiguration} nachher
 * @returns {string}
 */
export function ansageRaster(nachher) {
  return `Platte jetzt ${formatiereKennung(nachher.rasterX, nachher.rasterZ)} Wandlängen, ${plattenMassText(nachher)}.`;
}

// ---------------------------------------------------------------- Auftrag 2: Heiztechnik (DESIGN.md §12.2, §16)

/** @typedef {import('./geraete-auswahl.js').ModellInfo} ModellInfo */

const MAL = `${SCHMAL}×${SCHMAL}`;
const meter = (wert_m) => `${formatiereZahl(wert_m, 2)}${SCHMAL}m`;

/**
 * Hilfetext unter dem Wandlagen-Umschalter, z. B. „Raumhöhe außen 5,182 m“.
 * @param {Konfiguration} konfig
 * @returns {string}
 */
export function raumhoeheAussenText(konfig) {
  const abschnitt = kantenAbschnitte(konfig)[0].id;
  return `Raumhöhe außen ${formatiereLaenge(wandKoerper(konfig, abschnitt, wandLagen(konfig) - 1).maxY_m)}`;
}

/**
 * @param {Konfiguration} konfig
 * @returns {string}  z. B. „Jetzt 2 Wandlagen, Raumhöhe außen 5,182 m.“
 */
export function ansageLagen(konfig) {
  const lagen = wandLagen(konfig);
  return `Jetzt ${lagen} ${lagen === 1 ? 'Wandlage' : 'Wandlagen'}, ${raumhoeheAussenText(konfig)}.`;
}

/**
 * Vorschauzeilen zum gewählten Auswahl-Eintrag (§12.2): Einbringmaße und Raumhöhe, bei Kesseln zusätzlich das Aufstellmaß.
 * @param {ModellInfo} info
 * @returns {{ zeile1: string, zeile2: string | null, geschaetzt: boolean }}
 */
export function vorschauZeilen(info) {
  const raumhoehe = info.raumhoehe_mm === null ? '' : ` · Raumhöhe mind. ${info.raumhoehe_mm}${SCHMAL}mm`;
  const a = info.aufstellmass;
  const ungefaehr = info.einschubGeschaetzt ? '≈ ' : '';
  return {
    zeile1: `B × L × H ${info.zeile.masse}${raumhoehe}`,
    zeile2: a === null
      ? null
      : `Aufstellmaß B × L ${a.breite_mm}${MAL}${a.laenge_mm}${SCHMAL}mm · Länge mit Einschub und Gebläseseite ${ungefaehr}${a.gesamtLaenge_mm}${SCHMAL}mm`,
    geschaetzt: info.geschaetzt,
  };
}

/**
 * Einträge der Geräteliste in Reihenfolge der Geräte (§12.2, §16.1).
 * @param {Konfiguration} konfig
 * @returns {Array<{ index: number, titel: string, masse: string, geschaetzt: boolean, gehoertZu: string | null, warnung: boolean, name: string }>}
 */
export function listenEintraege(konfig) {
  const zeilen = geraeteZeilen(konfig);
  const offen = new Set(pruefhinweise(konfig).map((h) => h.index));
  const gehoertZu = new Map();
  for (const z of zuordnung(konfig)) {
    if (z.aschebehaelter !== null) gehoertZu.set(z.aschebehaelter, typName(zeilen[z.kessel]));
  }
  const namen = geraeteNamen(konfig);
  return zeilen.map((zeile) => {
    const kessel = gehoertZu.get(zeile.index) ?? null;
    const warnung = offen.has(zeile.index);
    const titel = nummerierterTitel(geraeteTitel(zeile), namen[zeile.index], typName(zeile));
    const teile = [
      titel.replace(' · ', ', '),
      zeile.masse,
      ...(zeile.geschaetzt ? ['Maße geschätzt'] : []),
      ...(kessel === null ? [] : [`gehört zu ${kessel}`]),
      ...(warnung ? ['Prüfhinweis offen'] : []),
    ];
    return {
      index: zeile.index,
      titel,
      masse: zeile.geschaetzt ? `≈ ${zeile.masse}` : zeile.masse,
      geschaetzt: zeile.geschaetzt,
      gehoertZu: kessel,
      warnung,
      name: teile.join(', '),
    };
  });
}

/**
 * @param {Konfiguration} konfig
 * @param {number} index
 * @returns {string}  z. B. „Abstand links 0,80 m · vorne 0,40 m“
 */
export function positionText(konfig, index) {
  const { links_m, vorne_m } = abstandZumInnenrand(konfig, index);
  return `Abstand links ${meter(links_m)} · vorne ${meter(vorne_m)}`;
}

/**
 * Seite der Aschetür, gesehen vom Einschub zum Gebläse (Entscheidung D1).
 * @param {Konfiguration} konfig
 * @param {number} index
 * @returns {'rechts'|'links'|null}  null bei Geräten ohne Ascheseite (Multizyklon, Aschebehälter)
 */
export function ascheseiteText(konfig, index) {
  const teil = geraeteTeile(konfig)[index];
  if (teil === undefined || teil.typ !== 'kessel') return null;
  return teil.gespiegelt ? 'links' : 'rechts';
}

/**
 * Schild am Mauszeiger über einem Gerät (nur Maus).
 * @param {Konfiguration} konfig
 * @param {number} index
 * @returns {string}  z. B. „RHK-AK 150 P – ziehen zum Verschieben“
 */
export function geraeteSchild(konfig, index) {
  return `${typName(geraeteZeilen(konfig)[index])} – ziehen zum Verschieben`;
}

const GERAETE_ANSAGEN = Object.freeze({
  eingesetzt: (typ) => `${typ} ins Haus gesetzt.`,
  ausgewaehlt: (typ) => `${typ} ausgewählt.`,
  gedreht: (typ) => `${typ} gedreht.`,
  entfernt: (typ) => `${typ} entfernt.`,
  gespiegelt: (typ) => `${typ} gespiegelt.`,
});

/**
 * Ansage zu einem Gerät (§16.4).
 * @param {'eingesetzt'|'ausgewaehlt'|'gedreht'|'entfernt'|'gespiegelt'} art
 * @param {string} typ
 * @returns {string}
 * @throws {RangeError} bei unbekannter Art
 */
export function ansageGeraet(art, typ) {
  if (!Object.hasOwn(GERAETE_ANSAGEN, art)) throw new RangeError(`Unbekannte Geräte-Ansage: ${String(art)}`);
  return GERAETE_ANSAGEN[art](typ);
}

/**
 * Ansage nach dem Verschieben (§16.4), z. B. „RHK-AK 150 P: links 0,90 m, vorne 0,40 m.“
 * @param {Konfiguration} konfig
 * @param {number} index
 * @returns {string}
 */
export function ansagePosition(konfig, index) {
  const { links_m, vorne_m } = abstandZumInnenrand(konfig, index);
  return `${typName(geraeteZeilen(konfig)[index])}: links ${meter(links_m)}, vorne ${meter(vorne_m)}.`;
}

/**
 * @param {Konfiguration} konfig
 * @returns {string | null}  „Puffer-Empfehlung: etwa 3.600 l (20 l je kW)“; null ohne Kessel
 */
export function pufferText(konfig) {
  const liter = pufferEmpfehlung_l(konfig);
  if (liter === null) return null;
  // 20 l je kW ist die Regel F8 (Fachwissen), die pufferEmpfehlung_l anwendet; hier steht sie nur im Satz.
  return `Puffer-Empfehlung: etwa ${formatiereZahl(liter, 0)}${SCHMAL}l (20${SCHMAL}l je kW)`;
}

/**
 * @param {string} typ
 * @returns {string}  Leiste in der 3D-Fläche am Handy
 */
export function auswahlLeisteText(typ) {
  return `${typ} ausgewählt · Werkzeuge ↓`;
}

/** Auswahl der PV-Montage (Reihenfolge der Knöpfe). */
export const PV_WAHL = Object.freeze([
  Object.freeze({ wert: null, text: 'Keine' }),
  Object.freeze({ wert: 'parallel', text: 'Parallel' }),
  Object.freeze({ wert: 'ostwest', text: 'Ost-West' }),
]);

/**
 * Hilfetext unter der PV-Auswahl: Anzahl, Leistung und Montage, sonst wozu die Auswahl dient.
 * @param {import('../logik/konfiguration.js').Konfiguration} konfig
 * @returns {string}
 */
export function pvHilfeText(konfig) {
  const pv = pvBelegung(konfig);
  if (pv === null) return 'Module auf Schienen über dem Trapezblech, dachparallel oder Ost-West aufgeständert.';
  const art = pv.art === 'ostwest' ? `Ost-West ${pv.neigung_grad}° aufgeständert` : `dachparallel ${pv.dachNeigung_grad}°`;
  const rand = formatiereZahl(pv.randabstand_m, 2);
  if (pv.anzahl === 0) return `Kein Platz für Module (${art}, ${rand}${SCHMAL}m Randabstand).`;
  return `${pv.anzahl} Module · ${formatiereZahl(pv.leistung_kWp, 2)}${SCHMAL}kWp · ${art}, ${rand}${SCHMAL}m Randabstand. Statik und Befestigung prüfen lassen.`;
}
