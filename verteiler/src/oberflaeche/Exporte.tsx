import { Menu } from '@mantine/core';
import type { RefObject } from 'react';
import type { VerteilerAnsicht } from '../ansicht3d/ansicht';
import type { Projekt } from '../daten/ablage';
import type { Aufbau } from '../kern/aufbau';
import type { Verteiler } from '../kern/modell';
import type { Stueckliste } from '../kern/stueckliste';
import { dateiname, speichereDatei } from './download';

export function Exporte({ projekt, ansicht }: { projekt: Projekt; v: Verteiler; aufbau: Aufbau; st: Stueckliste; ansicht: RefObject<VerteilerAnsicht | null> }) {
  const png = async () => {
    const url = ansicht.current?.bildPng();
    if (!url) return;
    speichereDatei(await (await fetch(url)).blob(), dateiname(projekt.name, 'png'));
  };
  return (
    <>
      <Menu.Divider />
      <Menu.Label>Zeichnung</Menu.Label>
      <Menu.Item onClick={() => void png()}>3D-Bild (PNG)</Menu.Item>
    </>
  );
}
