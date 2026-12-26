/** Benutzerverwaltung (nur Admin, nur mit Server): anlegen, Rolle ändern, sperren, Passwort zurücksetzen, löschen. */
import { ActionIcon, AppShell, Badge, Button, Card, Group, Modal, PasswordInput, Select, Stack, Table, Text, TextInput, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconChevronLeft, IconKey, IconPlus, IconTrash } from '@tabler/icons-react';
import { useCallback, useEffect, useState } from 'react';
import { anfrage, type Benutzer } from '../daten/api';
import type { Sitzung } from './App';
import { frage } from './Frage';
import { KOPF_ZWEIZEILIG, useBildschirm } from './bildschirm';
import { Kopfzeile, ROLLE } from './Projektliste';

type Eintrag = Benutzer & { aktiv?: boolean };
const ROLLEN = (['admin', 'konstruktion', 'vertrieb'] as const).map((r) => ({ value: r, label: ROLLE[r] }));

export function Benutzerverwaltung({ sitzung, zurueck }: { sitzung: Sitzung; zurueck: () => void }) {
  const [liste, setListe] = useState<Eintrag[]>([]);
  const [neu, setNeu] = useState<{ email: string; name: string; rolle: string; passwort: string } | null>(null);
  const [pw, setPw] = useState<{ b: Eintrag; passwort: string } | null>(null);
  const fehler = (e: unknown) => notifications.show({ color: 'red', message: (e as Error).message });
  const laden = useCallback(async () => { try { setListe(await anfrage<Eintrag[]>('/benutzer')); } catch (e) { fehler(e); } }, []);
  useEffect(() => { void laden(); }, [laden]);

  const aendern = async (b: Eintrag, d: Partial<{ rolle: string; aktiv: boolean; passwort: string; name: string }>) => {
    try { await anfrage(`/benutzer/${b.id}`, { methode: 'PATCH', json: d }); void laden(); return true; } catch (e) { fehler(e); return false; }
  };
  const anlegen = async () => {
    if (!neu) return;
    if (neu.passwort.length < 12) { notifications.show({ color: 'red', message: 'Das Passwort braucht mindestens 12 Zeichen.' }); return; }
    try { await anfrage('/benutzer', { json: neu }); setNeu(null); void laden(); } catch (e) { fehler(e); }
  };
  const loeschen = async (b: Eintrag) => {
    if (!await frage(`Benutzer „${b.name || b.email}“ löschen?`, 'Löschen')) return;
    try { await anfrage(`/benutzer/${b.id}`, { methode: 'DELETE' }); void laden(); } catch (e) { fehler(e); }
  };
  const ich = sitzung.benutzer?.id;

  const { zweizeilig } = useBildschirm();
  return (
    <AppShell header={{ height: zweizeilig ? KOPF_ZWEIZEILIG : 64 }} padding={{ base: 'md', sm: 'lg' }}>
      <AppShell.Header>
        <Kopfzeile sitzung={sitzung}>
          <ActionIcon variant="subtle" aria-label="Zurück zu den Projekten" onClick={zurueck}><IconChevronLeft /></ActionIcon>
          <Title order={2} className="kopf-titel">Benutzer</Title>
        </Kopfzeile>
      </AppShell.Header>
      <AppShell.Main>
        <Stack maw={1000} mx="auto">
          <Group justify="space-between">
            <Text c="dimmed" size="sm">Konstruktion: Projekte und Bibliothek bearbeiten. Vertrieb: alles ansehen und exportieren. Admin: zusätzlich Benutzer und Löschen.</Text>
            <Button leftSection={<IconPlus size={16} />} onClick={() => setNeu({ email: '', name: '', rolle: 'konstruktion', passwort: '' })}>Neuer Benutzer</Button>
          </Group>
          <Card p={0}>
            <Table>
              <Table.Thead><Table.Tr><Table.Th>Name</Table.Th><Table.Th>E-Mail</Table.Th><Table.Th>Rolle</Table.Th><Table.Th>Status</Table.Th><Table.Th /></Table.Tr></Table.Thead>
              <Table.Tbody>
                {liste.map((b) => (
                  <Table.Tr key={b.id}>
                    <Table.Td>{b.name}</Table.Td>
                    <Table.Td>{b.email}</Table.Td>
                    <Table.Td><Select size="xs" w={150} value={b.rolle} data={ROLLEN} allowDeselect={false} disabled={b.id === ich} onChange={(r) => r && void aendern(b, { rolle: r })} /></Table.Td>
                    <Table.Td>
                      {b.aktiv === false ? <Badge color="gray">gesperrt</Badge> : <Badge color="green" variant="light">aktiv</Badge>}
                      {b.id !== ich && <Button variant="subtle" size="compact-xs" ml="xs" onClick={() => void aendern(b, { aktiv: b.aktiv === false })}>{b.aktiv === false ? 'entsperren' : 'sperren'}</Button>}
                    </Table.Td>
                    <Table.Td>
                      <Group gap={2} justify="flex-end" wrap="nowrap">
                        <ActionIcon variant="subtle" aria-label="Passwort zurücksetzen" onClick={() => setPw({ b, passwort: '' })}><IconKey size={16} /></ActionIcon>
                        {b.id !== ich && <ActionIcon variant="subtle" color="red" aria-label="Benutzer löschen" onClick={() => void loeschen(b)}><IconTrash size={16} /></ActionIcon>}
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Card>
        </Stack>
      </AppShell.Main>
      <Modal opened={!!neu} onClose={() => setNeu(null)} title="Neuer Benutzer" centered>
        {neu && (
          <Stack>
            <TextInput label="Name" value={neu.name} maxLength={80} onChange={(e) => setNeu({ ...neu, name: e.currentTarget.value })} />
            <TextInput label="E-Mail" type="email" required value={neu.email} maxLength={200} onChange={(e) => setNeu({ ...neu, email: e.currentTarget.value })} />
            <Select label="Rolle" value={neu.rolle} data={ROLLEN} allowDeselect={false} onChange={(r) => r && setNeu({ ...neu, rolle: r })} />
            <PasswordInput label="Erstes Passwort" description="Mindestens 12 Zeichen; muss beim ersten Anmelden geändert werden" value={neu.passwort} onChange={(e) => setNeu({ ...neu, passwort: e.currentTarget.value })} />
            <Group justify="flex-end"><Button variant="default" onClick={() => setNeu(null)}>Abbrechen</Button><Button onClick={() => void anlegen()}>Anlegen</Button></Group>
          </Stack>
        )}
      </Modal>
      <Modal opened={!!pw} onClose={() => setPw(null)} title="Passwort zurücksetzen" centered>
        {pw && (
          <Stack>
            <Text size="sm">Neues Passwort für {pw.b.name || pw.b.email}. Es muss beim nächsten Anmelden geändert werden.</Text>
            <PasswordInput label="Neues Passwort" value={pw.passwort} onChange={(e) => setPw({ ...pw, passwort: e.currentTarget.value })} />
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setPw(null)}>Abbrechen</Button>
              <Button disabled={pw.passwort.length < 12} onClick={() => void aendern(pw.b, { passwort: pw.passwort }).then((ok) => ok && setPw(null))}>Speichern</Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </AppShell>
  );
}
