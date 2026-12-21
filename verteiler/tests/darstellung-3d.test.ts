// Hochwertigere Bauteile in 3D (DESIGN-3D.md): Schraubenbild nach Norm, Zusammenfassen der Netze mit Auswahl per
// Klick, Kantenlinien. Nur Darstellung – Hüllen und Maße prüfen die bestehenden Tests.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { detailForm, schraubenbild } from '../src/ansicht3d/details';
import { bauteilAusTreffer, fasseZusammen } from '../src/ansicht3d/zusammenfassen';
import { berechneAufbau } from '../src/kern/aufbau';
import { VORLAGEN } from '../src/kern/vorlagen';

describe('Schraubenbild DIN EN 1092-1 PN 16 (V3a)', () => {
  it('DN 50 hat 4, DN 80 hat 8, DN 200 hat 12 Schrauben; Lochkreis DN 80 = 160 mm', () => {
    expect(schraubenbild(0.165).anzahl).toBe(4);
    expect(schraubenbild(0.2).anzahl).toBe(8);
    expect(schraubenbild(0.34).anzahl).toBe(12);
    expect(schraubenbild(0.2).m).toBe(0.016);
    expect(schraubenbild(0.34).m).toBe(0.02);
    expect(schraubenbild(0.2).rk * 2).toBeCloseTo(0.16, 3);
    // ganze Tabelle DESIGN-3D.md V3a: [Flansch-Ø, Anzahl, M]
    const tabelle: [number, number, number][] = [[0.115, 4, 0.012], [0.14, 4, 0.016], [0.15, 4, 0.016], [0.165, 4, 0.016], [0.185, 8, 0.016],
      [0.2, 8, 0.016], [0.22, 8, 0.016], [0.25, 8, 0.016], [0.285, 8, 0.02], [0.34, 12, 0.02], [0.405, 12, 0.024]];
    for (const [d, anzahl, m] of tabelle) expect(schraubenbild(d), `D ${d}`).toMatchObject({ anzahl, m });
  });
});

function verteilerGruppe() {
  const aufbau = berechneAufbau(VORLAGEN.find((x) => x.id === 'heizhaus-400')!.erzeuge());
  const materialien = new Map<string, THREE.Material>();
  const mat = (art: string) => {
    let m = materialien.get(art);
    if (!m) {
      m = new THREE.MeshStandardMaterial();
      if (art === 'verzinkt') m.userData.ohneKante = true;
      materialien.set(art, m);
    }
    return m;
  };
  const gruppe = new THREE.Group();
  for (const k of aufbau.koerper) {
    const g = detailForm(k, (art) => mat(art === 'grund' ? `grund-${k.rolle}` : art));
    if (!g) continue;
    g.traverse((o) => { o.userData.bauteil = k.bauteil; });
    gruppe.add(g);
  }
  return { gruppe, aufbau };
}

const netze = (g: THREE.Object3D) => {
  const aus: THREE.Mesh[] = [];
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) aus.push(o as THREE.Mesh); });
  return aus;
};

describe('Netze zusammenfassen und Kanten (V0, V1)', () => {
  it('Heizhaus 400 kW: aus hunderten Netzen werden höchstens so viele, wie es Materialien gibt; Dreiecke bleiben', () => {
    const { gruppe } = verteilerGruppe();
    const vorher = netze(gruppe);
    const dreieckeVorher = vorher.reduce((s, m) => s + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);
    const materialien = new Set(vorher.map((m) => m.material));
    expect(vorher.length).toBeGreaterThan(300);
    fasseZusammen(gruppe, null, 0xf2b134);
    const nachher = netze(gruppe);
    expect(nachher.length).toBe(materialien.size);
    expect(nachher.length).toBeLessThan(40);
    const dreieckeNachher = nachher.reduce((s, m) => s + m.geometry.attributes.position.count / 3, 0);
    expect(dreieckeNachher).toBe(dreieckeVorher);
    const linien = gruppe.children.filter((c) => c instanceof THREE.LineSegments);
    expect(linien).toHaveLength(1);
  });

  it('jedes Dreieck lässt sich wieder seinem Bauteil zuordnen (Auswahl per Klick bleibt)', () => {
    const { gruppe, aufbau } = verteilerGruppe();
    // Erwartung vor dem Zusammenfassen: Bauteil je Netz in Reihenfolge
    const erwartet = new Map<THREE.Material, string[]>();
    for (const m of netze(gruppe)) {
      const liste = erwartet.get(m.material as THREE.Material) ?? [];
      const n = (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
      for (let i = 0; i < n; i++) liste.push(m.userData.bauteil);
      erwartet.set(m.material as THREE.Material, liste);
    }
    fasseZusammen(gruppe, null, 0xf2b134);
    for (const netz of netze(gruppe)) {
      const liste = erwartet.get(netz.material as THREE.Material)!;
      for (const faceIndex of [0, Math.floor(liste.length / 3), Math.floor(liste.length / 2), liste.length - 1]) {
        expect(bauteilAusTreffer({ object: netz, faceIndex } as unknown as THREE.Intersection)).toBe(liste[faceIndex]);
      }
    }
    expect(new Set(aufbau.koerper.map((k) => k.bauteil)).size).toBeGreaterThan(5);
  });

  it('das gewählte Bauteil bekommt eigene, gelbe Kanten; Schrauben (ohne Kante) keine', () => {
    const { gruppe, aufbau } = verteilerGruppe();
    const gewaehlt = aufbau.koerper.find((k) => k.form === 'pumpengehaeuse')!.bauteil;
    fasseZusammen(gruppe, gewaehlt, 0xf2b134);
    const linien = gruppe.children.filter((c): c is THREE.LineSegments => c instanceof THREE.LineSegments);
    expect(linien).toHaveLength(2);
    expect((linien[1].material as THREE.LineBasicMaterial).color.getHex()).toBe(0xf2b134);
  });

  it('einzelne, nicht zusammengefasste Netze liefern ihr Bauteil direkt', () => {
    const m = new THREE.Mesh(new THREE.BoxGeometry());
    m.userData.bauteil = 'a3';
    expect(bauteilAusTreffer({ object: m, faceIndex: 2 } as unknown as THREE.Intersection)).toBe('a3');
  });
});
