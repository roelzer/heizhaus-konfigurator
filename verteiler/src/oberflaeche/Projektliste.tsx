import { ActionIcon, Alert, AppShell, Badge, Button, Card, FileButton, Group, Menu, Modal, Radio, SimpleGrid, Stack, Text, TextInput, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconBooks, IconDots, IconFileImport, IconLogout, IconPlus, IconSearch, IconUsers } from '@tabler/icons-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { nimmUebergabe, type HeizhausUebergabe } from '../kern/heizhausUebergabe';
import type { EigeneVorlage } from '../daten/bibliothek';
import type { ProjektKopf } from '../daten/ablage';
import { liesVerteiler } from '../kern/speicher';
import { VORLAGEN } from '../kern/vorlagen';
import { darfBearbeiten, type Sitzung } from './App';
import { tokens } from '../theme';
import { KOPF_ZWEIZEILIG, useBildschirm } from './bildschirm';
import { dateiFilter } from './dateiFilter';
import { frage } from './Frage';
import { Unterlagen, type UnterlagenErgebnis } from './Unterlagen';
import { artVon } from '../plan/laden';
import { lokalePlanAblage, serverPlanAblage } from '../plan/planablage';
import { AppReiter, HeizhausZuordnen, legeHeizhausAb } from './Kopplung';
import { LETZTES_PROJEKT_SCHLUESSEL, lokalerSpeicher, merkeProjekt } from '../kern/kopplung';

export const ROLLE: Record<string, string> = { admin: 'Admin', konstruktion: 'Konstruktion', vertrieb: 'Vertrieb' };

export function Kopfzeile({ sitzung, children }: { sitzung: Sitzung; children?: React.ReactNode }) {
  const { zweizeilig } = useBildschirm();
  return (
    <div className="kopfzeile" data-zweizeilig={zweizeilig}>
      <AppReiter />
      <div className="kopf-inhalt">{children}</div>
      <div className="kopf-benutzer">
        {sitzung.benutzer ? (
          <>
            <Text size="sm" truncate>{sitzung.benutzer.name || sitzung.benutzer.email}</Text>
            <Badge variant="light">{ROLLE[sitzung.benutzer.rolle]}</Badge>
            <ActionIcon variant="subtle" aria-label="Abmelden" onClick={sitzung.abmelden}><IconLogout size={18} /></ActionIcon>
          </>
        ) : (
          <Badge color="gray" variant="light" title="Einzelplatz – Daten nur in diesem Browser">Einzelplatz<span className="nur-sehr-breit"> – Daten nur in diesem Browser</span></Badge>
        )}
      </div>
    </div>
  );
}

export function Projektliste({ sitzung, oeffne, seite }: { sitzung: Sitzung; oeffne: (id: string) => void; seite: (s: 'bibliothek' | 'benutzer') => void }) {
  const [liste, setListe] = useState<ProjektKopf[] | null>(null);
  const [suche, setSuche] = useState('');
  const [neuOffen, setNeuOffen] = useState(false);
  const bearbeiten = darfBearbeiten(sitzung.benutzer);
  /** Heizhaus aus dem Heizhaus-Konfigurator (Knopf dort, gleiche Adresse): einmal abholen und ein Projekt dazu anlegen */
  const [uebergabe, setUebergabe] = useState<{ text: string; uebergabe: HeizhausUebergabe } | null>(null);
  /** erst fragen: neues Projekt oder mit einem vorhandenen verknüpfen (ohne Projekte gleich „neu“) */
  const [zuordnenOffen, setZuordnenOffen] = useState(false);
  useEffect(() => { if (zuordnenOffen && liste && liste.length === 0) { setZuordnenOffen(false); setNeuOffen(true); } }, [zuordnenOffen, liste]);
  useEffect(() => {
    if (!bearbeiten) return;
    let u: ReturnType<typeof nimmUebergabe> = null;
    try { u = nimmUebergabe(window.localStorage); } catch { u = null; }
    if (u) { setUebergabe(u); setZuordnenOffen(true); }
  }, [bearbeiten]);

  const laden = async () => {
    try { setListe(await sitzung.ablage.liste(suche)); } catch (e) { notifications.show({ color: 'red', message: (e as Error).message }); setListe([]); }
  };
  useEffect(() => { void laden(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [suche, sitzung.ablage]);

  const importieren = async (f: File | null) => {
    if (!f) return;
    try {
      if (f.size > 5_000_000) throw new Error('Datei ist zu groß.');
      const v = liesVerteiler(JSON.parse(await f.text()));
      const p = await sitzung.ablage.neu({ name: v.name, kunde: '', ort: '', notiz: `Importiert aus ${f.name}`.slice(0, 200), verteiler: v });
      oeffne(p.id);
    } catch (e) {
      notifications.show({ color: 'red', title: 'Import nicht möglich', message: (e as Error).message });
    }
  };

  const loeschen = async (k: ProjektKopf) => {
    if (!await frage(`Projekt „${k.name}“ endgültig löschen?`, 'Löschen')) return;
    try {
      await sitzung.ablage.loesche(k.id);
      const sp = lokalerSpeicher();
      if (sp && sp.getItem(LETZTES_PROJEKT_SCHLUESSEL) === k.id) merkeProjekt(sp, null);
      void laden();
    } catch (e) { notifications.show({ color: 'red', message: (e as Error).message }); }
  };

  const { zweizeilig } = useBildschirm();
  return (
    <AppShell header={{ height: zweizeilig ? KOPF_ZWEIZEILIG : tokens.kopfzeile }} padding={{ base: 'md', sm: 'xl' }}>
      <AppShell.Header>
        <Kopfzeile sitzung={sitzung}>
          <Title order={2} className="kopf-titel">Verteiler-Konfigurator</Title>
          <Button variant="subtle" className="kopf-knopf" aria-label="Bauteilbibliothek" leftSection={<IconBooks size={16} />} onClick={() => seite('bibliothek')}>Bauteilbibliothek</Button>
          {sitzung.benutzer?.rolle === 'admin' && <Button variant="subtle" className="kopf-knopf" aria-label="Benutzer" leftSection={<IconUsers size={16} />} onClick={() => seite('benutzer')}>Benutzer</Button>}
        </Kopfzeile>
      </AppShell.Header>
      <AppShell.Main>
        <Stack maw={1200} mx="auto">
          <Group justify="space-between">
            <Title order={1}>Projekte</Title>
            <Group>
              <TextInput placeholder="Suchen …" leftSection={<IconSearch size={16} />} value={suche} onChange={(e) => setSuche(e.currentTarget.value)} />
              {bearbeiten && <FileButton onChange={(f) => void importieren(f)} accept={dateiFilter('application/json,.json')}>{(p) => <Button variant="default" leftSection={<IconFileImport size={16} />} {...p}>Datei öffnen</Button>}</FileButton>}
              {bearbeiten && <Button leftSection={<IconPlus size={16} />} onClick={() => setNeuOffen(true)}>Neues Projekt</Button>}
            </Group>
          </Group>
          {liste && liste.length === 0 && (
            <Card>
              <Stack align="center" py="xl">
                <Title order={2}>Noch keine Projekte</Title>
                <Text c="dimmed">Starten Sie mit einer Vorlage, zum Beispiel dem Beispiel-Heizhaus 400 kW.</Text>
                {bearbeiten && <Button onClick={() => setNeuOffen(true)}>Erstes Projekt anlegen</Button>}
              </Stack>
            </Card>
          )}
          <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
            {liste?.map((k) => (
              <Card key={k.id} style={{ cursor: 'pointer' }} onClick={() => oeffne(k.id)}>
                <Group justify="space-between" wrap="nowrap" align="start">
                  <div style={{ minWidth: 0 }}>
                    <Text fw={600} truncate>{k.name}</Text>
                    <Text size="sm" c="dimmed" truncate>{[k.kunde, k.ort].filter(Boolean).join(' · ') || 'ohne Kunde'}</Text>
                  </div>
                  {sitzung.benutzer?.rolle !== 'vertrieb' && sitzung.benutzer?.rolle !== 'konstruktion' && (
                    <Menu>
                      <Menu.Target><ActionIcon variant="subtle" aria-label="Mehr" onClick={(e) => e.stopPropagation()}><IconDots size={18} /></ActionIcon></Menu.Target>
                      <Menu.Dropdown onClick={(e) => e.stopPropagation()}><Menu.Item color="red" onClick={() => void loeschen(k)}>Löschen</Menu.Item></Menu.Dropdown>
                    </Menu>
                  )}
                </Group>
                <Text size="xs" c="dimmed" mt="sm">Geändert {k.geaendert_am ? new Date(k.geaendert_am).toLocaleString('de-DE') : '–'}{k.geaendert_von ? ` · ${k.geaendert_von}` : ''}</Text>
              </Card>
            ))}
          </SimpleGrid>
        </Stack>
        {zuordnenOffen && liste && liste.length > 0 && (
          <HeizhausZuordnen uebergabe={uebergabe} liste={liste} sitzung={sitzung} oeffne={oeffne}
            neuesProjekt={() => { setZuordnenOffen(false); setNeuOffen(true); }}
            schliessen={() => { setZuordnenOffen(false); setUebergabe(null); }} />
        )}
        <NeuesProjekt offen={neuOffen} schliessen={() => { setNeuOffen(false); setUebergabe(null); }} sitzung={sitzung} fertig={oeffne} uebergabe={uebergabe} />
      </AppShell.Main>
    </AppShell>
  );
}

function NeuesProjekt({ offen, schliessen, sitzung, fertig, uebergabe = null }: { offen: boolean; schliessen: () => void; sitzung: Sitzung; fertig: (id: string) => void; uebergabe?: { text: string; uebergabe: HeizhausUebergabe } | null }) {
  const [name, setName] = useState('');
  useEffect(() => { if (uebergabe) setName(uebergabe.uebergabe.name); }, [uebergabe]);
  const [kunde, setKunde] = useState('');
  const [ort, setOrt] = useState('');
  const [vorlage, setVorlage] = useState('heizhaus-400');
  const [laeuft, setLaeuft] = useState(false);
  const [eigene, setEigene] = useState<EigeneVorlage[]>([]);
  const [unterlagen, setUnterlagen] = useState<UnterlagenErgebnis>({ vorschlag: null, dateien: [] });
  const unterlagenAenderung = useCallback((e: UnterlagenErgebnis) => setUnterlagen(e), []);
  const ausUnterlagen = vorlage === 'unterlagen';
  useEffect(() => { if (offen) sitzung.bibliothek.vorlagen().then(setEigene).catch(() => setEigene([])); }, [offen, sitzung.bibliothek]);
  const alle = useMemo(() => [
    ...VORLAGEN.map((v) => ({ id: v.id, titel: v.titel, beschreibung: v.beschreibung, erzeuge: v.erzeuge })),
    ...eigene.map((v) => ({ id: `eigen:${v.id}`, titel: v.titel, beschreibung: v.beschreibung || 'Eigene Vorlage', erzeuge: () => structuredClone(v.verteiler) })),
  ], [eigene]);
  const anlegen = async () => {
    setLaeuft(true);
    try {
      if (ausUnterlagen && !unterlagen.vorschlag) throw new Error('Noch kein Abgang erkannt – bitte Unterlagen oder Angaben ergänzen.');
      const v = ausUnterlagen && unterlagen.vorschlag ? unterlagen.vorschlag.verteiler : (alle.find((x) => x.id === vorlage) ?? alle[0]).erzeuge();
      const notiz = uebergabe ? `Heizhaus aus dem Heizhaus-Konfigurator: ${uebergabe.uebergabe.name}`.slice(0, 200) : ausUnterlagen ? `Vorschlag aus Unterlagen: ${unterlagen.dateien.map((f) => f.name).join(', ') || 'Textangaben'}`.slice(0, 200) : '';
      const p = await sitzung.ablage.neu({ name: name.trim() || v.name, kunde: kunde.trim(), ort: ort.trim(), notiz, verteiler: v });
      if (ausUnterlagen) {
        // Pläne gleich in den Kundenplan legen, damit der Konstrukteur den Platz prüfen kann
        const planAblage = sitzung.ablage.art === 'server' ? serverPlanAblage : lokalePlanAblage;
        const plaene = unterlagen.dateien.filter((f) => artVon(f.name) !== null);
        const fehler: string[] = [];
        for (const f of plaene) await planAblage.hochladen(p.id, f).catch(() => fehler.push(f.name));
        if (fehler.length) notifications.show({ color: 'yellow', message: `Nicht in den Kundenplan übernommen: ${fehler.join(', ')}` });
        else if (plaene.length) notifications.show({ message: `${plaene.length} Plan${plaene.length === 1 ? '' : 'dateien'} im Reiter Kundenplan abgelegt.` });
      }
      if (uebergabe) {
        // Heizhaus als Kundenplan ablegen; der Kundenplan übernimmt es beim ersten Öffnen und stellt den Verteiler auf
        try { await legeHeizhausAb(sitzung, p.id, uebergabe); } catch (e) {
          notifications.show({ color: 'yellow', message: `Heizhaus nicht in den Kundenplan übernommen: ${(e as Error).message}` });
        }
      }
      schliessen();
      fertig(p.id);
    } catch (e) {
      notifications.show({ color: 'red', message: (e as Error).message });
    } finally {
      setLaeuft(false);
    }
  };
  return (
    <Modal opened={offen} onClose={schliessen} title="Neues Projekt" size={ausUnterlagen ? "xl" : "lg"}>
      <Stack>
        {uebergabe && (
          <Alert color="blue" title={`${uebergabe.uebergabe.name} aus dem Heizhaus-Konfigurator`}>
            <Text size="sm">{heizhausText(uebergabe.uebergabe)} Es kommt in den Reiter „Kundenplan“, der Verteiler wird {uebergabe.uebergabe.verteilerPlatz ? 'an den Platz des Verteilers aus dem Heizhaus' : 'an die längste freie Wand'} gestellt.</Text>
          </Alert>
        )}
        <TextInput label="Projektname" placeholder="z. B. 12345 Musterort – Heizhaus" value={name} maxLength={120} onChange={(e) => setName(e.currentTarget.value)} data-autofocus />
        <Group grow>
          <TextInput label="Kunde" value={kunde} maxLength={120} onChange={(e) => setKunde(e.currentTarget.value)} />
          <TextInput label="Ort" value={ort} maxLength={120} onChange={(e) => setOrt(e.currentTarget.value)} />
        </Group>
        <Radio.Group label="Startvorlage" value={vorlage} onChange={setVorlage}>
          <Stack gap="xs" mt="xs">
            {alle.map((v) => (
              <Radio.Card key={v.id} value={v.id} p="md" radius="md">
                <Group wrap="nowrap" align="start"><Radio.Indicator /><div><Text fw={600}>{v.titel}</Text><Text size="sm" c="dimmed">{v.beschreibung}</Text></div></Group>
              </Radio.Card>
            ))}
            <Radio.Card value="unterlagen" p="md" radius="md">
              <Group wrap="nowrap" align="start"><Radio.Indicator /><div><Text fw={600}>Aus Unterlagen vorschlagen</Text><Text size="sm" c="dimmed">Anfrage, Schema oder Pläne hochladen – Abgänge, Leistungen und Raumhöhe werden ausgelesen und als Verteiler vorgeschlagen.</Text></div></Group>
            </Radio.Card>
          </Stack>
        </Radio.Group>
        {ausUnterlagen && <Unterlagen name={name} aenderung={unterlagenAenderung} />}
        <Group justify="end"><Button variant="default" onClick={schliessen}>Abbrechen</Button><Button loading={laeuft} disabled={ausUnterlagen && !unterlagen.vorschlag} onClick={() => void anlegen()}>{ausUnterlagen ? 'Vorschlag übernehmen' : 'Anlegen'}</Button></Group>
      </Stack>
    </Modal>
  );
}

function heizhausText(u: HeizhausUebergabe): string {
  const r = u.heizhaus.raeume[0];
  const m = (x: number) => (x / 1000).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const zahl = (n: number, ein: string, mehr: string) => `${n} ${n === 1 ? ein : mehr}`;
  const teile = [
    r ? `Innen ${m(r.max[0] - r.min[0])} × ${m(r.max[1] - r.min[1])} m, Raumhöhe ${m(u.heizhaus.hoehe_mm)} m` : '',
    zahl(u.heizhaus.oeffnungen.length, 'Öffnung', 'Öffnungen'),
    zahl(u.heizhaus.objekte.length, 'Einbau', 'Einbauten'),
  ].filter(Boolean);
  return `${teile.join(', ')}.`;
}
