// @vitest-environment jsdom
/** Tippt wirklich Zeichen für Zeichen: Begrenzung und Komma dürfen die laufende Eingabe nicht verändern. */
import { MantineProvider } from '@mantine/core';
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Zahl, ZahlOderLeer } from '../src/oberflaeche/felder';

let root: Root;
let wert: number | null;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  document.body.innerHTML = '<div id="w"></div>';
  root = createRoot(document.getElementById('w')!);
});
afterEach(() => { act(() => root.unmount()); vi.unstubAllGlobals(); });

function Probe({ leer, start }: { leer: boolean; start: number | null }) {
  const [x, setX] = useState<number | null>(start);
  wert = x;
  // Untergrenze wie im Kern: greift bei jeder Änderung
  const setze = (n: number | null) => setX(n === null ? null : Math.max(leer ? 0.1 : 3, n));
  return <MantineProvider>{leer ? <ZahlOderLeer label="kvs" wert={x ?? undefined} max={2000} platzhalter="auto" aendern={setze} /> : <Zahl label="K" wert={x ?? 0} nachkomma={1} aendern={setze} />}</MantineProvider>;
}
function tippe(text: string): HTMLInputElement {
  const e = document.querySelector('input')!;
  const setzen = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  const eingabe = (t: string) => act(() => { setzen.call(e, t); e.setSelectionRange(t.length, t.length); e.dispatchEvent(new Event('input', { bubbles: true })); });
  act(() => e.focus());
  eingabe('');
  for (const z of text) eingabe(e.value + z);
  return e;
}

it.each([['0,63', 0.63], ['0,4', 0.4], ['12,5', 12.5], ['1.250,5', 1250.5], ['1.000', 1000], ['', null]])('leeres Feld erlaubt: %s', (text, soll) => {
  act(() => root.render(<Probe leer start={null} />));
  tippe(text);
  expect(wert).toBe(soll);
});
it('Untergrenze 3: „15“ bleibt 15, geleertes Feld zeigt nach dem Verlassen den gültigen Wert', () => {
  act(() => root.render(<Probe leer={false} start={20} />));
  tippe('15');
  expect(wert).toBe(15);
  const e = tippe('');
  act(() => e.blur());
  expect(e.value).toBe('15');
});
