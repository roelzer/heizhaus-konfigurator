// Projektdatei und Projektkopf (Stufe 1 Profiprogramm, 21.12.2026). Die Datei kommt beim Öffnen von außen:
// alles Fremde wird geprüft, gekürzt und bereinigt; das Heizhaus geht durch dieselbe Prüfung wie ein Link.
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, startKonfiguration, setzeAlleWaende, setzeDach,
} from '../../src/logik/konfiguration.js';
import {
  normiereKopf, bereinigeText, bereinigeDatum, projektZeilen, erzeugeProjektDatei, liesProjektDatei,
  projektDateiname, ProjektDateiFehler, PROJEKT_ART, PROJEKT_VERSION,
} from '../../src/logik/projekt.js';

const JETZT = new Date(2026, 11, 21, 14, 5);
const HAUS = setzeDach(setzeAlleWaende(erzeugeKonfiguration(2, 1)), true);
const KOPF = { kunde: 'Nahwärme Musterdorf eG', ort: 'Musterdorf', projektNr: '26-104', bearbeiter: 'SR', planstand: 'B', datum: '2026-12-21' };
const VERTEILER = { id: 'pabc123', name: 'Verteiler 400 kW', kunde: 'Musterkunde', ort: 'Musterdorf', notiz: '', version: 3, verteiler: { version: 1, abgaenge: [] } };

const datei = (inhalt) => JSON.stringify(inhalt);
const gueltig = (zusatz = {}) => ({ art: PROJEKT_ART, version: 1, projekt: 'Heizhaus Nord', kopf: KOPF, heizhaus: 'v=1&r=1x1&w=&d=0', verteiler: null, ...zusatz });

describe('Projektkopf', () => {
  it('übernimmt gültige Angaben unverändert', () => {
    expect(normiereKopf(KOPF)).toEqual(KOPF);
  });

  it('fehlende, falsche oder fremde Felder werden leer; unbekannte Felder entfallen', () => {
    expect(normiereKopf({ kunde: 42, ort: null, fremd: 'x' })).toEqual({ kunde: '', ort: '', projektNr: '', bearbeiter: '', planstand: '', datum: '' });
    expect(normiereKopf(null).kunde).toBe('');
    expect(normiereKopf('kaputt').datum).toBe('');
  });

  it('Steuer- und Formatzeichen werden zu Leerzeichen, Leerraum zusammengefasst, Länge begrenzt', () => {
    expect(bereinigeText('  A\u0000B\u202EC\u2028D\n\tE  ', 50)).toBe('A B C D E');
    expect(normiereKopf({ planstand: 'ABCDEFGHIJKLMNOP' }).planstand).toHaveLength(12);
    expect(normiereKopf({ kunde: 'ä'.repeat(200) }).kunde).toHaveLength(80);
    // Zeichen außerhalb der Grundebene werden nicht zerschnitten
    expect(Array.from(bereinigeText('😀'.repeat(5), 3))).toHaveLength(3);
  });

  it('Datum nur als echtes Kalenderdatum JJJJ-MM-TT', () => {
    expect(bereinigeDatum('2026-12-21')).toBe('2026-12-21');
    expect(bereinigeDatum('2026-02-30')).toBe('');
    expect(bereinigeDatum('21.12.2026')).toBe('');
    expect(bereinigeDatum('1899-01-01')).toBe('');
    expect(bereinigeDatum(20261221)).toBe('');
  });

  it('Projektzeilen fürs Schriftfeld: nur ausgefüllte Angaben, höchstens zwei Zeilen', () => {
    expect(projektZeilen(KOPF)).toEqual([
      'Kunde: Nahwärme Musterdorf eG · Ort: Musterdorf',
      'Projekt-Nr. 26-104 · Planstand B vom 21.12.2026 · Bearbeiter: SR',
    ]);
    expect(projektZeilen({})).toEqual([]);
    expect(projektZeilen({ datum: '2026-12-21' })).toEqual(['Stand 21.12.2026']);
    expect(projektZeilen({ ort: 'Musterdorf', planstand: 'A' })).toEqual(['Ort: Musterdorf', 'Planstand A']);
  });
});

describe('Projektdatei speichern und öffnen', () => {
  it('Rundweg: Heizhaus, Projektname, Kopf und Verteiler kommen unverändert zurück', () => {
    const inhalt = erzeugeProjektDatei({ projektname: 'Heizhaus Nord', kopf: KOPF, konfig: HAUS, verteiler: VERTEILER, jetzt: JETZT });
    expect(inhalt.art).toBe(PROJEKT_ART);
    expect(inhalt.version).toBe(PROJEKT_VERSION);
    const p = liesProjektDatei(datei(inhalt));
    expect(p.projektname).toBe('Heizhaus Nord');
    expect(p.kopf).toEqual(KOPF);
    expect(p.adresse.status).toBe('ok');
    expect(p.adresse.konfig).toEqual(HAUS);
    expect(p.verteiler).toEqual(VERTEILER);
  });

  it('ohne Verteiler: verteiler ist null', () => {
    const inhalt = erzeugeProjektDatei({ projektname: '', kopf: {}, konfig: startKonfiguration(), jetzt: JETZT });
    expect(liesProjektDatei(datei(inhalt)).verteiler).toBeNull();
  });

  it.each([
    ['leer', ''],
    ['kein JSON', '{kaputt'],
    ['Liste', '[]'],
    ['falsche Art', datei(gueltig({ art: 'verteiler-konfigurator' }))],
    ['keine Version', datei(gueltig({ version: 'eins' }))],
    ['Heizhaus fehlt', datei(gueltig({ heizhaus: undefined }))],
    ['Verteiler ohne Inhalt', datei(gueltig({ verteiler: { name: 'x' } }))],
    ['Verteiler als Text', datei(gueltig({ verteiler: 'x' }))],
    ['Verteiler mit Füllstoff (Speicher füllen, S-001)', datei(gueltig({ verteiler: { verteiler: { version: 1, f: 'x'.repeat(1024 * 1024) } } }))],
    ['Verteiler in fremdem Format', datei(gueltig({ verteiler: { name: 'x', verteiler: { version: 2 } } }))],
  ])('keine lesbare Projektdatei (%s) → verständlicher Fehler, keine Ausnahme anderer Art', (_, text) => {
    expect(() => liesProjektDatei(text)).toThrow(ProjektDateiFehler);
  });

  it('neuere Dateiversion wird abgelehnt statt falsch gelesen', () => {
    expect(() => liesProjektDatei(datei(gueltig({ version: PROJEKT_VERSION + 1 })))).toThrow(/neueren Version/);
  });

  it('zu große Datei wird abgelehnt, bevor sie zerlegt wird', () => {
    expect(() => liesProjektDatei(' '.repeat(5 * 1024 * 1024 + 1))).toThrow(/zu groß/);
  });

  it('manipuliertes Heizhaus → Startkonfiguration mit Status „ungueltig“ (wie ein kaputter Link)', () => {
    const p = liesProjektDatei(datei(gueltig({ heizhaus: 'v=9&r=9x9' })));
    expect(p.adresse.status).toBe('ungueltig');
    expect(p.adresse.konfig).toEqual(startKonfiguration());
  });

  it('Verteiler-Id „__proto__“ oder mit Sonderzeichen wird verworfen; fremder Text gekürzt', () => {
    const p = liesProjektDatei(datei(gueltig({ verteiler: { ...VERTEILER, id: '__proto__', name: 'x'.repeat(500) } })));
    expect(p.verteiler.id).toBeNull();
    expect(p.verteiler.name).toHaveLength(120);
    expect(liesProjektDatei(datei(gueltig({ verteiler: { ...VERTEILER, id: '../a' } }))).verteiler.id).toBeNull();
  });

  it('Projektkopf aus der Datei wird bereinigt', () => {
    const p = liesProjektDatei(datei(gueltig({ kopf: { kunde: '<img src=x onerror=alert(1)>\u0007', datum: '2026-13-01' } })));
    expect(p.kopf.kunde).toBe('<img src=x onerror=alert(1)>');
    expect(p.kopf.datum).toBe('');
  });
});

describe('Dateiname der Projektdatei', () => {
  it('Projekt-Nr. und Planstand, sonst Raster; nur sichere Zeichen', () => {
    expect(projektDateiname(KOPF, HAUS, JETZT)).toBe('heizhausprojekt_26-104_B_2026-12-21.json');
    expect(projektDateiname({}, HAUS, JETZT)).toBe('heizhausprojekt_2x1_2026-12-21.json');
    expect(projektDateiname({ projektNr: '../../etc/passwd', planstand: 'Ä 1' }, HAUS, JETZT)).toBe('heizhausprojekt_etc-passwd_Ae-1_2026-12-21.json');
    expect(projektDateiname({ projektNr: 'Müller Straße' }, HAUS, JETZT)).toBe('heizhausprojekt_Mueller-Strasse_2026-12-21.json');
    expect(projektDateiname({ projektNr: '///' }, HAUS, JETZT)).toBe('heizhausprojekt_2x1_2026-12-21.json');
  });
});
