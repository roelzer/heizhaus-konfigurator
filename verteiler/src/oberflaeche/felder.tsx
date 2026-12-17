/** Eingabefelder mit deutschem Zahlenformat (Komma, Tausenderpunkt). */
import { NumberInput, Select, Switch, TextInput } from '@mantine/core';

export function Zahl(p: { label: string; wert: number; aendern: (x: number) => void; einheit?: string; min?: number; max?: number; schritt?: number; nachkomma?: number; beschreibung?: string; deaktiviert?: boolean }) {
  return (
    <NumberInput
      label={p.label} description={p.beschreibung} value={p.wert} min={p.min} max={p.max} step={p.schritt ?? 1}
      decimalSeparator="," thousandSeparator="." decimalScale={p.nachkomma ?? 0} rightSection={p.einheit ? <span style={{ fontSize: 13, color: 'var(--ep-nebentext)', paddingRight: 8 }}>{p.einheit}</span> : undefined}
      rightSectionWidth={p.einheit ? 52 : undefined} size="sm" disabled={p.deaktiviert}
      onChange={(x) => { const n = typeof x === 'number' ? x : Number(String(x).replace(/\./g, '').replace(',', '.')); if (Number.isFinite(n)) p.aendern(n); }}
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
export const euro = (x: number | null) => (x === null ? '–' : x.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }));
