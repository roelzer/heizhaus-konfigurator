/** Export-Menü: PDF-Plan, Datenblatt/Angebot, DXF, STEP, IFC, PNG – alles im Browser; dazu die Einstellungen für Schriftfeld und Firmenlogo. */
import { Button, FileButton, Group, Image, Menu, Modal, Stack, Text, TextInput } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useState, type RefObject } from 'react';
import type { VerteilerAnsicht } from '../ansicht3d/ansicht';
import type { Projekt } from '../daten/ablage';
import type { Benutzer } from '../daten/api';
import { erzeugeDxf } from '../export/dxf-export';
import { erzeugeIfc } from '../export/ifc-export';
import { erzeugeDatenblattPdf, erzeugePlanPdf, type PdfKopf } from '../export/pdf-export';
import { erzeugeStep } from '../export/step-export';
import { alleAnsichten } from '../kern/ansichten2d';
import type { Aufbau } from '../kern/aufbau';
import type { Verteiler } from '../kern/modell';
import type { Stueckliste } from '../kern/stueckliste';
import { dateiname, speichereDatei } from './download';

const SCHLUESSEL = 'verteiler-konfigurator:schriftfeld:v1';
const MAX_LOGO_BYTES = 1024 * 1024;
interface Schriftfeld { firma: string; bearbeiter: string; logo: string | null }

export function liesSchriftfeld(): Schriftfeld {
  try {
    const roh = JSON.parse(localStorage.getItem(SCHLUESSEL) ?? '{}') as Partial<Schriftfeld>;
    const logo = typeof roh.logo === 'string' && /^data:image\/(png|jpeg);base64,/.test(roh.logo) ? roh.logo : null;
    return { firma: typeof roh.firma === 'string' ? roh.firma.slice(0, 80) : 'ENERPIPE GmbH', bearbeiter: typeof roh.bearbeiter === 'string' ? roh.bearbeiter.slice(0, 80) : '', logo };
  } catch { return { firma: 'ENERPIPE GmbH', bearbeiter: '', logo: null }; }
}

function kopf(p: Projekt, benutzer: Benutzer | null): PdfKopf {
  const s = liesSchriftfeld();
  return {
    projekt: p.name, kunde: p.kunde, ort: p.ort, bearbeiter: s.bearbeiter || benutzer?.name || '',
    stand: new Date().toLocaleDateString('de-DE'), zeichnungsnr: `VK-${p.id.slice(0, 8).toUpperCase()}`, firma: s.firma, logo: s.logo,
  };
}

export function Exporte({ projekt, v, aufbau, st, ansicht, benutzer, schriftfeld }: { projekt: Projekt; v: Verteiler; aufbau: Aufbau; st: Stueckliste; ansicht: RefObject<VerteilerAnsicht | null>; benutzer: Benutzer | null; schriftfeld: () => void }) {
  const bild = () => { try { return ansicht.current?.bildPng() ?? null; } catch { return null; } };
  const sicher = (f: () => void | Promise<void>) => async () => {
    try { await f(); } catch (e) { notifications.show({ color: 'red', title: 'Export fehlgeschlagen', message: (e as Error).message }); }
  };
  const png = sicher(async () => {
    const url = bild();
    if (!url) throw new Error('Die 3D-Ansicht ist noch nicht bereit.');
    speichereDatei(await (await fetch(url)).blob(), dateiname(projekt.name, 'png'));
  });
  const planPdf = sicher(() => { erzeugePlanPdf(v, alleAnsichten(v, aufbau), st, bild(), kopf(projekt, benutzer)).save(dateiname(`${projekt.name} Plan`, 'pdf')); });
  const datenblatt = sicher(() => { erzeugeDatenblattPdf(v, aufbau, st, bild(), kopf(projekt, benutzer)).save(dateiname(`${projekt.name} Datenblatt`, 'pdf')); });
  const dxf = sicher(() => {
    const k = kopf(projekt, benutzer);
    speichereDatei(erzeugeDxf(alleAnsichten(v, aufbau), { projekt: k.projekt, verteiler: v.name, kunde: k.kunde, datum: k.stand, bearbeiter: k.bearbeiter }), dateiname(projekt.name, 'dxf'), 'application/dxf');
  });
  const step = sicher(() => speichereDatei(erzeugeStep(v, aufbau, projekt.name), dateiname(projekt.name, 'stp'), 'application/step'));
  const ifc = sicher(() => speichereDatei(erzeugeIfc(v, aufbau, projekt.name), dateiname(projekt.name, 'ifc'), 'application/x-step'));
  return (
    <>
      <Menu.Divider />
      <Menu.Label>Zeichnung und Angebot</Menu.Label>
      <Menu.Item onClick={() => void planPdf()}>Plan als PDF (A3, 3 Ansichten, Stückliste)</Menu.Item>
      <Menu.Item onClick={() => void datenblatt()}>Datenblatt mit Angebot (PDF)</Menu.Item>
      <Menu.Item onClick={() => void png()}>3D-Bild (PNG, aktuelle Ansicht)</Menu.Item>
      <Menu.Divider />
      <Menu.Label>CAD</Menu.Label>
      <Menu.Item onClick={() => void dxf()}>2D-Zeichnung (DXF)</Menu.Item>
      <Menu.Item onClick={() => void step()}>3D-Modell (STEP)</Menu.Item>
      <Menu.Item onClick={() => void ifc()}>3D-Modell für BIM (IFC)</Menu.Item>
      <Menu.Divider />
      <Menu.Item onClick={schriftfeld}>Schriftfeld und Logo …</Menu.Item>
    </>
  );
}

export function SchriftfeldDialog({ offen, schliessen }: { offen: boolean; schliessen: () => void }) {
  const [s, setS] = useState<Schriftfeld>(liesSchriftfeld);
  const logo = (f: File | null) => {
    if (!f) return;
    if (!/^image\/(png|jpeg)$/.test(f.type)) { notifications.show({ color: 'red', message: 'Bitte ein PNG- oder JPG-Bild wählen.' }); return; }
    if (f.size > MAX_LOGO_BYTES) { notifications.show({ color: 'red', message: 'Das Logo darf höchstens 1 MB groß sein.' }); return; }
    const r = new FileReader();
    r.onload = () => setS((x) => ({ ...x, logo: String(r.result) }));
    r.readAsDataURL(f);
  };
  const speichern = () => {
    try { localStorage.setItem(SCHLUESSEL, JSON.stringify(s)); schliessen(); notifications.show({ color: 'green', message: 'Schriftfeld gespeichert.' }); }
    catch { notifications.show({ color: 'red', message: 'Speichern nicht möglich (Browser-Speicher voll?).' }); }
  };
  return (
    <Modal opened={offen} onClose={schliessen} title="Schriftfeld und Logo" centered>
      <Stack>
        <Text size="sm" c="dimmed">Erscheint im Schriftfeld des PDF-Plans und im Kopf des Datenblatts. Gilt für diesen Browser.</Text>
        <TextInput label="Firma" value={s.firma} maxLength={80} onChange={(e) => setS({ ...s, firma: e.currentTarget.value })} />
        <TextInput label="Bearbeiter" description="Leer: Name der Anmeldung" value={s.bearbeiter} maxLength={80} onChange={(e) => setS({ ...s, bearbeiter: e.currentTarget.value })} />
        <Group align="center">
          {s.logo ? <Image src={s.logo} h={40} w="auto" fit="contain" alt="Firmenlogo" /> : <Text size="sm" c="dimmed">Kein Logo</Text>}
          <FileButton onChange={logo} accept="image/png,image/jpeg">{(p) => <Button variant="default" size="xs" {...p}>Logo wählen</Button>}</FileButton>
          {s.logo && <Button variant="subtle" color="red" size="xs" onClick={() => setS({ ...s, logo: null })}>Entfernen</Button>}
        </Group>
        <Group justify="flex-end"><Button variant="default" onClick={schliessen}>Abbrechen</Button><Button onClick={speichern}>Speichern</Button></Group>
      </Stack>
    </Modal>
  );
}
