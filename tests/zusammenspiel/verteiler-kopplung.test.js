// Zusammenspiel Heizhaus-Konfigurator → Verteiler-Konfigurator (verteiler/): Was der eine schreibt, liest der andere.
// Der Verteiler-Kern ist reines TypeScript ohne Abhängigkeiten; Vitest übersetzt ihn direkt.
import { describe, it, expect } from 'vitest';
import { erzeugeKonfiguration, setzeAlleWaende, fuegeGeraetEin, fuegeOeffnungHinzu } from '../../src/logik/konfiguration.js';
import { heizhausFuerVerteiler } from '../../src/logik/verteiler-uebergabe.js';
import { geraetGrundflaeche } from '../../src/logik/aufstellung.js';
import { UEBERGABE_SCHLUESSEL as SCHLUESSEL_HEIZHAUS } from '../../src/oberflaeche/verteiler-knopf.js';
import { liesUebergabeText, UEBERGABE_SCHLUESSEL as SCHLUESSEL_VERTEILER } from '../../verteiler/src/kern/heizhausUebergabe.ts';
import { stelleVerteilerAnPlatz, stelleVerteilerAuf, verteilerHuelle } from '../../verteiler/src/kern/heizhausPlatz.ts';
import { berechneAufbau } from '../../verteiler/src/kern/aufbau.ts';
import { VORLAGEN } from '../../verteiler/src/kern/vorlagen.ts';

const G = (modell, x_dm, z_dm, drehung = 0) => ({ modell, x_dm, z_dm, drehung, gespiegelt: false });
const ok = (e) => { expect(e.ok, JSON.stringify(e.grund)).toBe(true); return e.konfig; };

/** Grundriss (mm) eines lokalen Verteiler-Punkts bei Aufstellung a – wie die 3D-Ansicht des Verteiler-Konfigurators */
function grundriss(a, x, z) {
  const t = (a.drehung_grad * Math.PI) / 180;
  return { x_m: (a.x_m * 1000 + x * Math.cos(t) + z * Math.sin(t)) / 1000, z_m: (a.z_m * 1000 - x * Math.sin(t) + z * Math.cos(t)) / 1000 };
}

describe('Kopplung Heizhaus → Verteiler', () => {
  it('beide Seiten benutzen denselben Speicher-Schlüssel', () => {
    expect(SCHLUESSEL_HEIZHAUS).toBe(SCHLUESSEL_VERTEILER);
  });

  it('der Verteiler-Konfigurator liest die Übergabe vollständig (nichts geht beim abwehrenden Lesen verloren)', () => {
    let k = setzeAlleWaende(erzeugeKonfiguration(3, 2));
    k = ok(fuegeGeraetEin(k, G('ak300', -40, 0), 0));
    k = ok(fuegeGeraetEin(k, G('pu5000', 40, 0), 1));
    k = ok(fuegeOeffnungHinzu(k, { modell: 'rt3522', wand: 'vorne-0', pos_dm: 30 }));
    const roh = heizhausFuerVerteiler(k);
    const u = liesUebergabeText(JSON.stringify(roh));
    expect(u).not.toBeNull();
    expect(u.heizhaus.waende).toEqual(roh.heizhaus.waende);
    expect(u.heizhaus.oeffnungen).toEqual(roh.heizhaus.oeffnungen);
    expect(u.heizhaus.objekte).toEqual(roh.heizhaus.objekte);
    expect(u.heizhaus.raeume).toEqual(roh.heizhaus.raeume);
    expect(u.heizhaus.hoehe_mm).toBe(roh.heizhaus.hoehe_mm);
    expect(u.adresse).toBe(roh.adresse);
    expect(u.verteilerPlatz).toBeNull();
    // ohne gesetzten Verteiler: an die längste freie Wand
    expect(stelleVerteilerAuf(u.heizhaus, berechneAufbau(VORLAGEN[0].erzeuge()))).not.toBeNull();
  });

  it('der im Heizhaus gesetzte Verteiler gibt den Platz vor: echter Verteiler steht mit dem Rücken an derselben Wand', () => {
    for (const [x, z, dreh, wand] of [[20, -26, 0, 'hinten'], [0, 26, 0, 'vorne'], [55, 0, 90, 'rechts'], [-55, 0, 270, 'links']]) {
      const g = G('vt2000', x, z, dreh);
      const k = ok(fuegeGeraetEin(setzeAlleWaende(erzeugeKonfiguration(2, 1)), g, 0));
      const u = liesUebergabeText(JSON.stringify(heizhausFuerVerteiler(k)));
      const aufbau = berechneAufbau(VORLAGEN[0].erzeuge());
      const h = verteilerHuelle(aufbau);
      const a = stelleVerteilerAnPlatz(u.heizhaus, aufbau, u.verteilerPlatz);
      const ruecken = grundriss(a, (h.x0 + h.x1) / 2, h.z1);
      const platz = geraetGrundflaeche(g);
      const mitte = { x_m: (platz.minX_m + platz.maxX_m) / 2, z_m: (platz.minZ_m + platz.maxZ_m) / 2 };
      const raum = u.heizhaus.raeume[0];
      // Rücken liegt an der richtigen Raumwand (−y im Grundriss = +z im 3D), längs auf der Platzhalter-Mitte
      if (wand === 'hinten') { expect(-ruecken.z_m * 1000).toBeGreaterThan(raum.max[1] - 200); expect(ruecken.x_m).toBeCloseTo(mitte.x_m, 2); }
      if (wand === 'vorne') { expect(-ruecken.z_m * 1000).toBeLessThan(raum.min[1] + 200); expect(ruecken.x_m).toBeCloseTo(mitte.x_m, 2); }
      if (wand === 'rechts') { expect(ruecken.x_m * 1000).toBeGreaterThan(raum.max[0] - 200); expect(ruecken.z_m).toBeCloseTo(mitte.z_m, 2); }
      if (wand === 'links') { expect(ruecken.x_m * 1000).toBeLessThan(raum.min[0] + 200); expect(ruecken.z_m).toBeCloseTo(mitte.z_m, 2); }
      expect(a.text, wand).toMatch(/Platz aus dem Heizhaus-Konfigurator/);
    }
  });
});
