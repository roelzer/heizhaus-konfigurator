// Wartungs- und Bedienflächen der Kessel als Flächen am Boden (DESIGN.md §14, A18): Fläche mit
// gestricheltem Rand und Schraffur, Wandstreifen als Kreuzschraffur, Mindestmaß-Fläche nur als Kontur,
// verstellte Teile rot. Lage und Verstellung kommen fertig aus der Logik (`wartungsflaechen`).
import { Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import tokens from '../../design/tokens.json';
import { wartungsflaechen } from '../logik/aufstellung.js';
import { musterLinie, schraffur } from './linien.js';
import { farbe } from './koerper.js';

const w3 = tokens.wartung3d;
/** Wartungsflächen des ausgewählten Geräts: Deckkraft × 2 (DESIGN.md §13 H2). */
const AUSGEWAEHLT_DECKKRAFT_FAKTOR = 2;

/** @typedef {import('../logik/aufstellung.js').Rechteck} Rechteck */

/** Füllung eines Rechtecks am Boden in Höhe `y_m`; unbeleuchtet, schreibt nicht in den Tiefenpuffer. */
function fuellung(rechteck, y_m, token, name, deckkraftFaktor = 1) {
  const geometrie = new PlaneGeometry(rechteck.maxX_m - rechteck.minX_m, rechteck.maxZ_m - rechteck.minZ_m);
  geometrie.rotateX(-Math.PI / 2);
  geometrie.translate((rechteck.minX_m + rechteck.maxX_m) / 2, y_m, (rechteck.minZ_m + rechteck.maxZ_m) / 2);
  const mesh = new Mesh(geometrie, new MeshBasicMaterial({
    color: farbe(token), transparent: true, opacity: token.deckkraft * deckkraftFaktor, depthWrite: false,
  }));
  mesh.name = name;
  return mesh;
}

function ecken(r, y_m) {
  return [[r.minX_m, y_m, r.minZ_m], [r.maxX_m, y_m, r.minZ_m], [r.maxX_m, y_m, r.maxZ_m], [r.minX_m, y_m, r.maxZ_m]];
}

function gruppe(name, userData, ...kinder) {
  const g = new Group();
  g.name = name;
  Object.assign(g.userData, userData);
  g.add(...kinder);
  return g;
}

/**
 * Alle Teile der Wartungsflächen: je Fläche eine Gruppe, dazu Wandstreifen und verstellte Teile.
 * @param {import('../logik/konfiguration.js').Konfiguration} konfig
 * @param {number | null} [ausgewaehlt]  Gerät, dessen Flächen doppelt so deckend gezeichnet werden (DESIGN.md §13 H2)
 * @returns {Group[]}  Namen `wartungsflaeche`, `wandstreifen`, `mindestmass`, `wartung-verstellt`
 */
export function baueWartungsflaechen(konfig, ausgewaehlt = null) {
  const y_m = w3.hoehe_m;
  const aus = [];
  for (const f of wartungsflaechen(konfig)) {
    const kennung = { geraetIndex: f.index, art: f.art };
    const kraeftig = f.index === ausgewaehlt ? AUSGEWAEHLT_DECKKRAFT_FAKTOR : 1;
    if (f.art === 'mindestmass') {
      // Verstellt = Gang unter dem Mindestmaß (P6): rote Kontur.
      const token = f.verstellt.length > 0 ? w3.mindestmassUnterschritten : w3.mindestmass;
      aus.push(gruppe('mindestmass', kennung,
        musterLinie(ecken(f.rechteck, y_m), w3.mindestmass.muster_px, token, { geschlossen: true, name: 'kontur' })));
      continue;
    }
    aus.push(gruppe('wartungsflaeche', kennung,
      fuellung(f.rechteck, y_m, w3.flaeche, 'fuellung', kraeftig),
      schraffur(f.rechteck, y_m, w3.schraffur.abstand_m, [45], w3.schraffur, { name: 'schraffur' }),
      musterLinie(ecken(f.rechteck, y_m), [w3.rand.strich_px, w3.rand.luecke_px], w3.rand, { geschlossen: true, name: 'rand' })));

    if (f.wandstreifen !== undefined) {
      const streifenY_m = y_m + w3.wandstreifen.hoeheUeberFlaeche_m;
      aus.push(gruppe('wandstreifen', kennung,
        fuellung(f.wandstreifen, streifenY_m, w3.wandstreifen, 'fuellung', kraeftig),
        schraffur(f.wandstreifen, streifenY_m, w3.wandstreifen.schraffurAbstand_m, w3.wandstreifen.schraffurWinkel_grad,
          w3.wandstreifen, { name: 'schraffur' }),
        musterLinie(ecken(f.wandstreifen, streifenY_m), [], w3.wandstreifen, { geschlossen: true, name: 'rand' })));
    }

    for (const v of f.verstellt) {
      const verstelltY_m = y_m + 2 * w3.wandstreifen.hoeheUeberFlaeche_m;
      aus.push(gruppe('wartung-verstellt', { ...kennung, durch: v.durch },
        fuellung(v.rechteck, verstelltY_m, w3.blockiert, 'fuellung'),
        schraffur(v.rechteck, verstelltY_m, w3.schraffur.abstand_m, [45], w3.blockiert, { name: 'schraffur' })));
    }
  }
  return aus;
}
