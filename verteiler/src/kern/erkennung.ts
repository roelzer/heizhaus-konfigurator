/**
 * Verteiler-Vorschlag aus Unterlagen: liest aus Texten (Aufgabenzettel, Schema, Plan-Beschriftungen, IFC-Namen)
 * Abgänge mit Art, Anzahl, Leistung, Nennweite und Spreizung sowie Raumhöhe, Wandlänge und Temperaturen.
 *
 * Grundsatz: lieber nichts erkennen als falsch. Ein Textstück wird nur dann zum Abgang, wenn es kurz ist und ein
 * eindeutiges Stichwort enthält. Sätze mit Leistungsangaben ohne Stichwort, Bereichsangaben („bis 100 kW“) oder
 * lange Sätze landen in `unklar` und werden dem Konstrukteur gezeigt, nicht übernommen.
 * Reine Logik ohne Browser – die Textgewinnung aus Dateien steht in src/plan/textauslesen.ts.
 */
import { DN_REIHE, type AbgangArt, type Nennweite, type Verteiler } from './modell';
import { standardPumpe } from './aenderungen';
import { abgangDn } from './hydraulik';
import { abgang as neuerAbgangAus, basis } from './vorlagen';

/** ocr: Text stammt aus der Texterkennung (Foto, Scan) – dann gelten strengere Regeln, weil Bildschirmfotos und
 *  Pläne viel Beiwerk liefern und Zeichen falsch gelesen sein können. */
export interface Quelltext { datei: string; text: string; ocr?: boolean }

export interface ErkannterAbgang {
  name: string;
  art: AbgangArt;
  /** Wärmepumpe, Festbrennstoff-Kessel, Netz … – steuert Spreizung und Armaturen */
  typ: 'festbrennstoff' | 'waermepumpe' | 'kessel' | 'bhkw' | 'solar' | 'netz' | 'heizkreis' | 'warmwasser' | 'puffer' | 'reserve' | 'sonstiges';
  anzahl: number;
  leistung_kW: number | null;
  dn: Nennweite | null;
  spreizung_K: number | null;
  /** Originaltext und Datei, aus der der Abgang stammt */
  quelle: string;
  datei: string;
}

export interface Erkennung {
  abgaenge: ErkannterAbgang[];
  raumhoehe_mm: number | null;
  wandlaenge_mm: number | null;
  raumbreite_mm: number | null;
  vorlauf_C: number | null;
  ruecklauf_C: number | null;
  /** Textstellen mit Leistung oder Stückzahl, die bewusst nicht übernommen wurden */
  unklar: { text: string; datei: string; grund: string }[];
  /** Hinweise zu Dateien, die nichts beitragen konnten */
  hinweise: string[];
}

type Typ = ErkannterAbgang['typ'];
/** Stichwörter → Art und Typ. Reihenfolge zählt: das erste passende Stichwort gewinnt. */
const STICHWORTE: { muster: RegExp; art: AbgangArt; typ: Typ }[] = [
  { muster: /\breserve\b/i, art: 'reserve', typ: 'reserve' },
  { muster: /puffer|schichtenspeicher|pufferspeicher/i, art: 'puffer', typ: 'puffer' },
  { muster: /w(ä|ae)rmepumpe|\bwp\b|luft[-\s]?wasser|sole[-\s]?wasser/i, art: 'erzeuger', typ: 'waermepumpe' },
  { muster: /heizomat|hackgut|hackschnitzel|pellet|st(ü|ue)ckholz|holzkessel|biomasse|holzvergaser|scheitholz/i, art: 'erzeuger', typ: 'festbrennstoff' },
  { muster: /\bbhkw\b|blockheizkraftwerk/i, art: 'erzeuger', typ: 'bhkw' },
  { muster: /solar|solarthermie/i, art: 'erzeuger', typ: 'solar' },
  { muster: /kessel|brenner|spitzenlast|erzeuger|w(ä|ae)rmeerzeuger|gasheizung|(ö|oe)lheizung/i, art: 'erzeuger', typ: 'kessel' },
  { muster: /netz|nahw(ä|ae)rme|fernw(ä|ae)rme|netzabgang|netzpumpe/i, art: 'verbraucher', typ: 'netz' },
  { muster: /warmwasser|trinkwasser|\btww\b|\bww\b|brauchwasser/i, art: 'verbraucher', typ: 'warmwasser' },
  { muster: /heizkreis|\bhk\b|fu(ß|ss)boden|radiator|heizk(ö|oe)rper|l(ü|ue)ftung|lufterhitzer|halle|werkstatt|wohnhaus|b(ü|ue)ro|stall|trocknung|verbraucher/i, art: 'verbraucher', typ: 'heizkreis' },
];

/** Bereichs- und Bedingungswörter: Ein Satz damit beschreibt keinen bestimmten Abgang („alle Kessel bis 100 kW“). */
const BEDINGUNG = /\b(bis|ab|alle|max\.?|maximal|min\.?|mindestens|je|pro|ca\.?\s*bis|oder|ohne|kein|keine)\b/i;
/** Wörter aus Plan- und Schriftköpfen, die neben einem Stichwort stehen, ohne einen Abgang zu meinen */
const NEBENWOERTER = /berater|nummer|\bnr\b|typ|datenblatt|hersteller|zeichnung|kunde|montage|anleitung|vorgabe|hinweis|info|seite|blatt|plan|schema|raum\b|leistung|spreizung|nennweite|bezeichnung|ansicht/i;
const ZAHL = String.raw`(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?`;

function zahl(ganz: string, nachkomma?: string): number {
  return Number(ganz.replace(/\./g, '') + (nachkomma ? '.' + nachkomma : ''));
}

/** Länge mit Einheit → mm, z. B. „3,50 m“ → 3500 */
function laenge_mm(wert: number, einheit: string): number {
  const e = einheit.toLowerCase();
  return Math.round(e === 'm' ? wert * 1000 : e === 'cm' ? wert * 10 : wert);
}

function suche(text: string, vorne: string): number | null {
  const re = new RegExp(String.raw`(?:${vorne})\s*(?:[:=]|von|ca\.?)?\s*${ZAHL}\s*(mm|cm|m)\b`, 'i');
  const m = re.exec(text);
  if (!m) return null;
  const w = laenge_mm(zahl(m[1], m[2]), m[3]);
  return w > 0 && w < 100_000 ? w : null;
}

/** Obergrenzen, damit präparierte Dateien die Erkennung nicht ausbremsen (Regex-Laufzeit wächst mit der Zeilenlänge) */
export const MAX_TEXT_ZEICHEN = 2_000_000;
export const MAX_ZEILE_ZEICHEN = 500;

function normalisiere(t: string): string {
  return t.slice(0, MAX_TEXT_ZEICHEN)
    .replace(/\u00a0/g, ' ').replace(/[×✕]/g, 'x').replace(/[–—]/g, '-').replace(/[ \t]+/g, ' ')
    .split(/\r?\n/).map((z) => z.slice(0, MAX_ZEILE_ZEICHEN)).join('\n');
}

/** Zerlegt einen Text in Kandidaten für Abgänge: Zeilen, dann Aufzählungen mit Komma, Semikolon, „und“, „+“. */
function stuecke(text: string): string[] {
  return text.split(/\r?\n/)
    .flatMap((z) => z.split(/;|(?<!\d),|,(?!\d)|\s+und\s+|\s\+\s/i))
    // „1x Pufferspeicher 1x Netzabgang“: neue Stückzahl mitten in der Zeile beginnt einen neuen Abgang
    .flatMap((z) => z.split(/\s+(?=\d{1,2}\s*(?:x|stk\.?|st(?:ü|ue)ck)\s+\S)/i))
    .map((s) => s.replace(/^[\s•\-*·]+/, '').replace(/[\s.]+$/, '').trim())
    .filter((s) => s.length > 0);
}

function naechsteDn(n: number): Nennweite | null {
  return (DN_REIHE as readonly number[]).includes(n) ? (n as Nennweite) : null;
}

/** Ein Textstück auswerten: Abgang, unklar (mit Grund) oder bedeutungslos (null). */
function werteAus(s: string, datei: string, ocr = false): { abgang?: ErkannterAbgang; unklar?: string } | null {
  // Links darf keine weitere Ziffer, kein Punkt, Komma, Strich oder Schrägstrich stehen: „1.5 MW“, „12.5 kW“,
  // „1 400 kW“ oder „100-150 kW“ würden sonst nur zum Teil gelesen.
  const leistung = new RegExp(String.raw`(?<![\d.,/\-–]\s*)${ZAHL}\s*(kW|MW)\b`, 'i').exec(s);
  if (/\d\s*(?:-|–|\/|bis)\s*\d[\d.,]*\s*(?:kW|MW)\b/i.test(s)) return { unklar: 'Leistungsbereich („100–150 kW“), kein bestimmter Wert' };
  if (!leistung && /\d\s*(?:kW|MW)\b/i.test(s)) return { unklar: 'Leistungsangabe nicht eindeutig lesbar (z. B. Dezimalpunkt oder Leerzeichen in der Zahl)' };
  const anzahlM = /^(\d{1,2})\s*(?:x|stk\.?|st(ü|ue)ck)\s*/i.exec(s);
  const stich = STICHWORTE.find((w) => w.muster.test(s));
  if (!stich) return leistung || anzahlM ? { unklar: 'kein bekanntes Stichwort (Kessel, Wärmepumpe, Puffer, Netz, Heizkreis …)' } : null;
  // nur echte Wörter zählen, nicht Zahlen und Einheiten („120 kW DN 65 ΔT 15 K“)
  const woerter = s.split(/\s+/).filter((w) => /[a-zäöüß]{3,}/i.test(w) && !/^(kW|MW|DN)$/i.test(w)).length;
  if (woerter > (ocr ? 3 : 6)) return { unklar: 'Satz zu lang für eine eindeutige Abgangsangabe' };
  // Texterkennung: Erzeuger und Verbraucher in einem Stück („Wärmepumpe 50 kW Heizkreis 2“) sind meist zusammengeklebte
  // Zeilen eines Bildschirmfotos. In getipptem Text ist „Kessel Halle 400 kW“ dagegen ein Kessel (erstes Stichwort gewinnt).
  const arten = new Set(STICHWORTE.filter((w) => w.muster.test(s)).map((w) => w.art));
  if (ocr && arten.size > 1) return { unklar: 'Erzeuger und Verbraucher (oder Puffer) in einem Textstück – nicht zuordenbar' };
  if (ocr && /[^\p{L}\p{N}\s.,/°\-–:+%Δ]/u.test(s)) return { unklar: 'Texterkennung unsicher (Sonderzeichen im Text) – bitte prüfen' };
  // einzelne Buchstaben-Reste („v C“) sind typisch für falsch gelesene Bildschirmfotos
  if (ocr && s.split(/\s+/).some((w) => /^\p{L}{1,2}$/u.test(w) && !/^(x|kW|MW|DN|K|VL|RL|HK|WP|WW)$/i.test(w))) {
    return { unklar: 'Texterkennung unsicher (Zeichenreste im Text) – bitte prüfen' };
  }
  if (BEDINGUNG.test(s)) return { unklar: 'Bereichs- oder Bedingungsangabe („bis“, „alle“, „max.“ …), kein bestimmter Abgang' };
  const dnM = /\bDN\s*(\d{2,3})\b/i.exec(s);
  // Nur ein Stichwort ohne Zahlen („Reserve“, „Pufferspeicher“) gilt nur als kurze, schlichte Angabe –
  // „Kessel Nr.:“ oder „Heizomat - Fachberater“ aus einem Plankopf sind keine Abgänge.
  if (!leistung && !anzahlM && !dnM && (woerter > 3 || /[:!?]/.test(s) || /\d/.test(s) || NEBENWOERTER.test(s))) return null;
  const anzahl = anzahlM ? Math.max(1, Math.min(20, Number(anzahlM[1]))) : 1;
  let kW: number | null = null;
  if (leistung) {
    kW = zahl(leistung[1], leistung[2]) * (leistung[3].toLowerCase() === 'mw' ? 1000 : 1);
    if (!(kW > 0 && kW <= 20_000)) kW = null;
  }
  const sprM = /(?:Δ\s*T|delta\s*T|spreizung)\s*[:=]?\s*(\d{1,2})\s*K\b/i.exec(s);
  const name = s.replace(/^(\d{1,2})\s*(?:x|stk\.?|st(ü|ue)ck)\s*/i, '').replace(/\s+/g, ' ').trim().slice(0, 60);
  return {
    abgang: {
      name, art: stich.art, typ: stich.typ, anzahl, leistung_kW: kW,
      dn: dnM ? naechsteDn(Number(dnM[1])) : null,
      spreizung_K: sprM ? Number(sprM[1]) : null,
      quelle: s, datei,
    },
  };
}

export function erkenneAusTexten(quellen: Quelltext[]): Erkennung {
  const e: Erkennung = { abgaenge: [], raumhoehe_mm: null, wandlaenge_mm: null, raumbreite_mm: null, vorlauf_C: null, ruecklauf_C: null, unklar: [], hinweise: [] };
  /** Angabe → Datei, in der sie zuerst stand */
  const gesehen = new Map<string, string>();
  for (const q of quellen) {
    const text = normalisiere(q.text);
    e.raumhoehe_mm ??= suche(text, String.raw`decken\s*-?\s*h(?:ö|oe)he|raumh(?:ö|oe)he|lichte\s+(?:raum)?h(?:ö|oe)he|h(?:ö|oe)he\s+(?:des\s+)?raum(?:es|s)?`);
    e.wandlaenge_mm ??= suche(text, String.raw`(?:freie\s+)?wandl(?:ä|ae)nge|freie\s+wand(?:fl(?:ä|ae)che)?|l(?:ä|ae)nge\s+(?:der\s+)?wand`);
    e.raumbreite_mm ??= suche(text, String.raw`raumbreite|breite`);
    if (e.vorlauf_C === null) {
      const t = /\b(\d{2,3})\s*\/\s*(\d{2,3})\s*°\s*C\b/.exec(text) ?? /\bVL\s*(\d{2,3})\s*°?\s*C?\s*\/?\s*RL\s*(\d{2,3})\s*°?\s*C\b/i.exec(text);
      if (t && Number(t[1]) > Number(t[2]) && Number(t[1]) <= 130) { e.vorlauf_C = Number(t[1]); e.ruecklauf_C = Number(t[2]); }
    }
    let vonDatei = 0;
    for (const s of stuecke(text)) {
      if (s.length > 200) continue;
      const r = werteAus(s, q.datei, q.ocr === true);
      if (!r) continue;
      if (r.unklar) {
        if (e.unklar.length < 60 && !e.unklar.some((u) => u.text === s)) e.unklar.push({ text: s, datei: q.datei, grund: r.unklar });
        continue;
      }
      const a = r.abgang!;
      // dieselbe Angabe aus zwei Unterlagen (z. B. Zettel und Schema) nur einmal
      const schluessel = `${a.name.toLowerCase()}|${a.leistung_kW ?? ''}`;
      // gleiche Zeile in derselben Unterlage sind zwei Abgänge, aus einer anderen Unterlage dieselbe Angabe
      const frueher = gesehen.get(schluessel);
      if (frueher !== undefined && frueher !== q.datei) continue;
      gesehen.set(schluessel, q.datei);
      e.abgaenge.push(a);
      vonDatei++;
    }
    if (!vonDatei && !text.trim()) e.hinweise.push(`${q.datei}: kein Text gefunden.`);
  }
  return e;
}

export interface Vorschlag { verteiler: Verteiler; annahmen: string[] }

const fmt = (x: number) => x.toLocaleString('de-DE', { maximumFractionDigits: 2 });

/** Baut aus der Erkennung einen vollständigen Verteiler. Jede Ergänzung, die nicht im Text stand, wird als Annahme genannt. */
export function verteilerAusErkennung(e: Erkennung, name = 'Verteiler (Vorschlag)'): Vorschlag {
  const v = basis(name);
  const annahmen: string[] = [];
  const liste = e.abgaenge.flatMap((a) => Array.from({ length: a.anzahl }, (_, i) => ({ ...a, name: a.anzahl > 1 ? `${a.name} ${i + 1}` : a.name })));
  const erzeuger = liste.filter((a) => a.art === 'erzeuger');
  const summeErz = erzeuger.reduce((s, a) => s + (a.leistung_kW ?? 0), 0);
  const groessterErz = Math.max(0, ...erzeuger.map((a) => a.leistung_kW ?? 0));
  const verbrOhne = liste.filter((a) => a.art === 'verbraucher' && a.leistung_kW === null);
  const summeVerbrBekannt = liste.filter((a) => a.art === 'verbraucher').reduce((s, a) => s + (a.leistung_kW ?? 0), 0);
  const spreizungText = e.vorlauf_C !== null && e.ruecklauf_C !== null ? e.vorlauf_C - e.ruecklauf_C : null;
  if (e.vorlauf_C !== null) v.vorlauf_C = e.vorlauf_C;

  v.abgaenge = liste.map((a, i) => {
    let kW = a.leistung_kW;
    if (kW === null) {
      if (a.art === 'puffer' && groessterErz > 0) {
        kW = groessterErz;
        annahmen.push(`${a.name}: Leistung nicht angegeben – ${fmt(kW)} kW wie der größte Erzeuger angenommen.`);
      } else if (a.art === 'verbraucher' && verbrOhne.length === 1 && summeErz - summeVerbrBekannt > 0) {
        kW = summeErz - summeVerbrBekannt;
        annahmen.push(summeVerbrBekannt > 0
          ? `${a.name}: Leistung nicht angegeben – Summe der Erzeuger abzüglich der übrigen Verbraucher (${fmt(summeErz)} − ${fmt(summeVerbrBekannt)} = ${fmt(kW)} kW) angenommen.`
          : `${a.name}: Leistung nicht angegeben – Summe der Erzeuger (${fmt(kW)} kW) angenommen.`);
      } else if (a.art !== 'reserve') {
        kW = 0;
        annahmen.push(`${a.name}: Leistung nicht angegeben und nicht ableitbar – bitte eintragen (0 kW gesetzt).`);
      } else kW = 0;
    }
    let spreizung = a.spreizung_K ?? null;
    if (spreizung === null) {
      if (a.typ === 'waermepumpe') { spreizung = 7; annahmen.push(`${a.name}: Spreizung 7 K für Wärmepumpe angenommen.`); }
      else if (spreizungText !== null) spreizung = spreizungText;
      else if (a.typ === 'netz') { spreizung = 25; annahmen.push(`${a.name}: Spreizung 25 K für den Netzabgang angenommen.`); }
      else spreizung = 20;
    }
    const ab = neuerAbgangAus(`a${i + 1}`, a.name, a.art, kW, { spreizung_K: spreizung, dn: a.dn });
    if (a.art === 'erzeuger' || a.art === 'verbraucher') {
      ab.pumpe = { ...standardPumpe(ab), ruecklaufanhebung: a.typ === 'festbrennstoff' || a.typ === 'kessel' };
    }
    if (a.typ === 'netz') {
      ab.armaturen = { ...ab.armaturen, waermemengenzaehler: true, manometer: true, schmutzfaenger: true };
      if (ab.pumpe) ab.pumpe = { ...ab.pumpe, doppelpumpe: true };
      annahmen.push(`${a.name}: Netzabgang mit Doppelpumpe, Wärmemengenzähler, Manometer und Schmutzfänger wie im Beispiel-Heizhaus.`);
    }
    return ab;
  });

  // Reserve ohne DN: so groß wie der größte andere Abgang
  const groessteDn = Math.max(0, ...v.abgaenge.filter((a) => a.art !== 'reserve').map((a) => abgangDn(a)));
  for (const ab of v.abgaenge) {
    if (ab.art === 'reserve' && ab.dn === null && groessteDn > 0) {
      ab.dn = groessteDn as Nennweite;
      annahmen.push(`${ab.name}: Nennweite DN ${groessteDn} wie der größte Abgang angenommen.`);
    }
  }
  if (e.raumhoehe_mm !== null) v.raum = { ...v.raum, hoehe_mm: e.raumhoehe_mm };
  else annahmen.push(`Raumhöhe nicht gefunden – ${fmt(v.raum.hoehe_mm / 1000)} m angenommen.`);
  if (e.wandlaenge_mm !== null) v.raum = { ...v.raum, wandlaenge_mm: e.wandlaenge_mm };
  else annahmen.push(`Freie Wandlänge nicht gefunden – ${fmt(v.raum.wandlaenge_mm / 1000)} m angenommen.`);
  if (e.raumbreite_mm !== null) {
    annahmen.push(`Raumbreite ${fmt(e.raumbreite_mm / 1000)} m gefunden – nicht als Wandlänge übernommen (Lage des Verteilers im Raum bitte im Kundenplan prüfen).`);
  }
  return { verteiler: v, annahmen };
}
