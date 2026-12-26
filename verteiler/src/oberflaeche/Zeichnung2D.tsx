/** 2D-Ableitung im Browser: Vorder-, Seiten- und Draufsicht mit Bemaßung als SVG (gleiche Daten wie PDF und DXF). */
import { SegmentedControl, Stack, Text } from '@mantine/core';
import { useMemo, useState } from 'react';
import { alleAnsichten, type Ansicht2D, type Mass2D } from '../kern/ansichten2d';
import type { Aufbau } from '../kern/aufbau';
import type { Verteiler } from '../kern/modell';
import { ZoomFlaeche } from './ZoomFlaeche';

const FARBE: Record<string, string> = {
  vorlauf: '#b42318', ruecklauf: '#2446e8', flansch: '#4f5d6b', armatur: '#26333e', pumpe: '#17703f', motor: '#14212b',
  messgeraet: '#9a5300', gestell: '#7a8998', weiche: '#3a4753',
};

function Mass({ m, s }: { m: Mass2D; s: number }) {
  const t = 18 * s;
  if (m.richtung === 'h') {
    const y = m.von[1] + m.versatz;
    return (
      <g stroke="#555" strokeWidth={1.2 * s}>
        <line x1={m.von[0]} y1={m.von[1]} x2={m.von[0]} y2={y} /><line x1={m.bis[0]} y1={m.bis[1]} x2={m.bis[0]} y2={y} />
        <line x1={m.von[0]} y1={y} x2={m.bis[0]} y2={y} />
        <line x1={m.von[0] - t} y1={y - t} x2={m.von[0] + t} y2={y + t} /><line x1={m.bis[0] - t} y1={y - t} x2={m.bis[0] + t} y2={y + t} />
        <text x={(m.von[0] + m.bis[0]) / 2} y={-(y + 12 * s)} transform="scale(1,-1)" fontSize={34 * s} textAnchor="middle" fill="#222" stroke="none">{m.text}</text>
      </g>
    );
  }
  const x = m.von[0] + m.versatz;
  const my = (m.von[1] + m.bis[1]) / 2;
  return (
    <g stroke="#555" strokeWidth={1.2 * s}>
      <line x1={m.von[0]} y1={m.von[1]} x2={x} y2={m.von[1]} /><line x1={m.bis[0]} y1={m.bis[1]} x2={x} y2={m.bis[1]} />
      <line x1={x} y1={m.von[1]} x2={x} y2={m.bis[1]} />
      <line x1={x - t} y1={m.von[1] - t} x2={x + t} y2={m.von[1] + t} /><line x1={x - t} y1={m.bis[1] - t} x2={x + t} y2={m.bis[1] + t} />
      <text x={x - 12 * s} y={-my} transform={`scale(1,-1) rotate(-90 ${x - 12 * s} ${-my})`} fontSize={34 * s} textAnchor="middle" fill="#222" stroke="none">{m.text}</text>
    </g>
  );
}

function Blatt({ a }: { a: Ansicht2D }) {
  const b = a.max[0] - a.min[0], h = a.max[1] - a.min[1];
  const s = Math.max(b, h) / 2500; // Strichstärke und Schrift an die Größe anpassen
  return (
    <svg viewBox={`${a.min[0]} ${-a.max[1]} ${b} ${h}`} style={{ width: '100%', height: '100%' }} role="img" aria-label={a.titel}>
      <g transform="scale(1,-1)">
        {a.elemente.map((e, i) => (e.typ === 'kreis'
          ? <circle key={i} cx={e.u} cy={e.v} r={e.d / 2} fill="none" stroke={FARBE[e.rolle] ?? '#000'} strokeWidth={2 * s} />
          : <rect key={i} x={e.u - e.b / 2} y={e.v - e.h / 2} width={e.b} height={e.h} fill="none" stroke={FARBE[e.rolle] ?? '#000'} strokeWidth={2 * s} />))}
        {a.masse.map((m, i) => <Mass key={i} m={m} s={s} />)}
        {a.texte.map((t, i) => <text key={i} x={t.u} y={-t.v} transform="scale(1,-1)" fontSize={34 * s} textAnchor="middle" fill="#14212b">{t.text}</text>)}
      </g>
    </svg>
  );
}

export function Zeichnung2D({ v, aufbau }: { v: Verteiler; aufbau: Aufbau }) {
  const ansichten = useMemo(() => alleAnsichten(v, aufbau), [v, aufbau]);
  const [blick, setBlick] = useState<string>('vorne');
  const a = ansichten.find((x) => x.blick === blick) ?? ansichten[0];
  return (
    <Stack h="100%" gap="xs" p="sm">
      <div className="wischleiste"><SegmentedControl value={blick} onChange={setBlick} data={ansichten.map((x) => ({ value: x.blick, label: x.titel }))} /></div>
      <ZoomFlaeche key={a.blick}><Blatt a={a} /></ZoomFlaeche>
      <Text size="xs" c="dimmed">Maße in mm. Dieselben Ansichten stehen im PDF-Plan und in der DXF-Zeichnung (Export-Menü).</Text>
    </Stack>
  );
}
