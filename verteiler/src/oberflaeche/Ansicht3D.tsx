import { ActionIcon, Group, Paper, SegmentedControl, Tooltip } from '@mantine/core';
import { IconFocus2 } from '@tabler/icons-react';
import { useEffect, useRef } from 'react';
import type { Aufbau } from '../kern/aufbau';
import { VerteilerAnsicht, type Blick } from '../ansicht3d/ansicht';

export function Ansicht3D({ aufbau, auswahl, waehle, bereit }: { aufbau: Aufbau; auswahl: string | null; waehle: (id: string | null) => void; bereit?: (a: VerteilerAnsicht | null) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const ansicht = useRef<VerteilerAnsicht | null>(null);
  const waehleRef = useRef(waehle);
  waehleRef.current = waehle;
  const bereitRef = useRef(bereit);
  bereitRef.current = bereit;

  useEffect(() => {
    if (!ref.current) return;
    const a = new VerteilerAnsicht(ref.current);
    a.setzeAuswahlRueckruf((id) => waehleRef.current(id === 'gestell' ? 'sammler-vl' : id));
    ansicht.current = a;
    bereitRef.current?.(a);
    return () => { bereitRef.current?.(null); a.entsorge(); ansicht.current = null; };
  }, []);

  useEffect(() => { ansicht.current?.zeige(aufbau, auswahl); }, [aufbau, auswahl]);

  return (
    <div style={{ position: 'relative', height: '100%' }}>
      <div ref={ref} className="ansicht3d" />
      <Paper className="ansicht-leiste" p={4} shadow="md">
        <Group gap={4}>
          <SegmentedControl size="xs" data={[{ value: 'iso', label: '3D' }, { value: 'vorne', label: 'Vorne' }, { value: 'seite', label: 'Seite' }, { value: 'oben', label: 'Oben' }]}
            defaultValue="iso" onChange={(b) => ansicht.current?.blick(b as Blick)} />
          <Tooltip label="Einpassen"><ActionIcon variant="subtle" aria-label="Einpassen" onClick={() => ansicht.current?.blick('iso')}><IconFocus2 size={18} /></ActionIcon></Tooltip>
        </Group>
      </Paper>
      <div className="ansicht-legende">
        <span style={{ color: 'var(--ep-fehler)' }}>■</span> Vorlauf &nbsp; <span style={{ color: 'var(--ep-akzent)' }}>■</span> Rücklauf &nbsp; <span style={{ color: 'var(--ep-erfolg)' }}>■</span> Pumpe &nbsp; <span style={{ color: 'var(--ep-warnung)' }}>■</span> Messtechnik
      </div>
    </div>
  );
}
