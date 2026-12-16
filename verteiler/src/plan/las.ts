/** LAS-Punktwolke (unkomprimiert, Version 1.0–1.4, Punktformate 0–10) lesen; höchstens maxPunkte, gleichmäßig ausgedünnt. Rein. */
/** punkte relativ zu min (Ursprung), min/max in absoluten Koordinaten */
export interface Punktwolke { punkte: Float32Array; anzahl: number; min: [number, number, number]; max: [number, number, number] }

export function liesLas(puffer: ArrayBuffer, maxPunkte = 2_000_000): Punktwolke {
  const dv = new DataView(puffer);
  if (puffer.byteLength < 227 || String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3)) !== 'LASF') throw new Error('Keine LAS-Datei (LAZ bitte vorher entpacken).');
  const versatz = dv.getUint32(96, true);
  const format = dv.getUint8(104) & 0x3f;
  const laenge = dv.getUint16(105, true);
  let anzahl = dv.getUint32(107, true);
  const minor = dv.getUint8(25);
  if (anzahl === 0 && minor >= 4 && puffer.byteLength >= 255) anzahl = Number(dv.getBigUint64(247, true));
  if (format > 10 || laenge < 12) throw new Error('Unbekanntes LAS-Punktformat.');
  const sk = [dv.getFloat64(131, true), dv.getFloat64(139, true), dv.getFloat64(147, true)];
  const off = [dv.getFloat64(155, true), dv.getFloat64(163, true), dv.getFloat64(171, true)];
  const verfuegbar = Math.floor((puffer.byteLength - versatz) / laenge);
  anzahl = Math.min(anzahl, verfuegbar);
  const schritt = Math.max(1, Math.ceil(anzahl / maxPunkte));
  const n = Math.floor(anzahl / schritt);
  // Erst in doppelter Genauigkeit lesen und das Minimum bestimmen, dann relativ dazu in Float32 ablegen
  // (Landeskoordinaten wie 5.400.000 m würden in Float32 auf 0,5 m gerastert).
  const roh = new Float64Array(n * 3);
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) {
    const o = versatz + i * schritt * laenge;
    // LAS: x, y horizontal, z oben → Szene: x, y(oben)=z, z=-y
    const x = dv.getInt32(o, true) * sk[0] + off[0];
    const y = dv.getInt32(o + 4, true) * sk[1] + off[1];
    const z = dv.getInt32(o + 8, true) * sk[2] + off[2];
    const p = [x, z, -y];
    for (let k = 0; k < 3; k++) { roh[i * 3 + k] = p[k]; min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
  }
  const punkte = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) punkte[i] = roh[i] - min[i % 3];
  return { punkte, anzahl: n, min, max };
}
