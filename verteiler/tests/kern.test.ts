import { describe, expect, it } from 'vitest';
import { abgangDn, dnVorschlag, geschwindigkeit_m_s, innendurchmesser_mm, sammlerDn, sammlerVolumenstrom, volumenstrom_m3h } from '../src/kern/hydraulik';
import { berechneAufbau, mindestabstand_mm, sammlerQuer_mm } from '../src/kern/aufbau';
import { berechneStueckliste, stuecklisteCsv } from '../src/kern/stueckliste';
import { pruefe } from '../src/kern/pruefung';
import { VORLAGEN } from '../src/kern/vorlagen';
import * as ae from '../src/kern/aenderungen';
import { liesVerteiler, EinleseFehler } from '../src/kern/speicher';
import { rueckgaengig, schritt, starteVerlauf, wiederholen } from '../src/kern/verlauf';
import { setzeKatalog } from '../src/kern/katalog';

const vorlage = (id: string) => VORLAGEN.find((v) => v.id === id)!.erzeuge();

describe('Hydraulik', () => {
  it('Volumenstrom 400 kW bei 20 K ≈ 17,2 m³/h', () => {
    expect(volumenstrom_m3h(400, 20)).toBeCloseTo(17.197, 2);
    expect(volumenstrom_m3h(0, 20)).toBe(0);
    expect(volumenstrom_m3h(100, 0)).toBe(0);
  });
  it('Innendurchmesser DN 80 = 88,9 − 2·3,2', () => {
    expect(innendurchmesser_mm(80)).toBeCloseTo(82.5, 5);
  });
  it('Geschwindigkeit DN 80 bei 17,2 m³/h ≈ 0,89 m/s', () => {
    expect(geschwindigkeit_m_s(17.197, 80)).toBeCloseTo(0.894, 2);
  });
  it('DN-Vorschlag nimmt die kleinste DN unter v_max', () => {
    expect(dnVorschlag(17.197, 1.0)).toBe(80);
    expect(dnVorschlag(0, 1.0)).toBe(25);
    expect(dnVorschlag(10000, 1.0)).toBe(200);
  });
  it('Sammler: größere Seite, Puffer beidseitig, Reserve nicht', () => {
    const v = vorlage('heizhaus-400');
    // Erzeuger 400/20 + 50/7 + Puffer 400/20 ; Verbraucher 450/25 + Puffer
    const erz = volumenstrom_m3h(400, 20) + volumenstrom_m3h(50, 7) + volumenstrom_m3h(400, 20);
    const verb = volumenstrom_m3h(450, 25) + volumenstrom_m3h(400, 20);
    expect(sammlerVolumenstrom(v)).toBeCloseTo(Math.max(erz, verb), 6);
    expect(sammlerDn(v)).toBe(dnVorschlag(Math.max(erz, verb), 1.0));
  });
  it('manuelle DN hat Vorrang', () => {
    const v = vorlage('heizhaus-400');
    expect(abgangDn({ ...v.abgaenge[0], dn: 150 })).toBe(150);
  });
});

describe('Aufbau', () => {
  it('Abgänge liegen im Mindestabstand, Länge = Überstände + Abstände', () => {
    const v = vorlage('heizhaus-400');
    const a = berechneAufbau(v);
    expect(a.abgaenge[0].x_mm).toBe(v.sammler.ueberstand_mm);
    let x = v.sammler.ueberstand_mm;
    for (let i = 1; i < v.abgaenge.length; i++) {
      const min = mindestabstand_mm(v.abgaenge[i - 1], v.abgaenge[i]);
      expect(a.abgaenge[i].abstand_mm).toBe(min);
      x += min;
      expect(a.abgaenge[i].x_mm).toBe(x);
    }
    expect(a.sammlerLaenge_mm).toBe(x + v.sammler.ueberstand_mm);
  });
  it('Maßänderung passt den ganzen Verteiler an (Achshöhe hebt alles)', () => {
    const v = vorlage('heizhaus-400');
    const a1 = berechneAufbau(v);
    const a2 = berechneAufbau(ae.aendereSammler(v, { achshoehe_mm: v.sammler.achshoehe_mm + 100 }));
    expect(a2.max[1] - a1.max[1]).toBeCloseTo(100, 6);
  });
  it('Füße: mindestens 2, höchstens 1,5 m Abstand', () => {
    const v = vorlage('hicad-beispiel');
    const a = berechneAufbau(v);
    expect(a.fuesse_x_mm.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < a.fuesse_x_mm.length; i++) expect(a.fuesse_x_mm[i] - a.fuesse_x_mm[i - 1]).toBeLessThanOrEqual(1500);
  });
  it('Kastenprofil ist nie kleiner als das Rohr gleicher DN', () => {
    const v = vorlage('heizhaus-400');
    expect(sammlerQuer_mm(v)).toBeGreaterThanOrEqual(139.7);
    expect(sammlerQuer_mm({ ...v, sammler: { ...v.sammler, profil: 'rund', dn: 100 } })).toBe(114.3);
  });
  it('leerer Verteiler hat zwei Sammler mit Länge 2 × Überstand', () => {
    const v = vorlage('leer');
    const a = berechneAufbau(v);
    expect(a.sammlerLaenge_mm).toBe(2 * v.sammler.ueberstand_mm);
    expect(a.koerper.some((k) => k.bauteil === 'sammler-vl')).toBe(true);
  });
  it('Abgang nach unten endet unter der Sammlerachse', () => {
    let v = vorlage('leer');
    v = ae.neuerAbgang(v, 'verbraucher');
    v = ae.aendereAbgang(v, v.abgaenge[0].id, { seite: 'unten', stutzenhoehe_mm: 500 });
    const a = berechneAufbau(v);
    expect(a.abgaenge[0].ende_y_mm).toBe(v.sammler.achshoehe_mm - 500);
  });
});

describe('Stückliste', () => {
  it('Heizhaus 400: Sammler, 10 Klappen (5 Abgänge × 2), Pumpen, Gestell', () => {
    const st = berechneStueckliste(vorlage('heizhaus-400'));
    const menge = (bez: string) => st.positionen.filter((p) => p.bezeichnung === bez).reduce((s, p) => s + p.menge, 0);
    expect(menge('Sammler Vorlauf')).toBe(1);
    expect(menge('Sammler Rücklauf')).toBe(1);
    expect(menge('Absperrklappe mit Handhebel')).toBe(10);
    expect(menge('Doppelpumpe')).toBe(1);
    expect(menge('Umwälzpumpe')).toBe(2);
    expect(menge('Wärmemengenzähler')).toBe(1);
    expect(menge('Endplatte')).toBe(4);
    expect(st.positionen.map((p) => p.pos)).toEqual(st.positionen.map((_, i) => (i + 1) * 10));
  });
  it('ohne Katalogpreise: Summe 0 und alle Positionen ohne Preis', () => {
    setzeKatalog([]);
    const st = berechneStueckliste(vorlage('heizhaus-400'));
    expect(st.summe_eur).toBe(0);
    expect(st.ohnePreis).toBe(st.positionen.length);
  });
  it('Katalogpreis wird mit Menge multipliziert', () => {
    setzeKatalog([{ schluessel: 'klappe', artikelnr: 'K-1', bezeichnung: 'Klappe', preis_eur: 12.5, gewicht_kg: null }]);
    const st = berechneStueckliste(vorlage('leer'));
    expect(st.summe_eur).toBe(0);
    const st2 = berechneStueckliste(ae.neuerAbgang(vorlage('leer'), 'reserve'));
    const k = st2.positionen.find((p) => p.schluessel === 'klappe')!;
    expect(k.artikelnr).toBe('K-1');
    expect(k.gesamtpreis_eur).toBe(25);
    setzeKatalog([]);
  });
  it('CSV: BOM, Semikolon, Komma, Formeln entschärft', () => {
    const st = berechneStueckliste(vorlage('heizhaus-400'));
    const csv = stuecklisteCsv(st, { projekt: '=HYPERLINK("x")', verteiler: 'V;1' });
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain('"V;1"');
    expect(csv).toMatch(/;m;/);
  });
});

describe('Prüfung', () => {
  it('Heizhaus 400 passt in 3,50 m ohne Fehler', () => {
    const v = vorlage('heizhaus-400');
    const h = pruefe(v, berechneAufbau(v));
    expect(h.filter((x) => x.stufe === 'fehler')).toEqual([]);
  });
  it('zu niedriger Raum gibt Fehler', () => {
    const v = ae.aendereRaum(vorlage('heizhaus-400'), { hoehe_mm: 1600 });
    expect(pruefe(v, berechneAufbau(v)).some((x) => x.stufe === 'fehler' && x.text.includes('höher als der Raum'))).toBe(true);
  });
  it('zu kleiner Abstand gibt Fehler am Abgang', () => {
    let v = vorlage('heizhaus-400');
    v = ae.aendereAbgang(v, 'a2', { abstand_mm: 150 });
    const h = pruefe(v, berechneAufbau(v));
    expect(h.some((x) => x.bauteil === 'a2' && x.stufe === 'fehler')).toBe(true);
  });
  it('zu kurze Wand gibt Fehler', () => {
    const v = ae.aendereRaum(vorlage('heizhaus-400'), { wandlaenge_mm: 1000 });
    expect(pruefe(v, berechneAufbau(v)).some((x) => x.text.includes('an der Wand'))).toBe(true);
  });
});

describe('Änderungen', () => {
  it('klemmt Eingaben', () => {
    const v = ae.aendereAbgang(vorlage('heizhaus-400'), 'a1', { leistung_kW: -5, stutzenhoehe_mm: 99999 });
    expect(v.abgaenge[0].leistung_kW).toBe(0);
    expect(v.abgaenge[0].stutzenhoehe_mm).toBe(3000);
    expect(ae.aendereAbgang(v, 'a1', { leistung_kW: Number.NaN }).abgaenge[0].leistung_kW).toBe(0);
  });
  it('alter Stand bleibt unverändert', () => {
    const v = vorlage('heizhaus-400');
    const json = JSON.stringify(v);
    ae.aendereArmaturen(v, 'a1', { manometer: true });
    ae.aenderePumpe(v, 'a1', { doppelpumpe: true });
    ae.verschiebeAbgang(v, 'a1', 1);
    expect(JSON.stringify(v)).toBe(json);
  });
  it('verschieben, duplizieren, entfernen', () => {
    let v = vorlage('heizhaus-400');
    v = ae.verschiebeAbgang(v, 'a1', 1);
    expect(v.abgaenge.map((a) => a.id).slice(0, 2)).toEqual(['a2', 'a1']);
    expect(ae.verschiebeAbgang(v, 'a2', -1)).toBe(v);
    v = ae.dupliziereAbgang(v, 'a5');
    expect(v.abgaenge).toHaveLength(6);
    expect(new Set(v.abgaenge.map((a) => a.id)).size).toBe(6);
    v = ae.entferneAbgang(v, 'a5');
    expect(v.abgaenge).toHaveLength(5);
  });
  it('höchstens 40 Abgänge', () => {
    let v = vorlage('leer');
    for (let i = 0; i < 45; i++) v = ae.neuerAbgang(v);
    expect(v.abgaenge).toHaveLength(40);
  });
});

describe('Einlesen', () => {
  it('Rundreise über JSON ist verlustfrei', () => {
    const v = vorlage('heizhaus-400');
    expect(liesVerteiler(JSON.parse(JSON.stringify(v)))).toEqual(v);
  });
  it('lehnt Fremdes ab und verwirft Unsinn', () => {
    expect(() => liesVerteiler(null)).toThrow(EinleseFehler);
    expect(() => liesVerteiler({ version: 2 })).toThrow(EinleseFehler);
    const v = liesVerteiler({ version: 1, name: 5, abgaenge: [{ id: '<img onerror=x>', leistung_kW: 'viel', dn: 81 }, { id: 'x' }, { id: 'x' }], sammler: { achshoehe_mm: 1e9 } });
    expect(v.name).toBe('Neuer Verteiler');
    expect(v.abgaenge[0].id).toBe('imgonerrorx');
    expect(v.abgaenge[0].leistung_kW).toBe(0);
    expect(v.abgaenge[0].dn).toBeNull();
    expect(v.abgaenge[1].id).not.toBe(v.abgaenge[2].id);
    expect(v.sammler.achshoehe_mm).toBe(2500);
  });
});

describe('Verlauf', () => {
  it('rückgängig und wiederholen', () => {
    let h = starteVerlauf(1);
    h = schritt(h, 2);
    h = schritt(h, 3);
    h = rueckgaengig(h);
    expect(h.jetzt).toBe(2);
    h = wiederholen(h);
    expect(h.jetzt).toBe(3);
    h = rueckgaengig(rueckgaengig(rueckgaengig(h)));
    expect(h.jetzt).toBe(1);
    h = schritt(h, 9);
    expect(h.nachher).toEqual([]);
  });
});

import { ansicht2d } from '../src/kern/ansichten2d';
describe('2D-Ansichten', () => {
  it('Vorderansicht: Gesamtlänge und Kette summieren sich', () => {
    const v = vorlage('heizhaus-400');
    const a = berechneAufbau(v);
    const vo = ansicht2d(v, a, 'vorne');
    const gesamt = vo.masse.find((m) => m.versatz === -350)!;
    expect(Number(gesamt.text)).toBe(Math.round(a.sammlerLaenge_mm));
    const kette = vo.masse.filter((m) => m.versatz === -200).reduce((s, m) => s + (m.bis[0] - m.von[0]), 0);
    expect(kette).toBeCloseTo(a.sammlerLaenge_mm, 6);
    expect(vo.texte).toHaveLength(v.abgaenge.length);
  });
  it('Abgangs-Beschriftungen überlappen sich nicht (auch bei engen Abständen und langen Namen)', async () => {
    const { ZEICHENBREITE_mm } = await import('../src/kern/ansichten2d');
    const basis = vorlage('heizhaus-400');
    // wie im Probelauf: zusätzlicher Heizkreis, lange Namen, Mindestabstände
    const v = { ...basis, abgaenge: [...basis.abgaenge, { ...basis.abgaenge[0], id: 'x', name: 'Heizkreis Werkhalle Nord' }].map((ab) => ({ ...ab, abstand_mm: null })) };
    const vo = ansicht2d(v, berechneAufbau(v), 'vorne');
    const kasten = vo.texte.map((t) => ({ von: t.u - (t.text.length * ZEICHENBREITE_mm) / 2, bis: t.u + (t.text.length * ZEICHENBREITE_mm) / 2, v: t.v }));
    for (let i = 0; i < kasten.length; i++) for (let j = i + 1; j < kasten.length; j++) {
      if (kasten[i].v === kasten[j].v) expect(kasten[i].bis <= kasten[j].von || kasten[j].bis <= kasten[i].von).toBe(true);
    }
    // alle Texte liegen innerhalb der Zeichnungsgrenzen
    expect(Math.max(...vo.texte.map((t) => t.v))).toBeLessThan(vo.max[1]);
  });
  it('Seitenansicht zeigt Sammler als Kreis bzw. Quadrat und den Achsabstand', () => {
    const v = { ...vorlage('heizhaus-400'), sammler: { ...vorlage('heizhaus-400').sammler, profil: 'rund' as const } };
    const se = ansicht2d(v, berechneAufbau(v), 'seite');
    expect(se.elemente.filter((e) => e.typ === 'kreis' && e.bauteil.startsWith('sammler'))).toHaveLength(2);
    expect(se.masse.some((m) => m.text === String(v.sammler.achsabstand_mm))).toBe(true);
  });
  it('Draufsicht: Tiefe ≥ Achsabstand', () => {
    const v = vorlage('heizhaus-400');
    const ob = ansicht2d(v, berechneAufbau(v), 'oben');
    const tiefe = ob.masse.find((m) => m.versatz === 350)!;
    expect(Number(tiefe.text)).toBeGreaterThanOrEqual(v.sammler.achsabstand_mm);
  });
});

describe('Befestigung', () => {
  const basis = VORLAGEN.find((x) => x.id === 'heizhaus-400')!.erzeuge();
  const mit = (b: 'stuetzen' | 'rahmen' | 'wandkonsole') => ({ ...basis, sammler: { ...basis.sammler, befestigung: b } });
  it('Wandkonsolen: keine Stützen und Fußplatten, Konsolen in der Stückliste, Gestell reicht bis zur Wand', () => {
    const v = mit('wandkonsole');
    const a = berechneAufbau(v);
    const st = berechneStueckliste(v, a);
    expect(st.positionen.some((p) => p.schluessel === 'stuetze' || p.schluessel === 'fussplatte')).toBe(false);
    expect(st.positionen.find((p) => p.schluessel === 'konsole')?.menge).toBe(a.fuesse_x_mm.length);
    const gestell = a.koerper.filter((k) => k.rolle === 'gestell');
    expect(Math.min(...gestell.map((k) => k.mitte[1]))).toBeGreaterThan(100); // nichts steht auf dem Boden
  });
  it('Grundrahmen: Rahmen in Metern, Stützen kürzer als ohne Rahmen', () => {
    const st = berechneStueckliste(mit('rahmen'));
    const st0 = berechneStueckliste(mit('stuetzen'));
    const h = (x: typeof st) => Number(/H = (\d+)/.exec(x.positionen.find((p) => p.schluessel === 'stuetze')!.merkmal)![1]);
    expect(h(st0) - h(st)).toBe(80);
    expect(st.positionen.find((p) => p.schluessel === 'rahmen')?.einheit).toBe('m');
  });
  it('alte Dateien ohne Befestigung werden mit Stützen eingelesen', () => {
    const roh = JSON.parse(JSON.stringify(basis));
    delete roh.sammler.befestigung;
    expect(liesVerteiler(roh).sammler.befestigung).toBe('stuetzen');
  });
});

describe('Druckgefälle', () => {
  it('liegt im üblichen Bereich und steigt mit dem Volumenstrom', async () => {
    const { druckgefaelle_Pa_m } = await import('../src/kern/hydraulik');
    // DN 80 (Innen 82,5 mm), 15 m³/h → v ≈ 0,78 m/s; Tabellenwerte Stahlrohr liegen bei etwa 70–90 Pa/m
    const r = druckgefaelle_Pa_m(15, 80);
    expect(r).toBeGreaterThan(60);
    expect(r).toBeLessThan(100);
    expect(druckgefaelle_Pa_m(20, 80)).toBeGreaterThan(r);
    expect(druckgefaelle_Pa_m(0, 80)).toBe(0);
  });
});

describe('Prüfung mit Dämmung', () => {
  it('zählt die Dämmung bei der Raumhöhe nicht doppelt', () => {
    const b = VORLAGEN[0].erzeuge();
    const v = { ...b, daemmung: { aktiv: true, dicke_mm: 50 } };
    const a = berechneAufbau(v);
    const w = { ...v, raum: { ...v.raum, hoehe_mm: Math.ceil(a.max[1]) + 210 } };
    expect(pruefe(w, berechneAufbau(w)).filter((x) => /Decke|höher als der Raum/.test(x.text))).toEqual([]);
  });
});

describe('Geschwindigkeit bei automatischer Nennweite', () => {
  it('warnt, wenn selbst die größte Nennweite die Grenze nicht hält', () => {
    const b = VORLAGEN[0].erzeuge();
    const v = { ...b, abgaenge: b.abgaenge.map((a, i) => (i === 0 ? { ...a, dn: null, leistung_kW: 20000, spreizung_K: 10 } : a)) };
    const h = pruefe(v, berechneAufbau(v));
    expect(h.some((x) => x.bauteil === v.abgaenge[0].id && /größten Nennweite/.test(x.text))).toBe(true);
    expect(h.some((x) => x.bauteil === 'sammler-vl' && /größten Nennweite/.test(x.text))).toBe(true);
  });
});

describe('CSV-Schutz Wagenrücklauf', () => {
  it('setzt Felder mit CR in Anführungszeichen', () => {
    const v = { ...VORLAGEN[0].erzeuge(), name: 'A\r=1+1' };
    const csv = stuecklisteCsv(berechneStueckliste(v), { projekt: 'P', verteiler: v.name });
    expect(csv).toContain('"A\r=1+1"');
  });
});
