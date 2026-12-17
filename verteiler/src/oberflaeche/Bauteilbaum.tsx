/** Bauteilbaum links: Verteiler, Sammler, Abgänge (mit Farbe nach Art), Hinzufügen. */
import { Badge, Button, Menu, ScrollArea, Stack, Text } from '@mantine/core';
import { IconChevronDown, IconPlus } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import type { Aufbau } from '../kern/aufbau';
import type { Hinweis } from '../kern/pruefung';
import * as ae from '../kern/aenderungen';
import type { AbgangArt, Verteiler } from '../kern/modell';

const ART_FARBE: Record<AbgangArt, string> = { erzeuger: 'var(--ep-fehler)', verbraucher: 'var(--ep-akzent)', puffer: 'var(--ep-erfolg)', reserve: 'var(--ep-linie-stark)' };

function Zeile({ aktiv, onClick, children }: { aktiv: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <div className="baum-zeile" data-aktiv={aktiv} role="treeitem" aria-selected={aktiv} tabIndex={0}
      onClick={onClick} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } }}>
      {children}
    </div>
  );
}

export function Bauteilbaum({ v, aufbau, hinweise, auswahl, waehle, setze, nurLesen }: { v: Verteiler; aufbau: Aufbau; hinweise: Hinweis[]; auswahl: string | null; waehle: (id: string | null) => void; setze: (f: (v: Verteiler) => Verteiler) => void; nurLesen: boolean }) {
  const fehlerAn = (id: string) => hinweise.filter((h) => h.bauteil === id && h.stufe !== 'hinweis').length;
  const neu = (art: AbgangArt) => {
    const n = ae.neuerAbgang(v, art);
    if (n === v) return;
    const neueId = n.abgaenge[n.abgaenge.length - 1].id;
    setze(() => n);
    waehle(neueId);
  };
  return (
    <Stack gap={4} h="100%">
      <Text size="xs" fw={600} c="dimmed" tt="uppercase" px={8}>Bauteile</Text>
      <ScrollArea style={{ flex: 1 }} type="auto">
        <div role="tree" aria-label="Bauteilbaum">
          <Zeile aktiv={auswahl === null} onClick={() => waehle(null)}><strong>{v.name}</strong></Zeile>
          <Zeile aktiv={auswahl === 'sammler-vl' || auswahl === 'sammler-rl'} onClick={() => waehle('sammler-vl')}>
            <span style={{ paddingLeft: 12 }}>Sammler VL/RL</span>
            <Text size="xs" c="dimmed" ml="auto" className="zahl">DN {aufbau.sammlerDn}</Text>
          </Zeile>
          {v.abgaenge.map((a, i) => (
            <Zeile key={a.id} aktiv={auswahl === a.id} onClick={() => waehle(a.id)}>
              <span style={{ paddingLeft: 12 }} />
              <span className="punkt" style={{ background: ART_FARBE[a.art] }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.name}</span>
              {fehlerAn(a.id) > 0 && <Badge size="xs" color="red">{fehlerAn(a.id)}</Badge>}
              <Text size="xs" c="dimmed" ml="auto" className="zahl">DN {aufbau.abgaenge[i].dn}</Text>
            </Zeile>
          ))}
        </div>
      </ScrollArea>
      {!nurLesen && (
        <Menu position="top-start" width={220}>
          <Menu.Target>
            <Button leftSection={<IconPlus size={16} />} rightSection={<IconChevronDown size={14} />} variant="light" fullWidth>Abgang hinzufügen</Button>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item onClick={() => neu('verbraucher')}>Heizkreis / Verbraucher</Menu.Item>
            <Menu.Item onClick={() => neu('erzeuger')}>Erzeuger (Kessel, WP)</Menu.Item>
            <Menu.Item onClick={() => neu('puffer')}>Pufferanschluss</Menu.Item>
            <Menu.Item onClick={() => neu('reserve')}>Reserve</Menu.Item>
          </Menu.Dropdown>
        </Menu>
      )}
    </Stack>
  );
}
