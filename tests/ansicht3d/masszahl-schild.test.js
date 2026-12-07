// Maßzahl mit hellem, deckendem Schild (Review Runde 3, W1): Die Maßzahl wird über Wänden und Dach
// gezeichnet; damit sie dort lesbar bleibt, liegt sie auf einem Schild in tokens.farbe.flaeche
// (Grund des Schriftfelds). Das Schild entsteht im Shader des Sprites (unter dem Text, wo die
// Textur durchsichtig ist), seitlich um abstand.xxs breiter als der Text. Node hat kein Canvas und
// kein WebGL: Leinwand ist eine Attrappe, der Shader-Eingriff wird an einem Ersatz-Shader geprüft.
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { Color, Sprite } from 'three';
import tokens from '../../design/tokens.json';
import { erzeugeKonfiguration } from '../../src/logik/konfiguration.js';
import { baueSzenenInhalt } from '../../src/ansicht3d/szene.js';

let gezeichnet;
let leinwaende;

function attrappenLeinwand() {
  const ctx = {
    font: '', fillStyle: '', textAlign: '', textBaseline: '',
    measureText: (text) => ({ width: text.length * 10 }),
    fillText(text, x, y) { gezeichnet.push({ text, x, y }); },
  };
  const leinwand = { width: 300, height: 150, getContext: (art) => (art === '2d' ? ctx : null) };
  leinwaende.push(leinwand);
  return leinwand;
}

beforeEach(() => {
  gezeichnet = [];
  leinwaende = [];
  vi.stubGlobal('document', { createElement: () => attrappenLeinwand() });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function sprites(name) {
  const aus = [];
  baueSzenenInhalt(erzeugeKonfiguration(2, 1)).traverse((o) => {
    if (o instanceof Sprite && o.name === name) aus.push(o);
  });
  return aus;
}

/** Ersatz für den Shader, den three.js an onBeforeCompile reicht (Ausschnitt des Sprite-Shaders). */
function ersatzShader() {
  return {
    uniforms: {},
    fragmentShader: 'void main() {\n\t#include <map_fragment>\n\t#include <alphamap_fragment>\n}',
  };
}

/** Relative Leuchtdichte nach WCAG 2.x aus '#rrggbb'. */
function leuchtdichte(hex) {
  const kanal = (i) => {
    const c = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * kanal(0) + 0.7152 * kanal(1) + 0.0722 * kanal(2);
}

function kontrast(a, b) {
  const [hell, dunkel] = [leuchtdichte(a), leuchtdichte(b)].sort((x, y) => y - x);
  return (hell + 0.05) / (dunkel + 0.05);
}

describe('Schild hinter der Maßzahl (W1)', () => {
  // Rot, solange die Maßzahl ohne Schild gezeichnet wird: kein Shader-Eingriff, kein Uniform.
  it('test_a13_masszahl_schild_farbe: Schildfarbe aus tokens.farbe.flaeche, im Shader unter den Text gemischt', () => {
    const masszahlen = sprites('masstext');
    expect(masszahlen).toHaveLength(2);
    for (const s of masszahlen) {
      const shader = ersatzShader();
      s.material.onBeforeCompile(shader, null);
      const soll = new Color(tokens.farbe.flaeche.wert);
      expect(shader.uniforms.schildFarbe.value.equals(soll)).toBe(true);
      // Unter dem Text: wo die Textur durchsichtig ist (Alpha 0), zeigt sich die Schildfarbe, deckend.
      expect(shader.fragmentShader).toMatch(
        /#include <map_fragment>\s*diffuseColor = vec4\( mix\( schildFarbe, diffuseColor\.rgb, diffuseColor\.a \), 1\.0 \);/,
      );
      expect(shader.fragmentShader).toContain('uniform vec3 schildFarbe;');
      // Keine eigene Farbe im Shader-Text.
      expect(shader.fragmentShader).not.toMatch(/vec3\(\s*\d/);
      expect(s.material.depthTest).toBe(false);
      expect(s.material.transparent).toBe(true);
    }
  });

  // Ein three.js mit anderem Sprite-Shader soll auffallen, statt still ohne Schild zu zeichnen.
  it('Shader ohne die erwartete Stelle → Fehler statt stillem Weglassen des Schilds', () => {
    const [s] = sprites('masstext');
    expect(() => s.material.onBeforeCompile({ uniforms: {}, fragmentShader: 'void main() {}' }, null))
      .toThrow(/Schild/);
  });

  it('Seitenbuchstaben bekommen kein Schild', () => {
    for (const s of sprites('seitenLabel')) {
      const shader = ersatzShader();
      s.material.onBeforeCompile(shader, null);
      expect(shader.uniforms.schildFarbe).toBeUndefined();
    }
  });

  it('test_a13_masszahl_schild_kontrast: Maßlinienfarbe auf Schildfarbe mindestens 4,5:1 (aus den Tokens)', () => {
    expect(kontrast(tokens.szene3d.masslinie.wert, tokens.farbe.flaeche.wert)).toBeGreaterThanOrEqual(4.5);
  });

  // Rot, solange die Leinwand nur so breit ist wie der Text: Dann hat das Schild seitlich keinen Rand,
  // und die Einpassung (Bildkasten aus dem Seitenverhältnis) kennt seine Größe nicht.
  it('test_a5_masszahl_schild_breite: Schild seitlich je abstand.xxs breiter, Text mittig – Seitenverhältnis enthält das Schild', () => {
    const rand = tokens.abstand.xxs;
    const zeile = tokens.schrift.groesse.mass3d.zeile;
    // Attrappe: „12,116 m“ = 8 Zeichen · 10 px bei doppelter Auflösung; Rand doppelt aufgelöst.
    const breite = 8 * 10 + 2 * rand * 2;
    const [vorne] = sprites('masstext');
    expect(vorne.userData.seitenverhaeltnis).toBeCloseTo(breite / (zeile * 2), 9);
    expect(vorne.userData.hoehe_px).toBe(zeile);
    const text = gezeichnet.find((g) => g.text === vorne.userData.text);
    expect(text.x).toBeCloseTo(breite / 2, 9);
  });

  it('Seitenbuchstaben behalten die Textbreite (kein Rand)', () => {
    const [v] = sprites('seitenLabel');
    expect(v.userData.seitenverhaeltnis).toBeCloseTo(10 / (tokens.schrift.groesse.mass3d.zeile * 2), 9);
  });
});
