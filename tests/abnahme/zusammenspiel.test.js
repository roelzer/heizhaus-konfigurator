// @vitest-environment jsdom
// Verdeckte Abnahmetests (Tester) – Zusammenspiel über mehrere Module ohne Attrappen für eigene Module:
// Logik → Stückliste → Schriftfeld-Kopf → Export-Dateiname → exportiere (nur Canvas/jsPDF/Download als Attrappe),
// Oberfläche ↔ Logik ↔ Adresszeile ↔ 3D-Szeneninhalt.
// Zielort nach dem Aufdecken: tests/abnahme/zusammenspiel.test.js
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  erzeugeKonfiguration, schalteWand, setzeAlleWaende, setzeDach, aendereRaster, istWand,
} from '../../src/logik/konfiguration.js';
import { berechneStueckliste, stuecklistenZeilen, schriftfeldKopf } from '../../src/logik/stueckliste.js';
import { schreibeKonfiguration, liesKonfiguration } from '../../src/logik/adresse.js';
import { exportiere, pdfTitel } from '../../src/export/export.js';
import { exportDateiname } from '../../src/export/download.js';
import { normiereProjektname } from '../../src/oberflaeche/texte.js';
import { baueSzenenInhalt } from '../../src/ansicht3d/szene.js';
import {
  S, MAL, setzeMatchMedia, setzeFensterbreite, starte, klick, eingabe, gedrueckt, warte,
  fangeKonsole, zaehleKonsole, laufenderTestname,
} from './abnahme-app-hilfen.js';

// In diesen Abläufen löst kein Test absichtlich eine Konsolenmeldung aus.
const ERWARTETE_KONSOLE = {};
let konsole;

function attrappenHilfen() {
  const p = { texte: [], downloads: [], titel: [], addImage: [] };
  class FakeJsPDF {
    addImage(...a) { p.addImage.push(a); return this; }
    setProperties(x) { p.titel.push(x.title); return this; }
    output() { return new Blob(['%PDF-'], { type: 'application/pdf' }); }
  }
  const ctx = new Proxy({
    measureText: (t) => ({ width: [...String(t)].length * 9 }),
    fillText: (t) => { p.texte.push(String(t)); },
    getImageData: (x, y, w, h) => {
      const d = new Uint8ClampedArray(Math.max(1, w * h) * 4).fill(180);
      d[0] = 1;
      return { data: d, width: w, height: h };
    },
  }, {
    get(t, n) {
      if (n in t) return t[n];
      if (typeof n === 'symbol' || n === 'then') return undefined;
      return () => {};
    },
    set(t, n, v) { t[n] = v; return true; },
  });
  const hilfen = {
    ladeBild: vi.fn(async () => ({ width: 1600, height: 1000 })),
    erzeugeCanvas: vi.fn((b, h) => ({
      width: b, height: h, getContext: () => ctx,
      toBlob: (cb, art) => cb(new Blob(['png'], { type: art || 'image/png' })),
      toDataURL: () => 'data:image/png;base64,iVBORw0KGgo=',
    })),
    ladePdfModul: vi.fn(async () => ({ jsPDF: FakeJsPDF })),
    herunterladen: vi.fn((blob, name) => { p.downloads.push({ blob, name }); }),
  };
  return { hilfen, p };
}

beforeEach(() => {
  document.body.innerHTML = '';
  setzeMatchMedia();
  setzeFensterbreite(1280);
  konsole = fangeKonsole();
});
afterEach(() => {
  // Nur die Fehlermeldungen, die ein Test absichtlich auslöst, sind erlaubt; sonst keine Konsolenausgabe.
  const name = laufenderTestname(expect.getState().currentTestName);
  expect({ name, meldungen: zaehleKonsole(konsole) }).toEqual({ name, meldungen: ERWARTETE_KONSOLE[name] || {} });
  vi.restoreAllMocks();
});

describe('Zusammenspiel Logik → Stückliste → Kopf → Dateiname → Export', () => {
  it('test_a7_a6_a12_kette_4x2_mit_dach_bis_ins_pdf', async () => {
    // Bedienfolge: 4×2 anlegen, eine Wand, alle Wände, Dach, Projektname mit Sonderzeichen und Bidi-Zeichen
    let k = erzeugeKonfiguration(4, 2);
    k = schalteWand(k, 'rechts-1');
    k = setzeAlleWaende(k);
    k = setzeDach(k, true);
    const name = normiereProjektname('  Fernwärme <Süd> & Co‮ KG  ');
    expect(name).toBe('Fernwärme <Süd> & Co  KG');
    const datum = new Date(2027, 10, 30, 17, 45);
    const kopf = schriftfeldKopf(k, datum, name);
    const zeilen = stuecklistenZeilen(berechneStueckliste(k));
    const dateiname = exportDateiname('pdf', k.rasterX, k.rasterZ, datum);
    expect(dateiname).toBe('heizhaus_4x2_2027-11-30-1745.pdf');
    expect(dateiname.toLowerCase()).not.toContain('fernw');
    // 4×2: 24,232 × 12,116 m; A = 293,594912; V = A·2,841 + Dach über der Wand (Sattel, s = 6,058, Länge 24,232) 113,169548 = 834,103145 + 113,169548 = 947,272693; I = 23,932·11,816·2,30 = 650,3951...
    const nach = Object.fromEntries(zeilen.map((z) => [z.schluessel, z.wert]));
    expect(nach.plattenmass).toBe(`24,232${MAL}12,116${S}m`);
    expect(nach.waende).toBe('12 / 12');
    expect(nach.grundflaeche).toBe(`293,59${S}m²`);
    expect(nach.umbauterRaum).toBe(`947,27${S}m³`);
    expect(nach.innenraum).toBe(`650,40${S}m³`);
    const { hilfen, p } = attrappenHilfen();
    await exportiere('pdf', { dataUrl: 'data:image/png;base64,AAAA', breite_px: 1600, hoehe_px: 1000 }, kopf, zeilen, dateiname, hilfen);
    expect(p.downloads).toHaveLength(1);
    expect(p.downloads[0].name).toBe('heizhaus_4x2_2027-11-30-1745.pdf');
    expect(p.titel).toEqual([`Fernwärme <Süd> & Co  KG – 4${MAL}2`]);
    expect(p.titel[0]).toBe(pdfTitel(kopf));
    for (const muss of ['Fernwärme <Süd> & Co  KG', '30.11.2027', `4${MAL}2`, kopf.fusszeile, 'Innenraum (lichte Maße)']) {
      expect(p.texte, muss).toContain(muss);
    }
    expect(p.texte.some((t) => t.includes('947,27'))).toBe(true);
    expect(p.texte.some((t) => t.includes('650,40'))).toBe(true);
  });

  it('test_a7_a1_kette_nach_verkleinern_png_zeigt_neuen_stand', async () => {
    let k = setzeDach(setzeAlleWaende(erzeugeKonfiguration(3, 3)), true);
    k = aendereRaster(k, 3, 1); // rechts-1, rechts-2, links-1, links-2 entfallen, Dach weg
    const zeilen = stuecklistenZeilen(berechneStueckliste(k));
    const nach = Object.fromEntries(zeilen.map((z) => [z.schluessel, z.wert]));
    expect(nach.waende).toBe('8 / 8');
    expect(nach.flachdach).toBe('nein');
    expect(nach.umbauterRaum).toBe('–');
    const kopf = schriftfeldKopf(k, new Date(2027, 0, 2, 3, 4));
    const { hilfen, p } = attrappenHilfen();
    await exportiere('png', { dataUrl: 'data:,', breite_px: 1600, hoehe_px: 1000 }, kopf, zeilen,
      exportDateiname('png', k.rasterX, k.rasterZ, new Date(2027, 0, 2, 3, 4)), hilfen);
    expect(p.downloads[0].name).toBe('heizhaus_3x1_2027-01-02-0304.png');
    expect(p.texte).toContain(`3${MAL}1`);
    expect(p.texte).toContain('Heizhaus – Konfiguration');
  });
});

describe('Zusammenspiel Logik ↔ Adresse ↔ 3D-Szene', () => {
  it('test_a11_a3_rundreise_ueber_adresse_ergibt_dieselbe_3d_szene', () => {
    let k = erzeugeKonfiguration(2, 4);
    for (const id of ['links-3', 'hinten-1', 'rechts-0']) k = schalteWand(k, id);
    const zurueck = liesKonfiguration('#' + schreibeKonfiguration(k));
    expect(zurueck.status).toBe('ok');
    const ids = (konf) => {
      const g = baueSzenenInhalt(konf, { beschriftung: false });
      const w = new Set();
      g.traverse((o) => { if (o.name === 'wand' && o.userData?.trefferArt !== 'geist') w.add(o.userData.kantenId); });
      return [...w].sort();
    };
    expect(ids(zurueck.konfig)).toEqual(['hinten-1', 'links-3', 'rechts-0']);
    expect(ids(zurueck.konfig)).toEqual(ids(k));
  });
});

describe('Zusammenspiel Oberfläche ↔ Logik ↔ Adresse ↔ 3D-Szene', () => {
  it('test_a3_a10_a11_bedienfolge_oberflaeche_adresse_und_szene_stimmen_ueberein', async () => {
    const a = await starte();
    klick(a.q('raster-x-plus'));
    klick(a.q('raster-z-plus'));
    klick(a.q('raster-z-plus')); // 3×3
    klick(a.q('kante-links-2'));
    klick(a.q('kante-hinten-1'));
    a.ansicht().rueckrufe.klick('rechts-0');
    eingabe(a.q('projekt-eingabe'), 'Nur am Bildschirm');
    await warte(2);
    const k = a.app.holeKonfiguration();
    expect(gedrueckt(a.qa)).toEqual(['hinten-1', 'links-2', 'rechts-0']);
    expect(liesKonfiguration(location.hash).konfig).toEqual(k);
    expect(location.hash).toBe('#v=1&r=3x3&w=hinten-1,rechts-0,links-2&d=0');
    // 3D-Ansicht bekam genau diesen Stand; die echte Szene daraus hat genau diese Wände
    const g = baueSzenenInhalt(a.letzteKonfig(), { beschriftung: false });
    const wand = new Set();
    const mark = new Set();
    g.traverse((o) => {
      if (o.name === 'wand' && o.userData?.trefferArt !== 'geist') wand.add(o.userData.kantenId);
      if (o.name === 'markierung') mark.add(o.userData.kantenId);
    });
    expect([...wand].sort()).toEqual(['hinten-1', 'links-2', 'rechts-0']);
    expect(mark.size).toBe(12 - 3);
    // Alle Wände + Dach über die Oberfläche, dann Neustart aus der Adresse
    klick(a.q('alle-waende-knopf'));
    klick(a.q('dach-knopf'));
    await warte(2);
    const gemerkt = location.hash;
    expect(gemerkt.endsWith('&d=1')).toBe(true);
    document.body.innerHTML = '';
    const b = await starte({ hash: gemerkt });
    expect(b.app.holeKonfiguration()).toEqual(a.app.holeKonfiguration());
    expect(b.app.holeProjektname()).toBe(''); // Projektname wird nicht gemerkt
    expect(b.q('schriftfeld-projekt').textContent).toBe('Heizhaus – Konfiguration');
    const g2 = baueSzenenInhalt(b.letzteKonfig(), { beschriftung: false });
    let dach = 0;
    g2.traverse((o) => { if (o.name === 'dach') dach++; });
    expect(dach).toBeGreaterThan(0);
    expect(istWand(b.letzteKonfig(), 'vorne-2')).toBe(true);
  });
});
