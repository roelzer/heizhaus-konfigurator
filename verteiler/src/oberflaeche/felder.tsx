/** Eingabefelder mit deutschem Zahlenformat (Komma, Tausenderpunkt). */
import { NumberInput, Select, Switch, TextInput } from '@mantine/core';
import { useState } from 'react';

/** Zwischenstand beim Tippen → Zahl. Mantine meldet unfertige Eingaben als Text mit Punkt („12.“); leer oder „-“ = keine Zahl. */
export function zahlAusEingabe(x: string | number): number | null {
  if (typeof x === 'number') return Number.isFinite(x) ? x : null;
  if (!/\d/.test(x)) return null;
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
}

/**
 * Beim Tippen zeigt das Feld genau den getippten Text, auch wenn der gerechnete Wert schon begrenzt wurde
 * (sonst wird aus „0,63“ bei Untergrenze 0,1 ein „0,16“). Beim Verlassen erscheint wieder der gültige Wert.
 */
function useEingabe(wert: number | null) {
  const [text, setText] = useState<string | number | null>(null);
  return {
    anzeige: text ?? wert ?? '',
    setText: (x: string | number) => setText(x),
    fokus: { onFocus: () => setText(wert ?? ''), onBlur: () => setText(null) },
  };
}

export function Zahl(p: { label: string; wert: number; aendern: (x: number) => void; einheit?: string; min?: number; max?: number; schritt?: number; nachkomma?: number; beschreibung?: string; deaktiviert?: boolean }) {
  const { anzeige, setText, fokus } = useEingabe(p.wert);
  return (
    <NumberInput
      label={p.label} description={p.beschreibung} value={anzeige} {...fokus} min={p.min} max={p.max} step={p.schritt ?? 1}
      decimalSeparator="," allowedDecimalSeparators={[',']} thousandSeparator="." decimalScale={p.nachkomma ?? 0} rightSection={p.einheit ? <span style={{ fontSize: 13, color: 'var(--ep-nebentext)', paddingRight: 8 }}>{p.einheit}</span> : undefined}
      rightSectionWidth={p.einheit ? 52 : undefined} size="sm" disabled={p.deaktiviert}
      onChange={(x) => { setText(x); const n = zahlAusEingabe(x); if (n !== null) p.aendern(n); }}
    />
  );
}

/** Zahl, die auch leer sein darf: leer heißt „nicht bekannt“ bzw. „automatisch“, nicht 0. */
export function ZahlOderLeer(p: { label: string; wert: number | undefined; aendern: (x: number | null) => void; einheit?: string; max: number; min?: number; platzhalter: string; nachkomma?: number; beschreibung?: string }) {
  const { anzeige, setText, fokus } = useEingabe(p.wert ?? null);
  return (
    <NumberInput
      label={p.label} description={p.beschreibung} placeholder={p.platzhalter} value={anzeige} {...fokus} min={p.min ?? 0} max={p.max} allowNegative={false}
      decimalSeparator="," allowedDecimalSeparators={[',']} thousandSeparator="." decimalScale={p.nachkomma ?? 2} size="sm"
      rightSection={p.einheit ? <span style={{ fontSize: 13, color: 'var(--ep-nebentext)', paddingRight: 8 }}>{p.einheit}</span> : undefined} rightSectionWidth={p.einheit ? 52 : undefined}
      onChange={(x) => { setText(x); p.aendern(zahlAusEingabe(x)); }}
    />
  );
}

export function Wahl<T extends string>(p: { label: string; wert: T; aendern: (x: T) => void; optionen: { value: T; label: string }[]; beschreibung?: string }) {
  return <Select label={p.label} description={p.beschreibung} value={p.wert} data={p.optionen} allowDeselect={false} size="sm" onChange={(x) => x && p.aendern(x as T)} />;
}

export function Schalter(p: { label: string; wert: boolean; aendern: (x: boolean) => void }) {
  return <Switch label={p.label} checked={p.wert} onChange={(e) => p.aendern(e.currentTarget.checked)} size="sm" />;
}

export function Text(p: { label: string; wert: string; aendern: (x: string) => void; max?: number }) {
  return <TextInput label={p.label} value={p.wert} maxLength={p.max ?? 60} size="sm" onChange={(e) => p.aendern(e.currentTarget.value)} />;
}

export const mm = (x: number) => `${Math.round(x).toLocaleString('de-DE')} mm`;
export const zahl = (x: number, n = 1) => x.toLocaleString('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n });
/** kvs-Werte ungerundet: 0,63 bleibt 0,63, 63 bleibt 63 */
export const kvsText = (x: number) => x.toLocaleString('de-DE', { maximumFractionDigits: 2 });
export const euro = (x: number | null) => (x === null ? '–' : x.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }));
