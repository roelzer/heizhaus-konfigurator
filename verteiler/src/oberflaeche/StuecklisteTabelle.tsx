import { Badge, Button, Group, ScrollArea, Stack, Table, Text } from '@mantine/core';
import type { Stueckliste } from '../kern/stueckliste';
import { euro, zahl } from './felder';

export function StuecklisteTabelle({ st, fehlendeAnlegen }: { st: Stueckliste; fehlendeAnlegen?: () => void }) {
  return (
    <Stack h="100%" gap={0}>
      <Group justify="space-between" px="md" py="sm">
        <Text fw={600}>{st.positionen.length} Positionen</Text>
        <Group gap="xs">
          {st.ohnePreis > 0 && <Badge color="orange">{st.ohnePreis} ohne Preis</Badge>}
          {st.ohnePreis > 0 && fehlendeAnlegen && <Button size="xs" variant="light" className="umbruch-knopf" onClick={fehlendeAnlegen}>Fehlende Positionen in der Bibliothek anlegen</Button>}
          <Text fw={600} className="zahl">Summe {euro(st.summe_eur)}</Text>
        </Group>
      </Group>
      <ScrollArea style={{ flex: 1 }} type="auto">
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Pos</Table.Th><Table.Th>Gruppe</Table.Th><Table.Th>Bezeichnung</Table.Th><Table.Th>Merkmal</Table.Th>
              <Table.Th ta="right">Menge</Table.Th><Table.Th>Einh.</Table.Th><Table.Th>Artikelnr.</Table.Th><Table.Th ta="right">Einzelpreis</Table.Th><Table.Th ta="right">Gesamt</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {st.positionen.map((p) => (
              <Table.Tr key={p.pos}>
                <Table.Td className="zahl">{p.pos}</Table.Td>
                <Table.Td>{p.gruppe}</Table.Td>
                <Table.Td>{p.bezeichnung}</Table.Td>
                <Table.Td>{p.merkmal}</Table.Td>
                <Table.Td ta="right" className="zahl">{p.einheit === 'm' ? zahl(p.menge, 2) : p.menge}</Table.Td>
                <Table.Td>{p.einheit}</Table.Td>
                <Table.Td ff="monospace">{p.artikelnr || <Text span c="dimmed">–</Text>}</Table.Td>
                <Table.Td ta="right" className="zahl">{euro(p.einzelpreis_eur)}</Table.Td>
                <Table.Td ta="right" className="zahl">{euro(p.gesamtpreis_eur)}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </ScrollArea>
    </Stack>
  );
}
