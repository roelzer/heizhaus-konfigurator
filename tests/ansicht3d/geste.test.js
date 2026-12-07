// Gesten-Zustand (DESIGN.md §4 A2/A3, §6.2): Tipp vs. Drehen, Druck-Vorschau beim Finger,
// Schweben der Maus. Rein, ohne three.js und ohne DOM.
import { describe, it, expect } from 'vitest';
import { zeigerArt, leererGestenZustand, verarbeiteZeiger } from '../../src/ansicht3d/geste.js';

/** Spielt eine Folge von Zeiger-Ereignissen ab und sammelt die Aktionen je Ereignis. */
function ablauf(ereignisse) {
  let zustand = leererGestenZustand();
  const aktionen = [];
  for (const e of ereignisse) {
    const aus = verarbeiteZeiger(zustand, { pointerId: 1, pointerType: 'mouse', taste: 0, x_px: 0, y_px: 0, zeit_ms: 0, ...e });
    zustand = aus.zustand;
    aktionen.push(aus.aktionen);
  }
  return { zustand, aktionen };
}

describe('zeigerArt', () => {
  it('bekannte Arten bleiben, leer und unbekannt zählen als Maus (kein Fehler)', () => {
    expect(zeigerArt('mouse')).toBe('mouse');
    expect(zeigerArt('pen')).toBe('pen');
    expect(zeigerArt('touch')).toBe('touch');
    expect(zeigerArt('')).toBe('mouse');
    expect(zeigerArt('kinect')).toBe('mouse');
    expect(zeigerArt(undefined)).toBe('mouse');
  });
});

describe('verarbeiteZeiger – Maus', () => {
  it('test_a3_maus_schweben: Bewegung ohne gedrückte Taste → Schweben prüfen', () => {
    const { aktionen } = ablauf([{ typ: 'bewegung', x_px: 10, y_px: 20 }]);
    expect(aktionen).toEqual([['schweben']]);
  });

  it('test_a3_maus_klick: ruhiger kurzer Klick → Tipp, danach erneut Schweben prüfen', () => {
    const { aktionen, zustand } = ablauf([
      { typ: 'runter', x_px: 100, y_px: 100, zeit_ms: 1000 },
      { typ: 'bewegung', x_px: 104, y_px: 103, zeit_ms: 1100 },
      { typ: 'hoch', x_px: 104, y_px: 103, zeit_ms: 1200 },
    ]);
    expect(aktionen).toEqual([[], [], ['tipp', 'schweben']]);
    expect(zustand).toEqual(leererGestenZustand());
  });

  it('test_a5_maus_drehen: Ziehen über 8 px ist Kamera, kein Tipp', () => {
    const { aktionen } = ablauf([
      { typ: 'runter', x_px: 100, y_px: 100, zeit_ms: 0 },
      { typ: 'bewegung', x_px: 109, y_px: 100, zeit_ms: 50 },
      { typ: 'bewegung', x_px: 100, y_px: 100, zeit_ms: 100 },
      { typ: 'hoch', x_px: 100, y_px: 100, zeit_ms: 150 },
    ]);
    expect(aktionen).toEqual([[], ['vorschauAus'], ['vorschauAus'], ['schweben']]);
  });

  it('langes Halten (über 450 ms) ist kein Tipp', () => {
    const { aktionen } = ablauf([
      { typ: 'runter', zeit_ms: 0 },
      { typ: 'hoch', zeit_ms: 451 },
    ]);
    expect(aktionen).toEqual([[], ['schweben']]);
  });

  it('rechte Taste startet keine Geste; Schweben ruht, solange sie gedrückt ist', () => {
    const { aktionen } = ablauf([
      { typ: 'runter', taste: 2 },
      { typ: 'bewegung', x_px: 3 },
      { typ: 'hoch', taste: 2 },
      { typ: 'bewegung', x_px: 4 },
    ]);
    expect(aktionen).toEqual([[], [], [], ['schweben']]);
  });

  it('Verlassen der Fläche → Vorschau und Schild aus', () => {
    const { aktionen } = ablauf([{ typ: 'bewegung' }, { typ: 'raus' }]);
    expect(aktionen).toEqual([['schweben'], ['vorschauAus', 'schildAus']]);
  });

  it('unbekannte Zeigerart verhält sich wie die Maus', () => {
    const { aktionen } = ablauf([
      { typ: 'bewegung', pointerType: 'kinect' },
      { typ: 'runter', pointerType: 'kinect' },
      { typ: 'hoch', pointerType: 'kinect', zeit_ms: 100 },
    ]);
    expect(aktionen).toEqual([['schweben'], [], ['tipp', 'schweben']]);
  });
});

describe('verarbeiteZeiger – Finger', () => {
  const finger = { pointerType: 'touch' };

  it('test_a3_finger_tipp: Aufsetzen zeigt Druck-Vorschau, ruhiges Loslassen ist ein Tipp', () => {
    const { aktionen } = ablauf([
      { ...finger, typ: 'runter', zeit_ms: 0 },
      { ...finger, typ: 'hoch', zeit_ms: 200 },
    ]);
    expect(aktionen).toEqual([['schildAus', 'druckVorschau'], ['vorschauAus', 'tipp']]);
  });

  it('test_a5_finger_wischen: Bewegung > 8 px nimmt die Vorschau weg, Loslassen setzt nichts', () => {
    const { aktionen } = ablauf([
      { ...finger, typ: 'runter', x_px: 50, y_px: 50, zeit_ms: 0 },
      { ...finger, typ: 'bewegung', x_px: 50, y_px: 59, zeit_ms: 30 },
      { ...finger, typ: 'hoch', x_px: 50, y_px: 50, zeit_ms: 60 },
    ]);
    expect(aktionen).toEqual([['schildAus', 'druckVorschau'], ['vorschauAus'], ['vorschauAus']]);
  });

  it('test_a5_zwei_finger: zweiter Finger macht daraus Kamera, nichts wird gesetzt', () => {
    const { aktionen, zustand } = ablauf([
      { ...finger, typ: 'runter', pointerId: 1, zeit_ms: 0 },
      { ...finger, typ: 'runter', pointerId: 2, zeit_ms: 10 },
      { ...finger, typ: 'hoch', pointerId: 2, zeit_ms: 50 },
      { ...finger, typ: 'hoch', pointerId: 1, zeit_ms: 60 },
    ]);
    expect(aktionen).toEqual([
      ['schildAus', 'druckVorschau'],
      ['vorschauAus', 'schildAus'],
      [],
      ['vorschauAus'],
    ]);
    expect(zustand).toEqual(leererGestenZustand());
  });

  it('Abbruch durch den Browser → Vorschau und Schild aus, Geste vergessen', () => {
    const { aktionen, zustand } = ablauf([
      { ...finger, typ: 'runter' },
      { ...finger, typ: 'abbruch' },
    ]);
    expect(aktionen).toEqual([['schildAus', 'druckVorschau'], ['vorschauAus', 'schildAus']]);
    expect(zustand).toEqual(leererGestenZustand());
  });

  it('Finger-Bewegung ohne Geste schweben nie (kein Hover am Handy)', () => {
    const { aktionen } = ablauf([{ ...finger, typ: 'bewegung' }]);
    expect(aktionen).toEqual([['schildAus']]);
  });
});

describe('Programmierfehler', () => {
  it('unbekannter Ereignistyp wirft', () => {
    expect(() => verarbeiteZeiger(leererGestenZustand(), { typ: 'wackeln', pointerId: 1, taste: 0, x_px: 0, y_px: 0, zeit_ms: 0 }))
      .toThrow('Unbekanntes Zeiger-Ereignis „wackeln“.');
  });
});

describe('Zustand ist unveränderlich', () => {
  it('verarbeiteZeiger ändert den übergebenen Zustand nicht', () => {
    const vorher = leererGestenZustand();
    const aus = verarbeiteZeiger(vorher, { typ: 'runter', pointerId: 7, pointerType: 'touch', taste: 0, x_px: 0, y_px: 0, zeit_ms: 0 });
    expect(vorher).toEqual(leererGestenZustand());
    expect(Object.isFrozen(aus.zustand)).toBe(true);
  });
});
