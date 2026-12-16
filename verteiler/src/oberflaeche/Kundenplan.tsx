import { Text } from '@mantine/core';
import type { Sitzung } from './App';
import type { Aufbau } from '../kern/aufbau';

export function Kundenplan(_p: { sitzung: Sitzung; projektId: string; aufbau: Aufbau; nurLesen: boolean }) {
  return <Text c="dimmed">Kundenplan folgt.</Text>;
}
