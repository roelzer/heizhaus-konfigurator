/** Einstieg: Server prüfen → Anmeldung (Server) oder Einzelplatz → Projektliste → Editor. */
import { Center, Loader } from '@mantine/core';
import { useCallback, useEffect, useState } from 'react';
import { lokaleAblage, serverAblage, type Ablage } from '../daten/ablage';
import { anfrage, pruefeServer, type Benutzer } from '../daten/api';
import { setzeKatalog, type Artikel } from '../kern/katalog';
import { Anmeldung } from './Anmeldung';
import { Editor } from './Editor';
import { Projektliste } from './Projektliste';

export interface Sitzung { ablage: Ablage; benutzer: Benutzer | null; abmelden: () => void }

export function App() {
  const [zustand, setZustand] = useState<'pruefe' | 'anmelden' | 'bereit'>('pruefe');
  const [benutzer, setBenutzer] = useState<Benutzer | null>(null);
  const [ablage, setAblage] = useState<Ablage>(lokaleAblage);
  const [projektId, setProjektId] = useState<string | null>(null);

  const starte = useCallback(async () => {
    const s = await pruefeServer();
    if (s === null) {
      setAblage(lokaleAblage);
      setBenutzer(null);
      setZustand('bereit');
    } else if (s === 'abgemeldet') {
      setAblage(serverAblage);
      setZustand('anmelden');
    } else {
      setAblage(serverAblage);
      setBenutzer(s);
      setZustand(s.muss_passwort_aendern ? 'anmelden' : 'bereit');
      try { setzeKatalog(await anfrage<Artikel[]>('/katalog')); } catch { /* Stückliste bleibt ohne Preise */ }
    }
  }, []);

  useEffect(() => { void starte(); }, [starte]);

  const abmelden = async () => {
    try { await anfrage('/auth/abmelden', { methode: 'POST' }); } catch { /* egal */ }
    setBenutzer(null);
    setProjektId(null);
    setZustand('anmelden');
  };

  if (zustand === 'pruefe') return <Center h="100%"><Loader /></Center>;
  if (zustand === 'anmelden') return <Anmeldung benutzer={benutzer} fertig={() => void starte()} />;
  const sitzung: Sitzung = { ablage, benutzer, abmelden: () => void abmelden() };
  if (projektId) return <Editor sitzung={sitzung} projektId={projektId} zurueck={() => setProjektId(null)} />;
  return <Projektliste sitzung={sitzung} oeffne={setProjektId} />;
}

export function darfBearbeiten(b: Benutzer | null) {
  return !b || b.rolle !== 'vertrieb';
}
