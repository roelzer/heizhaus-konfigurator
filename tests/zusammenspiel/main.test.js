// @vitest-environment jsdom
// Zusammenspiel (Bauplan P6): das echte src/main.js mit der echten 3D-Ansicht. jsdom kann kein WebGL;
// erwartet wird deshalb die Ersatzfläche, ein bedienbares Schema und ein gesperrter Export (AE-9).
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { setzeMatchMedia } from './hilfen.js';

const fehlerImFenster = [];
const konsolenFehlerAufrufe = [];
let konsolenFehler;
window.addEventListener('error', (ereignis) => { fehlerImFenster.push(ereignis.error ?? ereignis.message); });

const mitKennung = (name) => [...document.querySelectorAll('[data-test]')].filter((el) => el.dataset.test === name);
const $ = (name) => mitKennung(name)[0] ?? null;
const warte = () => new Promise((r) => { setTimeout(r, 0); });

beforeAll(async () => {
  setzeMatchMedia();
  // Ohne WebGL protokollieren three.js und die Oberfläche je einen Fehler. Die Meldungen werden
  // aufgefangen und im Test test_ae9_fehler_protokolliert geprüft (nicht nur stummgeschaltet).
  // Eigene Liste, weil Vitest den Aufruf-Verlauf von Spionen vor jedem Test leert.
  konsolenFehler = vi.spyOn(console, 'error').mockImplementation((...args) => { konsolenFehlerAufrufe.push(args); });
  // Ein Browser ohne WebGL liefert für die Zeichenfläche `null`; jsdom würde dazu nur eine
  // „Not implemented“-Meldung ausgeben. Das Ergebnis für three.js ist dasselbe.
  HTMLCanvasElement.prototype.getContext = () => null;
  history.replaceState(null, '', '/');
  document.body.innerHTML = '<div id="app"></div>';
  await import('../../src/main.js');
  await warte();
});

afterAll(() => {
  konsolenFehler.mockRestore();
});

describe('main.js mit echter 3D-Ansicht ohne WebGL (AE-9)', () => {
  it('test_ae9_ersatzflaeche: Ersatzfläche „keinWebgl“ statt 3D-Ansicht', () => {
    const ersatz = $('ersatzflaeche');
    expect(ersatz).not.toBeNull();
    expect(ersatz.dataset.art).toBe('keinWebgl');
    expect(ersatz.textContent).toContain('3D-Ansicht nicht verfügbar');
    expect($('ansicht').querySelector('canvas')).toBeNull();
  });

  it('test_ae9_schema_bedienbar: Wand im Grundriss setzen wirkt auf Zähler und Adresse', () => {
    expect(mitKennung('kante-vorne-0')).toHaveLength(1);
    $('kante-vorne-0').click();
    expect($('kante-vorne-0').getAttribute('aria-pressed')).toBe('true');
    expect($('zeile-waende').querySelector('td').textContent).toBe('1 / 6');
    expect(window.location.hash).toBe('#v=1&r=2x1&w=vorne-0&d=0');
  });

  it('test_ae9_export_gesperrt: beide Export-Knöpfe gesperrt, mit Begründung', () => {
    expect($('png-knopf').disabled).toBe(true);
    expect($('pdf-knopf').disabled).toBe(true);
    expect(document.body.textContent).toContain('Bild-Export braucht die 3D-Ansicht.');
  });

  it('test_ae9_keine_ausnahme: beim Start und Bedienen ist kein Fehler unbehandelt geblieben', async () => {
    await warte();
    expect(fehlerImFenster).toEqual([]);
  });

  it('test_ae9_fehler_protokolliert: genau ein Oberflächen-Fehler „3D-Ansicht nicht verfügbar“ mit Ursache, sonst nur three.js zu WebGL', () => {
    const aufrufe = konsolenFehlerAufrufe;
    const vonOberflaeche = aufrufe.filter((a) => a[0] === '3D-Ansicht nicht verfügbar:');
    expect(vonOberflaeche).toHaveLength(1);
    const [, fehler] = vonOberflaeche[0];
    expect(fehler).toBeInstanceOf(Error);
    expect(fehler.message).toBe('3D-Ansicht nicht möglich: Dieser Browser kann kein WebGL.');
    // Alle übrigen Fehlermeldungen stammen von three.js und betreffen den WebGL-Kontext (Wortlaut gehört three.js).
    const uebrige = aufrufe.filter((a) => a[0] !== '3D-Ansicht nicht verfügbar:');
    expect(uebrige).toHaveLength(1);
    expect(String(uebrige[0][0])).toContain('WebGL context');
  });
});
