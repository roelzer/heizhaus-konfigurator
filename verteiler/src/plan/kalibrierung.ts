/** Maßstab und Messen im Plan (rein). Punkte in Szenen-Metern (x, z) bzw. Planeinheiten. */
export type Punkt = [number, number];

export const abstand = (a: Punkt, b: Punkt) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/**
 * Neuer Maßstab, wenn zwei angeklickte Punkte (gemessen mit dem alten Maßstab) in Wirklichkeit `soll_m` auseinander liegen.
 * Gibt den Faktor zurück, mit dem der bisherige Maßstab multipliziert wird.
 */
export function kalibrierFaktor(a: Punkt, b: Punkt, soll_m: number): number {
  const ist = abstand(a, b);
  if (!(ist > 1e-9) || !(soll_m > 0) || !Number.isFinite(soll_m)) throw new Error('Bitte zwei verschiedene Punkte und eine Strecke größer 0 angeben.');
  return soll_m / ist;
}

/** Deutsche Zahleneingabe: „3,5“, „1.250,5“, „1.000“ (= tausend). Mehrdeutiges wie „1,250“ bei Metern gilt als 1,25. */
export function liesZahl(text: string): number {
  const t = text.trim().replace(/\s/g, '');
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) return parseFloat(t.replace(/\./g, '').replace(',', '.'));
  if (/^-?\d+(,\d+)?$/.test(t)) return parseFloat(t.replace(',', '.'));
  if (/^-?\d+\.\d{1,2}$/.test(t)) return parseFloat(t); // „3.5“ (Punkt als Komma, eindeutig, da keine 3 Stellen)
  return NaN; // z. B. „1.2.3“ oder „1.25,5“
}
