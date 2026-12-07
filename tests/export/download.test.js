// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { exportDateiname, dateiHerunterladen } from '../../src/export/download.js';

describe('Dateiname (A7)', () => {
  // Rot, wenn Monat 0-basiert bleibt, Zahlen nicht aufgefüllt werden oder UTC statt Ortszeit benutzt wird.
  it('test_a7_dateiname: Raster, Datum und Uhrzeit in Ortszeit, ohne Projektname', () => {
    expect(exportDateiname('pdf', 2, 1, new Date(2026, 11, 2, 14, 30))).toBe('heizhaus_2x1_2026-12-02-1430.pdf');
    expect(exportDateiname('png', 4, 4, new Date(2026, 0, 5, 9, 7))).toBe('heizhaus_4x4_2026-01-05-0907.png');
  });
});

describe('Herunterladen (A7)', () => {
  let klicks;

  beforeEach(() => {
    vi.useFakeTimers();
    klicks = [];
    URL.createObjectURL = vi.fn(() => 'blob:test-adresse');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
      klicks.push({ href: this.href, download: this.download, imDokument: document.body.contains(this) });
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  // Rot, wenn die Adresse sofort freigegeben wird (Download bricht ab) oder nie.
  it('test_a7_download: Link mit Dateiname wird geklickt, die Adresse erst nach 10 s freigegeben, Link wieder entfernt', () => {
    const blob = new Blob(['x'], { type: 'image/png' });
    dateiHerunterladen(blob, 'heizhaus_2x1_2026-12-02-1430.png');

    expect(URL.createObjectURL).toHaveBeenCalledExactlyOnceWith(blob);
    expect(klicks).toEqual([{ href: 'blob:test-adresse', download: 'heizhaus_2x1_2026-12-02-1430.png', imDokument: true }]);
    expect(document.body.querySelector('a')).toBeNull();

    vi.advanceTimersByTime(9999);
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:test-adresse');
  });

  it('test_a7_download_fehler: schlägt das Anlegen der Adresse fehl, kommt der Fehler an und es bleibt nichts zurück', () => {
    URL.createObjectURL = vi.fn(() => {
      throw new Error('kein Speicher');
    });
    expect(() => dateiHerunterladen(new Blob(['x']), 'a.png')).toThrow('kein Speicher');
    expect(klicks).toEqual([]);
    expect(document.body.querySelector('a')).toBeNull();
  });
});
