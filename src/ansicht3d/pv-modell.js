// PV-Module auf dem geneigten Dach als three.js-Objekte (2026-12-21, Umbau auf 5°-Dach). Lage, Kippung und Anzahl
// kommen aus der Logik (`pvBelegung`), die Höhe und Neigung der Dachfläche aus `dachAufbau`/`dachflaecheHoehe_m`;
// Farben aus design/tokens.json (pv3d). Jedes Modul und sein Gestell stehen in einem eigenen Rahmen, der auf der
// Dachfläche liegt (geneigt wie das Dach); darin liegt das Modul flach (dachparallel) oder um die lange Seite gekippt
// (Ost-West-Zeltform).
import {
  BoxGeometry, BufferGeometry, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Mesh, MeshLambertMaterial,
} from 'three';
import tokens from '../../design/tokens.json';
import { dachflaecheHoehe_m } from '../logik/dach.js';
import { farbe, kontur, quaderGeometrie, koerperMitKontur } from './koerper.js';

const p3 = tokens.pv3d;
const GRAD = Math.PI / 180;

/** @typedef {import('../logik/pv.js').PvBelegung} PvBelegung */
/** @typedef {import('../logik/pv.js').PvModul} PvModul */

/** Zellraster auf der Moduloberseite in lokalen Koordinaten (lang entlang `langAchse`). */
function zellenLinien(laenge_m, breite_m, langAchse) {
  const y = p3.dicke_m / 2 + 0.001;
  const punkte = [];
  const linie = (a0, b0, a1, b1) => {
    const [x0, z0, x1, z1] = langAchse === 'x' ? [a0, b0, a1, b1] : [b0, a0, b1, a1];
    punkte.push(x0, y, z0, x1, y, z1);
  };
  for (let i = 1; i < p3.zellenLaengs; i += 1) {
    const a = -laenge_m / 2 + (i * laenge_m) / p3.zellenLaengs;
    linie(a, -breite_m / 2, a, breite_m / 2);
  }
  for (let j = 1; j < p3.zellenQuer; j += 1) {
    const b = -breite_m / 2 + (j * breite_m) / p3.zellenQuer;
    linie(-laenge_m / 2, b, laenge_m / 2, b);
  }
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute(punkte, 3));
  const linien = new LineSegments(geometrie, new LineBasicMaterial({ color: farbe(p3.zellen) }));
  linien.name = 'pvZellen';
  return linien;
}

/**
 * Rahmen auf der Dachfläche unter der Modulmitte: Ursprung auf der Dachoberseite, y senkrecht zur Dachfläche.
 * Die Dachneigung dreht um die Achse quer zur Fallrichtung (bei Fallachse z um x, sonst um z).
 */
function aufDach(aufbau, m, name) {
  const t = aufbau.teilflaechen[m.feld];
  const neigung = aufbau.neigung_grad * GRAD;
  const rahmen = new Group();
  rahmen.name = name;
  rahmen.position.set(m.x_m, dachflaecheHoehe_m(aufbau, m.x_m, m.z_m), m.z_m);
  if (t.achse === 'z') rahmen.rotation.set(t.richtung * neigung, 0, 0, 'XYZ');
  else rahmen.rotation.set(0, 0, -t.richtung * neigung, 'ZYX');
  return rahmen;
}

/** Lokale Ausdehnung im Rahmen: lange Seite entlang `langAchse`, kurze quer dazu. */
function masse(m, belegung) {
  const lang = belegung.modulLaenge_m;
  const kurz = belegung.modulBreite_m;
  return m.langAchse === 'x' ? { x: lang, z: kurz } : { x: kurz, z: lang };
}

/** Ein Modul: Platte mit Alu-Kontur und Zellraster, im Rahmen um die lange Seite gekippt. */
function modul(aufbau, m, belegung, index) {
  const g = masse(m, belegung);
  const geometrie = new BoxGeometry(g.x, p3.dicke_m, g.z);
  const platte = new Mesh(geometrie, new MeshLambertMaterial({ color: farbe(p3.modul) }));
  platte.name = 'pvPlatte';
  platte.add(kontur(geometrie, p3.rahmen));
  platte.add(zellenLinien(belegung.modulLaenge_m, belegung.modulBreite_m, m.langAchse));
  const kipp = m.kipp_grad * GRAD;
  const kippe = new Group();
  kippe.add(platte);
  // Positiv gekippt schaut das Modul zur Plus-Seite der kurzen Achse.
  if (m.langAchse === 'z') kippe.rotation.z = -kipp;
  else kippe.rotation.x = kipp;
  kippe.position.y = belegung.unterkante_m + (belegung.modulBreite_m * Math.sin(Math.abs(kipp))) / 2 + p3.dicke_m / 2;

  const rahmen = aufDach(aufbau, m, 'pvModul');
  rahmen.userData = { modul: index, richtung: m.richtung };
  rahmen.add(kippe);
  return rahmen;
}

/**
 * Gestell im Rahmen: dachparallel zwei Montageschienen quer zur langen Seite (parallel zur Traufe), Ost-West eine
 * Basisschiene unter der tiefen Kante entlang der langen Seite.
 */
function gestell(aufbau, m, belegung) {
  const g = masse(m, belegung);
  const h = p3.schieneHoehe_m;
  const b = p3.schieneBreite_m / 2;
  const rahmen = aufDach(aufbau, m, 'pvGestell');
  const schiene = (q) => koerperMitKontur('pvSchiene', quaderGeometrie(q), p3.gestell, tokens.szene3d.dachKante, {});
  if (m.kipp_grad === 0) {
    for (const s of [-1, 1]) {
      const lage = (s * (m.langAchse === 'x' ? g.x : g.z)) / 4;
      rahmen.add(schiene(m.langAchse === 'x'
        ? { minX_m: lage - b, maxX_m: lage + b, minY_m: 0, maxY_m: h, minZ_m: -g.z / 2, maxZ_m: g.z / 2 }
        : { minX_m: -g.x / 2, maxX_m: g.x / 2, minY_m: 0, maxY_m: h, minZ_m: lage - b, maxZ_m: lage + b }));
    }
  } else {
    const seite = Math.sign(m.kipp_grad);
    rahmen.add(schiene(m.langAchse === 'z'
      ? { minX_m: (seite * g.x) / 2 - b, maxX_m: (seite * g.x) / 2 + b, minY_m: 0, maxY_m: h, minZ_m: -g.z / 2, maxZ_m: g.z / 2 }
      : { minX_m: -g.x / 2, maxX_m: g.x / 2, minY_m: 0, maxY_m: h, minZ_m: (seite * g.z) / 2 - b, maxZ_m: (seite * g.z) / 2 + b }));
  }
  return rahmen;
}

/**
 * Baut die PV-Module mit Gestell. Kinder: `pvModul` (Rahmen je Modul) und `pvGestell` (Rahmen je Modul).
 * @param {import('../logik/dach.js').Dachaufbau} aufbau
 * @param {PvBelegung} belegung
 * @returns {Group}
 */
export function bauePv(aufbau, belegung) {
  const gruppe = new Group();
  gruppe.name = 'pv';
  belegung.module.forEach((m, i) => {
    gruppe.add(gestell(aufbau, m, belegung));
    gruppe.add(modul(aufbau, m, belegung, i));
  });
  return gruppe;
}
