import { ActionIcon, Group, Paper, SegmentedControl, Tooltip } from '@mantine/core';
import { IconFocus2 } from '@tabler/icons-react';
import { notifications } from '@mantine/notifications';
import { useEffect, useRef, useState } from 'react';
import type { Farbschema } from '../ansicht3d/farben';
import type { Aufbau } from '../kern/aufbau';
import { VerteilerAnsicht, type Blick } from '../ansicht3d/ansicht';
import { ladeTeilmodell, MAX_TEILMODELLE, type TeilModell } from '../ansicht3d/teilmodelle';
import type { Bibliothek } from '../daten/bibliothek';

export function Ansicht3D({ aufbau, auswahl, waehle, bereit, bibliothek }: { aufbau: Aufbau; auswahl: string | null; waehle: (id: string | null) => void; bereit?: (a: VerteilerAnsicht | null) => void; bibliothek?: Bibliothek }) {
  const ref = useRef<HTMLDivElement>(null);
  const ansicht = useRef<VerteilerAnsicht | null>(null);
  const waehleRef = useRef(waehle);
  waehleRef.current = waehle;
  const bereitRef = useRef(bereit);
  bereitRef.current = bereit;
  const [farben, setFarben] = useState<Farbschema>(() => {
    try { return localStorage.getItem('verteiler.farbschema') === 'medium' ? 'medium' : 'stahl'; } catch { return 'stahl'; }
  });

  useEffect(() => {
    if (!ref.current) return;
    const a = new VerteilerAnsicht(ref.current);
    a.setzeAuswahlRueckruf((id) => waehleRef.current(id === 'gestell' ? 'sammler-vl' : id));
    ansicht.current = a;
    // Nur in der Entwicklung: Zugriff für Leistungsmessung und Fotos (renderer.info), im Build entfernt
    if (import.meta.env.DEV) (window as unknown as { __verteilerAnsicht?: VerteilerAnsicht }).__verteilerAnsicht = a;
    bereitRef.current?.(a);
    return () => { bereitRef.current?.(null); a.entsorge(); ansicht.current = null; };
  }, []);

  useEffect(() => { ansicht.current?.zeige(aufbau, auswahl); }, [aufbau, auswahl]);
  useEffect(() => {
    ansicht.current?.setzeFarbschema(farben);
    try { localStorage.setItem('verteiler.farbschema', farben); } catch { /* privater Modus: nur nicht merken */ }
  }, [farben]);

  // Herstellermodelle aus der Bibliothek nachladen (nur mit Server); Fehler lassen die eigene Darstellung stehen
  useEffect(() => {
    const laden = bibliothek?.modell?.bind(bibliothek);
    if (!bibliothek || !laden) return;
    let ab = false;
    (async () => {
      const teile = (await bibliothek.liste()).filter((b) => b.modell_datei && b.aktiv).slice(0, MAX_TEILMODELLE);
      const modelle: TeilModell[] = [];
      const fehler: string[] = [];
      for (const b of teile) {
        try {
          const objekt = await ladeTeilmodell(await laden(b.id));
          if (objekt) modelle.push({ schluessel: b.schluessel, dn: b.dn, objekt });
          else fehler.push(b.bezeichnung || b.schluessel);
        } catch {
          fehler.push(b.bezeichnung || b.schluessel);
        }
        if (ab) return;
      }
      if (!ab && modelle.length) ansicht.current?.setzeTeilmodelle(modelle);
      // Nicht lesbare Modelle melden, die Standarddarstellung bleibt für diese Teile
      if (!ab && fehler.length) {
        notifications.show({ color: 'yellow', title: '3D-Modell nicht lesbar', message: `${fehler.slice(0, 5).join(', ')}${fehler.length > 5 ? ' …' : ''} – es wird die Standarddarstellung gezeigt (nur GLB, GLTF mit eingebetteten Daten oder STEP).` });
      }
    })().catch((e: unknown) => {
      if (!ab) notifications.show({ color: 'yellow', message: `Herstellermodelle aus der Bibliothek konnten nicht geladen werden (${e instanceof Error ? e.message : 'unbekannter Fehler'}).` });
    });
    return () => { ab = true; };
  }, [bibliothek]);

  return (
    <div style={{ position: 'relative', height: '100%' }}>
      <div ref={ref} className="ansicht3d" />
      <Paper className="ansicht-leiste" p={4} shadow="md">
        <Group gap={4}>
          <SegmentedControl size="xs" data={[{ value: 'iso', label: '3D' }, { value: 'vorne', label: 'Vorne' }, { value: 'seite', label: 'Seite' }, { value: 'oben', label: 'Oben' }]}
            defaultValue="iso" onChange={(b) => ansicht.current?.blick(b as Blick)} />
          <Tooltip label="Farben: Stahl wie im Werkstattplan oder Vorlauf rot / Rücklauf blau">
            <SegmentedControl size="xs" aria-label="Farben" data={[{ value: 'stahl', label: 'Stahl' }, { value: 'medium', label: 'VL/RL' }]} value={farben} onChange={(x) => setFarben(x as Farbschema)} />
          </Tooltip>
          <Tooltip label="Einpassen"><ActionIcon variant="subtle" aria-label="Einpassen" onClick={() => ansicht.current?.blick('iso')}><IconFocus2 size={18} /></ActionIcon></Tooltip>
        </Group>
      </Paper>
      <div className="ansicht-legende">
        {farben === 'medium'
          ? <><span style={{ color: 'var(--ep-fehler)' }}>■</span> Vorlauf &nbsp; <span style={{ color: 'var(--ep-akzent)' }}>■</span> Rücklauf &nbsp; <span style={{ color: 'var(--ep-erfolg)' }}>■</span> Pumpe &nbsp; <span style={{ color: 'var(--ep-warnung)' }}>■</span> Messtechnik</>
          : <>Stahl wie im Werkstattplan (ohne Dämmung) · Vorlauf hinten, Rücklauf vorne</>}
      </div>
    </div>
  );
}
