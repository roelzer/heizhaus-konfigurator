// Feste Beschriftungen, Ansagen und Anzeigeformeln Auftrag 2 (docs/DESIGN.md §12.2, §16.1, §16.4, §16.5, §20.6, wörtlich).
// Stände entstehen über die Logik-Funktionen; erwartet werden feste Texte von Hand. U+202F steht als  .
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, fuegeGeraetEin, setzeLagen, startKonfiguration,
} from '../../src/logik/konfiguration.js';
import { modellInfo } from '../../src/oberflaeche/geraete-auswahl.js';
import { eintrag } from '../../src/katalog/katalog.js';
import {
  TEXT, raumhoeheAussenText, ansageLagen, vorschauZeilen, listenEintraege, positionText, ascheseiteText,
  geraeteSchild, ansageGeraet, ansagePosition, pufferText, auswahlLeisteText,
} from '../../src/oberflaeche/oberflaechen-texte.js';

const S = ' ';
const MAL = `${S}×${S}`;
// Übergang Auftrag 3 (AE-42): Kesselname aus dem Katalog („RHK-AK 150 P“ heute, „Heizkessel 150 kW“ nach A3-T1).
const AK150 = eintrag('ak150').bezeichnung;
/** Name mit Leistung: alter Name „RHK-AK 150 P{trenner}150 kW“; neuer Name „Heizkessel 150 kW“ steht allein (DESIGN §22.6). */
const AK150_MIT_KW = (trenner) => (AK150.startsWith('Heizkessel ') ? AK150 : `${AK150}${trenner}150${S}kW`);
/** Übergang A3-T3 (DESIGN §22.6): die Vorschau-Maßzeile bekommt klein „Typ RHK-AK 150 P“; geprüft wird der Rest wörtlich. */
const ohneTyp = (text) => text.replace(/ · Typ RHK-AK 150 P|Typ RHK-AK 150 P · |Typ RHK-AK 150 P/, '');

function haus(rasterX, rasterZ, geraete, lagen = 1) {
  let k = setzeLagen(erzeugeKonfiguration(rasterX, rasterZ), lagen);
  for (const g of geraete) {
    const ergebnis = fuegeGeraetEin(k, { drehung: 0, ...g }, k.geraete?.length ?? 0);
    if (!ergebnis.ok) throw new Error(`Testaufbau: ${g.modell} nicht einsetzbar (${ergebnis.grund})`);
    k = ergebnis.konfig;
  }
  return k;
}

describe('Wandlagen (A22)', () => {
  // Rot, wenn die Raumhöhe nicht mit der Lagenzahl wächst.
  it('test_a22_hilfetext: „Raumhöhe außen 2,591 m“ bei 1 Lage, „5,182 m“ bei 2 Lagen', () => {
    expect(raumhoeheAussenText(startKonfiguration())).toBe(`Raumhöhe außen 2,591${S}m`);
    expect(raumhoeheAussenText(setzeLagen(startKonfiguration(), 2))).toBe(`Raumhöhe außen 5,182${S}m`);
  });

  it('test_a22_ansage: „Jetzt 2 Wandlagen, Raumhöhe außen 5,182 m.“, bei 1 Lage in der Einzahl', () => {
    expect(ansageLagen(setzeLagen(startKonfiguration(), 2))).toBe(`Jetzt 2 Wandlagen, Raumhöhe außen 5,182${S}m.`);
    expect(ansageLagen(startKonfiguration())).toBe(`Jetzt 1 Wandlage, Raumhöhe außen 2,591${S}m.`);
  });

  it('test_a22_beschriftungen: Knöpfe und Namen wörtlich aus §16.1', () => {
    expect([TEXT.abschnittHeiztechnik, TEXT.wandlagen, TEXT.wandlageEine, TEXT.wandlagenZwei])
      .toEqual(['4 Heiztechnik', 'Wandlagen', '1 Wandlage', '2 Wandlagen']);
  });
});

describe('Vorschau zum gewählten Gerät (§12.2, §16.1)', () => {
  it('test_a14_vorschau_kessel: erste Zeile mit Raumhöhe, zweite Zeile Aufstellmaß mit Gesamtlänge', () => {
    const v = vorschauZeilen(modellInfo('ak150'));
    expect(ohneTyp(v.zeile1)).toBe(`B × L × H 1400${MAL}2180${MAL}1780${S}mm · Raumhöhe mind. 2550${S}mm`);
    expect(ohneTyp(v.zeile2)).toBe(`Aufstellmaß B × L 1562${MAL}2380${S}mm · Länge mit Einschub und Gebläseseite 4508${S}mm`);
    expect(v.geschaetzt).toBe(false);
  });

  it('test_a14_vorschau_asche: ohne Raumhöhe und ohne zweite Zeile, geschätzt gekennzeichnet', () => {
    const v = vorschauZeilen(modellInfo('at400'));
    expect(v.zeile1).toBe(`B × L × H 800${MAL}1000${MAL}900${S}mm`);
    expect(v.zeile2).toBeNull();
    expect(v.geschaetzt).toBe(true);
    expect(vorschauZeilen(modellInfo('mc202')).zeile1).toBe(`B × L × H 910${MAL}1023${MAL}1940${S}mm · Raumhöhe mind. 2800${S}mm`);
  });
});

describe('Geräteliste (§12.2, §16.1)', () => {
  it('test_a17_liste: Titel, Maße, zugeordneter Behälter „gehört zu“, Warnung, zugänglicher Name', () => {
    const k = haus(2, 1, [
      { modell: 'ak150', x_dm: 0, z_dm: 0 },
      { modell: 'at400', x_dm: 6, z_dm: 12 },
    ]);
    const [kessel, behaelter] = listenEintraege(k);
    expect(kessel).toEqual({
      index: 0,
      titel: AK150_MIT_KW(' · '),
      masse: `1400${MAL}2180${MAL}1780${S}mm`,
      geschaetzt: false,
      gehoertZu: null,
      warnung: true,
      name: `${AK150_MIT_KW(', ')}, 1400${MAL}2180${MAL}1780${S}mm, Prüfhinweis offen`,
    });
    expect(behaelter).toEqual({
      index: 1,
      titel: 'Aschebehälter 400 l',
      masse: `≈ 800${MAL}1000${MAL}900${S}mm`,
      geschaetzt: true,
      gehoertZu: AK150,
      warnung: false,
      name: `Aschebehälter 400 l, 800${MAL}1000${MAL}900${S}mm, Maße geschätzt, gehört zu ${AK150}`,
    });
  });
});

describe('Position, Seite und Ansagen (§12.2, §16.4, §19)', () => {
  it('test_a17_position: „Abstand links 0,71 m · vorne 0,68 m“ mit zwei Nachkommastellen', () => {
    const k = haus(2, 1, [{ modell: 'at40', x_dm: -50, z_dm: 20 }]);
    expect(positionText(k, 0)).toBe(`Abstand links 0,71${S}m · vorne 0,68${S}m`);
    expect(ansagePosition(k, 0)).toBe(`Aschebehälter 40 l: links 0,71${S}m, vorne 0,68${S}m.`);
  });

  it('test_d1_ascheseite: nur bei Kesseln, „rechts“ ungespiegelt, „links“ gespiegelt', () => {
    const k = haus(2, 1, [{ modell: 'ak30', x_dm: 0, z_dm: 0 }, { modell: 'at40', x_dm: 30, z_dm: 0 }, { modell: 'ak30', x_dm: -30, z_dm: 0, gespiegelt: true }]);
    expect(ascheseiteText(k, 0)).toBe('rechts');
    expect(ascheseiteText(k, 1)).toBeNull();
    expect(ascheseiteText(k, 2)).toBe('links');
    expect([TEXT.ascheseite, TEXT.ascheseiteTooltip, TEXT.spiegeln, TEXT.spiegelnTooltip])
      .toEqual(['Ascheseite', 'Rechts oder links, gesehen vom Einschub zum Gebläse.', 'Spiegeln', 'Ascheseite wechseln (S)']);
  });

  it('test_a17_schild_und_ansagen: Zeiger-Schild, Ansagen zu Gerät und Auswahlleiste', () => {
    const k = haus(2, 1, [{ modell: 'ak150', x_dm: 0, z_dm: 0 }]);
    expect(geraeteSchild(k, 0)).toBe(`${AK150} – ziehen zum Verschieben`);
    expect(ansageGeraet('eingesetzt', 'RHK-AK 150 P')).toBe('RHK-AK 150 P ins Haus gesetzt.');
    expect(ansageGeraet('ausgewaehlt', 'RHK-AK 150 P')).toBe('RHK-AK 150 P ausgewählt.');
    expect(ansageGeraet('gedreht', 'RHK-AK 150 P')).toBe('RHK-AK 150 P gedreht.');
    expect(ansageGeraet('entfernt', 'RHK-AK 150 P')).toBe('RHK-AK 150 P entfernt.');
    expect(ansageGeraet('gespiegelt', 'RHK-AK 150 P')).toBe('RHK-AK 150 P gespiegelt.');
    expect(() => ansageGeraet('verschoben', 'X')).toThrow(RangeError);
    expect(auswahlLeisteText('RHK-AK 150 P')).toBe('RHK-AK 150 P ausgewählt · Werkzeuge ↓');
  });
});

describe('Puffer-Empfehlung und feste Hinweise (F8, §20.6)', () => {
  it('test_f8_text: ak150 + ak30 → 3.600 l; ohne Kessel kein Text', () => {
    const k = haus(4, 2, [{ modell: 'ak150', x_dm: -100, z_dm: 0 }, { modell: 'ak30', x_dm: 100, z_dm: 0 }]);
    expect(pufferText(k)).toBe(`Puffer-Empfehlung: etwa 3.600${S}l (20${S}l je kW)`);
    expect(pufferText(haus(2, 1, [{ modell: 'at40', x_dm: 0, z_dm: 0 }]))).toBeNull();
    expect(pufferText(startKonfiguration())).toBeNull();
  });

  it('test_a20_pruefgrenzen_text: wörtlich laut Schnellbau', () => {
    expect(TEXT.pruefgrenzen).toBe('Einbringweg, Kamin, Zuluft, Brandschutz und Statik nicht geprüft. Herstellerangaben ohne Gewähr, keine Verbindung zum Hersteller.');
  });

  it('test_a14_beschriftungen: Auswahl, Knöpfe, Leertext, Schalter wörtlich aus §16.1', () => {
    expect([
      TEXT.geraetWaehlen, TEXT.insHausSetzen, TEXT.drehen, TEXT.entfernen, TEXT.rueckgaengig, TEXT.wartungZeigen,
      TEXT.geraeteListe, TEXT.geschaetzt, TEXT.zuSpeichern, TEXT.zuSpeichernAria, TEXT.geraeteLeer,
    ]).toEqual([
      'Gerät wählen', 'Ins Haus setzen', 'Drehen 90°', 'Entfernen', 'Rückgängig', 'Wartungsflächen zeigen',
      'Geräte im Haus', 'geschätzt', 'Zu Speichern ↑', 'Zu Abschnitt 3 Speichern springen',
      'Noch keine Heiztechnik im Haus. Wählen Sie ein Gerät und setzen Sie es ins Haus.',
    ]);
    expect(TEXT.geschaetztHinweis).toBe('Maße vom Hersteller nicht veröffentlicht – im Modell geschätzt.');
    expect(TEXT.schieben).toEqual({
      links: 'Nach links schieben', hinten: 'Nach hinten schieben', rechts: 'Nach rechts schieben', vorne: 'Nach vorne schieben',
    });
    // Übergang A3-T3: Die Gruppentitel stehen nicht mehr als feste Liste in TEXT (AE-42, Gruppen aus dem Katalog,
    // DESIGN §22.5). Geprüft werden sie an der Auswahl selbst: heiztechnik-dom.test.js, test_a14_auswahl.
  });
});
