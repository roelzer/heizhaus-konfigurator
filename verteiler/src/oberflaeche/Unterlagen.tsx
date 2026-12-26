/**
 * „Aus Unterlagen vorschlagen“: Dateien und freier Text → erkannte Abgänge zum Abhaken → Verteiler-Vorschlag.
 * Was nicht eindeutig ist, wird gezeigt, aber nicht übernommen.
 */
import { dateiFilter } from './dateiFilter';
import { Alert, Badge, Button, Checkbox, FileButton, Group, List, Stack, Table, Text, Textarea } from '@mantine/core';
import { IconAlertTriangle, IconFileSearch, IconInfoCircle } from '@tabler/icons-react';
import { useEffect, useMemo, useState } from 'react';
import { erkenneAusTexten, verteilerAusErkennung, type ErkannterAbgang, type Erkennung, type Quelltext, type Vorschlag } from '../kern/erkennung';
import { textAusDatei } from '../plan/textauslesen';
import { textAusBild } from '../plan/texterkennung';

const TYP_NAME: Record<ErkannterAbgang['typ'], string> = {
  festbrennstoff: 'Festbrennstoff', waermepumpe: 'Wärmepumpe', kessel: 'Kessel', bhkw: 'BHKW', solar: 'Solar', netz: 'Netz',
  heizkreis: 'Heizkreis', warmwasser: 'Warmwasser', puffer: 'Puffer', reserve: 'Reserve', sonstiges: 'Sonstiges',
};
const ART_FARBE: Record<string, string> = { erzeuger: 'red', verbraucher: 'blue', puffer: 'green', reserve: 'gray' };
export const MAX_UNTERLAGEN = 20;
export const MAX_UNTERLAGEN_BYTES = 200 * 1024 * 1024;

export interface UnterlagenErgebnis { vorschlag: Vorschlag | null; dateien: File[] }

export function Unterlagen({ name, aenderung }: { name: string; aenderung: (e: UnterlagenErgebnis) => void }) {
  const [dateien, setDateien] = useState<File[]>([]);
  const [quellen, setQuellen] = useState<Quelltext[]>([]);
  const [dateiHinweise, setDateiHinweise] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [liest, setLiest] = useState(false);
  const [stand, setStand] = useState('');
  const [abgewaehlt, setAbgewaehlt] = useState<Set<string>>(new Set());

  const dazu = async (neu: File[]) => {
    if (!neu.length) return;
    const alle = [...dateien, ...neu].slice(0, MAX_UNTERLAGEN);
    const nurNeu = alle.slice(dateien.length);
    setLiest(true);
    try {
      const q: Quelltext[] = [];
      const h: string[] = [];
      let gesamt = dateien.reduce((x, f) => x + f.size, 0);
      for (const f of nurNeu) {
        gesamt += f.size;
        if (gesamt > MAX_UNTERLAGEN_BYTES) { h.push(`${f.name}: zusammen mehr als 200 MB, nicht gelesen.`); continue; }
        setStand(`${f.name} wird gelesen …`);
        const r = await textAusDatei(f.name, await f.arrayBuffer(), {
          ocr: textAusBild,
          fortschritt: (anteil, was) => setStand(`${f.name}: ${was} ${Math.round(anteil * 100)} %`),
        });
        if (r.quelle) q.push(r.quelle);
        if (r.hinweis) h.push(r.hinweis);
      }
      if (dateien.length + neu.length > MAX_UNTERLAGEN) h.push(`Höchstens ${MAX_UNTERLAGEN} Dateien – der Rest wurde nicht gelesen.`);
      setDateien(alle);
      setQuellen((alt) => [...alt, ...q]);
      setDateiHinweise((alt) => [...alt, ...h]);
    } finally {
      setLiest(false);
      setStand('');
    }
  };

  const erkennung: Erkennung | null = useMemo(() => {
    const qs = [...quellen, ...(text.trim() ? [{ datei: 'Textfeld', text: text.slice(0, 20000) }] : [])];
    if (!qs.length) return null;
    return erkenneAusTexten(qs);
  }, [quellen, text]);
  // Abwahl hängt am Abgang (Datei + Fundstelle), nicht an der Position in der Liste
  const schluessel = useMemo(() => {
    const zaehler = new Map<string, number>();
    return (erkennung?.abgaenge ?? []).map((a) => {
      const k = `${a.datei}|${a.quelle}`;
      const n = (zaehler.get(k) ?? 0) + 1;
      zaehler.set(k, n);
      return `${k}|${n}`;
    });
  }, [erkennung]);

  const vorschlag = useMemo(() => {
    if (!erkennung) return null;
    const gewaehlt = { ...erkennung, abgaenge: erkennung.abgaenge.filter((_, i) => !abgewaehlt.has(schluessel[i])) };
    if (!gewaehlt.abgaenge.length) return null;
    return verteilerAusErkennung(gewaehlt, name.trim() || 'Verteiler (Vorschlag)');
  }, [erkennung, abgewaehlt, name, schluessel]);
  useEffect(() => { aenderung({ vorschlag, dateien }); }, [vorschlag, dateien, aenderung]);

  const umschalten = (i: string) => setAbgewaehlt((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });

  return (
    <Stack gap="sm">
      <Text size="sm" c="dimmed">
        Laden Sie Anfrage, Schema oder Pläne hoch (Word, PDF, DXF, IFC, STEP, TXT, auch Fotos und Scans – die werden per Texterkennung im Browser gelesen) oder schreiben Sie die Angaben ins Textfeld,
        z. B. „1x Hackgutkessel 400 kW, 1x Wärmepumpe 50 kW, 1x Puffer, 1x Netz, Deckenhöhe 3,50 m“.
      </Text>
      <Group>
        <FileButton multiple onChange={(f) => void dazu(f)} accept={dateiFilter('.pdf,.docx,.txt,.csv,.dxf,.ifc,.stp,.step,.png,.jpg,.jpeg,.dwg,.webp')}>
          {(p) => <Button variant="default" leftSection={<IconFileSearch size={16} />} loading={liest} {...p}>Unterlagen hinzufügen</Button>}
        </FileButton>
        {liest && stand && <Text size="sm" c="dimmed" aria-live="polite">{stand}</Text>}
        {!liest && dateien.length > 0 && <Text size="sm">{dateien.length} Datei{dateien.length === 1 ? '' : 'en'}: {dateien.map((f) => f.name).join(', ')}</Text>}
      </Group>
      <Textarea label="Angaben aus der Anfrage (optional)" autosize minRows={2} maxRows={8} maxLength={20000} value={text} onChange={(e) => setText(e.currentTarget.value)} />
      {dateiHinweise.length > 0 && (
        <Alert color="gray" icon={<IconInfoCircle size={16} />} p="xs">
          <List size="sm">{dateiHinweise.map((h, i) => <List.Item key={i}>{h}</List.Item>)}</List>
        </Alert>
      )}
      {erkennung && (
        erkennung.abgaenge.length === 0 ? (
          <Alert color="yellow" icon={<IconAlertTriangle size={16} />} title="Keine Abgänge eindeutig erkannt">
            In den Unterlagen steht nichts, woraus sich sicher Erzeuger und Verbraucher ablesen lassen. Bitte die Abgänge ins Textfeld schreiben
            oder eine Vorlage wählen. Es wird nichts geraten.
          </Alert>
        ) : (
          <>
            <Text fw={600} size="sm">Erkannte Abgänge – abwählen, was nicht passt</Text>
            <Table striped withTableBorder fz="sm">
              <Table.Thead><Table.Tr><Table.Th w={36} /><Table.Th>Abgang</Table.Th><Table.Th>Art</Table.Th><Table.Th ta="right">Anzahl</Table.Th><Table.Th ta="right">Leistung</Table.Th><Table.Th>Fundstelle</Table.Th></Table.Tr></Table.Thead>
              <Table.Tbody>
                {erkennung.abgaenge.map((a, i) => (
                  <Table.Tr key={i} style={{ opacity: abgewaehlt.has(schluessel[i]) ? 0.45 : 1 }}>
                    <Table.Td><Checkbox aria-label={`${a.name} übernehmen`} checked={!abgewaehlt.has(schluessel[i])} onChange={() => umschalten(schluessel[i])} /></Table.Td>
                    <Table.Td>{a.name}{a.dn && !/\bDN\s*\d/i.test(a.name) ? ` · DN ${a.dn}` : ''}</Table.Td>
                    <Table.Td><Badge size="sm" variant="light" color={ART_FARBE[a.art]}>{TYP_NAME[a.typ]}</Badge></Table.Td>
                    <Table.Td ta="right">{a.anzahl}</Table.Td>
                    <Table.Td ta="right">{a.leistung_kW !== null ? `${a.leistung_kW.toLocaleString('de-DE')} kW` : '–'}</Table.Td>
                    <Table.Td><Text size="xs" c="dimmed" lineClamp={1} title={`${a.datei}: ${a.quelle}`}>{a.datei}: „{a.quelle}“</Text></Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </>
        )
      )}
      {vorschlag && vorschlag.annahmen.length > 0 && (
        <Alert color="blue" icon={<IconInfoCircle size={16} />} title="Ergänzt (bitte im Editor prüfen)" p="xs">
          <List size="sm">{vorschlag.annahmen.map((a, i) => <List.Item key={i}>{a}</List.Item>)}</List>
        </Alert>
      )}
      {erkennung && erkennung.ausstattung.some((a) => a.wirkung === 'heizhaus') && (
        <Alert color="gray" icon={<IconInfoCircle size={16} />} title="Weitere Teile der Heizanlage erkannt (nicht Teil des Verteilers)" p="xs">
          <List size="sm">
            {erkennung.ausstattung.filter((a) => a.wirkung === 'heizhaus').slice(0, 12).map((a, i) => <List.Item key={i}>{a.datei}: „{a.text.slice(0, 60)}“ – {a.was}</List.Item>)}
          </List>
        </Alert>
      )}
      {erkennung && erkennung.unklar.length > 0 && (
        <Alert color="yellow" icon={<IconAlertTriangle size={16} />} title={`Nicht übernommen (${erkennung.unklar.length})`} p="xs">
          <List size="sm">
            {erkennung.unklar.slice(0, 12).map((u, i) => <List.Item key={i}>{u.datei}: „{u.text.slice(0, 90)}{u.text.length > 90 ? '…' : ''}“ – {u.grund}</List.Item>)}
            {erkennung.unklar.length > 12 && <List.Item>… und {erkennung.unklar.length - 12} weitere</List.Item>}
          </List>
        </Alert>
      )}
    </Stack>
  );
}
