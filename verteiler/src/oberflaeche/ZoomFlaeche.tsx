/** Fläche zum Vergrößern: zwei Finger oder Mausrad zoomen, ein Finger oder Maus verschiebt, dazu Knöpfe. */
import { ActionIcon, Group } from '@mantine/core';
import { IconArrowsMaximize, IconMinus, IconPlus } from '@tabler/icons-react';
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { begrenze, GANZ, zoomeUm, type Ausschnitt } from './zoom';

export function ZoomFlaeche({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const finger = useRef(new Map<number, { x: number; y: number }>());
  const [a, setA] = useState<Ausschnitt>(GANZ);
  const mass = () => ref.current!.getBoundingClientRect();

  // Mausrad: React hängt es passiv ein, dann würde die Seite mitrollen
  useEffect(() => {
    const el = ref.current!;
    const rad = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      setA((x) => zoomeUm(x, Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top, r.width, r.height));
    };
    el.addEventListener('wheel', rad, { passive: false });
    // nach dem Drehen des Handys passt der Ausschnitt nicht mehr: neu begrenzen
    const groesse = new ResizeObserver(() => { const r = el.getBoundingClientRect(); setA((x) => begrenze(x, r.width, r.height)); });
    groesse.observe(el);
    return () => { el.removeEventListener('wheel', rad); groesse.disconnect(); };
  }, []);

  const runter = (e: PointerEvent) => {
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* Zeiger schon losgelassen */ }
    finger.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const bewegt = (e: PointerEvent) => {
    const alt = finger.current.get(e.pointerId);
    if (!alt) return;
    const neu = { x: e.clientX, y: e.clientY };
    finger.current.set(e.pointerId, neu);
    const r = mass();
    const anderer = [...finger.current].find(([id]) => id !== e.pointerId)?.[1];
    if (!anderer) { setA((x) => begrenze({ ...x, x: x.x + neu.x - alt.x, y: x.y + neu.y - alt.y }, r.width, r.height)); return; }
    const vorher = Math.hypot(alt.x - anderer.x, alt.y - anderer.y), jetzt = Math.hypot(neu.x - anderer.x, neu.y - anderer.y);
    // Ein bewegter Finger verschiebt die Mitte zwischen beiden nur halb
    const mx = (neu.x + anderer.x) / 2 - r.left, my = (neu.y + anderer.y) / 2 - r.top;
    const dx = (neu.x - alt.x) / 2, dy = (neu.y - alt.y) / 2;
    if (vorher > 0) setA((x) => zoomeUm({ ...x, x: x.x + dx, y: x.y + dy }, jetzt / vorher, mx, my, r.width, r.height));
  };
  const hoch = (e: PointerEvent) => { finger.current.delete(e.pointerId); };
  const knopf = (f: number) => { const r = mass(); setA((x) => zoomeUm(x, f, r.width / 2, r.height / 2, r.width, r.height)); };

  return (
    <div className="zoom-rahmen">
      <div ref={ref} className="zoom-flaeche" data-vergroessert={a.k > 1} data-test="zoom-flaeche" onPointerDown={runter} onPointerMove={bewegt} onPointerUp={hoch} onPointerCancel={hoch}>
        <div style={{ position: 'absolute', left: a.x, top: a.y, width: `${a.k * 100}%`, height: `${a.k * 100}%` }}>{children}</div>
      </div>
      <Group gap={6} className="zoom-knoepfe">
        <ActionIcon variant="default" size="lg" aria-label="Verkleinern" disabled={a.k <= 1} onClick={() => knopf(1 / 1.5)}><IconMinus size={18} /></ActionIcon>
        <ActionIcon variant="default" size="lg" aria-label="Vergrößern" onClick={() => knopf(1.5)}><IconPlus size={18} /></ActionIcon>
        <ActionIcon variant="default" size="lg" aria-label="Ganze Zeichnung zeigen" disabled={a.k <= 1} onClick={() => setA(GANZ)}><IconArrowsMaximize size={18} /></ActionIcon>
      </Group>
    </div>
  );
}
