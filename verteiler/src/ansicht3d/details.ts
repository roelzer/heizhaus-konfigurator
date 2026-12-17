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

export type MatArt = 'grund' | 'verzinkt' | 'chrom' | 'guss' | 'schwarz' | 'weiss' | 'glas' | 'griff' | 'messing' | 'akzent' | 'gelb' | 'blau' | 'lila' | 'petrol' | 'grau' | 'stahl';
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

/** Flanschscheibe mit Schraubenkreis (entlang Y, Mitte bei y) */
function flanschScheibe(g: THREE.Group, d: number, dicke: number, y: number, mat: MatWahl) {
  g.add(an(zyl(d, dicke, mat('grund')), 0, y, 0));
  const n = d < 0.16 ? 4 : d < 0.26 ? 8 : 12;
  const rk = (d / 2) * 0.78;
  const ds = Math.max(0.012, d * 0.075);
  const lb = dicke + ds * 1.2;
  for (let i = 0; i < n; i++) {
    const w = ((i + 0.5) / n) * Math.PI * 2;
    g.add(an(zyl(ds, lb, mat('verzinkt'), 6), Math.cos(w) * rk, y, Math.sin(w) * rk));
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
        flanschScheibe(g, D, L * 0.75, L * 0.125, mat);
        g.add(an(zyl(D * 0.72, L * 0.25, mat('blau')), 0, -L * 0.375, 0));
        break;
      case 'pumpe-stehend': {
        // Stehende Inline-Pumpe (mehrstufig): Fuß mit Anschlüssen, Pumpenmantel (hell), Laterne, Motor (petrol),
        // Klemmen-/Elektronikkasten (schwarz) seitlich am Motor
        const fuss = L * 0.1;
        g.add(an(kasten(D * 0.62, fuss, D * 0.5, mat('guss'), 0.004), 0, -L / 2 + fuss / 2, 0));
        g.add(an(zyl(D * 0.42, L * 0.38, mat('lila')), 0, -L / 2 + fuss + L * 0.19, 0));
        for (const s of [-1, 1]) g.add(an(zyl(D * 0.03, L * 0.36, mat('verzinkt'), 6), s * D * 0.23, -L / 2 + fuss + L * 0.19, D * 0.12));
        g.add(an(zyl(D * 0.5, L * 0.06, mat('guss')), 0, -L / 2 + fuss + L * 0.41, 0));
        g.add(an(zyl(D * 0.46, L * 0.32, mat('lila')), 0, -L / 2 + fuss + L * 0.6, 0));
        g.add(an(zyl(D * 0.44, L * 0.2, mat('petrol')), 0, L / 2 - L * 0.12, 0));
        const kappe = new THREE.Mesh(new THREE.SphereGeometry(D * 0.22, SEG, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('petrol'));
        kappe.scale.set(1, 0.25, 1);
        g.add(an(kappe, 0, L / 2 - L * 0.02, 0));
        g.add(an(kasten(D * 0.62, L * 0.3, D * 0.56, mat('schwarz'), 0.006), 0, L / 2 - L * 0.21, -D * 0.24));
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
        // Zwischenflansch-Klappe: schmaler Körper zwischen zwei Gegenflanschen, Hals zum Hebel
        // Klappenkörper mit blauer Auskleidung zwischen den Flanschen (wie in den Werkstattplänen)
        g.add(zyl(D * 0.8, L * 0.64, mat('blau')));
        flanschScheibe(g, D, L * 0.18, L * 0.41, mat);
        flanschScheibe(g, D, L * 0.18, -L * 0.41, mat);
        const hals = zyl(Math.max(0.018, D * 0.12), D * 0.25, mat('blau'));
        hals.rotation.z = Math.PI / 2;
        g.add(an(hals, -D * 0.48, 0, 0));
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
        const bauch = new THREE.Mesh(new THREE.SphereGeometry(D * 0.45, SEG, 18), mat('guss'));
        bauch.scale.set(1, (L * 0.36) / (D * 0.45), 1);
        g.add(an(bauch, 0, 0, -D * 0.12));
        const hals = zyl(D * 0.42, D * 0.3, mat('guss'));
        hals.rotation.x = Math.PI / 2;
        g.add(an(hals, 0, 0, -D * 0.42));
        break;
      }
      case 'motor-trocken': {
        // Normmotor: Rippenkörper, Lüfterhaube außen, Klemmenkasten oben, Laterne zur Pumpe (lokal −y = zur Pumpe)
        const koerper = zyl(D * 0.86, L * 0.62, mat('petrol'));
        g.add(an(koerper, 0, -L * 0.02, 0));
        const nRippen = 18;
        for (let i = 0; i < nRippen; i++) {
          const w = (i / nRippen) * Math.PI * 2;
          const rippe = kasten(D * 0.06, L * 0.58, D * 0.012, mat('petrol'));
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
        // Zifferblatt: Fassung, weiße Skala, Zeiger, Glas; Fühler nach hinten (lokal −y)
        g.add(an(zyl(D, L * 0.55, mat('chrom')), 0, L * 0.1, 0));
        g.add(an(zyl(D * 0.86, L * 0.06, mat('weiss')), 0, L * 0.4, 0));
        const zeiger = kasten(D * 0.04, L * 0.04, D * 0.36, mat('griff'));
        zeiger.rotation.y = 0.6;
        g.add(an(zeiger, D * 0.06, L * 0.46, -D * 0.08));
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
        const rumpf = an(zyl(D, L * 0.7, mat('griff')), 0, 0, 0);
        g.add(rumpf);
        for (const s of [1, -1]) {
          const boden = new THREE.Mesh(new THREE.SphereGeometry(D / 2, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('griff'));
          boden.scale.set(1, (L * 0.15) / (D / 2), 1);
          boden.position.y = s * L * 0.35;
          if (s < 0) boden.rotation.x = Math.PI;
          g.add(boden);
        }
        g.add(an(zyl(D * 0.7, L * 0.08, mat('schwarz')), 0, -L * 0.46, 0));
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
    const torus = new THREE.Mesh(new THREE.TorusGeometry(R, (rohr_mm / 2) * MM, 14, 20, Math.PI / 2), mat('grund'));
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
      g.add(an(kasten(lang, Y * 0.5, quer * 0.6, mat('schwarz'), 0.002), 0, 0, 0));
      const griff = new THREE.Mesh(new THREE.CapsuleGeometry(Math.min(Y, quer) * 0.55, lang * 0.45, 6, 16), mat('schwarz'));
      griff.rotation.z = Math.PI / 2;
      g.add(an(griff, -lang * 0.22, 0, 0));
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
