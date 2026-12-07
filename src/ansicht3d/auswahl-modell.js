// Überlagerungen für Geräte in der 3D-Ansicht (DESIGN.md §13 H2–H5, H12, H13): Auswahl-Kontur und Bodenrahmen,
// Abstandsmaße zum Innenrand, Rahmen um zugeordnete Geräte, Mindestmaß-Beschriftung und rotes Maß (P6),
// Höhenlinie bei zu hohen Geräten und das rote Geister-Gerät beim ungültigen Ziehen. Nichts davon kommt ins
// Exportbild (tokens.planzeichen: „nie im Export“); die Ansicht blendet die Objekte dafür aus.
import {
  BufferGeometry, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, MathUtils, Mesh, MeshBasicMaterial,
  PlaneGeometry, Vector3,
} from 'three';
import tokens from '../../design/tokens.json';
import {
  geraeteListe, geraeteTeile, geraetGrundflaeche, abstandZumInnenrand, innenflaeche, zuordnung, wartungsflaechen,
  hoehenPruefung, pruefhinweise,
} from '../logik/aufstellung.js';
import { formatiereZahl, formatiereLaenge, SCHMAL } from '../logik/format.js';
import { textSprite, richteAus } from './text-sprite.js';
import { musterLinie, METER_JE_MUSTERPIXEL } from './linien.js';
import { farbe } from './koerper.js';

const w3 = tokens.wartung3d;
const g3 = tokens.geraete3d;
const pz = tokens.planzeichen;
/** Über den Wartungsflächen (0,005 m) und ihren verstellten Teilen (+2 mm), damit nichts flimmert. */
const HOEHE_M = w3.hoehe_m + 3 * w3.wandstreifen.hoeheUeberFlaeche_m;
const SENKRECHT = new Vector3(0, 1, 0);

/** @typedef {import('../logik/aufstellung.js').Rechteck} Rechteck */

const alsMass = (wert_m) => `${formatiereZahl(wert_m, 2)}${SCHMAL}m`;

function beschriftung(name, text, farbToken) {
  return textSprite(name, text, farbToken, tokens.schrift.familieZahl.wert, true, 'beschriftung');
}

function linienAus(name, koordinaten, farbToken) {
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute(koordinaten, 3));
  const linien = new LineSegments(geometrie, new LineBasicMaterial({ color: farbe(farbToken) }));
  linien.name = name;
  return linien;
}

function ecken(r, y_m) {
  return [[r.minX_m, y_m, r.minZ_m], [r.maxX_m, y_m, r.minZ_m], [r.maxX_m, y_m, r.maxZ_m], [r.minX_m, y_m, r.maxZ_m]];
}

/** Die zwölf Kanten eines Quaders über der Grundfläche `r` bis `hoehe_m`. */
function kastenKanten(r, hoehe_m) {
  const unten = ecken(r, 0);
  const oben = ecken(r, hoehe_m);
  const kanten = [];
  for (let i = 0; i < 4; i += 1) {
    const naechste = (i + 1) % 4;
    kanten.push(...unten[i], ...unten[naechste], ...oben[i], ...oben[naechste], ...unten[i], ...oben[i]);
  }
  return kanten;
}

/**
 * Maß im Maßkettenstil: Linie mit Endstrichen quer dazu und dem Text darüber in der Mitte.
 * @param {string} name
 * @param {{ x_m: number, z_m: number }} von
 * @param {{ x_m: number, z_m: number }} nach
 * @param {string} text
 * @param {{ wert: string, endstrich_px: number }} token
 * @param {object} kennung  in `userData`
 */
function masslinie(name, von, nach, text, token, kennung) {
  const laenge = Math.hypot(nach.x_m - von.x_m, nach.z_m - von.z_m);
  const quer = { x: -(nach.z_m - von.z_m) / laenge, z: (nach.x_m - von.x_m) / laenge };
  const strich_m = (token.endstrich_px * METER_JE_MUSTERPIXEL) / 2;
  const endstrich = (p) => [
    p.x_m - quer.x * strich_m, HOEHE_M, p.z_m - quer.z * strich_m,
    p.x_m + quer.x * strich_m, HOEHE_M, p.z_m + quer.z * strich_m,
  ];
  const linie = linienAus('linie', [von.x_m, HOEHE_M, von.z_m, nach.x_m, HOEHE_M, nach.z_m, ...endstrich(von), ...endstrich(nach)], token);
  const beschreibung = beschriftung('masstext', text, token);
  beschreibung.position.set((von.x_m + nach.x_m) / 2, HOEHE_M, (von.z_m + nach.z_m) / 2);
  richteAus(beschreibung, 'ueber', 0);
  const gruppe = new Group();
  gruppe.name = name;
  Object.assign(gruppe.userData, kennung);
  gruppe.add(linie, beschreibung);
  return gruppe;
}

/** Abstandsmaße vom Gerät zu den vier Innenkanten, jeweils von der Mitte der Geräteseite aus. */
function abstandsmasse(konfig, index) {
  const f = geraetGrundflaeche(geraeteListe(konfig)[index]);
  const innen = innenflaeche(konfig);
  const abstand = abstandZumInnenrand(konfig, index);
  const mitteX_m = (f.minX_m + f.maxX_m) / 2;
  const mitteZ_m = (f.minZ_m + f.maxZ_m) / 2;
  const seiten = [
    ['links', { x_m: innen.minX_m, z_m: mitteZ_m }, { x_m: f.minX_m, z_m: mitteZ_m }, abstand.links_m],
    ['rechts', { x_m: f.maxX_m, z_m: mitteZ_m }, { x_m: innen.maxX_m, z_m: mitteZ_m }, abstand.rechts_m],
    ['hinten', { x_m: mitteX_m, z_m: innen.minZ_m }, { x_m: mitteX_m, z_m: f.minZ_m }, abstand.hinten_m],
    ['vorne', { x_m: mitteX_m, z_m: f.maxZ_m }, { x_m: mitteX_m, z_m: innen.maxZ_m }, abstand.vorne_m],
  ];
  // Ein Maß von 0 m (das Gerät steht an der Wand) hätte weder Linie noch Platz für den Text.
  return seiten
    .filter(([, , , wert_m]) => Math.round(wert_m * 100) > 0)
    .map(([seite, von, nach, wert_m]) => masslinie('abstandsmass', von, nach, alsMass(wert_m), pz.abstandsmass, { geraetIndex: index, seite }));
}

/** Welt-Richtung einer lokalen Achse des Geräts: (x, z) in ganzen Schritten (Drehungen in 90°). */
function weltRichtung(geraet, lokal) {
  const v = new Vector3(lokal.x, 0, lokal.z).applyAxisAngle(SENKRECHT, MathUtils.degToRad(geraet.drehung));
  return { x: Math.round(v.x) + 0, z: Math.round(v.z) + 0 };
}

/**
 * Mindestmaß-Fläche der Ascheseite: Beschriftung „Gang mind. …“ am äußeren Rand und bei P6 das rote Maß
 * von der Kessel-Längsseite bis zum Hindernis.
 */
function mindestmass(konfig, index) {
  const mindestFlaeche = wartungsflaechen(konfig).find((f) => f.index === index && f.art === 'mindestmass');
  if (mindestFlaeche === undefined) return [];
  const geraet = geraeteListe(konfig)[index];
  const gang = weltRichtung(geraet, { x: 0, z: geraet.gespiegelt ? -1 : 1 });
  const geblaese = weltRichtung(geraet, { x: 1, z: 0 });
  const r = mindestFlaeche.rechteck;
  const entlangX = gang.x !== 0;
  const tiefe_m = entlangX ? r.maxX_m - r.minX_m : r.maxZ_m - r.minZ_m;
  const richtung = entlangX ? gang.x : gang.z;
  const nah_m = richtung > 0 ? (entlangX ? r.minX_m : r.minZ_m) : (entlangX ? r.maxX_m : r.maxZ_m);
  const punkt = (entlang_m, quer_m) => (entlangX ? { x_m: entlang_m, z_m: quer_m } : { x_m: quer_m, z_m: entlang_m });

  const text = beschriftung('mindestmassText', `Gang mind. ${alsMass(tiefe_m)}`, w3.mindestmass);
  const mitteQuer_m = entlangX ? (r.minZ_m + r.maxZ_m) / 2 : (r.minX_m + r.maxX_m) / 2;
  const aussen = punkt(nah_m + richtung * tiefe_m, mitteQuer_m);
  text.position.set(aussen.x_m, HOEHE_M, aussen.z_m);
  richteAus(text, 'ueber', 0);
  const aus = [text];

  const p6 = pruefhinweise(konfig).find((h) => h.nr === 'P6' && h.index === index);
  if (p6 !== undefined) {
    // 0,3 m vom Gebläse-Ende der Fläche nach innen versetzt (tokens.planzeichen.mindestmassFrei).
    const geblaeseRichtung = entlangX ? geblaese.z : geblaese.x;
    const geblaeseEnde_m = geblaeseRichtung > 0 ? (entlangX ? r.maxZ_m : r.maxX_m) : (entlangX ? r.minZ_m : r.minX_m);
    const quer_m = geblaeseEnde_m - geblaeseRichtung * pz.abstandsmassAbstand_m;
    aus.push(masslinie('mindestmassFrei', punkt(nah_m, quer_m), punkt(nah_m + richtung * p6.frei_m, quer_m),
      alsMass(p6.frei_m), pz.mindestmassFrei, { geraetIndex: index }));
  }
  return aus;
}

/**
 * Alles, was zum ausgewählten Gerät gehört.
 * @param {import('../logik/konfiguration.js').Konfiguration} konfig
 * @param {number} index
 * @returns {import('three').Object3D[]}  Namen `auswahlKontur`, `bodenrahmen`, `abstandsmass`, `zugeordnetRahmen`,
 *   `mindestmassText`, `mindestmassFrei`
 */
export function baueAuswahl(konfig, index) {
  const liste = geraeteListe(konfig);
  const teil = geraeteTeile(konfig)[index];
  const flaeche = geraetGrundflaeche(liste[index]);
  const aus = [
    linienAus('auswahlKontur', kastenKanten(flaeche, teil.hoehe_m), g3.auswahl),
    musterLinie(ecken(flaeche, HOEHE_M), [], g3.auswahl, { geschlossen: true, name: 'bodenrahmen' }),
    ...abstandsmasse(konfig, index),
  ];
  if (teil.typ !== 'kessel') return aus;

  const zugeordnet = zuordnung(konfig).find((z) => z.kessel === index);
  for (const j of [zugeordnet.multizyklon, zugeordnet.aschebehaelter]) {
    if (j === null) continue;
    aus.push(musterLinie(ecken(geraetGrundflaeche(liste[j]), HOEHE_M), [g3.auswahlZugeordnet.strich_px, g3.auswahlZugeordnet.luecke_px],
      g3.auswahlZugeordnet, { geschlossen: true, name: 'zugeordnetRahmen' }));
  }
  aus.push(...mindestmass(konfig, index));
  return aus;
}

/**
 * Rot gestrichelte Linie rund um jedes Gerät, das höher ist als die lichte Raumhöhe (P2), mit Beschriftung.
 * @param {import('../logik/konfiguration.js').Konfiguration} konfig
 * @returns {Group[]}  Name `hoehenlinie`, `userData { geraetIndex }`
 */
export function baueHoehenlinien(konfig) {
  const liste = geraeteListe(konfig);
  return hoehenPruefung(konfig).filter((h) => !h.ok).map((h) => {
    const f = geraetGrundflaeche(liste[h.index]);
    const u = pz.hoehenlinieUeberstand_m;
    const rahmen = { minX_m: f.minX_m - u, maxX_m: f.maxX_m + u, minZ_m: f.minZ_m - u, maxZ_m: f.maxZ_m + u };
    const linie = musterLinie(ecken(rahmen, h.lichteHoehe_m), [pz.hoehenlinie.strich_px, pz.hoehenlinie.luecke_px], pz.hoehenlinie,
      { geschlossen: true, name: 'linie' });
    const text = beschriftung('hoehenText', `lichte Höhe ${formatiereLaenge(h.lichteHoehe_m)}`, pz.hoehenlinie);
    text.position.set(rahmen.minX_m, h.lichteHoehe_m, rahmen.maxZ_m);
    richteAus(text, 'ueber', 0);
    const gruppe = new Group();
    gruppe.name = 'hoehenlinie';
    gruppe.userData.geraetIndex = h.index;
    gruppe.add(linie, text);
    return gruppe;
  });
}

/**
 * Rotes Geister-Gerät an der abgewiesenen Zeigerposition: Grundfläche gefüllt, Kontur rot, unbeleuchtet.
 * @param {Rechteck} flaeche
 * @returns {Group}  Name `geraetGeist`
 */
export function baueAbgewiesenesGeraet(flaeche) {
  const geometrie = new PlaneGeometry(flaeche.maxX_m - flaeche.minX_m, flaeche.maxZ_m - flaeche.minZ_m);
  geometrie.rotateX(-Math.PI / 2);
  geometrie.translate((flaeche.minX_m + flaeche.maxX_m) / 2, HOEHE_M, (flaeche.minZ_m + flaeche.maxZ_m) / 2);
  const fuellung = new Mesh(geometrie, new MeshBasicMaterial({
    color: farbe(g3.abgewiesen), transparent: true, opacity: g3.abgewiesen.deckkraft, depthWrite: false,
  }));
  fuellung.name = 'fuellung';
  const gruppe = new Group();
  gruppe.name = 'geraetGeist';
  gruppe.add(fuellung, musterLinie(ecken(flaeche, HOEHE_M), [], g3.abgewiesen, { geschlossen: true, name: 'kontur' }));
  return gruppe;
}
