/** Einstieg: Server prüfen → Anmeldung (Server) oder Einzelplatz → Projektliste → Editor. */
import { Center, Loader } from '@mantine/core';
import { useCallback, useEffect, useState } from 'react';
import { lokaleAblage, serverAblage, type Ablage } from '../daten/ablage';
import { anfrage, pruefeServer, type Benutzer } from '../daten/api';
import { ladeKatalog, lokaleBibliothek, serverBibliothek, type Bibliothek } from '../daten/bibliothek';
import { Benutzerverwaltung } from './Benutzerverwaltung';
import { BibliothekSeite } from './Bibliothek';
import { Anmeldung } from './Anmeldung';
import { Editor } from './Editor';
import { Projektliste } from './Projektliste';
import { lokalerSpeicher, merkeProjekt } from '../kern/kopplung';

export interface Sitzung { ablage: Ablage; bibliothek: Bibliothek; benutzer: Benutzer | null; abmelden: () => void }

export function App() {
  const [zustand, setZustand] = useState<'pruefe' | 'anmelden' | 'bereit'>('pruefe');
  const [benutzer, setBenutzer] = useState<Benutzer | null>(null);
  const [ablage, setAblage] = useState<Ablage>(lokaleAblage);
  // geöffnetes Projekt in der Adresse merken, damit Neuladen im Projekt bleibt
  const [projektId, setProjektIdRoh] = useState<string | null>(() => /^#projekt=([\w-]{1,64})$/.exec(window.location.hash)?.[1] ?? null);
  const setProjektId = useCallback((id: string | null) => {
    setProjektIdRoh(id);
    window.history.replaceState(null, '', id ? `#projekt=${id}` : window.location.pathname + window.location.search);
  }, []);
  // für den Reiter „Verteiler“ im Heizhaus-Konfigurator: zurück ins zuletzt offene Projekt
  // (bleibt auch nach „Zur Projektliste“ stehen, damit „Verteiler planen“ es zum Verknüpfen vorschlägt)
  useEffect(() => { const sp = lokalerSpeicher(); if (sp && projektId) merkeProjekt(sp, projektId); }, [projektId]);
  const [seite, setSeite] = useState<'projekte' | 'bibliothek' | 'benutzer'>('projekte');

  const starte = useCallback(async () => {
    const s = await pruefeServer();
    if (s === null) {
      setAblage(lokaleAblage);
      setBenutzer(null);
      await ladeKatalog(lokaleBibliothek);
      setZustand('bereit');
    } else if (s === 'abgemeldet') {
      setAblage(serverAblage);
      setZustand('anmelden');
    } else {
      setAblage(serverAblage);
      setBenutzer(s);
      setZustand(s.muss_passwort_aendern ? 'anmelden' : 'bereit');
      await ladeKatalog(serverBibliothek);
    }
  }, []);

  useEffect(() => { void starte(); }, [starte]);

  const abmelden = async () => {
    try { await anfrage('/auth/abmelden', { methode: 'POST' }); } catch { /* egal */ }
    setBenutzer(null);
    setProjektId(null);
    setSeite('projekte');
    setZustand('anmelden');
  };

  if (zustand === 'pruefe') return <Center h="100%"><Loader /></Center>;
  if (zustand === 'anmelden') return <Anmeldung benutzer={benutzer} fertig={() => void starte()} />;
  const sitzung: Sitzung = { ablage, bibliothek: ablage.art === 'server' ? serverBibliothek : lokaleBibliothek, benutzer, abmelden: () => void abmelden() };
  if (projektId) return <Editor sitzung={sitzung} projektId={projektId} zurueck={() => setProjektId(null)} />;
  if (seite === 'bibliothek') return <BibliothekSeite sitzung={sitzung} zurueck={() => setSeite('projekte')} />;
  if (seite === 'benutzer' && benutzer?.rolle === 'admin') return <Benutzerverwaltung sitzung={sitzung} zurueck={() => setSeite('projekte')} />;
  return <Projektliste sitzung={sitzung} oeffne={setProjektId} seite={setSeite} />;
}

export function darfBearbeiten(b: Benutzer | null) {
  return !b || b.rolle !== 'vertrieb';
}
