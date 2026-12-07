// Befundrunde M1+M2 (Sicherheitsprüfer B1): Auch die übrigen unsichtbaren Formatzeichen (Unicode-
// Kategorie Cf) werden im Projektnamen zu Leerzeichen – sie könnten Text im Schriftfeld oder im
// PDF-Titel unsichtbar verändern. U+202F (Zs) bleibt erlaubt.
import { describe, it, expect } from 'vitest';
import { normiereProjektname } from '../../src/oberflaeche/texte.js';

describe('normiereProjektname – weitere Formatzeichen (B1)', () => {
  // Rot, solange die Liste nur die alten Bereiche kennt (U+061C liegt außerhalb davon).
  it('test_a12_arabisches_richtungszeichen: U+061C wird Leerzeichen', () => {
    expect(normiereProjektname('a\u061Cb')).toBe('a b');
  });

  it('test_a12_weiches_trennzeichen: U+00AD wird Leerzeichen', () => {
    expect(normiereProjektname('Kessel\u00ADhaus')).toBe('Kessel haus');
  });

  it('test_a12_tag_zeichen: U+E0001 und U+E007F werden Leerzeichen (je ein Codepunkt)', () => {
    expect(normiereProjektname('a\u{E0001}b\u{E007F}c')).toBe('a b c');
    expect(normiereProjektname('x\u{E0041}y')).toBe('x y');
  });

  it('test_a12_weitere_formatzeichen: U+180E und U+FFF9–U+FFFB werden Leerzeichen', () => {
    for (const c of [0x180e, 0xfff9, 0xfffa, 0xfffb]) {
      expect(normiereProjektname(`a${String.fromCodePoint(c)}b`), `U+${c.toString(16)}`).toBe('a b');
    }
  });

  it('U+202F und U+00A0 bleiben erhalten (nur Formatzeichen werden ersetzt)', () => {
    expect(normiereProjektname('Halle\u202F7\u00A0Süd')).toBe('Halle\u202F7\u00A0Süd');
  });
});
