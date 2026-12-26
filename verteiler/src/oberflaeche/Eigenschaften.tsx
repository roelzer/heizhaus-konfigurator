/** Eigenschaftenfenster: zeigt die Felder des gewählten Bauteils. */
import { ActionIcon, Badge, Button, Divider, Group, ScrollArea, SimpleGrid, Stack, Text as T, Title, Tooltip } from '@mantine/core';
import { IconArrowDown, IconArrowUp, IconCopy, IconTrash } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import * as ae from '../kern/aenderungen';
import type { Aufbau } from '../kern/aufbau';
import { abgangDn, abgangVolumenstrom, druckgefaelle_Pa_m, geschwindigkeit_m_s, sammlerDn, sammlerVolumenstrom } from '../kern/hydraulik';
import { DN_REIHE, type Nennweite, type Verteiler } from '../kern/modell';
import { berechneKreis } from '../kern/auslegung';
import { AUTORITAET_MIN, GRENZEN, WEICHE_REIHE } from '../kern/masse';
import { berechneWeiche, hatWeichenbehaelter } from '../kern/weiche';
import { Schalter, Text, Wahl, Zahl, ZahlOderLeer, kvsText, mm, zahl } from './felder';

type Setze = (f: (v: Verteiler) => Verteiler) => void;

const DN_OPTIONEN = (auto: Nennweite) => [{ value: 'auto', label: `automatisch (DN ${auto})` }, ...DN_REIHE.map((d) => ({ value: String(d), label: `DN ${d}` }))];

function Abschnitt({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <Stack gap="xs">
      <T size="xs" fw={600} c="dimmed" tt="uppercase">{titel}</T>
      {children}
    </Stack>
  );
}

export function Eigenschaften({ v, aufbau, auswahl, setze, waehle, nurLesen }: { v: Verteiler; aufbau: Aufbau; auswahl: string | null; setze: Setze; waehle: (id: string | null) => void; nurLesen: boolean }) {
  const a = v.abgaenge.find((x) => x.id === auswahl);
  let inhalt: ReactNode;
  if (a) inhalt = <AbgangFelder v={v} id={a.id} aufbau={aufbau} setze={setze} waehle={waehle} />;
  else if (auswahl === 'sammler-vl' || auswahl === 'sammler-rl' || auswahl === 'gestell') inhalt = <SammlerFelder v={v} aufbau={aufbau} setze={setze} />;
  else inhalt = <AllgemeinFelder v={v} setze={setze} />;
  return (
    <ScrollArea h="100%" type="auto" offsetScrollbars>
      <fieldset disabled={nurLesen} style={{ border: 0, padding: 0, margin: 0 }}>
        {nurLesen && <Badge color="gray" mb="sm">Nur lesen (Rolle Vertrieb)</Badge>}
        {inhalt}
      </fieldset>
    </ScrollArea>
  );
}

function SammlerFelder({ v, aufbau, setze }: { v: Verteiler; aufbau: Aufbau; setze: Setze }) {
  const s = v.sammler;
  const q = sammlerVolumenstrom(v);
  const auto = sammlerDn({ ...v, sammler: { ...s, dn: null } });
  return (
    <Stack gap="md">
      <Title order={2}>Sammler</Title>
      <T size="sm" c="dimmed">Vorlauf und Rücklauf, Länge {mm(aufbau.sammlerLaenge_mm)} · {zahl(q, 2)} m³/h · {zahl(geschwindigkeit_m_s(q, aufbau.sammlerDn), 2)} m/s</T>
      <Abschnitt titel="Profil">
        <SimpleGrid cols={2}>
          <Wahl label="Form" wert={s.profil} optionen={[{ value: 'kasten', label: 'Kastenprofil' }, { value: 'rund', label: 'Rohr' }]} aendern={(x) => setze((w) => ae.aendereSammler(w, { profil: x }))} />
          <Wahl label="Nennweite" wert={s.dn === null ? 'auto' : String(s.dn)} optionen={DN_OPTIONEN(auto)} aendern={(x) => setze((w) => ae.aendereSammler(w, { dn: x === 'auto' ? null : (Number(x) as Nennweite) }))} />
          <Wahl label="Werkstoff" wert={s.material} optionen={[{ value: 'stahl', label: 'Stahl' }, { value: 'edelstahl', label: 'Edelstahl' }]} aendern={(x) => setze((w) => ae.aendereSammler(w, { material: x }))} />
          <Zahl label="Außenmaß" beschreibung="aus der Nennweite" wert={aufbau.sammlerQuer_mm} einheit="mm" aendern={() => {}} deaktiviert nachkomma={1} />
        </SimpleGrid>
      </Abschnitt>
      <Abschnitt titel="Lage">
        <SimpleGrid cols={2}>
          <Zahl label="Achshöhe über Boden" wert={s.achshoehe_mm} einheit="mm" schritt={50} aendern={(x) => setze((w) => ae.aendereSammler(w, { achshoehe_mm: x }))} />
          <Zahl label="Achsabstand VL–RL" wert={s.achsabstand_mm} einheit="mm" schritt={50} aendern={(x) => setze((w) => ae.aendereSammler(w, { achsabstand_mm: x }))} />
          <Zahl label="Überstand je Ende" wert={s.ueberstand_mm} einheit="mm" schritt={50} aendern={(x) => setze((w) => ae.aendereSammler(w, { ueberstand_mm: x }))} />
          <Wahl label="Befestigung" wert={s.befestigung} optionen={[{ value: 'stuetzen', label: 'Stützen mit Fußplatten' }, { value: 'rahmen', label: 'Grundrahmen' }, { value: 'wandkonsole', label: 'Wandkonsolen' }]} aendern={(x) => setze((w) => ae.aendereSammler(w, { befestigung: x }))} />
          <Zahl label={s.befestigung === 'wandkonsole' ? 'Konsolen' : 'Stützenpaare'} beschreibung="berechnet aus der Länge" wert={aufbau.fuesse_x_mm.length} aendern={() => {}} deaktiviert />
        </SimpleGrid>
      </Abschnitt>
    </Stack>
  );
}

function AllgemeinFelder({ v, setze }: { v: Verteiler; setze: Setze }) {
  return (
    <Stack gap="md">
      <Title order={2}>Verteiler</Title>
      <Text label="Bezeichnung" wert={v.name} max={80} aendern={(x) => setze((w) => ae.aendereKopf(w, { name: x }))} />
      <SimpleGrid cols={2}>
        <Wahl label="Medium" wert={v.medium} optionen={[{ value: 'heizung', label: 'Heizung' }, { value: 'kaelte', label: 'Kälte' }]} aendern={(x) => setze((w) => ae.aendereKopf(w, { medium: x }))} />
        <Zahl label="Vorlauftemperatur" wert={v.vorlauf_C} einheit="°C" aendern={(x) => setze((w) => ae.aendereKopf(w, { vorlauf_C: x }))} />
      </SimpleGrid>
      <Abschnitt titel="Raum (Kollisionsprüfung)">
        <SimpleGrid cols={2}>
          <Zahl label="Raumhöhe" wert={v.raum.hoehe_mm} einheit="mm" schritt={50} aendern={(x) => setze((w) => ae.aendereRaum(w, { hoehe_mm: x }))} />
          <Zahl label="Freie Wandlänge" wert={v.raum.wandlaenge_mm} einheit="mm" schritt={100} aendern={(x) => setze((w) => ae.aendereRaum(w, { wandlaenge_mm: x }))} />
        </SimpleGrid>
      </Abschnitt>
      <Abschnitt titel="Zubehör am Sammler">
        <Schalter label="Entlüfter" wert={v.zubehoer.entluefter} aendern={(x) => setze((w) => ae.aendereZubehoer(w, { entluefter: x }))} />
        <Schalter label="Entleerung" wert={v.zubehoer.entleerung} aendern={(x) => setze((w) => ae.aendereZubehoer(w, { entleerung: x }))} />
        <Schalter label="Thermometer" wert={v.zubehoer.thermometerSammler} aendern={(x) => setze((w) => ae.aendereZubehoer(w, { thermometerSammler: x }))} />
        <Schalter label="Manometer" wert={v.zubehoer.manometerSammler} aendern={(x) => setze((w) => ae.aendereZubehoer(w, { manometerSammler: x }))} />
        <Schalter label="Hydraulische Weiche" wert={v.zubehoer.hydraulischeWeiche} aendern={(x) => setze((w) => ae.aendereZubehoer(w, { hydraulischeWeiche: x }))} />
        {v.zubehoer.hydraulischeWeiche && <Wahl label="Bauart der Weiche" wert={v.zubehoer.weicheBauart ?? 'behaelter'} optionen={[{ value: 'behaelter', label: 'Hydraulische Weiche (Behälter)' }, { value: 'notweiche', label: 'Notweiche (Bypass mit Klappe)' }]} aendern={(x) => setze((w) => ae.aendereZubehoer(w, { weicheBauart: x }))} />}
        {hatWeichenbehaelter(v) && <WeicheFelder v={v} setze={setze} />}
        <Schalter label="Druckhaltung (Ausdehnungsgefäß)" wert={v.zubehoer.druckhaltung} aendern={(x) => setze((w) => ae.aendereZubehoer(w, { druckhaltung: x }))} />
      </Abschnitt>
      <Abschnitt titel="Dämmung">
        <Schalter label="Gedämmt" wert={v.daemmung.aktiv} aendern={(x) => setze((w) => ae.aendereDaemmung(w, { aktiv: x }))} />
        {v.daemmung.aktiv && <Zahl label="Dämmdicke" wert={v.daemmung.dicke_mm} einheit="mm" schritt={10} aendern={(x) => setze((w) => ae.aendereDaemmung(w, { dicke_mm: x }))} />}
      </Abschnitt>
    </Stack>
  );
}

function AbgangFelder({ v, id, aufbau, setze, waehle }: { v: Verteiler; id: string; aufbau: Aufbau; setze: Setze; waehle: (id: string | null) => void }) {
  const i = v.abgaenge.findIndex((x) => x.id === id);
  const a = v.abgaenge[i];
  const lage = aufbau.abgaenge[i];
  const q = abgangVolumenstrom(a);
  const auto = abgangDn({ ...a, dn: null });
  const p = a.pumpe;
  const ar = a.armaturen;
  const sa = (patch: Parameters<typeof ae.aendereAbgang>[2]) => setze((w) => ae.aendereAbgang(w, id, patch));
  const sr = (patch: Parameters<typeof ae.aendereArmaturen>[2]) => setze((w) => ae.aendereArmaturen(w, id, patch));
  const sp = (patch: Parameters<typeof ae.aenderePumpe>[2]) => setze((w) => ae.aenderePumpe(w, id, patch));
  return (
    <Stack gap="md">
      <Group justify="space-between" wrap="nowrap">
        <Title order={2} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.name}</Title>
        <Group gap={4} wrap="nowrap">
          <Tooltip label="Nach links"><ActionIcon variant="subtle" aria-label="Nach links" disabled={i === 0} onClick={() => setze((w) => ae.verschiebeAbgang(w, id, -1))}><IconArrowUp size={18} style={{ transform: 'rotate(-90deg)' }} /></ActionIcon></Tooltip>
          <Tooltip label="Nach rechts"><ActionIcon variant="subtle" aria-label="Nach rechts" disabled={i === v.abgaenge.length - 1} onClick={() => setze((w) => ae.verschiebeAbgang(w, id, 1))}><IconArrowDown size={18} style={{ transform: 'rotate(-90deg)' }} /></ActionIcon></Tooltip>
          <Tooltip label="Kopieren"><ActionIcon variant="subtle" aria-label="Kopieren" onClick={() => setze((w) => ae.dupliziereAbgang(w, id))}><IconCopy size={18} /></ActionIcon></Tooltip>
          <Tooltip label="Entfernen"><ActionIcon variant="subtle" color="red" aria-label="Entfernen" onClick={() => { setze((w) => ae.entferneAbgang(w, id)); waehle(null); }}><IconTrash size={18} /></ActionIcon></Tooltip>
        </Group>
      </Group>
      <T size="sm" c="dimmed">{zahl(q, 2)} m³/h · DN {lage.dn} · {zahl(geschwindigkeit_m_s(q, lage.dn), 2)} m/s · R ≈ {Math.round(druckgefaelle_Pa_m(q, lage.dn))} Pa/m · Position {mm(lage.x_mm)}</T>
      <Text label="Bezeichnung" wert={a.name} aendern={(x) => sa({ name: x })} />
      <SimpleGrid cols={2}>
        <Wahl label="Art" wert={a.art} optionen={[{ value: 'erzeuger', label: 'Erzeuger' }, { value: 'verbraucher', label: 'Heizkreis / Verbraucher' }, { value: 'puffer', label: 'Puffer' }, { value: 'reserve', label: 'Reserve' }]} aendern={(x) => sa({ art: x })} />
        <Wahl label="Anschluss" wert={a.seite} optionen={[{ value: 'oben', label: 'nach oben' }, { value: 'unten', label: 'nach unten' }]} aendern={(x) => sa({ seite: x })} />
        <Zahl label="Leistung" wert={a.leistung_kW} einheit="kW" schritt={10} aendern={(x) => sa({ leistung_kW: x })} />
        <Zahl label="Spreizung" wert={a.spreizung_K} einheit="K" aendern={(x) => sa({ spreizung_K: x })} />
        <Wahl label="Nennweite" wert={a.dn === null ? 'auto' : String(a.dn)} optionen={DN_OPTIONEN(auto)} aendern={(x) => sa({ dn: x === 'auto' ? null : (Number(x) as Nennweite) })} />
        <Zahl label="Stutzenhöhe ab Achse" wert={a.stutzenhoehe_mm} einheit="mm" schritt={50} aendern={(x) => sa({ stutzenhoehe_mm: x })} />
      </SimpleGrid>
      {i > 0 && (
        <Group align="end" gap="xs" wrap="nowrap">
          <div style={{ flex: 1 }}>
            <Zahl label="Abstand zum vorigen Abgang" beschreibung={a.abstand_mm === null ? `automatisch: Mindestabstand ${mm(lage.mindestabstand_mm)}` : `Mindestabstand ${mm(lage.mindestabstand_mm)}`} wert={lage.abstand_mm} einheit="mm" schritt={10} aendern={(x) => sa({ abstand_mm: x })} />
          </div>
          {a.abstand_mm !== null && <Button variant="default" size="sm" onClick={() => sa({ abstand_mm: null })}>Auto</Button>}
        </Group>
      )}
      <Divider />
      <Abschnitt titel="Armaturen">
        <Wahl label="Absperrung (VL und RL)" wert={ar.absperrung} optionen={[{ value: 'klappe', label: 'Absperrklappe' }, { value: 'kugelhahn', label: 'Kugelhahn' }, { value: 'keine', label: 'keine' }]} aendern={(x) => sr({ absperrung: x })} />
        <SimpleGrid cols={2}>
          <Schalter label="Wärmemengenzähler" wert={ar.waermemengenzaehler} aendern={(x) => sr({ waermemengenzaehler: x })} />
          <Schalter label="Schmutzfänger" wert={ar.schmutzfaenger} aendern={(x) => sr({ schmutzfaenger: x })} />
          <Schalter label="Thermometer" wert={ar.thermometer} aendern={(x) => sr({ thermometer: x })} />
          <Schalter label="Manometer" wert={ar.manometer} aendern={(x) => sr({ manometer: x })} />
          <Schalter label="Entleerung" wert={ar.entleerung} aendern={(x) => sr({ entleerung: x })} />
        </SimpleGrid>
      </Abschnitt>
      <Divider />
      <Abschnitt titel="Pumpengruppe">
        <Schalter label="Pumpe im Vorlauf" wert={!!p} aendern={(x) => setze((w) => ae.setzePumpe(w, id, x))} />
        {p && (
          <SimpleGrid cols={2}>
            <Text label="Hersteller" wert={p.hersteller} max={40} aendern={(x) => sp({ hersteller: x })} />
            <Text label="Typ" wert={p.modell} aendern={(x) => sp({ modell: x })} />
            <Wahl label="Bauart" wert={p.bauart} optionen={[{ value: 'nasslaeufer', label: 'Nassläufer' }, { value: 'inline', label: 'Inline (Trockenläufer)' }]} aendern={(x) => sp({ bauart: x })} />
            <Wahl label="Anschluss" wert={String(p.anschluss_dn)} optionen={DN_REIHE.map((d) => ({ value: String(d), label: `DN ${d}` }))} aendern={(x) => sp({ anschluss_dn: Number(x) as Nennweite })} />
            <Zahl label="Baulänge" wert={p.baulaenge_mm} einheit="mm" schritt={10} aendern={(x) => sp({ baulaenge_mm: x })} />
            <Zahl label="Förderhöhe" wert={p.foerderhoehe_m} einheit="m" nachkomma={1} schritt={0.5} aendern={(x) => sp({ foerderhoehe_m: x })} />
            <Zahl label="Leistung" wert={p.leistung_W} einheit="W" schritt={10} aendern={(x) => sp({ leistung_W: x })} />
            <Wahl label="Mischer" wert={p.mischer} optionen={[{ value: 'keiner', label: 'kein Mischer' }, { value: '3-wege', label: '3-Wege-Mischer' }, { value: '4-wege', label: '4-Wege-Mischer' }]} aendern={(x) => sp({ mischer: x })} />
            <Schalter label="Doppelpumpe" wert={p.doppelpumpe} aendern={(x) => sp({ doppelpumpe: x })} />
            <Wahl label="Aufstellung" wert={p.aufstellung ?? 'stutzen'} optionen={[{ value: 'stutzen', label: 'im Stutzen' }, { value: 'boden', label: 'am Boden (Grundrahmen)' }]} aendern={(x) => sp({ aufstellung: x as 'stutzen' | 'boden' })} />
            <Schalter label="Rücklaufanhebung" wert={p.ruecklaufanhebung} aendern={(x) => sp({ ruecklaufanhebung: x })} />
          </SimpleGrid>
        )}
      </Abschnitt>
      <HydraulikFelder v={v} i={i} aufbau={aufbau} setze={setze} />
    </Stack>
  );
}

function WeicheFelder({ v, setze }: { v: Verteiler; setze: Setze }) {
  const w = berechneWeiche(v);
  return (
    <>
      <Wahl label="Nennweite der Weiche" wert={v.zubehoer.weicheDn === undefined ? 'auto' : String(v.zubehoer.weicheDn)}
        optionen={[{ value: 'auto', label: w.vorschlag ? `automatisch (DN ${w.vorschlag.dn})` : 'automatisch (keine passt)' }, ...WEICHE_REIHE.map((m) => ({ value: String(m.dn), label: `DN ${m.dn}` }))]}
        aendern={(x) => setze((alt) => ae.aendereZubehoer(alt, { weicheDn: x === 'auto' ? undefined : Number(x) }))} />
      <T size="sm" c="dimmed">{zahl(w.volumenstrom_m3h, 2)} m³/h · {zahl(w.geschwindigkeit_m_s, 2)} m/s · nötig innen {mm(Math.ceil(w.durchmesser_noetig_mm))}</T>
    </>
  );
}

/** Mischventil und Druckverlust mit Pumpenvergleich */
function HydraulikFelder({ v, i, aufbau, setze }: { v: Verteiler; i: number; aufbau: Aufbau; setze: Setze }) {
  const a = v.abgaenge[i];
  const k = berechneKreis(v, aufbau, i);
  if (!k) return null;
  const h = a.hydraulik ?? {};
  const sh = (patch: Parameters<typeof ae.aendereHydraulik>[2]) => setze((w) => ae.aendereHydraulik(w, a.id, patch));
  const ventil = k.ventil;
  const kPa = (x: number | null) => (x === null ? 'fehlt' : `${zahl(x)} kPa`);
  const zeilen: [string, string][] = [
    ['Rohr am Verteiler', kPa(k.rohr_kPa)],
    ['Armaturen (geschätzt)', kPa(k.einzel_kPa)],
    ...(ventil ? [['Mischventil', ventil.kvs === null ? 'fehlt' : kPa(ventil.verlust_kPa)] as [string, string]] : []),
    ...(a.armaturen.waermemengenzaehler ? [['Wärmemengenzähler', kPa(k.zaehler_kPa)] as [string, string]] : []),
    ['Netz bzw. Kreis', kPa(k.netz_kPa)],
  ];
  const reicht = a.pumpe ? a.pumpe.foerderhoehe_m >= k.foerderhoehe_m : null;
  return (
    <>
      <Divider />
      {ventil && (
        <Abschnitt titel="Mischventil">
          <SimpleGrid cols={2}>
            <ZahlOderLeer label="kvs-Wert" wert={h.kvs} einheit="m³/h" min={GRENZEN.kvs.min} max={GRENZEN.kvs.max} nachkomma={2} platzhalter={ventil.vorschlag === null ? 'keiner passt' : `auto: ${kvsText(ventil.vorschlag)}`} aendern={(x) => sh({ kvs: x })} />
            <ZahlOderLeer label="Variable Strecke" wert={h.strecke_kPa} einheit="kPa" max={GRENZEN.druck_kPa.max} platzhalter={`ca. ${zahl(ventil.strecke_kPa)}`} aendern={(x) => sh({ strecke_kPa: x })} />
          </SimpleGrid>
          <T size="xs" c="dimmed">Variable Strecke: Druckverlust der Leitung, in der sich die Menge mit dem Ventil ändert, ohne das Ventil. Leer = geschätzt.</T>
          <T size="sm">Nötiger kv {zahl(ventil.kv_noetig, 2)}{ventil.kvs !== null && <> · Druckverlust {zahl(ventil.verlust_kPa)} kPa</>}
            {ventil.autoritaet !== null && <> · Autorität <T span fw={600} c={ventil.autoritaet < AUTORITAET_MIN * (1 - 1e-9) ? 'red' : undefined}>{zahl(ventil.autoritaet, 2)}</T> (mindestens {zahl(AUTORITAET_MIN)})</>}
          </T>
        </Abschnitt>
      )}
      <Abschnitt titel="Druckverlust und Pumpe">
        <SimpleGrid cols={2}>
          <ZahlOderLeer label="Netz bzw. Kreis" wert={h.netz_kPa} einheit="kPa" max={GRENZEN.druck_kPa.max} platzhalter="eintragen" aendern={(x) => sh({ netz_kPa: x })} />
          {a.armaturen.waermemengenzaehler && <ZahlOderLeer label="Wärmezähler" wert={h.zaehler_kPa} einheit="kPa" max={GRENZEN.druck_kPa.max} platzhalter="Datenblatt" aendern={(x) => sh({ zaehler_kPa: x })} />}
        </SimpleGrid>
        <div data-test="druckverlust">
          {zeilen.map(([name, wert]) => <Group key={name} justify="space-between"><T size="sm">{name}</T><T size="sm" className="zahl" c={wert === 'fehlt' ? 'orange' : undefined}>{wert}</T></Group>)}
          <Group justify="space-between"><T size="sm" fw={600}>{k.fehlt.length ? 'Summe bisher' : 'Summe'}</T><T size="sm" fw={600} className="zahl">{zahl(k.summe_kPa)} kPa = {zahl(k.foerderhoehe_m)} m</T></Group>
        </div>
        {a.pumpe && <T size="sm" fw={600} c={!reicht ? 'red' : k.fehlt.length ? 'orange' : 'green'}>{!reicht ? `Pumpe reicht nicht: ${zahl(a.pumpe.foerderhoehe_m)} m` : k.fehlt.length ? 'Pumpe noch nicht geprüft, Angaben fehlen' : `Pumpe reicht: ${zahl(a.pumpe.foerderhoehe_m)} m`}</T>}
        <T size="xs" c="dimmed">Richtwerte für Heizwasser bei 70 °C. Die Förderhöhe der Pumpe muss bei {zahl(k.volumenstrom_m3h, 2)} m³/h gelten.{v.medium === 'kaelte' && ' Bei Kälte sind die tatsächlichen Verluste höher.'}</T>
      </Abschnitt>
    </>
  );
}
