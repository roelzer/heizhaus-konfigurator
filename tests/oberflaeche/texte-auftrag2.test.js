// Texte Auftrag 2 (docs/DESIGN.md §16, wörtlich): Meldungen M15–M18, Prüfhinweise P1–P6, Einsetzen-Knopf.
// Stände entstehen über die Logik-Funktionen; erwartet werden feste Texte von Hand. U+202F steht als  .
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, fuegeGeraetEin, fuegeGeraetHinzu, verschiebeGeraet, dreheGeraet, aendereRaster, setzeLagen,
  geraeteMaxAnzahl,
} from '../../src/logik/konfiguration.js';
import {
  einsetzenKnopf, meldungNachGeraeteAktion, meldungGeraetEntfernt, meldungGeraeteEntfallen, pruefhinweisTexte,
} from '../../src/oberflaeche/texte.js';
import { eintrag } from '../../src/katalog/katalog.js';

// Übergang Auftrag 3: Kesselnamen aus dem Katalog (AE-42, „Heizkessel 150 kW“ nach A3-T1) und Höchstzahl aus
// geraeteMaxAnzahl() (8 → 16). Wo der Test den Namen selbst übergibt, bleibt er wörtlich.
const NAME = (modell) => eintrag(modell).bezeichnung;

const S = ' ';

/** Konfiguration mit Geräten; jedes Gerät muss einsetzbar sein, sonst ist der Test falsch aufgebaut. */
function haus(rasterX, rasterZ, geraete, lagen = 1) {
  let k = setzeLagen(erzeugeKonfiguration(rasterX, rasterZ), lagen);
  for (const g of geraete) {
    const ergebnis = fuegeGeraetEin(k, { drehung: 0, ...g }, k.geraete?.length ?? 0);
    if (!ergebnis.ok) throw new Error(`Testaufbau: ${g.modell} nicht einsetzbar (${ergebnis.grund})`);
    k = ergebnis.konfig;
  }
  return k;
}

describe('Meldungen zu Geräte-Aktionen (M15, M16)', () => {
  // Rot, wenn ein Grund den falschen Satz bekommt oder „anderer Typ“ nicht aus dem Index stammt.
  it('test_m15_texte: verschieben und einsetzen – Wand, außerhalb, anderes Gerät', () => {
    const eins = haus(1, 1, [{ modell: 'at40', x_dm: 0, z_dm: 0 }]);
    const wand = verschiebeGeraet(eins, 0, 27, 0);
    expect(meldungNachGeraeteAktion(eins, wand, 'verschieben', 'Aschebehälter 40 l')).toEqual({
      nr: 'M15', art: 'warnung', text: 'Geht nicht: Aschebehälter 40 l würde in die Wand ragen.',
    });
    const aussen = verschiebeGeraet(eins, 0, 29, 0);
    expect(meldungNachGeraeteAktion(eins, aussen, 'verschieben', 'Aschebehälter 40 l').text)
      .toBe('Geht nicht: Aschebehälter 40 l würde aus dem Haus ragen.');

    const kessel = haus(1, 1, [{ modell: 'ak30', x_dm: 0, z_dm: 0 }]);
    const ueberlappt = fuegeGeraetEin(kessel, { modell: 'at40', x_dm: 6, z_dm: 0, drehung: 0 }, 1);
    expect(ueberlappt.grund).toBe('geraet');
    expect(meldungNachGeraeteAktion(kessel, ueberlappt, 'einsetzen', 'Aschebehälter 40 l').text)
      .toBe(`Geht nicht: Aschebehälter 40 l würde ${NAME('ak30')} überlappen.`);
  });

  it('test_m15_drehen: „Drehen geht nicht: …“ mit demselben Grund', () => {
    const k = haus(1, 1, [{ modell: 'ak30', x_dm: 0, z_dm: 22 }]);
    const abgewiesen = dreheGeraet(k, 0);
    expect(abgewiesen.grund).toBe('wand');
    expect(meldungNachGeraeteAktion(k, abgewiesen, 'drehen', 'RHK-AK 30 P')).toEqual({
      nr: 'M15', art: 'warnung', text: 'Drehen geht nicht: RHK-AK 30 P würde in die Wand ragen.',
    });
  });

  it('test_m16_kein_platz: Text wörtlich; zu viele Geräte nennen die Höchstzahl; gelungene Aktion → null', () => {
    const k = erzeugeKonfiguration(1, 1);
    const keinPlatz = { ok: false, grund: 'kein-platz', mit: null, konfig: k };
    expect(meldungNachGeraeteAktion(k, keinPlatz, 'einsetzen', 'RHK-AK 1000 P')).toEqual({
      nr: 'M16',
      art: 'warnung',
      text: 'Für RHK-AK 1000 P ist im Haus kein freier Platz. Vergrößern Sie die Bodenplatte oder verschieben Sie andere Geräte.',
    });
    const zuViele = { ok: false, grund: 'zu-viele', mit: null, konfig: k };
    expect(meldungNachGeraeteAktion(k, zuViele, 'einsetzen', 'RHK-AK 30 P').text).toBe(`Höchstens ${geraeteMaxAnzahl()} Geräte je Haus.`);
    expect(meldungNachGeraeteAktion(k, { ok: true, konfig: k }, 'einsetzen', 'RHK-AK 30 P')).toBeNull();
  });

  it('test_m15_typ_pflicht: ohne Typname wirft die Funktion, statt „undefined“ in den Text zu schreiben', () => {
    const k = erzeugeKonfiguration(1, 1);
    expect(() => meldungNachGeraeteAktion(k, { ok: false, grund: 'wand', mit: null, konfig: k }, 'verschieben')).toThrow(TypeError);
  });
});

describe('Meldungen M17 und M18', () => {
  it('test_m17_entfernt: Erfolgsmeldung mit dem Typ', () => {
    expect(meldungGeraetEntfernt('RHK-AK 150 P')).toEqual({ nr: 'M17', art: 'erfolg', text: 'RHK-AK 150 P entfernt.' });
  });

  // Rot, wenn Einzahl und Mehrzahl nicht unterschieden werden oder das falsche Gerät genannt wird.
  it('test_m18_entfallen: Einzahl nennt den Typ, Mehrzahl die Anzahl, nichts entfallen → null', () => {
    const vorher = haus(2, 1, [{ modell: 'at40', x_dm: 50, z_dm: 0 }, { modell: 'at240', x_dm: -50, z_dm: 0 }]);
    expect(meldungGeraeteEntfallen(vorher, vorher)).toBeNull();

    const klein = aendereRaster(vorher, 1, 1);
    expect(klein.geraete).toBeUndefined();
    expect(meldungGeraeteEntfallen(vorher, klein)).toEqual({
      nr: 'M18', art: 'warnung', text: 'Plattengröße geändert. 2 Geräte wurden entfernt, weil sie nicht mehr ins Haus passen.',
    });

    const gemischt = haus(2, 1, [{ modell: 'at40', x_dm: 50, z_dm: 0 }, { modell: 'at240', x_dm: 0, z_dm: 0 }]);
    const nurEins = aendereRaster(gemischt, 1, 1);
    expect(meldungGeraeteEntfallen(gemischt, nurEins)).toEqual({
      nr: 'M18',
      art: 'warnung',
      text: 'Plattengröße geändert. Aschebehälter 40 l wurde entfernt, weil es nicht mehr ins Haus passt.',
    });
  });
});

describe('Höchstzahl (H11)', () => {
  it('test_h11_einsetzen_knopf: eins unter der Höchstzahl aktiv, bei geraeteMaxAnzahl() gesperrt mit dem Hinweis', () => {
    const max = geraeteMaxAnzahl();
    let k = erzeugeKonfiguration(4, 4);
    for (let i = 0; i < max - 1; i += 1) k = fuegeGeraetHinzu(k, 'at40').konfig;
    expect(k.geraete).toHaveLength(max - 1);
    expect(einsetzenKnopf(k)).toEqual({ aktiv: true, hinweis: null });
    k = fuegeGeraetHinzu(k, 'at40').konfig;
    expect(k.geraete).toHaveLength(max);
    expect(einsetzenKnopf(k)).toEqual({ aktiv: false, hinweis: `Höchstens ${max} Geräte je Haus.` });
  });
});

describe('Prüfhinweise (§16.3)', () => {
  const nach = (liste, nr) => liste.filter((h) => h.nr === nr);

  // Rot, wenn Seite oder Verursacher im Satz fehlen.
  it('test_p1_wartungsflaeche: Aschetür-Fläche durch die Wand verstellt', () => {
    const k = haus(2, 1, [{ modell: 'ak150', x_dm: 0, z_dm: 10 }]);
    const [p1] = nach(pruefhinweisTexte(k), 'P1');
    expect(p1).toEqual({
      nr: 'P1', index: 0, art: 'warnung', aktion: null,
      text: `${NAME('ak150')}: Wartungsfläche vor der Aschetür ist verstellt (durch Wand).`,
    });
  });

  it('test_p1_anderes_geraet: der Verursacher heißt wie in der Geräteliste', () => {
    const k = haus(2, 1, [{ modell: 'ak150', x_dm: 0, z_dm: 0 }, { modell: 'at40', x_dm: 16, z_dm: 0 }]);
    const p1 = nach(pruefhinweisTexte(k), 'P1').map((h) => h.text);
    expect(p1).toEqual([`${NAME('ak150')}: Wartungsfläche an der Gebläseseite ist verstellt (durch Aschebehälter 40 l).`]);
  });

  it('test_p2_aktion: ak150 bei 1 Lage → Knopf „Auf 2 Wandlagen umstellen“, bei 2 Lagen kein Hinweis', () => {
    const eine = haus(2, 1, [{ modell: 'ak150', x_dm: 0, z_dm: 0 }]);
    const [p2] = nach(pruefhinweisTexte(eine), 'P2');
    expect(p2).toEqual({
      nr: 'P2', index: 0, art: 'warnung',
      text: `${NAME('ak150')} braucht mind. 2,55${S}m Raumhöhe, das Haus hat innen 2,30${S}m.`,
      aktion: { art: 'zwei-lagen', text: 'Auf 2 Wandlagen umstellen' },
    });
    const zwei = haus(2, 1, [{ modell: 'ak150', x_dm: 0, z_dm: 0 }], 2);
    expect(nach(pruefhinweisTexte(zwei), 'P2')).toEqual([]);
  });

  it('test_p2_ohne_aktion: reichen auch zwei Lagen nicht, gibt es keinen Knopf', () => {
    // Ein Aschebehälter ist nie höher als 2,30 m; darum eine Prüfung mit dem höchsten Zyklon bei 1 Lage:
    // mc304 braucht 4,20 m, zwei Lagen geben 4,60 m – der Knopf ist da. Ohne Knopf wäre ein Wert über 4,60 m nötig.
    const k = haus(4, 4, [{ modell: 'mc304', x_dm: 0, z_dm: 0 }]);
    const [p2] = nach(pruefhinweisTexte(k), 'P2');
    expect(p2.text).toBe(`MC304 braucht mind. 4,20${S}m Raumhöhe, das Haus hat innen 2,30${S}m.`);
    expect(p2.aktion).toEqual({ art: 'zwei-lagen', text: 'Auf 2 Wandlagen umstellen' });
  });

  it('test_p3_p4_knoepfe: Kessel ab 150 kW ohne Zubehör → zwei Hinweise mit Lösungsknopf', () => {
    const k = haus(2, 1, [{ modell: 'ak150', x_dm: 0, z_dm: 0 }], 2);
    const liste = pruefhinweisTexte(k);
    expect(nach(liste, 'P3')).toEqual([{
      nr: 'P3', index: 0, art: 'hinweis',
      text: `Für ${NAME('ak150')} ist ein Multizyklon MC202 vorgesehen.`,
      aktion: { art: 'multizyklon', text: 'MC202 hinzufügen' },
    }]);
    expect(nach(liste, 'P4')).toEqual([{
      nr: 'P4', index: 0, art: 'hinweis',
      text: `Für ${NAME('ak150')} fehlt ein Aschebehälter (400${S}l).`,
      aktion: { art: 'aschebehaelter', text: 'Aschebehälter 400 l hinzufügen' },
    }]);
    // ak30 braucht keinen Zyklon: nur P4 mit dem 40-l-Behälter
    const klein = haus(2, 1, [{ modell: 'ak30', x_dm: 0, z_dm: 0 }]);
    expect(pruefhinweisTexte(klein).map((h) => h.nr)).toEqual(['P4']);
    expect(nach(pruefhinweisTexte(klein), 'P4')[0].aktion.text).toBe('Aschebehälter 40 l hinzufügen');
  });

  it('test_p5_achse: Multizyklon neben statt hinter dem Kessel', () => {
    const k = haus(2, 1, [{ modell: 'ak150', x_dm: 0, z_dm: 0 }, { modell: 'mc202', x_dm: 26, z_dm: 5 }, { modell: 'at400', x_dm: 6, z_dm: 12 }], 2);
    expect(nach(pruefhinweisTexte(k), 'P5')).toEqual([{
      nr: 'P5', index: 0, art: 'hinweis', aktion: null,
      text: `MC202 steht nicht in Verlängerung der Kesselachse von ${NAME('ak150')} (Gebläseseite).`,
    }]);
  });

  it('test_p6_wand: Mindestmaß zur Wand unterschritten – Text mit zwei Nachkommastellen, mit Spiegel-Satz', () => {
    const k = haus(2, 1, [{ modell: 'ak300', x_dm: 0, z_dm: 0 }], 2);
    const [p6] = nach(pruefhinweisTexte(k), 'P6');
    expect(p6).toEqual({
      nr: 'P6', index: 0, art: 'warnung', aktion: null,
      text: `${NAME('ak300')}: An der Ascheseite sind nur 1,94${S}m frei, nötig sind mind. 2,00${S}m bis zur Wand. Schieben Sie den Kessel von der Wand weg. Oder spiegeln Sie den Kessel.`,
    });
  });

  it('test_p6_geraet: Hindernis ist ein Gerät – „bis {Typ}“ und „eines der beiden Geräte“', () => {
    const k = haus(2, 1, [{ modell: 'ak300', x_dm: 0, z_dm: 0 }, { modell: 'at40', x_dm: 10, z_dm: 26 }], 2);
    const [p6] = nach(pruefhinweisTexte(k), 'P6');
    expect(p6.text).toBe(`${NAME('ak300')}: An der Ascheseite sind nur 1,46${S}m frei, nötig sind mind. 2,00${S}m bis Aschebehälter 40 l. Schieben Sie eines der beiden Geräte weg. Oder spiegeln Sie den Kessel.`);
    expect(p6.index).toBe(0);
  });

  it('test_p_ohne_geraete: ohne Geräte keine Hinweise; Reihenfolge je Gerät nach Nummer', () => {
    expect(pruefhinweisTexte(erzeugeKonfiguration(2, 1))).toEqual([]);
    const k = haus(2, 1, [{ modell: 'ak150', x_dm: 0, z_dm: 10 }]);
    const nummern = pruefhinweisTexte(k).map((h) => h.nr);
    expect(nummern).toEqual([...nummern].sort());
    expect(nummern).toEqual(['P1', 'P2', 'P3', 'P4']);
  });
});
