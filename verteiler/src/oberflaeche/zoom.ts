/** Rechnen für Vergrößern und Verschieben einer Zeichnung (Finger, Mausrad, Knöpfe); ohne Oberfläche, damit prüfbar. */
export interface Ausschnitt { k: number; x: number; y: number }
export const GANZ: Ausschnitt = { k: 1, x: 0, y: 0 };
export const ZOOM_MAX = 12;

const klemme = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Hält das Blatt im Fenster: Es kann nicht aus dem Bild geschoben werden. */
export function begrenze(a: Ausschnitt, breite: number, hoehe: number): Ausschnitt {
  const k = klemme(a.k, 1, ZOOM_MAX);
  // „+ 0“ macht aus -0 eine 0
  return { k, x: klemme(a.x, breite * (1 - k), 0) + 0, y: klemme(a.y, hoehe * (1 - k), 0) + 0 };
}

/** Vergrößert um den Faktor; der Punkt (px, py) unter Finger oder Mauszeiger bleibt an seiner Stelle. */
export function zoomeUm(a: Ausschnitt, faktor: number, px: number, py: number, breite: number, hoehe: number): Ausschnitt {
  const k = klemme(a.k * faktor, 1, ZOOM_MAX);
  const f = k / a.k;
  return begrenze({ k, x: px - (px - a.x) * f, y: py - (py - a.y) * f }, breite, hoehe);
}
