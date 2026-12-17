import { describe, expect, it } from 'vitest';
import { erkenneAusTexten, verteilerAusErkennung } from '../src/kern/erkennung';
import { pdfZeilen, type PdfStueck } from '../src/plan/textauslesen';
import { berechneAufbau } from '../src/kern/aufbau';
import { berechneStueckliste } from '../src/kern/stueckliste';
import { liesVerteiler } from '../src/kern/speicher';
import { VORLAGEN } from '../src/kern/vorlagen';

const st = (str: string, x: number, y: number, h = 15): PdfStueck => ({ str, hasEOL: true, x, y, h });

describe('Zweite Verteiler-Zeichnung (Heizmobil, Druckhaltung)', () => {
  it('zwei Bezeichnungen untereinander bleiben zwei Teile, eine schon genannte DN wird nicht doppelt angehängt', () => {
    expect(pdfZeilen([st('KFE-Hahn', 300, 500), st('Druckhaltung', 300, 485)])).toEqual(['KFE-Hahn', 'Druckhaltung']);
    expect(pdfZeilen([st('Heizmobil WP DN100', 300, 500), st('DN100', 300, 485)])).toEqual(['Heizmobil WP DN100']);
    expect(pdfZeilen([st('Notweiche', 300, 500), st('DN80', 300, 485)])).toEqual(['Notweiche DN80']);
  });

  it('Name ohne doppelte Nennweite', () => {
    const e = erkenneAusTexten([{ datei: 'p.pdf', text: 'Heizmobil WP DN100 DN100' }]);
    expect(e.abgaenge[0]).toMatchObject({ name: 'Heizmobil WP DN100', typ: 'waermepumpe', dn: 100 });
  });

  it('Druckhaltung wird als Bauteil übernommen: Anschluss, Ausdehnungsgefäß in 3D und Stückliste', () => {
    const e = erkenneAusTexten([{ datei: 'p.pdf', text: '1x Kessel 400 kW DN80\nWärmenetz DN80\nDruckhaltung DN32/25\nKFE-Hahn' }]);
    expect(e.ausstattung.find((a) => a.druckhaltung)?.text).toBe('Druckhaltung DN32/25');
    const { verteiler: v, annahmen } = verteilerAusErkennung(e);
    expect(v.zubehoer.druckhaltung).toBe(true);
    expect(v.zubehoer.entleerung).toBe(true);
    expect(annahmen.join(' ')).toMatch(/Druckhaltung.*übernommen/);
    const auf = berechneAufbau(v);
    expect(auf.koerper.filter((k) => k.form === 'mag')).toHaveLength(1);
    const mag = auf.koerper.find((k) => k.form === 'mag')!;
    expect(mag.mitte[1]).toBeGreaterThan(0);
    const st = berechneStueckliste(v, auf);
    expect(JSON.stringify(st)).toMatch(/Membran-Ausdehnungsgefäß/);
    expect(JSON.stringify(st)).toMatch(/Anschluss Druckhaltung/);
  });

  it('ohne Druckhaltung kein Gefäß; alte gespeicherte Stände laden mit Druckhaltung aus', () => {
    const v = VORLAGEN[0].erzeuge();
    expect(berechneAufbau(v).koerper.some((k) => k.form === 'mag')).toBe(false);
    const alt = JSON.parse(JSON.stringify(v));
    delete alt.zubehoer.druckhaltung;
    expect(liesVerteiler(alt).zubehoer.druckhaltung).toBe(false);
  });

  it('Erzeuger ohne Leistung mit DN: Hinweis nennt die Obergrenze, die der Anschluss trägt', () => {
    const { verteiler: v, annahmen } = verteilerAusErkennung(erkenneAusTexten([{ datei: 'p.pdf', text: '2x Kessel 400 kW\nHeizmobil WP DN100\nWärmenetz DN80' }]));
    const hinweis = annahmen.find((a) => a.startsWith('Heizmobil'))!;
    expect(hinweis).toMatch(/bitte eintragen/);
    // DN 100 (Innendurchmesser ca. 107 mm) bei 1,0 m/s und 7 K: ca. 32 m³/h · 1,163 · 7 ≈ 260 kW
    const kW = Number(/höchstens etwa ([\d.]+) kW/.exec(hinweis)![1].replace('.', ''));
    expect(kW).toBeGreaterThan(200);
    expect(kW).toBeLessThan(320);
    expect(v.abgaenge.find((a) => a.name.startsWith('Heizmobil'))!.leistung_kW).toBe(0);
  });
});

describe('Druckhaltung an der Wandkonsole', () => {
  it('Ausdehnungsgefäß ragt nicht in die Wand', () => {
    const v = VORLAGEN[0].erzeuge();
    v.zubehoer.druckhaltung = true;
    v.sammler.befestigung = 'wandkonsole';
    const auf = berechneAufbau(v);
    const mag = auf.koerper.find((k) => k.form === 'mag')!;
    const zWand = v.sammler.achsabstand_mm / 2 + auf.sammlerQuer_mm / 2 + 150;
    expect(mag.art).toBe('zylinder');
    if (mag.art === 'zylinder') expect(mag.mitte[2] + mag.durchmesser_mm / 2).toBeLessThan(zWand);
    expect(mag.mitte[0]).toBeGreaterThan(auf.sammlerLaenge_mm);
  });
});
