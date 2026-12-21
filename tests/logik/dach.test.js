import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, setzeAlleWaende, setzeDach, setzeLagen, schalteWand,
} from '../../src/logik/konfiguration.js';
import {
  dachAufbau, dachflaecheHoehe_m, gesamtHoehe_m, volumenUeberWand_m3,
} from '../../src/logik/dach.js';
import { erzeugeZufall } from '../hilfen/zufall.js';

// Umbau „flach geneigtes Dach“ (2026-12-21, Simon lehnt das Attika-Flachdach ab). Alle Sollwerte unten sind von Hand
// aus der Anforderung hergeleitet, nicht aus dem Code:
//  - 5° Neigung, Paneel 0,12 m senkrecht zur Fläche (senkrecht gemessen: 0,12 / cos 5° = 0,1204584 m)
//  - Fall quer über die kürzere Hausrichtung (bei Gleichstand z); quer 1 Modul → Pult, Traufe auf der Plus-Seite
//    (vorne +z bzw. rechts +x); quer ≥ 2 Module → Sattel, First in der Mitte
//  - Überstand 0,30 m an der Traufe, 0,15 m am Ortgang und am Pultfirst
//  - Höhe der Oberseite = Wandoberkante + tan 5° · Abstand von der Traufwand-Außenseite + 0,1204584
// Maße: Wandlänge 6,058 (halbe 3,029), Wandhöhe 2,591, Wanddicke 0,15, Platte 0,25. tan 5° = 0,0874887.
const TAN5 = Math.tan((5 * Math.PI) / 180);
const PANEEL = 0.12 / Math.cos((5 * Math.PI) / 180); // 0,1204584
const WAND = 2.591;

function mitDach(rasterX, rasterZ, lagen = 1) {
  return setzeLagen(setzeDach(setzeAlleWaende(erzeugeKonfiguration(rasterX, rasterZ)), true), lagen);
}

const sortiert = (liste) => [...liste].sort();

/** Fläche eines Polygons nach Gauß (Schnürsenkel). */
function polygonFlaeche(punkte) {
  let summe = 0;
  for (let i = 0; i < punkte.length; i += 1) {
    const [u1, v1] = punkte[i];
    const [u2, v2] = punkte[(i + 1) % punkte.length];
    summe += u1 * v2 - u2 * v1;
  }
  return Math.abs(summe) / 2;
}

describe('Geneigtes Dach (dach.js)', () => {
  it('test_a21_ohne_dach: ohne Dach kein Aufbau', () => {
    expect(dachAufbau(setzeAlleWaende(erzeugeKonfiguration(2, 1)))).toBeNull();
    const ohne = schalteWand(mitDach(2, 1), 'hinten-0');
    expect(dachAufbau(ohne)).toBeNull();
  });

  it('test_f6_pult_2x1: quer ein Modul → Pultdach, Traufe vorne, Höhen nach der Formel, Überstände', () => {
    const aufbau = dachAufbau(mitDach(2, 1));
    expect(aufbau.form).toBe('pult');
    expect(aufbau.gefaelleAchse).toBe('z');
    expect(aufbau.neigung_grad).toBe(5);
    expect(aufbau.traufseiten).toEqual(['vorne']);
    expect(aufbau.teilflaechen).toHaveLength(1);
    // Grundriss: x ± (6,058 + 0,15 Ortgang); z von −(3,029 + 0,15 Pultfirst) bis 3,029 + 0,30 Traufe.
    const t = aufbau.teilflaechen[0];
    expect(t.minX_m).toBeCloseTo(-6.208, 9);
    expect(t.maxX_m).toBeCloseTo(6.208, 9);
    expect(t.minZ_m).toBeCloseTo(-3.179, 9);
    expect(t.maxZ_m).toBeCloseTo(3.329, 9);
    // An der Traufwand-Außenseite (z = 3,029, Abstand 0): 2,591 + 0,1204584 = 2,7114584.
    expect(dachflaecheHoehe_m(aufbau, 0, 3.029)).toBeCloseTo(2.7114584, 6);
    // Traufkante mit Überstand (Abstand −0,30): 2,591 − 0,30 · 0,0874887 + 0,1204584 = 2,6852118.
    expect(dachflaecheHoehe_m(aufbau, 1, 3.329)).toBeCloseTo(2.6852118, 6);
    // Mitte (Abstand 3,029): 2,591 + 0,2650 + 0,1204584 = 2,9764615.
    expect(dachflaecheHoehe_m(aufbau, -4, 0)).toBeCloseTo(2.9764615, 6);
    // Pultfirst an der hinteren Wand-Außenseite (Abstand 6,058): 2,591 + 0,5300063 + 0,1204584 = 3,2414647.
    expect(dachflaecheHoehe_m(aufbau, 0, -3.029)).toBeCloseTo(3.2414647, 6);
    // Pultfirst-Kante mit Überstand (Abstand 6,208): 2,591 + 0,5431188 + 0,1204584 = 3,2545880.
    expect(dachflaecheHoehe_m(aufbau, 0, -3.179)).toBeCloseTo(3.254588, 6);
    expect(aufbau.hoechsterPunkt_m).toBeCloseTo(3.254588, 6);
  });

  it('test_f6_satteldach_2x2: quer zwei Module → Sattel, First in der Mitte, Traufen hinten und vorne', () => {
    const aufbau = dachAufbau(mitDach(2, 2));
    expect(aufbau.form).toBe('sattel');
    expect(aufbau.gefaelleAchse).toBe('z');
    expect(sortiert(aufbau.traufseiten)).toEqual(['hinten', 'vorne']);
    expect(aufbau.teilflaechen).toHaveLength(2);
    // z reicht von −(6,058 + 0,30) bis 6,058 + 0,30, x von −(6,058 + 0,15) bis 6,058 + 0,15 (Ortgang).
    expect(Math.min(...aufbau.teilflaechen.map((t) => t.minZ_m))).toBeCloseTo(-6.358, 9);
    expect(Math.max(...aufbau.teilflaechen.map((t) => t.maxZ_m))).toBeCloseTo(6.358, 9);
    expect(Math.min(...aufbau.teilflaechen.map((t) => t.minX_m))).toBeCloseTo(-6.208, 9);
    expect(Math.max(...aufbau.teilflaechen.map((t) => t.maxX_m))).toBeCloseTo(6.208, 9);
    // First (Abstand 6,058): 2,591 + 0,5300063 + 0,1204584 = 3,2414647; beide Traufkanten 2,6852118.
    expect(dachflaecheHoehe_m(aufbau, 0, 0)).toBeCloseTo(3.2414647, 6);
    expect(dachflaecheHoehe_m(aufbau, 2, 6.358)).toBeCloseTo(2.6852118, 6);
    expect(dachflaecheHoehe_m(aufbau, 2, -6.358)).toBeCloseTo(2.6852118, 6);
    // Halbe Strecke (Abstand 3,029 an der Wand z = ±3,029 der inneren Hälfte): 2,9764615 auf beiden Seiten.
    expect(dachflaecheHoehe_m(aufbau, 0, 3.029)).toBeCloseTo(2.9764615, 6);
    expect(dachflaecheHoehe_m(aufbau, 0, -3.029)).toBeCloseTo(2.9764615, 6);
    expect(aufbau.hoechsterPunkt_m).toBeCloseTo(3.2414647, 6);
  });

  it('test_f6_achse_x_1x2: kürzere Richtung x → Fall nach rechts (+x), Pultfirst links', () => {
    const aufbau = dachAufbau(mitDach(1, 2));
    expect(aufbau.form).toBe('pult');
    expect(aufbau.gefaelleAchse).toBe('x');
    expect(aufbau.traufseiten).toEqual(['rechts']);
    const t = aufbau.teilflaechen[0];
    expect(t.minX_m).toBeCloseTo(-3.179, 9);
    expect(t.maxX_m).toBeCloseTo(3.329, 9);
    expect(t.minZ_m).toBeCloseTo(-6.208, 9);
    expect(t.maxZ_m).toBeCloseTo(6.208, 9);
    expect(dachflaecheHoehe_m(aufbau, 3.029, 5)).toBeCloseTo(2.7114584, 6);
    expect(dachflaecheHoehe_m(aufbau, 3.329, -5)).toBeCloseTo(2.6852118, 6);
    expect(dachflaecheHoehe_m(aufbau, -3.029, 0)).toBeCloseTo(3.2414647, 6);
  });

  it('test_f6_achse_x_2x3: kürzere Richtung x mit zwei Modulen → Sattel, Traufen links und rechts', () => {
    const aufbau = dachAufbau(mitDach(2, 3));
    expect(aufbau.form).toBe('sattel');
    expect(aufbau.gefaelleAchse).toBe('x');
    expect(sortiert(aufbau.traufseiten)).toEqual(['links', 'rechts']);
    expect(dachflaecheHoehe_m(aufbau, 0, 4)).toBeCloseTo(3.2414647, 6);
    expect(dachflaecheHoehe_m(aufbau, 6.358, 0)).toBeCloseTo(2.6852118, 6);
    expect(dachflaecheHoehe_m(aufbau, -6.358, 0)).toBeCloseTo(2.6852118, 6);
  });

  it('test_f6_gleichstand_traufe_ueber_z_sonst_kuerzere_richtung', () => {
    const eins = dachAufbau(mitDach(1, 1));
    expect(eins.gefaelleAchse).toBe('z');
    expect(eins.form).toBe('pult');
    expect(eins.traufseiten).toEqual(['vorne']);
    expect(dachAufbau(mitDach(3, 3)).gefaelleAchse).toBe('z');
    expect(sortiert(dachAufbau(mitDach(3, 3)).traufseiten)).toEqual(['hinten', 'vorne']);
    expect(dachAufbau(mitDach(3, 3)).form).toBe('sattel');
    expect(dachAufbau(mitDach(4, 1)).gefaelleAchse).toBe('z');
    expect(dachAufbau(mitDach(1, 4)).gefaelleAchse).toBe('x');
    expect(dachAufbau(mitDach(3, 2)).gefaelleAchse).toBe('z');
  });

  it('test_f6_hoehenformel_eigenschaft: 400 zufällige Punkte auf zufälligen Dächern folgen der einen Formel', () => {
    // Modell von Hand: Abstand von der Traufwand-Außenseite; Sattel: zur nächsten Traufe, Pult: zur Plus-Seite.
    const zufall = erzeugeZufall(42);
    for (let i = 0; i < 400; i += 1) {
      const x = 1 + Math.floor(zufall() * 4);
      const z = 1 + Math.floor(zufall() * 4);
      const lagen = 1 + Math.floor(zufall() * 2);
      const aufbau = dachAufbau(mitDach(x, z, lagen));
      const achseZ = z <= x;
      const quer = achseZ ? z : x;
      const entlang = achseZ ? x : z;
      const halbQuer = (quer * 6.058) / 2;
      const halbEntlang = (entlang * 6.058) / 2;
      const q = quer === 1
        ? -halbQuer - 0.15 + zufall() * (2 * halbQuer + 0.45)
        : -halbQuer - 0.3 + zufall() * (2 * halbQuer + 0.6);
      const e = -halbEntlang - 0.15 + zufall() * (2 * halbEntlang + 0.3);
      const abstand = quer === 1 ? halbQuer - q : halbQuer - Math.abs(q);
      const erwartet = lagen * WAND + TAN5 * abstand + PANEEL;
      const h = achseZ ? dachflaecheHoehe_m(aufbau, e, q) : dachflaecheHoehe_m(aufbau, q, e);
      expect(h, `${x}×${z} L${lagen} q=${q} e=${e}`).toBeCloseTo(erwartet, 9);
    }
  });

  it('test_f6_grenzfaelle_gefaelle: Neigung genau 5° quer, entlang der Traufe waagerecht', () => {
    const aufbau = dachAufbau(mitDach(4, 1));
    // Entlang der Traufe (x) ändert sich die Höhe nicht.
    expect(dachflaecheHoehe_m(aufbau, -10, 1)).toBeCloseTo(dachflaecheHoehe_m(aufbau, 11, 1), 12);
    // Quer: 2 m weiter zum Pultfirst steigt die Fläche um 2 · tan 5° = 0,1749773.
    expect(dachflaecheHoehe_m(aufbau, 0, -1) - dachflaecheHoehe_m(aufbau, 0, 1)).toBeCloseTo(0.1749773, 6);
  });

  it('test_f6_rinne: Hängerinne an der Traufkante mit Überstand, Oberkante Dach dort', () => {
    const pult = dachAufbau(mitDach(2, 1));
    expect(pult.rinnen).toHaveLength(1);
    const r = pult.rinnen[0];
    expect(r.seite).toBe('vorne');
    expect(r.lage_m).toBeCloseTo(3.329, 9);
    expect(r.von_m).toBeCloseTo(-6.208, 9);
    expect(r.bis_m).toBeCloseTo(6.208, 9);
    expect(r.y_m).toBeCloseTo(2.6852118, 6);
    // Sattel 2×2: zwei Rinnen, bei z = ±6,358.
    const sattel = dachAufbau(mitDach(2, 2));
    expect(sattel.rinnen).toHaveLength(2);
    expect(sortiert(sattel.rinnen.map((x) => x.seite))).toEqual(['hinten', 'vorne']);
    const lagen = sattel.rinnen.map((x) => x.lage_m).sort((a, b) => a - b);
    expect(lagen[0]).toBeCloseTo(-6.358, 9);
    expect(lagen[1]).toBeCloseTo(6.358, 9);
    for (const x of sattel.rinnen) expect(x.y_m).toBeCloseTo(2.6852118, 6);
    // Zwei Lagen: Rinne um eine Wandhöhe höher (2 · 2,591 − 0,0262466 + 0,1204584 = 5,2762118).
    expect(dachAufbau(mitDach(2, 1, 2)).rinnen[0].y_m).toBeCloseTo(5.2762118, 6);
    // Rinne an der rechten Traufe bei kürzerer Richtung x.
    const rechts = dachAufbau(mitDach(1, 2)).rinnen[0];
    expect(rechts.seite).toBe('rechts');
    expect(rechts.lage_m).toBeCloseTo(3.329, 9);
  });

  it('test_f6_fallrohre_lagen: Enden 0,30 m von der Ecke, dazwischen an jedem zweiten Modulstoß', () => {
    // Traufe mit n Modulen, halbe Länge n · 3,029; Enden bei ±(halb − 0,30); Stöße bei −halb + j · 6,058, genommen
    // werden j = 2, 4, …
    //  n = 1: ±2,729 · n = 2: ±5,758 (Stoß j = 1 bleibt ohne Rohr)
    //  n = 3: ±8,787, Stoß j = 2 bei −9,087 + 12,116 = 3,029 · n = 4: ±11,816, Stoß j = 2 bei 0
    const erwartet = { 1: [-2.729, 2.729], 2: [-5.758, 5.758], 3: [-8.787, 3.029, 8.787], 4: [-11.816, 0, 11.816] };
    for (const [n, lagen] of Object.entries(erwartet)) {
      const aufbau = dachAufbau(mitDach(Number(n), 1));
      expect(aufbau.fallrohre.every((f) => f.seite === 'vorne'), `${n}×1`).toBe(true);
      const xs = aufbau.fallrohre.map((f) => f.x_m).sort((a, b) => a - b);
      expect(xs, `${n}×1`).toHaveLength(lagen.length);
      xs.forEach((wert, i) => expect(wert, `${n}×1 Rohr ${i}`).toBeCloseTo(lagen[i], 9));
      // Außen an der Traufwand (z = 3,029); oben an der Unterkante der Rinne, unten Bodenplatten-Unterkante −0,25.
      for (const f of aufbau.fallrohre) {
        expect(f.z_m).toBeCloseTo(3.029, 9);
        expect(f.oben_m).toBeCloseTo(2.6852118, 6);
      }
      expect(aufbau.gelaendeY_m).toBeCloseTo(-0.25, 9);
    }
  });

  it('test_f6_fallrohre_sattel_und_achse_x: je Traufe eigene Rohre; bei Fall nach x sitzen sie an der Wand x = ±…', () => {
    // 2×2: Traufen hinten (z = −3,029·2 = −6,058) und vorne (6,058), je Rohre bei x = ±(6,058 − 0,30) = ±5,758.
    const sattel = dachAufbau(mitDach(2, 2));
    expect(sattel.fallrohre).toHaveLength(4);
    for (const seite of ['hinten', 'vorne']) {
      const rohre = sattel.fallrohre.filter((f) => f.seite === seite);
      expect(rohre.map((f) => f.x_m).sort((a, b) => a - b).map((v) => Math.round(v * 1000))).toEqual([-5758, 5758]);
      for (const f of rohre) expect(f.z_m).toBeCloseTo(seite === 'vorne' ? 6.058 : -6.058, 9);
    }
    // 1×4: Fall nach x, Traufe rechts bei x = 3,029, Rohre entlang z bei −11,816, 0, 11,816.
    const rechts = dachAufbau(mitDach(1, 4));
    expect(rechts.fallrohre.every((f) => f.seite === 'rechts')).toBe(true);
    expect(rechts.fallrohre.map((f) => f.z_m).sort((a, b) => a - b).map((v) => Math.round(v * 1000))).toEqual([-11816, 0, 11816]);
    for (const f of rechts.fallrohre) expect(f.x_m).toBeCloseTo(3.029, 9);
  });

  it('test_f6_giebel_pult_2x1: zwei Dreiecke an den Ortgängen und die höhere Stirnwand hinten', () => {
    const aufbau = dachAufbau(mitDach(2, 1));
    expect(aufbau.giebel).toHaveLength(3);
    expect(sortiert(aufbau.giebel.map((g) => g.seite))).toEqual(['hinten', 'links', 'rechts']);
    // Ortgang-Dreieck: Grundlinie 6,058 (quer), Höhe 6,058 · tan 5° = 0,5300063 → Fläche 1,6053892.
    for (const seite of ['links', 'rechts']) {
      const g = aufbau.giebel.find((x) => x.seite === seite);
      expect(Math.abs(g.aussen_m)).toBeCloseTo(6.058, 9);
      expect(polygonFlaeche(g.punkte), seite).toBeCloseTo(1.6053892, 6);
      // höchster Punkt: Wandoberkante + 0,5300063 = 3,1210063 (Unterseite des Paneels am Pultfirst)
      expect(Math.max(...g.punkte.map((p) => p[1])), seite).toBeCloseTo(3.1210063, 6);
      expect(Math.min(...g.punkte.map((p) => p[1])), seite).toBeCloseTo(2.591, 9);
    }
    // Stirnwand unter dem Pultfirst: 12,116 lang, 0,5300063 hoch über der Wandoberkante → 6,4215566.
    const stirn = aufbau.giebel.find((x) => x.seite === 'hinten');
    expect(Math.abs(stirn.aussen_m)).toBeCloseTo(3.029, 9);
    expect(polygonFlaeche(stirn.punkte)).toBeCloseTo(6.4215566, 6);
    expect(Math.max(...stirn.punkte.map((p) => p[1]))).toBeCloseTo(3.1210063, 6);
  });

  it('test_f6_giebel_sattel_2x2: zwei Giebeldreiecke, Spitze in der Mitte, keine Stirnwand', () => {
    const aufbau = dachAufbau(mitDach(2, 2));
    expect(aufbau.giebel).toHaveLength(2);
    expect(sortiert(aufbau.giebel.map((g) => g.seite))).toEqual(['links', 'rechts']);
    // Grundlinie 12,116, Höhe 6,058 · tan 5° = 0,5300063 → ½ · 12,116 · 0,5300063 = 3,2107783.
    for (const g of aufbau.giebel) {
      expect(polygonFlaeche(g.punkte), g.seite).toBeCloseTo(3.2107783, 6);
      expect(Math.max(...g.punkte.map((p) => p[1])), g.seite).toBeCloseTo(3.1210063, 6);
    }
  });

  it('test_f6_giebel_achse_x_1x2: Fall nach x → Ortgänge hinten und vorne, Stirnwand links', () => {
    const aufbau = dachAufbau(mitDach(1, 2));
    expect(sortiert(aufbau.giebel.map((g) => g.seite))).toEqual(['hinten', 'links', 'vorne']);
    for (const seite of ['hinten', 'vorne']) {
      expect(Math.abs(aufbau.giebel.find((g) => g.seite === seite).aussen_m)).toBeCloseTo(6.058, 9);
    }
    expect(Math.abs(aufbau.giebel.find((g) => g.seite === 'links').aussen_m)).toBeCloseTo(3.029, 9);
  });

  it('test_a22_volumen_ueber_wand: Rauminhalt nur über der Grundfläche (Platte · 0,1204584 + Keil), ohne Überstand', () => {
    // Pult: Länge · s · 0,1204584 + ½ · s · (s · tan 5°) · Länge; Sattel: zweimal mit s = halbe Tiefe.
    //  1×1: 36,699364 · 0,1204584 = 4,420712 + ½ · 6,058 · 0,5300063 · 6,058 = 9,725481 → 14,146193
    //  2×1: doppelte Länge → 28,292387 · 1×2 ebenso (Fall nach x)
    //  2×2: s = 6,058 je Hälfte, Länge 12,116: 2 · (12,116 · 6,058 · 0,1204584 + ½ · 6,058 · 0,5300063 · 12,116) → 56,584774
    //  3×2: Fall nach z, quer 2 → s = 6,058, Länge 18,174: 2 · (13,262136 + ½ · 6,058 · 0,5300063 · 18,174) → 84,877161
    //  4×4: s = 12,116 je Hälfte, Länge 24,232: 2 · (35,3694 + ½ · 12,116 · 1,0600126 · 24,232) → 381,946255
    const faelle = [[1, 1, 14.146193], [2, 1, 28.292387], [1, 2, 28.292387], [4, 1, 56.584774], [2, 2, 56.584774], [3, 2, 84.877161], [2, 3, 84.877161], [4, 4, 381.946255]];
    for (const [x, z, erwartet] of faelle) {
      expect(volumenUeberWand_m3(dachAufbau(mitDach(x, z)), x, z), `${x}×${z}`).toBeCloseTo(erwartet, 5);
    }
    // Lagen ändern den Rauminhalt über der Wand nicht.
    expect(volumenUeberWand_m3(dachAufbau(mitDach(2, 1, 2)), 2, 1)).toBeCloseTo(28.292387, 5);
  });

  it('test_a22_volumen_eigenschaft: Modell Platte + Keil stimmt für 300 zufällige Größen', () => {
    const zufall = erzeugeZufall(7);
    for (let i = 0; i < 300; i += 1) {
      const x = 1 + Math.floor(zufall() * 4);
      const z = 1 + Math.floor(zufall() * 4);
      const quer = Math.min(x, z) * 6.058;
      const entlang = Math.max(x, z) * 6.058;
      const s = Math.min(x, z) === 1 ? quer : quer / 2;
      const ebenen = Math.min(x, z) === 1 ? 1 : 2;
      const erwartet = ebenen * (entlang * s * PANEEL + 0.5 * s * (s * TAN5) * entlang);
      expect(volumenUeberWand_m3(dachAufbau(mitDach(x, z)), x, z), `${x}×${z}`).toBeCloseTo(erwartet, 6);
    }
  });

  it('test_a21_gelaende_und_paneel: Fallrohr-Ende = Unterkante Bodenplatte, Paneeldicke 0,12', () => {
    const aufbau = dachAufbau(mitDach(2, 1));
    expect(aufbau.gelaendeY_m).toBeCloseTo(-0.25, 9);
    expect(aufbau.paneelDicke_m).toBe(0.12);
    expect(aufbau.wandOberkante_m).toBeCloseTo(2.591, 9);
    expect(dachAufbau(mitDach(2, 1, 2)).wandOberkante_m).toBeCloseTo(5.182, 9);
  });

  it('test_a21_gesamthoehe: Plattenoberkante bis höchster Punkt der Dachoberseite bzw. Wandoberkante', () => {
    // Pult 2×1: 2,591 + 6,208 · 0,0874887 + 0,1204584 = 3,2545880 · zwei Lagen: + 2,591 = 5,8455880
    expect(gesamtHoehe_m(mitDach(2, 1))).toBeCloseTo(3.254588, 6);
    expect(gesamtHoehe_m(mitDach(2, 1, 2))).toBeCloseTo(5.845588, 6);
    // Sattel 2×2: First bei Abstand 6,058: 3,2414647
    expect(gesamtHoehe_m(mitDach(2, 2))).toBeCloseTo(3.2414647, 6);
    // Sattel 4×4: 2,591 + 12,116 · 0,0874887 + 0,1204584 = 3,7714710 · zwei Lagen 6,3624710
    expect(gesamtHoehe_m(mitDach(4, 4))).toBeCloseTo(3.771471, 6);
    expect(gesamtHoehe_m(mitDach(4, 4, 2))).toBeCloseTo(6.362471, 6);
    expect(gesamtHoehe_m(setzeAlleWaende(erzeugeKonfiguration(2, 1)))).toBeCloseTo(2.591, 9);
    expect(gesamtHoehe_m(setzeLagen(erzeugeKonfiguration(2, 1), 2))).toBeCloseTo(5.182, 9);
  });
});
