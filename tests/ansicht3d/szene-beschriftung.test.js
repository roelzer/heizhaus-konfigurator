// Beschriftung in der Szene (DESIGN.md §6.1, AE-6): Maßketten und Seitenbuchstaben als WebGL-Sprites,
// damit sie auch im Exportbild erscheinen. Node hat kein Canvas – die 2D-Zeichenfläche ist eine
// Attrappe, die nur aufzeichnet, was gezeichnet wird.
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { Box3, Sprite, Vector3 } from 'three';
import tokens from '../../design/tokens.json';
import { erzeugeKonfiguration } from '../../src/logik/konfiguration.js';
import { baueSzenenInhalt, entsorgeSzenenInhalt, skaliereBeschriftung } from '../../src/ansicht3d/szene.js';

let gezeichnet;

function attrappenLeinwand() {
  const ctx = {
    font: '',
    fillStyle: '',
    textAlign: '',
    textBaseline: '',
    measureText: (text) => ({ width: text.length * 10 }),
    fillText(text, x, y) { gezeichnet.push({ text, x, y, font: ctx.font, fillStyle: ctx.fillStyle }); },
  };
  return { width: 300, height: 150, getContext: (art) => (art === '2d' ? ctx : null) };
}

beforeEach(() => {
  gezeichnet = [];
  vi.stubGlobal('document', { createElement: () => attrappenLeinwand() });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function kinder(gruppe, name) {
  return gruppe.children.filter((o) => o.name === name);
}

function sprites(objekt) {
  const aus = [];
  objekt.traverse((o) => { if (o instanceof Sprite) aus.push(o); });
  return aus;
}

describe('baueSzenenInhalt mit Beschriftung', () => {
  it('test_a5_masskette_szene: 2×1 → zwei Maßketten mit Text „12,116 m“ vorne und „6,058 m“ links', () => {
    const gruppe = baueSzenenInhalt(erzeugeKonfiguration(2, 1));
    const ketten = kinder(gruppe, 'masskette');
    expect(ketten).toHaveLength(2);
    const texte = ketten.map((k) => sprites(k)[0].userData.text);
    expect(texte).toEqual(['12,116\u202Fm', '6,058\u202Fm']);

    const masszahl = tokens.schrift.groesse.mass3d;
    const zahlen = gezeichnet.filter((g) => g.text.endsWith('\u202Fm'));
    expect(zahlen.map((g) => g.text)).toEqual(['12,116\u202Fm', '6,058\u202Fm']);
    for (const g of zahlen) {
      expect(g.font).toContain(tokens.schrift.familieZahl.wert);
      expect(g.font).toContain(`${masszahl.schnitt} `);
      expect(g.fillStyle).toBe(tokens.szene3d.masslinie.wert);
    }
  });

  it('test_a5_masskette_lage: Linie vorne bei z = 4,029 über die ganze Länge, Text in der Mitte', () => {
    const [vorne, links] = kinder(baueSzenenInhalt(erzeugeKonfiguration(2, 1)), 'masskette');
    const linieVorne = vorne.children.find((o) => o.name === 'masslinie');
    const b = new Box3().setFromObject(linieVorne);
    // Hauptlinie bei z = 3,029 + 1,0 plus Hilfslinien zurück bis zur Plattenkante z = 3,029.
    expect(b.min.x).toBeCloseTo(-6.058, 6);
    expect(b.max.x).toBeCloseTo(6.058, 6);
    expect(b.min.z).toBeCloseTo(3.029, 6);
    expect(b.max.z).toBeCloseTo(4.029, 6);
    expect(linieVorne.material.color.getHexString()).toBe(tokens.szene3d.masslinie.wert.slice(1).toLowerCase());

    const textVorne = sprites(vorne)[0];
    expect(textVorne.position.x).toBeCloseTo(0, 6);
    expect(textVorne.position.z).toBeCloseTo(4.029, 6);
    const textLinks = sprites(links)[0];
    expect(textLinks.position.x).toBeCloseTo(-7.058, 6);
    expect(textLinks.position.z).toBeCloseTo(0, 6);
  });

  it('test_a13_seitenbuchstaben_szene: V/R/H/L als Sprites außerhalb der Platte, Farbe seitenLabel', () => {
    const gruppe = baueSzenenInhalt(erzeugeKonfiguration(2, 1));
    const labels = kinder(gruppe, 'seitenLabel');
    expect(labels.map((l) => l.userData.text)).toEqual(['V', 'R', 'H', 'L']);
    for (const l of labels) {
      const p = l.position;
      const ausserhalb = Math.abs(p.x) > 6.058 || Math.abs(p.z) > 3.029;
      expect(ausserhalb).toBe(true);
    }
    const buchstaben = gezeichnet.filter((g) => ['V', 'R', 'H', 'L'].includes(g.text));
    expect(buchstaben).toHaveLength(4);
    for (const g of buchstaben) {
      expect(g.fillStyle).toBe(tokens.szene3d.seitenLabel.wert);
      expect(g.font).toContain(tokens.schrift.familieText.wert);
    }
  });

  it('test_a13_beschriftung_bildschirmgroesse: Sprites skalieren nicht mit dem Zoom', () => {
    const gruppe = baueSzenenInhalt(erzeugeKonfiguration(2, 1));
    const alle = sprites(gruppe);
    expect(alle).toHaveLength(6);
    for (const s of alle) {
      expect(s.material.sizeAttenuation).toBe(false);
      expect(s.material.map).not.toBe(null);
    }
  });

  it('ohne Beschriftung keine Maßketten, keine Buchstaben und keine Zeichenfläche', () => {
    const gruppe = baueSzenenInhalt(erzeugeKonfiguration(2, 1), { beschriftung: false });
    expect(kinder(gruppe, 'masskette')).toHaveLength(0);
    expect(kinder(gruppe, 'seitenLabel')).toHaveLength(0);
    expect(gezeichnet).toHaveLength(0);
  });

  it('Beschriftung ist kein Trefferkörper', () => {
    const gruppe = baueSzenenInhalt(erzeugeKonfiguration(2, 1));
    const beschriftung = [...kinder(gruppe, 'masskette'), ...kinder(gruppe, 'seitenLabel')];
    expect(beschriftung).toHaveLength(6);
    for (const o of beschriftung) {
      expect(o.userData.trefferArt).toBeUndefined();
    }
  });

  it('ohne 2D-Zeichenfläche → sichtbarer Fehler statt leerer Beschriftung', () => {
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
    expect(() => baueSzenenInhalt(erzeugeKonfiguration(1, 1))).toThrow(Error);
  });
});

describe('skaliereBeschriftung', () => {
  it('test_a5_masszahl_12px: Texthöhe in Bildschirmpixeln unabhängig vom Abstand', () => {
    // sizeAttenuation aus: Bildhöhe in px = scale.y · H / (2 · tan(fov/2)).
    // Zeilenhöhe 14 px, H = 1000, fov 40°: scale.y = 2 · 14 · tan 20° / 1000 = 0,0101912.
    const gruppe = baueSzenenInhalt(erzeugeKonfiguration(2, 1));
    skaliereBeschriftung(gruppe, 1000, 40);
    const v = sprites(gruppe).find((s) => s.userData.text === 'V');
    expect(v.scale.y).toBeCloseTo(0.0101912, 6);
    // Attrappe: „V“ misst 10 px bei doppelter Auflösung, Zeile 28 px → Seitenverhältnis 10/28.
    expect(v.scale.x).toBeCloseTo(0.0101912 * (10 / 28), 6);
  });

  it('Höhe 0 ist ein Programmierfehler', () => {
    const gruppe = baueSzenenInhalt(erzeugeKonfiguration(1, 1));
    expect(() => skaliereBeschriftung(gruppe, 0, 40)).toThrow(RangeError);
  });
});

describe('entsorgeSzenenInhalt mit Beschriftung', () => {
  it('gibt auch die Text-Texturen frei', () => {
    const gruppe = baueSzenenInhalt(erzeugeKonfiguration(2, 1));
    const texturen = sprites(gruppe).map((s) => s.material.map);
    expect(texturen).toHaveLength(6);
    const frei = texturen.map((t) => {
      const spion = vi.fn();
      t.addEventListener('dispose', spion);
      return spion;
    });
    entsorgeSzenenInhalt(gruppe);
    for (const spion of frei) expect(spion).toHaveBeenCalledTimes(1);
  });

  it('lässt die von allen Sprites geteilte Geometrie stehen', () => {
    const gruppe = baueSzenenInhalt(erzeugeKonfiguration(2, 1));
    const geteilt = sprites(gruppe)[0].geometry;
    const spion = vi.fn();
    geteilt.addEventListener('dispose', spion);
    entsorgeSzenenInhalt(gruppe);
    expect(spion).not.toHaveBeenCalled();
  });
});

describe('Lage über dem Boden', () => {
  it('Beschriftung liegt auf Bodenhöhe (Plattenunterseite), nicht in der Luft', () => {
    const gruppe = baueSzenenInhalt(erzeugeKonfiguration(1, 1));
    expect(sprites(gruppe)).toHaveLength(6);
    for (const s of sprites(gruppe)) {
      expect(s.getWorldPosition(new Vector3()).y).toBeCloseTo(-0.25, 6);
    }
  });
});
