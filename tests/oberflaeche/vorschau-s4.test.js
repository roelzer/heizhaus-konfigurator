// AE-40 (Paket S4): „≈“ vor der Länge mit Einschub und Gebläseseite, wenn der Einschubabstand geschätzt ist.
// Von Hand: ak75 1200 + 1690 + 800 = 3690 (DESIGN §12.2); ak150 1328 + 2380 + 800 = 4508.
// Übergang A3-T3: ra30 ist ausgemustert (AE-41) und fehlt dann in der Auswahl; zweiter geschätzter Einschub ist ak100:
// Einschub 1200 (geschätzt), Grundflächen-Länge max(A 1940, Einbringlänge 1845) = 1940, Gebläse 800 → 3940.
import { describe, it, expect } from 'vitest';
import { modellInfo } from '../../src/oberflaeche/geraete-auswahl.js';
import { vorschauZeilen } from '../../src/oberflaeche/oberflaechen-texte.js';

const S = ' ';

describe('vorschauZeilen (AE-40)', () => {
  it('test_ae40_vorschau_ungefaehr: geschätzter Einschub bekommt „≈ “, gemessener nicht', () => {
    expect(vorschauZeilen(modellInfo('ak75')).zeile2).toContain(`Länge mit Einschub und Gebläseseite ≈ 3690${S}mm`);
    expect(vorschauZeilen(modellInfo('ak100')).zeile2).toContain(`Länge mit Einschub und Gebläseseite ≈ 3940${S}mm`);
    const ak150 = vorschauZeilen(modellInfo('ak150')).zeile2;
    expect(ak150).toContain(`Länge mit Einschub und Gebläseseite 4508${S}mm`);
    expect(ak150).not.toContain('≈');
  });

  it('test_ae40_modellinfo_feld: oberste Ebene, nicht im Aufstellmaß; nur Kessel können true sein', () => {
    expect(modellInfo('ak75').einschubGeschaetzt).toBe(true);
    expect(modellInfo('ak150').einschubGeschaetzt).toBe(false);
    expect(modellInfo('mc202').einschubGeschaetzt).toBe(false);
    expect(modellInfo('at40').einschubGeschaetzt).toBe(false);
    expect(Object.keys(modellInfo('ak75').aufstellmass).sort()).toEqual(['breite_mm', 'gesamtLaenge_mm', 'laenge_mm']);
  });
});
