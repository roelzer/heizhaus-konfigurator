import { Alert, Button, Card, Center, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core';
import { useState } from 'react';
import { anfrage, ApiFehler, type Benutzer } from '../daten/api';

export function Anmeldung({ benutzer, fertig }: { benutzer: Benutzer | null; fertig: () => void }) {
  const [email, setEmail] = useState('');
  const [passwort, setPasswort] = useState('');
  const [neu, setNeu] = useState('');
  const [neu2, setNeu2] = useState('');
  const [fehler, setFehler] = useState('');
  const [laeuft, setLaeuft] = useState(false);
  const wechsel = benutzer?.muss_passwort_aendern;

  const senden = async (e: React.FormEvent) => {
    e.preventDefault();
    setFehler('');
    setLaeuft(true);
    try {
      if (wechsel) {
        if (neu.length < 12) throw new Error('Das neue Passwort braucht mindestens 12 Zeichen.');
        if (neu !== neu2) throw new Error('Die beiden neuen Passwörter sind verschieden.');
        await anfrage('/auth/passwort', { json: { alt: passwort, neu } });
      } else {
        await anfrage('/auth/anmelden', { json: { email, passwort } });
      }
      fertig();
    } catch (err) {
      setFehler(err instanceof ApiFehler || err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen.');
    } finally {
      setLaeuft(false);
    }
  };

  return (
    <Center h="100%">
      <Card w={400}>
        <form onSubmit={senden}>
          <Stack>
            <div>
              <Title order={2}>Verteiler-Konfigurator</Title>
              <Text c="dimmed" size="sm">{wechsel ? 'Bitte ein eigenes Passwort festlegen.' : 'Anmelden mit Ihrem Firmenkonto'}</Text>
            </div>
            {!wechsel && <TextInput label="E-Mail" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.currentTarget.value)} />}
            <PasswordInput label={wechsel ? 'Bisheriges Passwort' : 'Passwort'} autoComplete="current-password" required value={passwort} onChange={(e) => setPasswort(e.currentTarget.value)} />
            {wechsel && (
              <>
                <PasswordInput label="Neues Passwort (mind. 12 Zeichen)" autoComplete="new-password" required value={neu} onChange={(e) => setNeu(e.currentTarget.value)} />
                <PasswordInput label="Neues Passwort wiederholen" autoComplete="new-password" required value={neu2} onChange={(e) => setNeu2(e.currentTarget.value)} />
              </>
            )}
            {fehler && <Alert color="red">{fehler}</Alert>}
            <Button type="submit" loading={laeuft}>{wechsel ? 'Passwort speichern' : 'Anmelden'}</Button>
          </Stack>
        </form>
      </Card>
    </Center>
  );
}
