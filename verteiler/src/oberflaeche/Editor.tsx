/** Editor eines Projekts: Bauteilbaum, 3D/Stückliste/Prüfung/Kundenplan, Eigenschaften, Rückgängig, automatisches Speichern. */
import { ActionIcon, AppShell, Badge, Button, Group, Loader, Menu, Modal, Stack, Table, Tabs, Text, TextInput, Tooltip } from '@mantine/core';
import { START_REITER_SCHLUESSEL } from '../kern/heizhausUebergabe';
import { lokalerSpeicher, merkeVerteilerMasse, verteilerMasse } from '../kern/kopplung';
import { notifications } from '@mantine/notifications';
import { IconArrowBackUp, IconArrowForwardUp, IconChevronLeft, IconDownload, IconHistory } from '@tabler/icons-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { VerteilerAnsicht } from '../ansicht3d/ansicht';
import type { Projekt, Stand } from '../daten/ablage';
import { ApiFehler } from '../daten/api';
import { berechneAufbau } from '../kern/aufbau';
import type { Verteiler } from '../kern/modell';
import { pruefe } from '../kern/pruefung';
import { berechneStueckliste, stuecklisteCsv } from '../kern/stueckliste';
import { fehlendeBauteile } from '../kern/bauteile';
import { ladeKatalog } from '../daten/bibliothek';
import { rueckgaengig, schritt, starteVerlauf, wiederholen, type Verlauf } from '../kern/verlauf';
import { tokens } from '../theme';
import { darfBearbeiten, type Sitzung } from './App';
import { Ansicht3D } from './Ansicht3D';
import { Bauteilbaum } from './Bauteilbaum';
import { aktiverReiter, KOPF_ZWEIZEILIG, useBildschirm } from './bildschirm';
import { dateiname, speichereDatei } from './download';
import { Eigenschaften } from './Eigenschaften';
import { Exporte, SchriftfeldDialog } from './Exporte';
import { Zeichnung2D } from './Zeichnung2D';
import { Kopfzeile } from './Projektliste';
import { Kundenplan } from './Kundenplan';
import { Pruefliste } from './Pruefliste';
import { StuecklisteTabelle } from './StuecklisteTabelle';

type Speicherzustand = 'gespeichert' | 'ungespeichert' | 'speichert' | 'fehler';

export function Editor({ sitzung, projektId, zurueck }: { sitzung: Sitzung; projektId: string; zurueck: () => void }) {
  const [projekt, setProjekt] = useState<Projekt | null>(null);
  const [verlauf, setVerlauf] = useState<Verlauf<Verteiler> | null>(null);
  const [auswahl, setAuswahl] = useState<string | null>(null);
  const bild = useBildschirm();
  const [tabGewaehlt, setTab] = useState<string | null>(() => {
    // nach dem Anlegen aus dem Heizhaus-Konfigurator gleich das Heizhaus im Kundenplan zeigen (einmalig)
    try {
      const t = sessionStorage.getItem(START_REITER_SCHLUESSEL);
      sessionStorage.removeItem(START_REITER_SCHLUESSEL);
      if (t === 'plan') return 'plan';
    } catch { /* Sitzungsspeicher gesperrt */ }
    return '3d';
  });
  const tab = aktiverReiter(tabGewaehlt, bild);
  const [speicher, setSpeicher] = useState<Speicherzustand>('gespeichert');
  const [staendeOffen, setStaendeOffen] = useState(false);
  const [schriftfeldOffen, setSchriftfeldOffen] = useState(false);
  const [vorlageOffen, setVorlageOffen] = useState(false);
  const [katalogStand, setKatalogStand] = useState(0);
  const ansicht = useRef<VerteilerAnsicht | null>(null);
  const nurLesen = !darfBearbeiten(sitzung.benutzer);

  useEffect(() => {
    let ab = false;
    sitzung.ablage.lade(projektId).then((p) => { if (!ab) { setProjekt(p); setVerlauf(starteVerlauf(p.verteiler)); } })
      .catch((e) => { notifications.show({ color: 'red', message: (e as Error).message }); zurueck(); });
    return () => { ab = true; };
  }, [projektId, sitzung.ablage, zurueck]);

  const v = verlauf?.jetzt ?? null;
  const aufbau = useMemo(() => (v ? berechneAufbau(v) : null), [v]);
  const hinweise = useMemo(() => (v && aufbau ? pruefe(v, aufbau) : []), [v, aufbau]);
  // Reiter „Heizhaus“: dort lässt sich der Verteiler mit diesen Maßen ins Heizhaus setzen (Simon, 21.12.2026)
  const projektName = projekt?.name ?? '';
  useEffect(() => {
    const sp = lokalerSpeicher();
    if (sp && aufbau) merkeVerteilerMasse(sp, verteilerMasse(aufbau, projektName));
  }, [aufbau, projektName]);
  // katalogStand: nach Änderungen an der Bibliothek neu rechnen
  const st = useMemo(() => (v && aufbau ? berechneStueckliste(v, aufbau) : null), [v, aufbau, katalogStand]); // eslint-disable-line react-hooks/exhaustive-deps

  const fehlendeAnlegen = async () => {
    if (!st) return;
    try {
      const neu = fehlendeBauteile(st, await sitzung.bibliothek.liste());
      for (const b of neu) await sitzung.bibliothek.neu(b);
      await ladeKatalog(sitzung.bibliothek);
      setKatalogStand((x) => x + 1);
      notifications.show({ color: 'green', message: `${neu.length} Bauteile in der Bibliothek angelegt. Artikelnummer und Preis dort ergänzen.` });
    } catch (e) { notifications.show({ color: 'red', message: (e as Error).message }); }
  };

  const setze = useCallback((f: (w: Verteiler) => Verteiler) => {
    if (nurLesen) return;
    setVerlauf((h) => (h ? schritt(h, f(h.jetzt)) : h));
  }, [nurLesen]);

  // Automatisch speichern (1,2 s nach der letzten Änderung), immer nur ein Speichervorgang zur Zeit.
  // Die Versionsnummer aus der Antwort wird sofort übernommen, sonst meldet der Server fälschlich „gleichzeitig geändert“.
  const projektRef = useRef(projekt);
  projektRef.current = projekt;
  const vRef = useRef(v);
  vRef.current = v;
  const laeuft = useRef(false);
  const nochmal = useRef(false);
  const speichernJetzt = useCallback(async (erzwingen = false) => {
    if (nurLesen) return;
    if (laeuft.current) { nochmal.current = true; return; }
    laeuft.current = true;
    try {
      let zwingen = erzwingen;
      for (;;) {
        nochmal.current = false;
        const p = projektRef.current;
        const stand = vRef.current;
        if (!p || !stand) break;
        if (stand !== p.verteiler || zwingen) {
          setSpeicher('speichert');
          const neu = await sitzung.ablage.speichere({ ...p, verteiler: stand });
          // Kopfdaten, die während des Speicherns geändert wurden, behalten; Version und Modellstand übernehmen
          const jetzt = projektRef.current ?? neu;
          const zusammen = { ...jetzt, version: neu.version, geaendert_am: neu.geaendert_am, geaendert_von: neu.geaendert_von, verteiler: stand };
          projektRef.current = zusammen;
          setProjekt(zusammen);
          zwingen = jetzt.name !== neu.name;
        }
        if (!nochmal.current && vRef.current === projektRef.current?.verteiler && !zwingen) { setSpeicher('gespeichert'); break; }
      }
    } catch (e) {
      setSpeicher('fehler');
      const konflikt = e instanceof ApiFehler && e.status === 409;
      notifications.show({ color: 'red', title: konflikt ? 'Gleichzeitig geändert' : 'Nicht gespeichert', message: konflikt ? `${(e as Error).message} Bitte das Projekt neu öffnen; Ihre Änderung können Sie als Datei sichern.` : (e as Error).message });
    } finally {
      laeuft.current = false;
    }
  }, [nurLesen, sitzung.ablage]);
  useEffect(() => {
    const p = projektRef.current;
    if (!p || !v || nurLesen || v === p.verteiler) return;
    setSpeicher('ungespeichert');
    const t = setTimeout(() => void speichernJetzt(), 1200);
    return () => clearTimeout(t);
  }, [v, nurLesen, speichernJetzt]);

  // Beim Verlassen des Editors offene Änderungen sofort speichern
  useEffect(() => () => {
    const p = projektRef.current;
    if (p && vRef.current && vRef.current !== p.verteiler) void speichernJetzt();
  }, [speichernJetzt]);

  // Kopfdaten (Name) direkt speichern
  const aendereName = (name: string) => setProjekt((p) => (p ? { ...p, name: name.slice(0, 120) } : p));
  const nameSpeichern = () => { setSpeicher('ungespeichert'); void speichernJetzt(true); };

  // Tastatur: Strg+Z / Strg+Y
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      const ziel = e.target as HTMLElement;
      if (ziel.closest('input, textarea, [contenteditable]')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); setVerlauf((h) => (h ? rueckgaengig(h) : h)); }
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); setVerlauf((h) => (h ? wiederholen(h) : h)); }
      if (e.key === 'Escape') setAuswahl(null);
    };
    window.addEventListener('keydown', taste);
    return () => window.removeEventListener('keydown', taste);
  }, []);

  // Beim Verlassen mit ungespeicherten Änderungen warnen
  useEffect(() => {
    const warnen = (e: BeforeUnloadEvent) => { if (speicher !== 'gespeichert') e.preventDefault(); };
    window.addEventListener('beforeunload', warnen);
    return () => window.removeEventListener('beforeunload', warnen);
  }, [speicher]);

  if (!projekt || !v || !aufbau || !st || !verlauf) return <Stack h="100%" align="center" justify="center"><Loader /></Stack>;

  const fehlerZahl = hinweise.filter((h) => h.stufe === 'fehler').length;
  const warnZahl = hinweise.filter((h) => h.stufe === 'warnung').length;

  return (
    <AppShell header={{ height: bild.zweizeilig ? KOPF_ZWEIZEILIG : tokens.kopfzeile }} navbar={{ width: 270, breakpoint: 'sm', collapsed: { mobile: true } }} aside={{ width: 400, breakpoint: 'md', collapsed: { desktop: tab === 'stueckliste' || tab === '2d', mobile: true } }} padding={{ base: 'xs', sm: 'md' }}>
      <AppShell.Header>
        <Kopfzeile sitzung={sitzung}>
          <Tooltip label="Zur Projektliste"><ActionIcon variant="subtle" aria-label="Zur Projektliste" onClick={zurueck}><IconChevronLeft size={20} /></ActionIcon></Tooltip>
          <TextInput aria-label="Projektname" value={projekt.name} readOnly={nurLesen} onChange={(e) => aendereName(e.currentTarget.value)} onBlur={() => void nameSpeichern()} variant="unstyled" styles={{ input: { fontWeight: 600, fontSize: 18 } }} style={{ minWidth: 60, flex: 1, maxWidth: 420 }} />
          <Group gap={2} wrap="nowrap">
            <Tooltip label="Rückgängig (Strg+Z)"><ActionIcon variant="subtle" aria-label="Rückgängig" disabled={!verlauf.vorher.length || nurLesen} onClick={() => setVerlauf(rueckgaengig(verlauf))}><IconArrowBackUp size={20} /></ActionIcon></Tooltip>
            <Tooltip label="Wiederholen (Strg+Y)"><ActionIcon variant="subtle" aria-label="Wiederholen" disabled={!verlauf.nachher.length || nurLesen} onClick={() => setVerlauf(wiederholen(verlauf))}><IconArrowForwardUp size={20} /></ActionIcon></Tooltip>
          </Group>
          <Text size="sm" className="kopf-stand" data-fehler={speicher === 'fehler'} c={speicher === 'fehler' ? 'red' : 'dimmed'} style={{ whiteSpace: 'nowrap' }}>
            {{ gespeichert: 'Gespeichert', ungespeichert: 'Änderungen …', speichert: 'Speichert …', fehler: 'Nicht gespeichert' }[speicher]}
          </Text>
          <Button variant="default" size="sm" className="kopf-knopf" aria-label="Versionen" leftSection={<IconHistory size={16} />} onClick={() => setStaendeOffen(true)}>Versionen</Button>
          <Menu width={260} position="bottom-end">
            <Menu.Target><Button size="sm" className="kopf-knopf" aria-label="Export" leftSection={<IconDownload size={16} />}>Export</Button></Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>Stückliste</Menu.Label>
              <Menu.Item onClick={() => speichereDatei(stuecklisteCsv(st, { projekt: projekt.name, verteiler: v.name }), dateiname(`${projekt.name} Stückliste`, 'csv'), 'text/csv;charset=utf-8')}>Stückliste als CSV (Excel)</Menu.Item>
              <Exporte projekt={projekt} v={v} aufbau={aufbau} st={st} ansicht={ansicht} benutzer={sitzung.benutzer} schriftfeld={() => setSchriftfeldOffen(true)} />
              <Menu.Divider />
              {!nurLesen && <Menu.Item onClick={() => setVorlageOffen(true)}>Als Vorlage speichern …</Menu.Item>}
              <Menu.Item onClick={() => speichereDatei(JSON.stringify(v, null, 2), dateiname(projekt.name, 'verteiler.json'), 'application/json')}>Verteiler als Datei (JSON)</Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Kopfzeile>
      </AppShell.Header>

      <AppShell.Navbar p="sm" style={{ background: 'var(--ep-flaeche)' }}>
        {!bild.schmal && <Bauteilbaum v={v} aufbau={aufbau} hinweise={hinweise} auswahl={auswahl} waehle={setAuswahl} setze={setze} nurLesen={nurLesen} />}
      </AppShell.Navbar>

      <AppShell.Main style={{ height: '100dvh', display: 'flex', flexDirection: 'column' }}>
        <Tabs value={tab} onChange={setTab} keepMounted style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <Tabs.List mb="sm" className="editor-reiter">
            <Tabs.Tab value="3d">3D-Ansicht</Tabs.Tab>
            {bild.schmal && <Tabs.Tab value="bauteile">Bauteile</Tabs.Tab>}
            {bild.mittel && <Tabs.Tab value="eigenschaften">Eigenschaften</Tabs.Tab>}
            <Tabs.Tab value="2d">2D-Ansichten</Tabs.Tab>
            <Tabs.Tab value="plan">Kundenplan</Tabs.Tab>
            <Tabs.Tab value="stueckliste">Stückliste</Tabs.Tab>
            <Tabs.Tab value="pruefung" rightSection={fehlerZahl + warnZahl > 0 ? <Badge size="sm" color={fehlerZahl ? 'red' : 'orange'}>{fehlerZahl + warnZahl}</Badge> : undefined}>Prüfung</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="3d" style={{ flex: 1, minHeight: 0, position: 'relative' }}>
            <Ansicht3D aufbau={aufbau} auswahl={auswahl} waehle={setAuswahl} bereit={(a) => { ansicht.current = a; }} bibliothek={sitzung.bibliothek} />
          </Tabs.Panel>
          {bild.schmal && (
            <Tabs.Panel value="bauteile" className="editor-tafel">
              {/* am Handy führt die Auswahl gleich zu den Eigenschaften, rechts daneben ist kein Platz */}
              <Bauteilbaum v={v} aufbau={aufbau} hinweise={hinweise} auswahl={auswahl} waehle={(id) => { setAuswahl(id); setTab('eigenschaften'); }} setze={setze} nurLesen={nurLesen} />
            </Tabs.Panel>
          )}
          {bild.mittel && (
            <Tabs.Panel value="eigenschaften" className="editor-tafel">
              <Eigenschaften v={v} aufbau={aufbau} auswahl={auswahl} setze={setze} waehle={setAuswahl} nurLesen={nurLesen} />
            </Tabs.Panel>
          )}
          <Tabs.Panel value="2d" style={{ flex: 1, minHeight: 0, background: '#fff', borderRadius: 16, overflow: 'hidden' }}>
            {tab === '2d' && <Zeichnung2D v={v} aufbau={aufbau} />}
          </Tabs.Panel>
          <Tabs.Panel value="plan" style={{ flex: 1, minHeight: 0, position: 'relative' }}>
            {tab === 'plan' && <Kundenplan sitzung={sitzung} projektId={projekt.id} v={v} aufbau={aufbau} nurLesen={nurLesen} setze={setze} waehle={setAuswahl} />}
          </Tabs.Panel>
          <Tabs.Panel value="stueckliste" style={{ flex: 1, minHeight: 0, background: 'var(--ep-flaeche)', borderRadius: 16 }}>
            <StuecklisteTabelle st={st} fehlendeAnlegen={nurLesen ? undefined : () => void fehlendeAnlegen()} />
          </Tabs.Panel>
          <Tabs.Panel value="pruefung" style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
            <Pruefliste hinweise={hinweise} waehle={(id) => { setAuswahl(id); setTab('3d'); }} />
          </Tabs.Panel>
        </Tabs>
      </AppShell.Main>

      <AppShell.Aside p="md">
        {!bild.mittel && <Eigenschaften v={v} aufbau={aufbau} auswahl={auswahl} setze={setze} waehle={setAuswahl} nurLesen={nurLesen} />}
      </AppShell.Aside>

      {schriftfeldOffen && <SchriftfeldDialog offen schliessen={() => setSchriftfeldOffen(false)} />}
      {vorlageOffen && <VorlageSichern v={v} sitzung={sitzung} schliessen={() => setVorlageOffen(false)} />}
      <Versionen offen={staendeOffen} schliessen={() => setStaendeOffen(false)} sitzung={sitzung} projekt={projekt} nurLesen={nurLesen} laden={(neu) => setze(() => neu)} />
    </AppShell>
  );
}

function Versionen({ offen, schliessen, sitzung, projekt, nurLesen, laden }: { offen: boolean; schliessen: () => void; sitzung: Sitzung; projekt: Projekt; nurLesen: boolean; laden: (v: Verteiler) => void }) {
  const [liste, setListe] = useState<Stand[]>([]);
  const [titel, setTitel] = useState('');
  const neuLaden = useCallback(async () => { try { setListe(await sitzung.ablage.staende(projekt.id)); } catch (e) { notifications.show({ color: 'red', message: (e as Error).message }); } }, [sitzung.ablage, projekt.id]);
  useEffect(() => { if (offen) void neuLaden(); }, [offen, neuLaden]);
  const sichern = async () => {
    try { await sitzung.ablage.sichereStand(projekt.id, titel.trim() || `Stand ${new Date().toLocaleString('de-DE')}`); setTitel(''); void neuLaden(); } catch (e) { notifications.show({ color: 'red', message: (e as Error).message }); }
  };
  return (
    <Modal opened={offen} onClose={schliessen} title="Versionsstände" size="lg">
      <Stack>
        {!nurLesen && (
          <Group align="end">
            <TextInput label="Neuen Stand sichern" placeholder="z. B. Angebot Rev. A" value={titel} maxLength={120} onChange={(e) => setTitel(e.currentTarget.value)} style={{ flex: 1 }} />
            <Button onClick={() => void sichern()}>Sichern</Button>
          </Group>
        )}
        <Text size="sm" c="dimmed">Gesichert wird der zuletzt gespeicherte Stand.</Text>
        <Table>
          <Table.Thead><Table.Tr><Table.Th>Nr.</Table.Th><Table.Th>Titel</Table.Th><Table.Th>Von</Table.Th><Table.Th>Am</Table.Th><Table.Th /></Table.Tr></Table.Thead>
          <Table.Tbody>
            {liste.map((s) => (
              <Table.Tr key={s.id}>
                <Table.Td>{s.nummer}</Table.Td><Table.Td>{s.titel}</Table.Td><Table.Td>{s.erstellt_von}</Table.Td>
                <Table.Td>{new Date(s.erstellt_am).toLocaleString('de-DE')}</Table.Td>
                <Table.Td>{!nurLesen && <Button size="xs" variant="default" onClick={async () => { try { laden(await sitzung.ablage.ladeStand(projekt.id, s.id)); schliessen(); } catch (e) { notifications.show({ color: 'red', message: (e as Error).message }); } }}>Zurückholen</Button>}</Table.Td>
              </Table.Tr>
            ))}
            {!liste.length && <Table.Tr><Table.Td colSpan={5}><Text c="dimmed" size="sm">Noch keine Stände gesichert.</Text></Table.Td></Table.Tr>}
          </Table.Tbody>
        </Table>
      </Stack>
    </Modal>
  );
}

function VorlageSichern({ v, sitzung, schliessen }: { v: Verteiler; sitzung: Sitzung; schliessen: () => void }) {
  const [titel, setTitel] = useState(v.name);
  const [beschreibung, setBeschreibung] = useState('');
  const sichern = async () => {
    try {
      await sitzung.bibliothek.sichereVorlage(titel.trim() || v.name, beschreibung.trim(), v);
      notifications.show({ color: 'green', message: 'Vorlage gespeichert. Sie steht beim nächsten neuen Projekt zur Auswahl.' });
      schliessen();
    } catch (e) { notifications.show({ color: 'red', message: (e as Error).message }); }
  };
  return (
    <Modal opened onClose={schliessen} title="Als Vorlage speichern" centered>
      <Stack>
        <TextInput label="Titel" value={titel} maxLength={120} onChange={(e) => setTitel(e.currentTarget.value)} data-autofocus />
        <TextInput label="Beschreibung" value={beschreibung} maxLength={500} onChange={(e) => setBeschreibung(e.currentTarget.value)} />
        <Group justify="flex-end"><Button variant="default" onClick={schliessen}>Abbrechen</Button><Button onClick={() => void sichern()}>Speichern</Button></Group>
      </Stack>
    </Modal>
  );
}
