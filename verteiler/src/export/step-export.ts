/**
 * STEP-Export (ISO 10303-21, AP214) im Browser: jeder Körper des Aufbaus als facettierter Volumenkörper
 * (FACETED_BREP, Zylinder mit 24 Seiten). Läuft ohne Server; Einheit mm, Z nach oben wie in CAD üblich.
 * Für exakte Zylinderflächen gibt es zusätzlich den Server-Export über OpenCascade (docs/api.md).
 */
import type { Aufbau, Koerper } from '../kern/aufbau';
import { exportKoerper } from '../kern/aufbau';
import type { Verteiler } from '../kern/modell';

const SEITEN = 24;
type P = [number, number, number];

/** Text für STEP: nur ASCII, Hochkomma verdoppelt, Umlaute umschreiben */
export function stepText(t: string): string {
  return t.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss')
    .replace(/Ø/g, 'DN').replace(/[–—]/g, '-').replace(/[^\x20-\x7E]/g, '').replace(/\\/g, '/').replace(/'/g, "''");
}

/** Konfigurator (y oben, z quer) → CAD (z oben) */
const zuCad = (p: P): P => [p[0], -p[2], p[1]];
const zahl = (x: number) => { const r = Math.round(x * 1000) / 1000; const s = String(r === 0 ? 0 : r); return s.includes('.') || s.includes('e') ? s : `${s}.`; };

/** Flächen eines Körpers als Polygone (Eckpunkte gegen den Uhrzeigersinn von außen gesehen) */
export function flaechen(k: Koerper): P[][] {
  if (k.art === 'quader') {
    const [cx, cy, cz] = k.mitte; const [a, b, c] = k.groesse.map((g) => g / 2);
    const e = (sx: number, sy: number, sz: number): P => [cx + sx * a, cy + sy * b, cz + sz * c];
    return [
      [e(-1, -1, -1), e(-1, 1, -1), e(1, 1, -1), e(1, -1, -1)], // z-
      [e(-1, -1, 1), e(1, -1, 1), e(1, 1, 1), e(-1, 1, 1)], // z+
      [e(-1, -1, -1), e(1, -1, -1), e(1, -1, 1), e(-1, -1, 1)], // y-
      [e(-1, 1, -1), e(-1, 1, 1), e(1, 1, 1), e(1, 1, -1)], // y+
      [e(-1, -1, -1), e(-1, -1, 1), e(-1, 1, 1), e(-1, 1, -1)], // x-
      [e(1, -1, -1), e(1, 1, -1), e(1, 1, 1), e(1, -1, 1)], // x+
    ];
  }
  const r = k.durchmesser_mm / 2, h = k.laenge_mm / 2;
  // lokale Achse w = Zylinderachse, u/v quer dazu (rechtshändig)
  const ach = k.achse === 'x' ? 0 : k.achse === 'y' ? 1 : 2;
  const u = (ach + 1) % 3, w2 = (ach + 2) % 3;
  const punkt = (t: number, s: number): P => { const p: P = [...k.mitte] as P; p[ach] += s * h; p[u] += r * Math.cos(t); p[w2] += r * Math.sin(t); return p; };
  const winkel = Array.from({ length: SEITEN }, (_, i) => (2 * Math.PI * i) / SEITEN);
  const oben = winkel.map((t) => punkt(t, 1)), unten = winkel.map((t) => punkt(t, -1));
  const f: P[][] = [oben, [...unten].reverse()];
  for (let i = 0; i < SEITEN; i++) { const j = (i + 1) % SEITEN; f.push([unten[i], unten[j], oben[j], oben[i]]); }
  return f;
}

/** Ebene durch ein Polygon: Ursprung, Normale (nach außen), Richtung der ersten Kante */
function ebene(p: P[]): [P, P, P] {
  const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const kreuz = (a: P, b: P): P => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const einheit = (a: P): P => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const e1 = sub(p[1], p[0]);
  const nrm = einheit(kreuz(e1, sub(p[2], p[1])));
  return [p[0], nrm, einheit(e1)];
}

export function erzeugeStep(v: Verteiler, a: Aufbau, projekt: string, zeitpunkt = new Date()): string {
  const z: string[] = [];
  let n = 0;
  const neu = (inhalt: string) => { n += 1; z.push(`#${n}=${inhalt};`); return `#${n}`; };
  const ctx = neu("APPLICATION_CONTEXT('automotive design')");
  neu(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,${ctx})`);
  const pctx = neu(`PRODUCT_CONTEXT('',${ctx},'mechanical')`);
  const name = stepText(v.name || 'Verteiler');
  const prod = neu(`PRODUCT('${name}','${name}','Verteiler aus dem Verteiler-Konfigurator',(${pctx}))`);
  neu(`PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(${prod}))`);
  const form = neu(`PRODUCT_DEFINITION_FORMATION('','',${prod})`);
  const dctx = neu(`PRODUCT_DEFINITION_CONTEXT('part definition',${ctx},'design')`);
  const pdef = neu(`PRODUCT_DEFINITION('design','',${form},${dctx})`);
  const pds = neu(`PRODUCT_DEFINITION_SHAPE('','',${pdef})`);
  const mm = neu('(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))');
  const rad = neu('(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))');
  const sr = neu('(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())');
  const unsicher = neu(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-03),${mm},'distance_accuracy_value','')`);
  const gctx = neu(`(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((${unsicher}))GLOBAL_UNIT_ASSIGNED_CONTEXT((${mm},${rad},${sr}))REPRESENTATION_CONTEXT('',''))`);
  const nullp = neu("CARTESIAN_POINT('',(0.,0.,0.))");
  const ez = neu("DIRECTION('',(0.,0.,1.))");
  const ex = neu("DIRECTION('',(1.,0.,0.))");
  const achse = neu(`AXIS2_PLACEMENT_3D('',${nullp},${ez},${ex})`);

  const koerper = exportKoerper(a.koerper).filter((k) => k.rolle !== 'daemmung');
  const breps: string[] = [];
  koerper.forEach((k, i) => {
    const punkte = new Map<string, string>(); // gemeinsame Eckpunkte, damit die Flächen einen geschlossenen Körper bilden
    const punkt = (p: P) => { const t = zuCad(p).map(zahl).join(','); let r = punkte.get(t); if (!r) { r = neu(`CARTESIAN_POINT('',(${t}))`); punkte.set(t, r); } return r; };
    const faces = flaechen(k).map((poly) => {
      const pts = poly.map(punkt);
      const loop = neu(`POLY_LOOP('',(${pts.join(',')}))`);
      const bound = neu(`FACE_OUTER_BOUND('',${loop},.T.)`);
      const [o, nrm, xr] = ebene(poly.map(zuCad));
      const lage = neu(`AXIS2_PLACEMENT_3D('',${neu(`CARTESIAN_POINT('',(${o.map(zahl).join(',')}))`)},${neu(`DIRECTION('',(${nrm.map(zahl).join(',')}))`)},${neu(`DIRECTION('',(${xr.map(zahl).join(',')}))`)})`);
      return neu(`FACE_SURFACE('',(${bound}),${neu(`PLANE('',${lage})`)},.T.)`);
    });
    const shell = neu(`CLOSED_SHELL('',(${faces.join(',')}))`);
    breps.push(neu(`FACETED_BREP('${stepText(`${k.bauteil} ${k.rolle} ${i + 1}`)}',${shell})`));
  });
  const rep = neu(`FACETED_BREP_SHAPE_REPRESENTATION('${name}',(${[achse, ...breps].join(',')}),${gctx})`);
  neu(`SHAPE_DEFINITION_REPRESENTATION(${pds},${rep})`);

  const iso = zeitpunkt.toISOString().slice(0, 19);
  return [
    'ISO-10303-21;',
    'HEADER;',
    "FILE_DESCRIPTION(('Verteiler aus dem Verteiler-Konfigurator'),'2;1');",
    `FILE_NAME('${stepText(projekt)}.stp','${iso}',(''),(''),'Verteiler-Konfigurator','Verteiler-Konfigurator','');`,
    "FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));",
    'ENDSEC;',
    'DATA;',
    ...z,
    'ENDSEC;',
    'END-ISO-10303-21;',
    '',
  ].join('\n');
}
