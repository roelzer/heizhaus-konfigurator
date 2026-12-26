/** Bauteilbibliothek: Bauteile mit Artikelnummer, Preis, Gewicht; CSV-Import/-Export; 3D-Modelle (Server); eigene Vorlagen. */
import { ActionIcon, AppShell, Badge, Button, Card, FileButton, Group, Modal, NumberInput, ScrollArea, Select, Stack, Switch, Table, Tabs, Text, TextInput, Title, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconChevronLeft, IconCube, IconDownload, IconFileImport, IconPencil, IconPlus, IconSearch, IconTrash } from '@tabler/icons-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ladeKatalog, type EigeneVorlage, type ImportErgebnis } from '../daten/bibliothek';
import { bauteileCsv, KATEGORIE_NAME, KATEGORIEN, type Bauteil, type BauteilDaten, type Kategorie } from '../kern/bauteile';
import { darfBearbeiten, type Sitzung } from './App';
import { dateiname, speichereDatei } from './download';
import { euro } from './felder';
import { KOPF_ZWEIZEILIG, useBildschirm } from './bildschirm';
import { dateiFilter } from './dateiFilter';
import { frage } from './Frage';
import { Kopfzeile } from './Projektliste';

const LEER: BauteilDaten = { schluessel: '', kategorie: 'armatur', hersteller: '', bezeichnung: '', artikelnr: '', dn: null, masse: {}, gewicht_kg: null, preis_eur: null, aktiv: true };
const MODELL_ENDUNGEN = '.glb,.gltf,.step,.stp';

export function BibliothekSeite({ sitzung, zurueck }: { sitzung: Sitzung; zurueck: () => void }) {
  const b = sitzung.bibliothek;
  const bearbeiten = darfBearbeiten(sitzung.benutzer);
  const [liste, setListe] = useState<Bauteil[] | null>(null);
  const [vorlagen, setVorlagen] = useState<EigeneVorlage[]>([]);
  const [suche, setSuche] = useState('');
  const [kat, setKat] = useState<string | null>(null);
  const [form, setForm] = useState<{ id: Bauteil['id'] | null; d: BauteilDaten } | null>(null);
  const [importErg, setImportErg] = useState<ImportErgebnis | null>(null);

  const fehler = (e: unknown) => notifications.show({ color: 'red', message: (e as Error).message });
  const laden = useCallback(async () => {
    try { setListe(await b.liste()); setVorlagen(await b.vorlagen()); await ladeKatalog(b); } catch (e) { fehler(e); setListe([]); }
  }, [b]);
  useEffect(() => { void laden(); }, [laden]);

  const gefiltert = useMemo(() => {
    const q = suche.trim().toLowerCase();
    return (liste ?? []).filter((x) => (!kat || x.kategorie === kat) && (!q || `${x.schluessel} ${x.bezeichnung} ${x.hersteller} ${x.artikelnr}`.toLowerCase().includes(q)));
  }, [liste, suche, kat]);

  const speichern = async () => {
    if (!form) return;
    if (!form.d.schluessel.trim() || !form.d.bezeichnung.trim()) { notifications.show({ color: 'red', message: 'Schlüssel und Bezeichnung sind Pflicht.' }); return; }
    try {
      if (form.id === null) await b.neu({ ...form.d, schluessel: form.d.schluessel.trim() });
      else await b.aendere(form.id, { ...form.d, schluessel: form.d.schluessel.trim() });
      setForm(null); void laden();
    } catch (e) { fehler(e); }
  };
  const loeschen = async (x: Bauteil) => {
    if (!await frage(`Bauteil „${x.bezeichnung}“ löschen?`, 'Löschen')) return;
    try { await b.loesche(x.id); void laden(); } catch (e) { fehler(e); }
  };
  const importieren = async (f: File | null) => {
    if (!f) return;
    try { setImportErg(await b.importiere(f)); void laden(); } catch (e) { fehler(e); }
  };
  const modell = async (x: Bauteil, f: File | null) => {
    if (!f || !b.ladeModellHoch) return;
    if (f.size > 50 * 1024 * 1024) { notifications.show({ color: 'red', message: 'Das 3D-Modell darf höchstens 50 MB groß sein.' }); return; }
    try { await b.ladeModellHoch(x.id, f); notifications.show({ color: 'green', message: '3D-Modell gespeichert. Die 3D-Ansicht zeigt es bei Teilen mit gleichem Schlüssel (und gleicher DN) statt der Standarddarstellung.' }); void laden(); } catch (e) { fehler(e); }
  };
  const vorlageLoeschen = async (x: EigeneVorlage) => {
    if (!await frage(`Vorlage „${x.titel}“ löschen?`, 'Löschen')) return;
    try { await b.loescheVorlage(x.id); void laden(); } catch (e) { fehler(e); }
  };
  const darfVorlageLoeschen = !sitzung.benutzer || sitzung.benutzer.rolle === 'admin';

  const { zweizeilig } = useBildschirm();
  return (
    <AppShell header={{ height: zweizeilig ? KOPF_ZWEIZEILIG : 64 }} padding={{ base: 'md', sm: 'lg' }}>
      <AppShell.Header>
        <Kopfzeile sitzung={sitzung}>
          <ActionIcon variant="subtle" aria-label="Zurück zu den Projekten" onClick={zurueck}><IconChevronLeft /></ActionIcon>
          <Title order={2} className="kopf-titel">Bauteilbibliothek</Title>
        </Kopfzeile>
      </AppShell.Header>
      <AppShell.Main>
        <Stack maw={1300} mx="auto">
          <Tabs defaultValue="bauteile">
            <Tabs.List mb="md"><Tabs.Tab value="bauteile">Bauteile ({liste?.length ?? 0})</Tabs.Tab><Tabs.Tab value="vorlagen">Eigene Vorlagen ({vorlagen.length})</Tabs.Tab></Tabs.List>
            <Tabs.Panel value="bauteile">
              <Stack>
                <Group justify="space-between">
                  <Group>
                    <TextInput placeholder="Suchen …" leftSection={<IconSearch size={16} />} value={suche} onChange={(e) => setSuche(e.currentTarget.value)} />
                    <Select placeholder="Alle Kategorien" clearable value={kat} onChange={setKat} data={KATEGORIEN.map((k) => ({ value: k, label: KATEGORIE_NAME[k] }))} w={200} />
                  </Group>
                  <Group>
                    <Button variant="default" leftSection={<IconDownload size={16} />} disabled={!liste?.length} onClick={() => speichereDatei(bauteileCsv(liste ?? []), dateiname('Bauteilbibliothek', 'csv'), 'text/csv;charset=utf-8')}>CSV exportieren</Button>
                    {bearbeiten && <FileButton onChange={(f) => void importieren(f)} accept={dateiFilter('.csv,text/csv')}>{(p) => <Button variant="default" leftSection={<IconFileImport size={16} />} {...p}>CSV importieren</Button>}</FileButton>}
                    {bearbeiten && <Button leftSection={<IconPlus size={16} />} onClick={() => setForm({ id: null, d: { ...LEER } })}>Neues Bauteil</Button>}
                  </Group>
                </Group>
                <Text size="sm" c="dimmed">
                  Die Stückliste sucht Preise über den Schlüssel, z. B. „klappe|DN 80“. Am schnellsten: im Projekt unter Stückliste „Fehlende Positionen anlegen“ wählen und hier Artikelnummer und Preis ergänzen.
                  CSV-Spalten: schluessel;kategorie;hersteller;bezeichnung;artikelnr;dn;gewicht_kg;preis_eur (Excel, Semikolon, deutsche Zahlen wie 1.250,50).
                </Text>
                {liste && liste.length === 0 ? (
                  <Card><Text>Noch keine Bauteile. Lege eines an, importiere eine CSV-Datei oder übernimm die Positionen aus einer Stückliste.</Text></Card>
                ) : (
                  <Card p={0}>
                    <ScrollArea type="auto">
                      <Table striped highlightOnHover>
                        <Table.Thead><Table.Tr>
                          <Table.Th>Kategorie</Table.Th><Table.Th>Bezeichnung</Table.Th><Table.Th>Hersteller</Table.Th><Table.Th>Artikelnr.</Table.Th><Table.Th>Schlüssel</Table.Th>
                          <Table.Th ta="right">DN</Table.Th><Table.Th ta="right">Gewicht</Table.Th><Table.Th ta="right">Preis</Table.Th><Table.Th /></Table.Tr></Table.Thead>
                        <Table.Tbody>
                          {gefiltert.map((x) => (
                            <Table.Tr key={String(x.id)} style={{ opacity: x.aktiv ? 1 : 0.5 }}>
                              <Table.Td>{KATEGORIE_NAME[x.kategorie]}</Table.Td>
                              <Table.Td>{x.bezeichnung}{!x.aktiv && <Badge ml="xs" size="xs" color="gray">inaktiv</Badge>}{x.modell_datei && <Badge ml="xs" size="xs" variant="light">3D</Badge>}</Table.Td>
                              <Table.Td>{x.hersteller}</Table.Td>
                              <Table.Td ff="monospace">{x.artikelnr}</Table.Td>
                              <Table.Td ff="monospace" c="dimmed" fz="xs">{x.schluessel}</Table.Td>
                              <Table.Td ta="right" className="zahl">{x.dn ?? ''}</Table.Td>
                              <Table.Td ta="right" className="zahl">{x.gewicht_kg === null ? '' : `${x.gewicht_kg.toLocaleString('de-DE')} kg`}</Table.Td>
                              <Table.Td ta="right" className="zahl">{x.preis_eur === null ? <Text span c="orange" size="sm">fehlt</Text> : euro(x.preis_eur)}</Table.Td>
                              <Table.Td>
                                {bearbeiten && (
                                  <Group gap={2} wrap="nowrap" justify="flex-end">
                                    {b.ladeModellHoch && <FileButton onChange={(f) => void modell(x, f)} accept={dateiFilter(MODELL_ENDUNGEN)}>{(p) => <Tooltip label="Herstellermodell hochladen (GLB, GLTF, STEP) – ersetzt in der 3D-Ansicht die Standarddarstellung"><ActionIcon variant="subtle" aria-label="3D-Modell hochladen" {...p}><IconCube size={16} /></ActionIcon></Tooltip>}</FileButton>}
                                    <ActionIcon variant="subtle" aria-label="Bearbeiten" onClick={() => { const { id, modell_datei: _m, ...d } = x; setForm({ id, d }); }}><IconPencil size={16} /></ActionIcon>
                                    <ActionIcon variant="subtle" color="red" aria-label="Löschen" onClick={() => void loeschen(x)}><IconTrash size={16} /></ActionIcon>
                                  </Group>
                                )}
                              </Table.Td>
                            </Table.Tr>
                          ))}
                        </Table.Tbody>
                      </Table>
                    </ScrollArea>
                  </Card>
                )}
              </Stack>
            </Tabs.Panel>
            <Tabs.Panel value="vorlagen">
              <Stack>
                <Text size="sm" c="dimmed">Eigene Vorlagen speicherst du im Projekt über „Als Vorlage speichern“. Sie stehen dann beim Anlegen eines neuen Projekts zur Auswahl.</Text>
                {vorlagen.length === 0 && <Card><Text>Noch keine eigenen Vorlagen.</Text></Card>}
                {vorlagen.map((x) => (
                  <Card key={x.id}>
                    <Group justify="space-between">
                      <div><Text fw={600}>{x.titel}</Text><Text size="sm" c="dimmed">{x.beschreibung || `${x.verteiler.abgaenge.length} Abgänge`}</Text></div>
                      {darfVorlageLoeschen && <ActionIcon variant="subtle" color="red" aria-label="Vorlage löschen" onClick={() => void vorlageLoeschen(x)}><IconTrash size={16} /></ActionIcon>}
                    </Group>
                  </Card>
                ))}
              </Stack>
            </Tabs.Panel>
          </Tabs>
        </Stack>
      </AppShell.Main>

      <Modal opened={!!form} onClose={() => setForm(null)} title={form?.id === null ? 'Neues Bauteil' : 'Bauteil bearbeiten'} centered size="lg">
        {form && (
          <Stack>
            <Group grow>
              <TextInput label="Bezeichnung" required value={form.d.bezeichnung} maxLength={200} onChange={(e) => setForm({ ...form, d: { ...form.d, bezeichnung: e.currentTarget.value } })} />
              <Select label="Kategorie" value={form.d.kategorie} allowDeselect={false} data={KATEGORIEN.map((k) => ({ value: k, label: KATEGORIE_NAME[k] }))} onChange={(k) => k && setForm({ ...form, d: { ...form.d, kategorie: k as Kategorie } })} />
            </Group>
            <TextInput label="Schlüssel" description="Verknüpft das Bauteil mit der Stückliste, z. B. klappe|DN 80" required value={form.d.schluessel} maxLength={120} onChange={(e) => setForm({ ...form, d: { ...form.d, schluessel: e.currentTarget.value } })} />
            <Group grow>
              <TextInput label="Hersteller" value={form.d.hersteller} maxLength={120} onChange={(e) => setForm({ ...form, d: { ...form.d, hersteller: e.currentTarget.value } })} />
              <TextInput label="Artikelnummer" value={form.d.artikelnr} maxLength={80} onChange={(e) => setForm({ ...form, d: { ...form.d, artikelnr: e.currentTarget.value } })} />
            </Group>
            <Group grow>
              <NumberInput label="DN" value={form.d.dn ?? ''} min={6} max={1200} allowDecimal={false} onChange={(x) => setForm({ ...form, d: { ...form.d, dn: typeof x === 'number' ? x : null } })} />
              <NumberInput label="Gewicht" rightSection={<Text size="xs" c="dimmed" pr={8}>kg</Text>} value={form.d.gewicht_kg ?? ''} min={0} max={100000} decimalScale={2} decimalSeparator="," thousandSeparator="." onChange={(x) => setForm({ ...form, d: { ...form.d, gewicht_kg: typeof x === 'number' ? x : null } })} />
              <NumberInput label="Preis netto" rightSection={<Text size="xs" c="dimmed" pr={8}>€</Text>} value={form.d.preis_eur ?? ''} min={0} max={10000000} decimalScale={2} decimalSeparator="," thousandSeparator="." onChange={(x) => setForm({ ...form, d: { ...form.d, preis_eur: typeof x === 'number' ? x : null } })} />
            </Group>
            <Switch label="Aktiv (wird in Stücklisten verwendet)" checked={form.d.aktiv} onChange={(e) => setForm({ ...form, d: { ...form.d, aktiv: e.currentTarget.checked } })} />
            <Group justify="flex-end"><Button variant="default" onClick={() => setForm(null)}>Abbrechen</Button><Button onClick={() => void speichern()}>Speichern</Button></Group>
          </Stack>
        )}
      </Modal>

      <Modal opened={!!importErg} onClose={() => setImportErg(null)} title="CSV-Import" centered>
        {importErg && (
          <Stack>
            <Text>{importErg.neu} neu, {importErg.geaendert} aktualisiert{importErg.fehler.length ? `, ${importErg.fehler.length} Zeilen mit Fehlern (nicht übernommen):` : '.'}</Text>
            {importErg.fehler.length > 0 && (
              <ScrollArea.Autosize mah={300}>
                <Table><Table.Tbody>{importErg.fehler.slice(0, 200).map((f, i) => <Table.Tr key={i}><Table.Td className="zahl" style={{ whiteSpace: "nowrap" }}>Zeile {f.zeile}</Table.Td><Table.Td>{f.text}</Table.Td></Table.Tr>)}</Table.Tbody></Table>
              </ScrollArea.Autosize>
            )}
            <Group justify="flex-end"><Button onClick={() => setImportErg(null)}>OK</Button></Group>
          </Stack>
        )}
      </Modal>
    </AppShell>
  );
}
