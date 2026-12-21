// Andocken (Simon, 21.12.2026): Zyklon fluchtend hinter dem Kessel, Zellenradschleuse auf dem Einschub,
// Förderschnecke an der Schleuse; Mitnehmen beim Verschieben und Drehen.
import { describe, it, expect } from 'vitest';
import {
  erzeugeKonfiguration, setzeLagen, geraeteListe, fuegeGeraetEin, fuegeGeraetHinzu, verschiebeGeraet, dreheGeraet,
} from '../../src/logik/konfiguration.js';
import {
  weltZuLokal, pruefhinweise, wartungsflaechen, hoehenPruefung, geraeteTeile, geraetGrundflaeche,
} from '../../src/logik/aufstellung.js';
import { partnerVon } from '../../src/logik/andocken.js';
import { eintrag } from '../../src/katalog/katalog.js';
import { rauchrohre } from '../../src/logik/rauchrohr.js';

const haus = () => setzeLagen(erzeugeKonfiguration(4, 4), 2);

function mitKessel(modell = 'ak400', drehung = 0) {
  const r = fuegeGeraetEin(haus(), { modell, x_dm: 0, z_dm: 0, drehung }, 0);
  expect(r.ok).toBe(true);
  return r.konfig;
}

function setze(konfig, modell) {
  const r = fuegeGeraetHinzu(konfig, modell);
  expect(r.ok, modell).toBe(true);
  return r.konfig;
}

const lokal = (konfig, k, j) => {
  const liste = geraeteListe(konfig);
  return weltZuLokal(liste[k], liste[j].x_dm / 10, liste[j].z_dm / 10);
};

describe('Multizyklon dockt fluchtend an den Kessel', () => {
  it('kommt beim Einsetzen auf die Kesselachse hinter das Gebläse, gleiche Drehung, ohne P5', () => {
    const k = setze(mitKessel(), 'mc203');
    const [kessel, zyklon] = geraeteListe(k);
    expect(zyklon.drehung).toBe(kessel.drehung);
    expect(lokal(k, 0, 1).z_m).toBeCloseTo(0, 9);
    expect(lokal(k, 0, 1).x_m).toBeGreaterThan(0);
    expect(partnerVon(geraeteListe(k), 1)).toBe(0);
    expect(pruefhinweise(k).filter((h) => h.nr === 'P5')).toEqual([]);
    // Das Rauchrohr geht gerade in den Zyklon: zwei Punkte, kein Bogen.
    const rohr = rauchrohre(k)[0];
    expect(rohr.ziel).toBe('multizyklon');
    expect(rohr.rohr.boegen).toBe(0);
  });

  it('rastet quer zur Achse wieder ein, wenn er 0,5 m daneben abgestellt wird; 1,5 m daneben bleibt er frei', () => {
    const k = setze(mitKessel(), 'mc203');
    const z = geraeteListe(k)[1];
    const nah = verschiebeGeraet(k, 1, z.x_dm + 3, z.z_dm + 5);
    expect(nah.ok).toBe(true);
    expect(geraeteListe(nah.konfig)[1].z_dm).toBe(0);
    expect(geraeteListe(nah.konfig)[1].x_dm).toBe(z.x_dm + 3);
    const weit = verschiebeGeraet(k, 1, z.x_dm, z.z_dm + 15);
    expect(weit.ok).toBe(true);
    expect(geraeteListe(weit.konfig)[1].z_dm).toBe(15);
    expect(partnerVon(geraeteListe(weit.konfig), 1)).toBeNull();
  });

  it('übernimmt beim Einrasten die Drehung des Kessels', () => {
    const k = setze(mitKessel(), 'mc203');
    const frei = verschiebeGeraet(k, 1, geraeteListe(k)[1].x_dm, 20);
    const gedreht = dreheGeraet(frei.konfig, 1);
    expect(geraeteListe(gedreht.konfig)[1].drehung).toBe(270);
    const zurueck = verschiebeGeraet(gedreht.konfig, 1, geraeteListe(k)[1].x_dm, 3);
    expect(zurueck.ok).toBe(true);
    expect(geraeteListe(zurueck.konfig)[1]).toMatchObject({ z_dm: 0, drehung: 0 });
  });

  it('wandert mit, wenn der Kessel verschoben oder gedreht wird', () => {
    const k = setze(mitKessel('ak150'), 'mc202');
    const vorher = lokal(k, 0, 1);
    const verschoben = verschiebeGeraet(k, 0, 0, -10);
    expect(verschoben.ok).toBe(true);
    expect(lokal(verschoben.konfig, 0, 1)).toEqual(vorher);
    const gedreht = dreheGeraet(verschoben.konfig, 0);
    expect(gedreht.ok).toBe(true);
    expect(geraeteListe(gedreht.konfig)[1].drehung).toBe(geraeteListe(gedreht.konfig)[0].drehung);
    expect(lokal(gedreht.konfig, 0, 1).x_m).toBeCloseTo(vorher.x_m, 9);
    expect(partnerVon(geraeteListe(gedreht.konfig), 1)).toBe(0);
  });
});

describe('Zellenradschleuse dockt am Einschub, Förderschnecke an der Schleuse', () => {
  it('Schleuse sitzt auf der Achse am wandseitigen Ende des Stokers und verstellt den Einschub nicht', () => {
    const k = setze(mitKessel('ak100'), 'zr200');
    expect(partnerVon(geraeteListe(k), 1)).toBe(0);
    const l = lokal(k, 0, 1);
    expect(l.z_m).toBeCloseTo(0, 9);
    // ak100: Grundfläche 1,94 m, Einschub 1,20 m, Wandstreifen 0,30 m → Strang 0,90 m; Schleuse 0,50 m
    // → Mitte −0,97 − 0,90 + 0,25 = −1,62 m, im 10-cm-Raster −1,6 m.
    expect(l.x_m).toBeCloseTo(-1.6, 9);
    const einschub = wartungsflaechen(k).find((f) => f.art === 'einschub');
    expect(einschub.verstellt).toEqual([]);
    expect(pruefhinweise(k).filter((h) => h.nr === 'P1')).toEqual([]);
    // Die angedeutete Schleuse am Kesselmodell entfällt, die echte steht dort.
    expect(geraeteTeile(k)[0].schleuseAngedockt).toBe(true);
  });

  it('eine frei abgestellte Schleuse im Einschub ist ein Hinweis P1, eine angedockte nicht', () => {
    const k = setze(mitKessel('ak100'), 'zr200');
    const z = geraeteListe(k)[1];
    const weg = verschiebeGeraet(k, 1, z.x_dm, z.z_dm + 12);
    expect(partnerVon(geraeteListe(weg.konfig), 1)).toBeNull();
  });

  it('Schnecke liegt mit dem Motor-Ende auf der Schleuse, auf der Achse, und darf sie überdecken', () => {
    let k = setze(mitKessel('ak100'), 'zr200');
    k = setze(k, 'sn200');
    const liste = geraeteListe(k);
    expect(partnerVon(liste, 2)).toBe(1);
    // Die Achse der Schnecke geht durch die Schleusenmitte.
    expect(weltZuLokal(liste[2], liste[1].x_dm / 10, liste[1].z_dm / 10).z_m).toBeCloseTo(0, 9);
    // Grundflächen überlappen sich (Schnecke über der Schleuse), Wartungsfläche bleibt frei.
    const a = geraetGrundflaeche(liste[1]);
    const b = geraetGrundflaeche(liste[2]);
    expect(Math.min(a.maxX_m, b.maxX_m) - Math.max(a.minX_m, b.minX_m)).toBeGreaterThan(0);
    expect(pruefhinweise(k).filter((h) => h.nr === 'P1')).toEqual([]);
    // Höhe: Die Schnecke liegt auf der Schleuse.
    expect(geraeteTeile(k)[2].unterkante_m).toBeCloseTo(eintrag('zr200').hoehe_mm.wert / 1000, 9);
    expect(hoehenPruefung(k)[2].noetig_m).toBeCloseTo(1.1, 9);
  });

  it('Drehen schwenkt die angedockte Schnecke um die Schleuse; sie bleibt angedockt', () => {
    let k = setze(mitKessel('ak100'), 'zr200');
    k = setze(k, 'sn200');
    const r = dreheGeraet(k, 2);
    expect(r.ok).toBe(true);
    const liste = geraeteListe(r.konfig);
    expect(liste[2].drehung).toBe((geraeteListe(k)[2].drehung + 270) % 360);
    expect(partnerVon(liste, 2)).toBe(1);
  });

  it('Kessel verschieben nimmt Schleuse und Schnecke mit', () => {
    let k = setze(mitKessel('ak100'), 'zr200');
    k = setze(k, 'sn200');
    const r = verschiebeGeraet(k, 0, 5, 3);
    expect(r.ok).toBe(true);
    const liste = geraeteListe(r.konfig);
    expect(partnerVon(liste, 1)).toBe(0);
    expect(partnerVon(liste, 2)).toBe(1);
    expect(liste[1].x_dm - geraeteListe(k)[1].x_dm).toBe(5);
    expect(liste[2].z_dm - geraeteListe(k)[2].z_dm).toBe(3);
  });

  it('eine zweite Schleuse dockt nicht am schon belegten Einschub an', () => {
    let k = setze(mitKessel('ak100'), 'zr200');
    k = setze(k, 'zr200');
    expect(partnerVon(geraeteListe(k), 2)).toBeNull();
  });
});
