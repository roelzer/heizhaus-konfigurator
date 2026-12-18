/** Ein Link, zwei Reiter: Umschalter Heizhaus/Verteiler und „Heizhaus einem Projekt zuordnen“. */
import { Alert, Button, Group, Modal, Radio, Select, Stack, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useEffect, useState } from 'react';
import type { ProjektKopf } from '../daten/ablage';
import { START_REITER_SCHLUESSEL, uebergabeDateiname, type HeizhausUebergabe } from '../kern/heizhausUebergabe';
import { heizhausReiterAdresse, LETZTES_PROJEKT_SCHLUESSEL, lokalerSpeicher, sitzungsSpeicher, START_PLAN_SCHLUESSEL } from '../kern/kopplung';
import { lokalePlanAblage, serverPlanAblage } from '../plan/planablage';
import type { Sitzung } from './App';

/** Umschalter oben links; nur, wenn der Verteiler unter /verteiler/ neben dem Heizhaus-Konfigurator läuft */
export function AppReiter() {
  const frisch = () => { const sp = lokalerSpeicher(); return sp ? heizhausReiterAdresse(sp, window.location.pathname) : null; };
  const adresse = frisch();
  if (adresse === null) return null;
  return (
    <Group gap={0} wrap="nowrap" role="tablist" aria-label="Konfigurator wählen" style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: 8, padding: 2, flexShrink: 0 }}>
      {/* Adresse erst beim Klick frisch lesen: das Heizhaus kann sich im anderen Fenster geändert haben */}
      <Button component="a" href={adresse} size="compact-sm" variant="subtle" role="tab" aria-selected={false} data-test="reiter-heizhaus"
        onClick={(e: React.MouseEvent) => { const a = frisch(); if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); window.location.assign(a); } }}>Heizhaus</Button>
      <Button size="compact-sm" variant="filled" role="tab" aria-selected data-test="reiter-verteiler">Verteiler</Button>
    </Group>
  );
}

export type Uebergabe = { text: string; uebergabe: HeizhausUebergabe };

/** Heizhaus als Kundenplan in ein Projekt legen; der Kundenplan wählt ihn beim Öffnen und übernimmt ihn */
export async function legeHeizhausAb(sitzung: Sitzung, projektId: string, u: Uebergabe): Promise<void> {
  const planAblage = sitzung.ablage.art === 'server' ? serverPlanAblage : lokalePlanAblage;
  const e = await planAblage.hochladen(projektId, new File([u.text], uebergabeDateiname(u.uebergabe), { type: 'application/json' }));
  const ss = sitzungsSpeicher();
  try {
    ss?.setItem(START_REITER_SCHLUESSEL, 'plan');
    ss?.setItem(START_PLAN_SCHLUESSEL, e.id);
  } catch {
    notifications.show({ color: 'yellow', message: 'Das Heizhaus liegt im Reiter „Kundenplan“. Bitte dort den Plan wählen.' });
  }
}

/** Nach „Verteiler planen“ im Heizhaus: neues Projekt oder an ein vorhandenes hängen */
export function HeizhausZuordnen({ uebergabe, liste, sitzung, neuesProjekt, oeffne, schliessen }: {
  uebergabe: Uebergabe | null; liste: ProjektKopf[]; sitzung: Sitzung;
  neuesProjekt: () => void; oeffne: (id: string) => void; schliessen: () => void;
}) {
  const [wahl, setWahl] = useState<'neu' | 'vorhanden'>('neu');
  const [ziel, setZiel] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  useEffect(() => {
    if (!uebergabe) return;
    let letztes: string | null = null;
    try { letztes = lokalerSpeicher()?.getItem(LETZTES_PROJEKT_SCHLUESSEL) ?? null; } catch { letztes = null; }
    const treffer = liste.find((p) => p.id === letztes);
    setZiel(treffer?.id ?? null);
    setWahl(treffer ? 'vorhanden' : 'neu');
  }, [uebergabe, liste]);
  if (!uebergabe) return null;
  const weiter = async () => {
    if (wahl === 'neu') { neuesProjekt(); return; }
    if (!ziel) return;
    setLaeuft(true);
    try {
      await legeHeizhausAb(sitzung, ziel, uebergabe);
      schliessen();
      oeffne(ziel);
    } catch (e) {
      notifications.show({ color: 'red', message: `Heizhaus nicht übernommen: ${(e as Error).message}` });
    } finally { setLaeuft(false); }
  };
  return (
    <Modal opened onClose={schliessen} title="Verteiler zum Heizhaus" size="lg">
      <Stack>
        <Alert color="blue" title={`${uebergabe.uebergabe.name} aus dem Heizhaus-Konfigurator`}>
          <Text size="sm">Das Heizhaus kommt in den Reiter „Kundenplan“, der Verteiler wird {uebergabe.uebergabe.verteilerPlatz ? 'an den Platz des Verteilers aus dem Heizhaus' : 'an die längste freie Wand'} gestellt.</Text>
        </Alert>
        <Radio.Group value={wahl} onChange={(x) => setWahl(x as 'neu' | 'vorhanden')}>
          <Stack gap="xs">
            <Radio value="neu" label="Neues Verteiler-Projekt anlegen" />
            <Radio value="vorhanden" label="Mit einem vorhandenen Verteiler-Projekt verknüpfen" />
          </Stack>
        </Radio.Group>
        {wahl === 'vorhanden' && (
          <Select label="Projekt" placeholder="Projekt wählen" searchable data={liste.map((p) => ({ value: p.id, label: p.name }))} value={ziel} onChange={setZiel} data-autofocus />
        )}
        <Group justify="end">
          <Button variant="default" onClick={schliessen}>Abbrechen</Button>
          <Button loading={laeuft} disabled={wahl === 'vorhanden' && !ziel} onClick={() => void weiter()}>{wahl === 'neu' ? 'Weiter' : 'Verknüpfen'}</Button>
        </Group>
      </Stack>
    </Modal>
  );
}
