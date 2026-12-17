/** Rückgängig/Wiederholen als reiner Zustand. */
export interface Verlauf<T> { vorher: T[]; jetzt: T; nachher: T[] }
export const VERLAUF_GRENZE = 200;

export function starteVerlauf<T>(jetzt: T): Verlauf<T> { return { vorher: [], jetzt, nachher: [] }; }

export function schritt<T>(h: Verlauf<T>, neu: T): Verlauf<T> {
  if (neu === h.jetzt) return h;
  const vorher = [...h.vorher, h.jetzt];
  if (vorher.length > VERLAUF_GRENZE) vorher.shift();
  return { vorher, jetzt: neu, nachher: [] };
}
export function rueckgaengig<T>(h: Verlauf<T>): Verlauf<T> {
  if (!h.vorher.length) return h;
  return { vorher: h.vorher.slice(0, -1), jetzt: h.vorher[h.vorher.length - 1], nachher: [h.jetzt, ...h.nachher] };
}
export function wiederholen<T>(h: Verlauf<T>): Verlauf<T> {
  if (!h.nachher.length) return h;
  return { vorher: [...h.vorher, h.jetzt], jetzt: h.nachher[0], nachher: h.nachher.slice(1) };
}
