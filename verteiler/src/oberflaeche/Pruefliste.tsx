import { Alert, Stack, Text } from '@mantine/core';
import { IconAlertTriangle, IconCircleCheck, IconInfoCircle, IconX } from '@tabler/icons-react';
import type { Hinweis } from '../kern/pruefung';

export function Pruefliste({ hinweise, waehle }: { hinweise: Hinweis[]; waehle: (id: string | null) => void }) {
  if (!hinweise.length) return <Alert color="green" icon={<IconCircleCheck />} title="Keine Konflikte">Platzbedarf, Abstände und Nennweiten passen.</Alert>;
  const reihe = { fehler: 0, warnung: 1, hinweis: 2 } as const;
  return (
    <Stack gap="xs">
      {[...hinweise].sort((a, b) => reihe[a.stufe] - reihe[b.stufe]).map((h, i) => (
        <Alert key={i} color={h.stufe === 'fehler' ? 'red' : h.stufe === 'warnung' ? 'orange' : 'gray'}
          icon={h.stufe === 'fehler' ? <IconX /> : h.stufe === 'warnung' ? <IconAlertTriangle /> : <IconInfoCircle />}
          style={{ cursor: h.bauteil ? 'pointer' : 'default' }} onClick={() => h.bauteil && waehle(h.bauteil)}>
          <Text size="sm">{h.text}</Text>
        </Alert>
      ))}
    </Stack>
  );
}
