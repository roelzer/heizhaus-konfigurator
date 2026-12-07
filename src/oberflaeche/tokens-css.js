// Design-Tokens als CSS-Variablen (ARCHITEKTUR.md AE-13): nur über style.setProperty am Wurzelelement,
// kein erzeugtes <style>, kein style-Attribut als Text. stil.css liest ausschließlich var(--…).
import tokens from '../../design/tokens.json';

/** Felder, die in tokens.json nur beschreiben (mit „$“) und keine Werte sind. */
const istBeschreibung = (name) => name.startsWith('$');

/**
 * Alle Variablen als Liste [Name, Wert].
 * @returns {Array<[string, string]>}
 */
export function tokenVariablen() {
  const aus = [];
  for (const [name, eintrag] of Object.entries(tokens.farbe)) {
    if (!istBeschreibung(name)) aus.push([`--farbe-${name}`, eintrag.wert]);
  }
  for (const name of ['hintergrund', 'platte', 'wand', 'wandKante', 'fokus3d']) {
    aus.push([`--szene-${name}`, tokens.szene3d[name].wert]);
  }
  for (const name of ['familieText', 'familieZahl', 'zahlenTabellarisch']) {
    aus.push([`--schrift-${name}`, tokens.schrift[name].wert]);
  }
  for (const [name, wert] of Object.entries(tokens.schrift.schnitt)) aus.push([`--schrift-schnitt-${name}`, String(wert)]);
  for (const [name, g] of Object.entries(tokens.schrift.groesse)) {
    aus.push([`--schrift-${name}-px`, `${g.px}px`]);
    // Nicht jede Größe hat Zeile und Schnitt (z. B. eingabeHandy); fehlende Werte gibt es nicht als Variable.
    if (g.zeile !== undefined) aus.push([`--schrift-${name}-zeile`, `${g.zeile}px`]);
    if (g.schnitt !== undefined) aus.push([`--schrift-${name}-schnitt`, String(g.schnitt)]);
    if (g.laufweite) aus.push([`--schrift-${name}-laufweite`, g.laufweite]);
  }
  for (const [name, wert] of Object.entries(tokens.abstand)) {
    if (!istBeschreibung(name)) aus.push([`--abstand-${name}`, `${wert}px`]);
  }
  for (const [name, wert] of Object.entries(tokens.masse)) {
    if (name.endsWith('_px')) aus.push([`--masse-${name}`, `${wert}px`]);
  }
  for (const [name, wert] of Object.entries(tokens.radius)) {
    if (!istBeschreibung(name)) aus.push([`--radius-${name}`, `${wert}px`]);
  }
  for (const [name, wert] of Object.entries(tokens.schatten)) {
    if (!istBeschreibung(name)) aus.push([`--schatten-${name}`, wert]);
  }
  for (const [name, wert] of Object.entries(tokens.bewegung)) {
    if (name.endsWith('_ms')) aus.push([`--bewegung-${name}`, `${wert}ms`]);
  }
  aus.push(['--bewegung-kurve', tokens.bewegung.kurve]);
  for (const [name, wert] of Object.entries(tokens.ebene)) aus.push([`--ebene-${name}`, String(wert)]);
  const m = tokens.masse;
  // Szenenhöhe am Handy laut $szeneHoeheHandy: clamp(Min, svh, Max).
  aus.push(['--szene-hoehe-handy', `clamp(${m.szeneHoeheHandyMin_px}px, ${m.szeneHoeheHandy_svh}svh, ${m.szeneHoeheHandyMax_px}px)`]);
  return aus;
}

/**
 * Setzt alle Token-Variablen am Wurzelelement des Dokuments.
 * @returns {void}
 */
export function setzeTokenVariablen() {
  const stil = document.documentElement.style;
  for (const [name, wert] of tokenVariablen()) stil.setProperty(name, wert);
}
