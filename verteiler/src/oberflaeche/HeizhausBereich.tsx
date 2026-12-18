/** Bedienfeld „Heizhaus aus dem Plan“ im Kundenplan: erkennen, prüfen, korrigieren, Verteiler aufstellen. */
import { ActionIcon, Alert, Anchor, Button, Divider, Group, Loader, NumberInput, Stack, Text } from '@mantine/core';
import { IconArrowBackUp, IconBuildingFactory2, IconTrash } from '@tabler/icons-react';
import type { Heizhaus } from '../kern/heizhaus';

const m = (mm: number) => (mm / 1000).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const OEFFNUNG_NAME = { tor: 'Tor', tuer: 'Tür', durchbruch: 'Durchbruch' } as const;

export function HeizhausBereich({ hh, istPdf, ausDatei = false, rueckweg = null, nurLesen, erkennt, aufstellText, onErkennen, onAendern, onAufstellen, onEntfernen }: {
  hh: Heizhaus | null; istPdf: boolean; nurLesen: boolean; erkennt: string | null; aufstellText: string | null;
  /** Plan ist eine Heizhaus-Datei aus dem Heizhaus-Konfigurator: übernehmen statt erkennen */
  ausDatei?: boolean;
  /** Link zurück zum Heizhaus-Konfigurator (gleiche Adresse) */
  rueckweg?: string | null;
  onErkennen: () => void; onAendern: (h: Heizhaus) => void; onAufstellen: () => void; onEntfernen: () => void;
}) {
  const mm = (x: number | string) => (typeof x === 'number' && Number.isFinite(x) ? Math.round(x * 1000) : null);
  return (
    <>
      <Divider label={ausDatei ? 'Heizhaus aus dem Heizhaus-Konfigurator' : 'Heizhaus aus dem Plan'} labelPosition="left" />
      {!hh && !ausDatei && <Text size="xs" c="dimmed">Liest Wände, Maße, Raumhöhe, Tore, Kessel und Puffer aus dem PDF und baut das Heizhaus in 3D. Der Verteiler wird an eine freie Wand gestellt.</Text>}
      <Button variant={hh ? 'default' : 'light'} leftSection={<IconBuildingFactory2 size={16} />} disabled={nurLesen || !(istPdf || ausDatei) || !!erkennt} onClick={onErkennen}>
        {ausDatei ? (hh ? 'Neu übernehmen' : 'Heizhaus übernehmen') : hh ? 'Neu erkennen' : 'Heizhaus erkennen'}
      </Button>
      {!istPdf && !ausDatei && <Text size="xs" c="dimmed">Geht mit PDF-Plänen (Grundriss oder Werkstattplan mit Raumansicht) und Heizhaus-Dateien aus dem Heizhaus-Konfigurator.</Text>}
      {rueckweg && <Anchor size="sm" href={rueckweg} target="_blank" rel="noopener noreferrer"><Group gap={4}><IconArrowBackUp size={16} />Heizhaus im Heizhaus-Konfigurator öffnen</Group></Anchor>}
      {erkennt && <Group gap="xs"><Loader size="xs" /><Text size="xs">{erkennt}</Text></Group>}
      {hh && (
        <Stack gap={6}>
          <Text size="xs" c="dimmed">{hh.quelle}</Text>
          {hh.raeume.map((r, i) => (
            <Text key={i} size="sm">{r.name}: <strong>{m(r.max[0] - r.min[0])} × {m(r.max[1] - r.min[1])} m</strong>{i === hh.verteilerRaum ? ' (Verteiler)' : ''}</Text>
          ))}
          <NumberInput size="xs" label="Raumhöhe (m)" value={hh.hoehe_mm / 1000} decimalScale={2} decimalSeparator="," min={1} max={30} step={0.1} disabled={nurLesen}
            onChange={(x) => { const v = mm(x); if (v && v >= 1000 && v <= 30000) onAendern({ ...hh, hoehe_mm: v }); }} />
          {hh.oeffnungen.length > 0 && <Text size="xs" fw={600}>Öffnungen</Text>}
          {hh.oeffnungen.map((o, i) => (
            <Group key={i} gap={4} wrap="nowrap" align="end">
              <Text size="xs" style={{ flex: 2 }}>{OEFFNUNG_NAME[o.art]}</Text>
              <NumberInput size="xs" aria-label={`${OEFFNUNG_NAME[o.art]} Breite (m)`} label={i === 0 ? 'B (m)' : undefined} value={o.breite_mm / 1000} decimalScale={2} decimalSeparator="," min={0.1} step={0.05} disabled={nurLesen} style={{ flex: 1 }}
                onChange={(x) => { const v = mm(x); if (v && v >= 100) onAendern({ ...hh, oeffnungen: hh.oeffnungen.map((y, k) => (k === i ? { ...y, breite_mm: v } : y)) }); }} />
              <NumberInput size="xs" aria-label={`${OEFFNUNG_NAME[o.art]} Höhe (m)`} label={i === 0 ? 'H (m)' : undefined} value={o.hoehe_mm / 1000} decimalScale={2} decimalSeparator="," min={0.1} step={0.05} disabled={nurLesen} style={{ flex: 1 }}
                onChange={(x) => { const v = mm(x); if (v && v >= 100) onAendern({ ...hh, oeffnungen: hh.oeffnungen.map((y, k) => (k === i ? { ...y, hoehe_mm: v } : y)) }); }} />
              {!nurLesen && <ActionIcon variant="subtle" color="red" aria-label={`${OEFFNUNG_NAME[o.art]} löschen`} onClick={() => onAendern({ ...hh, oeffnungen: hh.oeffnungen.filter((_, k) => k !== i) })}><IconTrash size={14} /></ActionIcon>}
            </Group>
          ))}
          {hh.objekte.length > 0 && <Text size="xs" fw={600}>Einbauten</Text>}
          {hh.objekte.map((o, i) => (
            <Group key={i} gap={4} wrap="nowrap" align="end">
              <Text size="xs" style={{ flex: 2 }} lineClamp={2}>{o.name}</Text>
              <NumberInput size="xs" aria-label={`${o.name} Höhe (m)`} label={i === 0 ? 'H (m)' : undefined} value={o.hoehe_mm / 1000} decimalScale={2} decimalSeparator="," min={0.05} step={0.1} disabled={nurLesen} style={{ flex: 1 }}
                onChange={(x) => { const v = mm(x); if (v && v >= 50) onAendern({ ...hh, objekte: hh.objekte.map((y, k) => (k === i ? { ...y, hoehe_mm: v } : y)) }); }} />
              {!nurLesen && <ActionIcon variant="subtle" color="red" aria-label={`${o.name} löschen`} onClick={() => onAendern({ ...hh, objekte: hh.objekte.filter((_, k) => k !== i) })}><IconTrash size={14} /></ActionIcon>}
            </Group>
          ))}
          {hh.hinweise.length > 0 && (
            <Alert color="yellow" p="xs" title="Bitte prüfen">
              <Stack gap={2}>{hh.hinweise.map((t, i) => <Text key={i} size="xs">• {t}</Text>)}</Stack>
            </Alert>
          )}
          {aufstellText && <Text size="xs" c="dimmed">Verteiler steht: {aufstellText}</Text>}
          {!nurLesen && (
            <Group grow>
              <Button size="xs" variant="light" onClick={onAufstellen}>Verteiler an freie Wand</Button>
              <Button size="xs" variant="subtle" color="red" onClick={onEntfernen}>Heizhaus entfernen</Button>
            </Group>
          )}
        </Stack>
      )}
    </>
  );
}
