/**
 * Detaillierte Darstellung der Bauteile in der 3D-Ansicht.
 *
 * Der Aufbau (src/kern/aufbau.ts) liefert einfache Hüllkörper mit einem Gestalt-Hinweis (`form`). Hier wird daraus
 * ein Teil gebaut, das wie das echte Bauteil aussieht (Schraubenkreis, Hebel, Pumpenkopf mit Anzeige, Kühlrippen …),
 * immer innerhalb derselben Hülle. Nur Darstellung: Maße, Exporte und Kollision ändern sich dadurch nicht.
 *
 * Lokales Koordinatensystem: Zylinder-Formen werden entlang +Y gebaut (Länge = laenge_mm), Quader-Formen mit der
 * Vorderseite nach +Z. Gedreht und verschoben wird außerhalb (platziere).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Koerper } from '../kern/aufbau';

export type MatArt = 'grund' | 'verzinkt' | 'chrom' | 'guss' | 'schwarz' | 'weiss' | 'glas' | 'griff' | 'messing' | 'akzent' | 'gelb' | 'blau' | 'lila' | 'lilaDunkel' | 'petrol' | 'grau' | 'stahl' | 'mag' | 'gummi' | 'naht' | 'skalaThermo' | 'skalaMano';
export type MatWahl = (art: MatArt) => THREE.Material;

const MM = 0.001;
const SEG = 32;

function zyl(d: number, l: number, m: THREE.Material, seg = SEG): THREE.Mesh {
  return new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, l, seg), m);
}
function kasten(x: number, y: number, z: number, m: THREE.Material, rund = 0): THREE.Mesh {
  const r = Math.min(rund, x / 2.2, y / 2.2, z / 2.2);
  const g = r > 0 ? new RoundedBoxGeometry(x, y, z, 3, r) : new THREE.BoxGeometry(x, y, z);
  return new THREE.Mesh(g, m);
}
function an<T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T { o.position.set(x, y, z); return o; }

/**
 * Schraubenbild nach DIN EN 1092-1 PN 16 aus dem Flansch-Außendurchmesser (DESIGN-3D V3a):
 * Anzahl, Gewinde M (Schaft-Ø) und Lochkreis-Radius. DN 50 (165 mm) → 4 × M16, DN 80 (200 mm) → 8 × M16,
 * DN 200 (340 mm) → 12 × M20.
 */
export function schraubenbild(d: number): { anzahl: number; m: number; rk: number } {
  const anzahl = d <= 0.17 ? 4 : d <= 0.3 ? 8 : d <= 0.42 ? 12 : 16;
  const m = d <= 0.12 ? 0.012 : d <= 0.25 ? 0.016 : d <= 0.34 ? 0.02 : 0.024;
  return { anzahl, m, rk: d / 2 - 1.25 * m };
}

/** Sechskantmutter (Schlüsselweite 1,5·M, Höhe 0,8·M) entlang Y */
function mutter(m: number, mat: MatWahl): THREE.Mesh {
  const sw = 1.5 * m;
  return new THREE.Mesh(new THREE.CylinderGeometry(sw / Math.sqrt(3), sw / Math.sqrt(3), 0.8 * m, 6), mat('verzinkt'));
}

/**
 * Flanschscheibe mit Schraubenkreis (entlang Y, Mitte bei y): Blatt, Dichtleiste, Schrauben mit Mutter je Seite
 * (DESIGN-3D V3). `aussen` = nur außen Muttern (einzelner Anschlussflansch), Seite +1/−1 entlang Y.
 */
function flanschScheibe(g: THREE.Group, d: number, dicke: number, y: number, mat: MatWahl, aussen: 0 | 1 | -1 = 0) {
  g.add(an(zyl(d, dicke, mat('grund')), 0, y, 0));
  const { anzahl, m, rk } = schraubenbild(d);
  // Schrauben höchstens so dick, dass sie im Blatt Platz haben (kleine Formen in engen Hüllen)
  const ms = Math.min(m, d * 0.1);
  const hm = 0.8 * ms;
  const lb = dicke + 2 * hm + 0.5 * ms;
  for (let i = 0; i < anzahl; i++) {
    const w = ((i + 0.5) / anzahl) * Math.PI * 2;
    const x = Math.cos(w) * rk;
    const z = Math.sin(w) * rk;
    g.add(an(zyl(ms, lb, mat('verzinkt'), 10), x, y, z));
    for (const s of [-1, 1]) if (aussen === 0 || aussen === s) g.add(an(mutter(ms, mat), x, y + s * (dicke / 2 + hm / 2), z));
  }
}

/** Baut die Detailform eines Körpers; null = einfache Hülle zeichnen */
export function detailForm(k: Koerper, mat: MatWahl): THREE.Group | null {
  if (!k.form) return null;
  const g = new THREE.Group();
  const r = k.richtung ?? 1;
  if (k.art === 'zylinder') {
    const D = k.durchmesser_mm * MM;
    const L = k.laenge_mm * MM;
    switch (k.form) {
      case 'flansch':
        // Anschlussflansch mit Dichtung (blau) zur Rohrseite
        // Blatt mit Dichtleiste, dünne blaue Dichtung (3 mm) zur Rohrseite, Muttern außen (DESIGN-3D V3d)
        {
          const dichtung = Math.min(0.003, L * 0.1);
          const { m, rk } = schraubenbild(D);
          flanschScheibe(g, D, L * 0.7, L * 0.15 - dichtung / 2, mat, 1);
          g.add(an(zyl(D * 0.66, Math.min(0.002, L * 0.06), mat('grund')), 0, -L * 0.2 - dichtung / 2, 0));
          g.add(an(zyl(Math.min(D * 0.72, 2 * rk - Math.min(m, D * 0.1)), dichtung, mat('blau')), 0, -L / 2 + dichtung / 2, 0));
        }
        break;
      case 'pumpe-stehend': {
        // Stehende Inline-Pumpe (DESIGN-3D V4), von unten: Fuß 10 %, Fußring 3 %, Hülse 42 % mit 4 Zugankern,
        // achtkantiger Kopf 7 %, Laterne 6 %, Motor 28 %, Haube 4 %; Klemmenkasten hinter dem Motor
        let y = -L / 2;
        const lage = (anteil: number) => { const mitte = y + (L * anteil) / 2; y += L * anteil; return mitte; };
        g.add(an(kasten(D * 0.62, L * 0.1, D * 0.5, mat('guss'), 0.004), 0, lage(0.1), 0));
        g.add(an(zyl(D * 0.5, L * 0.03, mat('guss')), 0, lage(0.03), 0));
        const huelse = lage(0.42);
        g.add(an(zyl(D * 0.4, L * 0.42, mat('lila')), 0, huelse, 0));
        for (let i = 0; i < 4; i++) {
          const w = Math.PI / 4 + (i * Math.PI) / 2;
          g.add(an(zyl(D * 0.03, L * 0.42, mat('verzinkt'), 8), Math.cos(w) * D * 0.25, huelse, Math.sin(w) * D * 0.25));
        }
        g.add(an(new THREE.Mesh(new THREE.CylinderGeometry(D * 0.26, D * 0.26, L * 0.07, 8), mat('lilaDunkel')), 0, lage(0.07), 0));
        g.add(an(zyl(D * 0.34, L * 0.06, mat('guss')), 0, lage(0.06), 0));
        const motorOben = y + L * 0.28;
        g.add(an(zyl(D * 0.4, L * 0.28, mat('petrol')), 0, lage(0.28), 0));
        const haube = new THREE.Mesh(new THREE.SphereGeometry(D * 0.2, SEG, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('petrol'));
        haube.scale.set(1, Math.min(1, (L * 0.04) / (D * 0.2)), 1);
        g.add(an(haube, 0, y, 0));
        const kastenH = L * 0.34;
        const kastenMitte = motorOben - L * 0.02 - kastenH / 2;
        g.add(an(kasten(D * 0.62, kastenH, D * 0.42, mat('schwarz'), 0.006), 0, kastenMitte, -D * 0.33));
        g.add(an(zyl(0.016, 0.012, mat('verzinkt'), 12), 0, kastenMitte - kastenH / 2 - 0.006, -D * 0.33));
        break;
      }
      case 'abscheider': {
        // Luft-/Schlammabscheider: gelber Behälter mit Flanschstutzen, Entlüfter oben, Entleerung unten
        g.add(zyl(D * 0.72, L * 0.62, mat('gelb')));
        for (const s of [1, -1]) {
          const kuppel = new THREE.Mesh(new THREE.SphereGeometry(D * 0.36, SEG, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('gelb'));
          kuppel.scale.set(1, 0.45, 1);
          if (s < 0) kuppel.rotation.x = Math.PI;
          g.add(an(kuppel, 0, s * L * 0.31, 0));
        }
        g.add(an(zyl(D * 0.24, L * 0.12, mat('messing'), 6), 0, L * 0.44, 0));
        g.add(an(zyl(D * 0.1, L * 0.1, mat('griff'), 8), 0, -L * 0.46, 0));
        break;
      }
      case 'klappe': {
        // Zwischenflansch-Klappe (DESIGN-3D V6): Gusskörper innerhalb des Lochkreises, blaue Auskleidung als Rand,
        // Zentrieraugen, Hals mit Kopfplatte (ISO 5211) und Rastenscheibe zum Hebel (lokal −x)
        g.add(zyl(D * 0.72, L * 0.64, mat('guss')));
        for (const s2 of [-1, 1]) g.add(an(zyl(D * 0.74, Math.min(0.003, L * 0.05), mat('blau')), 0, s2 * (L * 0.32 - 0.0015), 0));
        for (const s2 of [-1, 1]) g.add(an(kasten(D * 0.12, L * 0.6, D * 0.1, mat('guss')), D * 0.04, 0, s2 * D * 0.4));
        flanschScheibe(g, D, L * 0.18, L * 0.41, mat);
        flanschScheibe(g, D, L * 0.18, -L * 0.41, mat);
        const hals = zyl(Math.max(0.022, D * 0.16), D * 0.2, mat('guss'));
        hals.rotation.z = Math.PI / 2;
        g.add(an(hals, -D * 0.44, 0, 0));
        g.add(an(kasten(0.008, D * 0.28, D * 0.28, mat('guss'), 0.002), -D * 0.54 - 0.004, 0, 0));
        const raste = new THREE.Mesh(new THREE.CylinderGeometry(D * 0.24, D * 0.24, 0.004, 16, 1, false, -Math.PI / 4, Math.PI / 2), mat('verzinkt'));
        raste.rotation.z = Math.PI / 2;
        g.add(an(raste, -D * 0.54 - 0.01, 0, 0));
        break;
      }
      case 'kugelhahn': {
        const kugel = new THREE.Mesh(new THREE.SphereGeometry(D * 0.42, SEG, 16), mat('grund'));
        kugel.scale.set(1, Math.min(1.2, L / (D * 0.84)), 1);
        g.add(kugel);
        for (const s of [-1, 1]) g.add(an(zyl(D * 0.95, L * 0.16, mat('grund'), 6), 0, s * L * 0.42, 0));
        g.add(an(zyl(D * 0.62, L * 0.7, mat('grund')), 0, 0, 0));
        const hals = zyl(Math.max(0.014, D * 0.16), D * 0.35, mat('verzinkt'));
        hals.rotation.z = Math.PI / 2;
        g.add(an(hals, -D * 0.45, 0, 0));
        break;
      }
      case 'pumpengehaeuse': {
        // Inline-Gehäuse: zwei Flansche, bauchiges Spiralgehäuse zur Motorseite (−z)
        const fd = D * 0.82;
        flanschScheibe(g, fd, Math.max(0.016, L * 0.06), L / 2 - L * 0.03, mat);
        flanschScheibe(g, fd, Math.max(0.016, L * 0.06), -L / 2 + L * 0.03, mat);
        g.add(zyl(fd * 0.55, L * 0.9, mat('guss')));
        // Spiralgehäuse als Drehteil statt Kugel (DESIGN-3D V8), Pumpendeckel zur Motorseite
        const profil = [[0.28, -0.44], [0.33, -0.32], [0.38, -0.16], [0.4, 0], [0.38, 0.16], [0.33, 0.32], [0.28, 0.44]]
          .map(([rr, yy]) => new THREE.Vector2(rr * D, yy * L * 0.82));
        g.add(an(new THREE.Mesh(new THREE.LatheGeometry(profil, SEG), mat('guss')), 0, 0, -D * 0.06));
        const deckel = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(D * 0.37, 0), new THREE.Vector2(D * 0.37, D * 0.18), new THREE.Vector2(D * 0.31, D * 0.22), new THREE.Vector2(0, D * 0.22)], SEG), mat('guss'));
        deckel.rotation.x = -Math.PI / 2;
        g.add(an(deckel, 0, 0, -D * 0.3));
        break;
      }
      case 'motor-trocken': {
        // Normmotor: Rippenkörper, Lüfterhaube außen, Klemmenkasten oben, Laterne zur Pumpe (lokal −y = zur Pumpe)
        const koerper = zyl(D * 0.86, L * 0.62, mat('petrol'));
        g.add(an(koerper, 0, -L * 0.02, 0));
        const nRippen = 24;
        for (let i = 0; i < nRippen; i++) {
          const w = (i / nRippen) * Math.PI * 2;
          const rippe = kasten(D * 0.045, L * 0.58, D * 0.012, mat('petrol'));
          rippe.rotation.y = -w;
          g.add(an(rippe, Math.cos(w) * D * 0.44, -L * 0.02, Math.sin(w) * D * 0.44));
        }
        g.add(an(zyl(D * 0.92, L * 0.2, mat('schwarz')), 0, L * 0.39, 0));
        g.add(an(zyl(D * 0.5, L * 0.012, mat('verzinkt')), 0, L * 0.495, 0));
        g.add(an(zyl(D * 0.62, L * 0.2, mat('guss')), 0, -L * 0.4, 0));
        // lokal +z zeigt nach der Drehung nach oben: Klemmenkasten oben
        g.add(an(kasten(D * 0.34, L * 0.24, D * 0.2, mat('schwarz'), 0.006), 0, -L * 0.02, D * 0.5));
        break;
      }
      case 'schmutzfaenger': {
        const fd = D * 0.82;
        flanschScheibe(g, fd, Math.max(0.014, L * 0.07), L / 2 - L * 0.035, mat);
        flanschScheibe(g, fd, Math.max(0.014, L * 0.07), -L / 2 + L * 0.035, mat);
        g.add(zyl(D * 0.5, L * 0.86, mat('blau')));
        const bauch = new THREE.Mesh(new THREE.SphereGeometry(D * 0.36, SEG, 16), mat('blau'));
        bauch.scale.set(1, 1.15, 1);
        g.add(bauch);
        break;
      }
      case 'sieb': {
        // Siebstutzen mit Verschlussdeckel (lokal +y nach außen)
        g.add(zyl(D * 0.8, L * 0.8, mat('blau')));
        g.add(an(zyl(D * 1.05, L * 0.16, mat('blau'), 6), 0, L * 0.42, 0));
        g.add(an(zyl(D * 0.3, L * 0.1, mat('messing'), 6), 0, L * 0.53, 0));
        break;
      }
      case 'wmz': {
        const fd = D * 0.95;
        flanschScheibe(g, fd, Math.max(0.014, L * 0.05), L / 2 - L * 0.025, mat);
        flanschScheibe(g, fd, Math.max(0.014, L * 0.05), -L / 2 + L * 0.025, mat);
        g.add(zyl(D * 0.62, L * 0.9, mat('chrom')));
        const nabe = zyl(D * 0.3, D * 0.55, mat('verzinkt'));
        nabe.rotation.x = Math.PI / 2;
        g.add(an(nabe, 0, 0, D * 0.3));
        break;
      }
      case 'zeiger': {
        // Zifferblatt (DESIGN-3D V5): Chromfassung mit Ring, Skala als Textur (°C bzw. bar), Zeiger;
        // Fühler nach hinten (lokal −y). Manometer haben mehr Durchmesser als Länge, Thermometer umgekehrt.
        const skala: MatArt = k.bauteil.includes('mano') ? 'skalaMano' : 'skalaThermo';
        g.add(an(zyl(D, L * 0.55, mat('chrom')), 0, L * 0.1, 0));
        const ring = new THREE.Mesh(new THREE.TorusGeometry(D * 0.47, D * 0.03, 8, 40), mat('chrom'));
        ring.rotation.x = Math.PI / 2;
        g.add(an(ring, 0, L * 0.38, 0));
        const blatt = new THREE.Mesh(new THREE.CircleGeometry(D * 0.43, 48), mat(skala));
        blatt.rotation.x = -Math.PI / 2;
        g.add(an(blatt, 0, L * 0.38 + 0.0005, 0));
        const zeiger = kasten(D * 0.03, L * 0.02, D * 0.34, mat('griff'));
        zeiger.rotation.y = 0.6;
        g.add(an(zeiger, D * 0.05, L * 0.4, -D * 0.07));
        g.add(an(zyl(D * 0.2, L * 0.8, mat('messing'), 6), 0, -L * 0.45, 0));
        break;
      }
      case 'kfe': {
        // KFE-Hahn: Messingkörper, Schlauchtülle außen, roter Flügelgriff (lokal +y nach außen)
        g.add(an(zyl(D * 0.9, L * 0.35, mat('messing'), 6), 0, -L * 0.3, 0));
        const kugel = new THREE.Mesh(new THREE.SphereGeometry(D * 0.5, 20, 12), mat('messing'));
        g.add(kugel);
        g.add(an(zyl(D * 0.5, L * 0.35, mat('messing')), 0, L * 0.32, 0));
        g.add(an(kasten(D * 1.6, D * 0.14, D * 0.5, mat('griff'), 0.003), 0, 0, D * 0.55));
        break;
      }
      case 'mag': {
        // Membran-Ausdehnungsgefäß: roter Behälter mit gewölbten Böden, Standring unten (lokal +y nach oben)
        const rumpf = an(zyl(D, L * 0.7, mat('mag')), 0, 0, 0);
        g.add(rumpf);
        for (const s of [1, -1]) {
          const boden = new THREE.Mesh(new THREE.SphereGeometry(D / 2, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('mag'));
          boden.scale.set(1, (L * 0.15) / (D / 2), 1);
          boden.position.y = s * L * 0.35;
          if (s < 0) boden.rotation.x = Math.PI;
          g.add(boden);
        }
        // drei Füße aus Flachstahl statt Standring, Gasfüllventil oben, Typenschild (DESIGN-3D V11)
        for (let i = 0; i < 3; i++) {
          const w = (i * 2 * Math.PI) / 3;
          const fuss = kasten(0.004, L * 0.1, Math.min(0.04, D * 0.2), mat('schwarz'));
          fuss.rotation.y = -w;
          g.add(an(fuss, Math.cos(w) * D * 0.38, -L * 0.45, Math.sin(w) * D * 0.38));
        }
        g.add(an(zyl(0.018, 0.025, mat('messing'), 12), 0, L * 0.5 - 0.0125, 0));
        g.add(an(kasten(D * 0.22, L * 0.12, 0.001, mat('verzinkt')), 0, L * 0.1, D * 0.5 + 0.0006));
        break;
      }
      case 'entluefter': {
        g.add(an(zyl(D * 0.45, L * 0.3, mat('messing'), 6), 0, -L * 0.35, 0));
        g.add(an(zyl(D * 0.85, L * 0.5, mat('messing')), 0, 0.0, 0));
        g.add(an(zyl(D * 0.6, L * 0.18, mat('chrom')), 0, L * 0.33, 0));
        g.add(an(zyl(D * 0.18, L * 0.1, mat('schwarz')), 0, L * 0.46, 0));
        break;
      }
      default:
        return null;
    }
    platziereZylinder(g, k, r);
    return g;
  }

  // Rohrbogen: Viertel-Torus um den Bogenmittelpunkt, Schenkel entlang d1 und d2
  if (k.form === 'bogen' && k.bogen) {
    const { ecke, d1, d2, radius_mm, rohr_mm } = k.bogen;
    const R = radius_mm * MM;
    const torus = new THREE.Mesh(new THREE.TorusGeometry(R, (rohr_mm / 2) * MM, 24, 32, Math.PI / 2), mat('grund'));
    const ex = new THREE.Vector3(-d2[0], -d2[1], -d2[2]);
    const ey = new THREE.Vector3(-d1[0], -d1[1], -d1[2]);
    const ez = new THREE.Vector3().crossVectors(ex, ey);
    g.add(torus);
    g.matrixAutoUpdate = true;
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex, ey, ez));
    g.position.set((ecke[0] + radius_mm * (d1[0] + d2[0])) * MM, (ecke[1] + radius_mm * (d1[1] + d2[1])) * MM, (ecke[2] + radius_mm * (d1[2] + d2[2])) * MM);
    return g;
  }

  // Quader-Formen
  const [X, Y, Z] = k.groesse.map((v) => v * MM);
  switch (k.form) {
    case 'endboden': {
      // gewölbter Boden (Klöpperboden) am Sammlerende, nach außen (lokal +x · richtung)
      const rad = Math.min(Y, Z) / 2;
      const kappe = new THREE.Mesh(new THREE.SphereGeometry(rad, SEG, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('grund'));
      kappe.scale.set(1, 0.28, 1);
      kappe.rotation.z = -Math.PI / 2 * r;
      g.add(kappe);
      g.add(zyl(rad * 2, X, mat('grund')).rotateZ(Math.PI / 2));
      break;
    }
    case 'hebel': {
      // Handhebel schwarz (wie in den Werkstattplänen), Griff am äußeren Ende; liegt entlang der längeren Seite (x oder z)
      const lang = Math.max(X, Z);
      const quer = Math.min(X, Z);
      // Flachstahl-Hebel mit Gummi-Griffhülse am äußeren Ende (DESIGN-3D V6)
      g.add(an(kasten(lang, Math.min(Y, 0.008), Math.min(quer, 0.03), mat('schwarz'), 0.001), 0, 0, 0));
      const griff = new THREE.Mesh(new THREE.CapsuleGeometry(Math.min(0.013, Math.min(Y, quer) * 0.55), lang * 0.4, 6, 16), mat('gummi'));
      griff.rotation.z = Math.PI / 2;
      g.add(an(griff, -lang * 0.25, 0, 0));
      if (Z > X) g.rotation.y = Math.PI / 2;
      break;
    }
    case 'grundrahmen': {
      // Grundrahmen der stehenden Pumpe: Blechwanne hell, Füße
      g.add(an(kasten(X, Y * 0.35, Z, mat('grau'), 0.004), 0, Y * 0.32, 0));
      for (const s of [-1, 1]) g.add(an(kasten(X * 0.08, Y * 0.65, Z, mat('grau')), s * X * 0.46, -Y * 0.17, 0));
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(an(zyl(0.03, Y * 0.3, mat('schwarz'), 10), a * X * 0.4, -Y * 0.35, b * Z * 0.4));
      break;
    }
    case 'motor-nass': {
      // Nassläufer-Kopf: abgerundetes Gehäuse, Anzeige vorne (lokal +z), Rotorrohr nach hinten zur Pumpe
      // Nassläufer wie in den Plänen: dunkles Motorgehäuse, graues Elektronikmodul mit Kühlrippen und Anzeige
      g.add(an(zyl(Math.min(X, Y) * 0.78, Z * 0.55, mat('guss')).rotateX(Math.PI / 2), 0, 0, -Z * 0.2));
      g.add(an(kasten(X * 0.92, Y * 0.82, Z * 0.36, mat('grau'), Math.min(X, Y) * 0.05), 0, 0, Z * 0.26));
      for (let i = 0; i < 7; i++) g.add(an(kasten(X * 0.035, Y * 0.36, Z * 0.06, mat('grau')), X * (0.1 + i * 0.05), Y * 0.18, Z * 0.46));
      g.add(an(kasten(X * 0.34, Y * 0.26, Z * 0.04, mat('glas'), 0.003), -X * 0.18, Y * 0.06, Z * 0.45));
      g.add(an(zyl(X * 0.07, Z * 0.05, mat('akzent')).rotateX(Math.PI / 2), -X * 0.18, -Y * 0.24, Z * 0.45));
      break;
    }
    case 'rechenwerk': {
      g.add(kasten(X, Y, Z * 0.8, mat('grau'), Math.min(X, Z) * 0.12));
      g.add(an(kasten(X * 0.6, Y * 0.22, Z * 0.06, mat('glas'), 0.003), 0, Y * 0.18, Z * 0.4));
      g.add(an(kasten(X * 0.9, Y * 0.08, Z * 0.04, mat('akzent')), 0, -Y * 0.3, Z * 0.4));
      g.add(an(zyl(0.008, Z * 0.6, mat('schwarz'), 8).rotateX(Math.PI / 2), X * 0.3, -Y * 0.45, -Z * 0.3));
      break;
    }
    case 'mischer': {
      // Dreiwege-Mischer: Kugelkörper, Flanschstutzen oben/unten und zur Querverbindung (+z · richtung)
      const d = Math.min(X, Z);
      g.add(new THREE.Mesh(new THREE.SphereGeometry(d * 0.42, SEG, 18), mat('guss')));
      for (const s of [-1, 1]) {
        g.add(an(zyl(d * 0.5, Y * 0.4, mat('guss')), 0, s * Y * 0.25, 0));
        g.add(an(zyl(d, Y * 0.08, mat('guss')), 0, s * Y * 0.46, 0));
      }
      const quer = zyl(d * 0.5, d * 0.5, mat('guss')).rotateX(Math.PI / 2);
      g.add(an(quer, 0, 0, d * 0.3));
      break;
    }
    case 'stellantrieb': {
      g.add(kasten(X, Y * 0.8, Z * 0.8, mat('gelb'), Math.min(X, Z) * 0.15));
      g.add(an(kasten(X * 0.9, Y * 0.12, Z * 0.7, mat('schwarz'), 0.004), 0, Y * 0.42, 0));
      g.add(an(zyl(X * 0.35, Z * 0.15, mat('schwarz')).rotateX(Math.PI / 2), 0, 0, Z * 0.45));
      g.add(an(zyl(X * 0.25, Z * 0.25, mat('verzinkt')).rotateX(Math.PI / 2), 0, 0, -Z * 0.5));
      break;
    }
    case 'fussplatte': {
      g.add(kasten(X, Y, Z, mat('grund'), Math.min(Y, 0.004)));
      const dick = Math.min(X, Y, Z);
      const ecken = X > 0.06 && Z > 0.06 ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : [];
      for (const [a, b] of ecken) g.add(an(zyl(0.014, dick * 2.2, mat('verzinkt'), 6), a * X * 0.36, 0, b * Z * 0.36));
      break;
    }
    case 'profil':
      g.add(kasten(X, Y, Z, mat('grund'), Math.min(X, Y, Z) * 0.1));
      break;
    default:
      return null;
  }
  // Quader: Vorderseite lokal +z; richtung −1 → um 180° drehen
  if (r === -1 && k.form !== 'endboden' && k.form !== 'hebel') g.rotation.y = Math.PI;
  g.position.set(k.mitte[0] * MM, k.mitte[1] * MM, k.mitte[2] * MM);
  return g;
}

/** Zylinder-Form aus der lokalen +Y-Achse auf die Körperachse (mit Richtung) drehen und verschieben */
export function platziereZylinder(g: THREE.Group, k: Extract<Koerper, { art: 'zylinder' }>, r: 1 | -1) {
  if (k.achse === 'x') g.rotation.z = r === 1 ? -Math.PI / 2 : Math.PI / 2;
  else if (k.achse === 'z') g.rotation.x = r === 1 ? Math.PI / 2 : -Math.PI / 2;
  else if (r === -1) g.rotation.x = Math.PI;
  g.position.set(k.mitte[0] * MM, k.mitte[1] * MM, k.mitte[2] * MM);
}
