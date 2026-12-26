/** Rückfrage in der Seite statt window.confirm: sieht auf Handy und PC gleich aus und geht auch dort, wo Browserfenster gesperrt sind. */
import { Button, Group, Modal, Stack, Text } from '@mantine/core';
import { useEffect, useState } from 'react';

interface Offen { text: string; knopf: string; gefahr: boolean; antwort: (ja: boolean) => void }
let zeige: ((o: Offen) => void) | null = null;

/** Stellt die Frage; true nur bei ausdrücklicher Zustimmung (Schließen und Esc zählen als Nein). */
export function frage(text: string, knopf: string, gefahr = true): Promise<boolean> {
  return new Promise((antwort) => { if (zeige) zeige({ text, knopf, gefahr, antwort }); else antwort(false); });
}

export function FrageDialog() {
  const [o, setO] = useState<Offen | null>(null);
  useEffect(() => {
    zeige = (neu) => setO((alt) => { alt?.antwort(false); return neu; });
    return () => { zeige = null; };
  }, []);
  const antworte = (ja: boolean) => { o?.antwort(ja); setO(null); };
  return (
    <Modal opened={!!o} onClose={() => antworte(false)} title="Bitte bestätigen" centered zIndex={500} transitionProps={{ duration: 0 }}>
      <Stack>
        <Text style={{ overflowWrap: 'anywhere' }}>{o?.text}</Text>
        <Group justify="end">
          <Button variant="default" data-autofocus onClick={() => antworte(false)}>Abbrechen</Button>
          <Button color={o?.gefahr ? 'red' : undefined} onClick={() => antworte(true)}>{o?.knopf}</Button>
        </Group>
      </Stack>
    </Modal>
  );
}
