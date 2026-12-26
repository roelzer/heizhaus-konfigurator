/** Phase 2: Kundenplan laden, Maßstab kalibrieren, Verteiler platzieren, messen, Durchbrüche, Raumhöhe, Kollision. */
import { ActionIcon, Alert, Button, Card, Checkbox, Divider, FileButton, Group, Loader, Modal, NumberInput, ScrollArea, Select, Stack, Text, TextInput, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconBuildingFactory2, IconRuler2, IconTarget, IconTrash, IconUpload } from '@tabler/icons-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { VerteilerAnsicht, leere } from '../ansicht3d/ansicht';
import * as ae from '../kern/aenderungen';
import type { Aufbau } from '../kern/aufbau';
import type { Verteiler } from '../kern/modell';
import { kalibrierFaktor, liesZahl } from '../plan/kalibrierung';
import { liesHeizhaus, type Heizhaus } from '../kern/heizhaus';
import { stelleVerteilerAnPlatz, stelleVerteilerAuf } from '../kern/heizhausPlatz';
import { rueckweg, uebergabeDateiname, type HeizhausUebergabe, type VerteilerPlatz } from '../kern/heizhausUebergabe';
import { istGekoppelt, liesAktuellesHeizhaus, lokalerSpeicher, liesStartPlan, sitzungsSpeicher, vergissStartPlan } from '../kern/kopplung';
import { heizhausObjekt } from '../ansicht3d/heizhaus3d';
import { HeizhausBereich } from './HeizhausBereich';
import { pruefeKollision, type Kollision } from '../plan/kollision';
import { artVon, ENDUNGEN, ladePlan, MAX_PLAN_BYTES, type GeladenerPlan } from '../plan/laden';
import { heizhausAusPdf } from '../plan/heizhausAusPdf';
import {
  dwgZuDxfServer, lokalePlanAblage, serverPlanAblage, STANDARD_KALIBRIERUNG, STANDARD_PLATZIERUNG,
  type Durchbruch, type Kalibrierung, type PlanEintrag, type Platzierung,
} from '../plan/planablage';
import type { Sitzung } from './App';
import { dateiFilter } from './dateiFilter';
import { frage } from './Frage';

type Modus = null | 'kal1' | 'kal2' | 'mess1' | 'mess2' | 'platzieren' | 'durchbruch';
const MODUS_TEXT: Record<Exclude<Modus, null>, string> = {
  kal1: 'Ersten Punkt einer bekannten Strecke wählen …', kal2: 'Zweiten Punkt wählen …',
  mess1: 'Messen: ersten Punkt wählen …', mess2: 'Messen: zweiten Punkt wählen …',
  platzieren: 'Stelle für den Verteiler (Mitte vorne) wählen …', durchbruch: 'Stelle des Wanddurchbruchs wählen …',
};
const m2 = (x: number) => x.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Heizhaus-Modell in seiner Lage auf der Planseite (ohne Kalibrier-Drehung und Versatz, die setzt die äußere Gruppe) */
function heizhausInnen(hh: Heizhaus): THREE.Group {
  const innen = new THREE.Group();
  innen.add(heizhausObjekt(hh));
  if (hh.seite_pt && !hh.ansicht) {
    innen.rotation.y = (hh.lesewinkel_grad * Math.PI) / 180;
    innen.position.set((hh.mm_je_pt * hh.seite_pt[0]) / 2000, 0, (hh.mm_je_pt * hh.seite_pt[1]) / 2000);
  }
  return innen;
}

/** Drehung um die Hochachse (wie three.js rotation.y) */
const drehY = (x: number, z: number, grad: number): [number, number] => {
  const t = (grad * Math.PI) / 180;
  return [x * Math.cos(t) + z * Math.sin(t), -x * Math.sin(t) + z * Math.cos(t)];
};

/** Punkt (m) und Drehung aus dem Heizhaus-System in die Szene (wie heizhausInnen + Kalibrier-Drehung und Versatz) */
export function heizhausZuSzene(hh: Heizhaus, kal: Kalibrierung, p: { x_m: number; z_m: number; drehung_grad: number }) {
  const aufSeite = !!hh.seite_pt && !hh.ansicht;
  let [x, z] = aufSeite ? drehY(p.x_m, p.z_m, hh.lesewinkel_grad) : [p.x_m, p.z_m];
  if (aufSeite) { x += (hh.mm_je_pt * hh.seite_pt![0]) / 2000; z += (hh.mm_je_pt * hh.seite_pt![1]) / 2000; }
  [x, z] = drehY(x, z, kal.drehung_grad);
  const grad = p.drehung_grad + (aufSeite ? hh.lesewinkel_grad : 0) + kal.drehung_grad;
  return { x: Math.round((x + kal.versatz_x) * 100) / 100, z: Math.round((z + kal.versatz_z) * 100) / 100, drehung_grad: ((Math.round(grad) % 360) + 540) % 360 - 180 };
}

function linie(a: THREE.Vector3, b: THREE.Vector3, farbe: number) {
  const g = new THREE.BufferGeometry().setFromPoints([a.clone().setY(a.y + 0.01), b.clone().setY(b.y + 0.01)]);
  return new THREE.Line(g, new THREE.LineBasicMaterial({ color: farbe, depthTest: false }));
}
function marke(p: THREE.Vector3, farbe: number, groesse = 0.08) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(groesse, 16, 12), new THREE.MeshBasicMaterial({ color: farbe, depthTest: false }));
  m.position.copy(p);
  m.renderOrder = 20;
  return m;
}

export function Kundenplan({ sitzung, projektId, v, aufbau, nurLesen, setze, waehle }: { sitzung: Sitzung; projektId: string; v: Verteiler; aufbau: Aufbau; nurLesen: boolean; setze: (f: (v: Verteiler) => Verteiler) => void; waehle: (id: string | null) => void }) {
  const ablage = sitzung.ablage.art === 'server' ? serverPlanAblage : lokalePlanAblage;
  const ref = useRef<HTMLDivElement>(null);
  const ansicht = useRef<VerteilerAnsicht | null>(null);
  const [plaene, setPlaene] = useState<PlanEintrag[]>([]);
  const [aktivId, setAktivId] = useState<string | null>(null);
  const [geladen, setGeladen] = useState<GeladenerPlan | null>(null);
  const [laedt, setLaedt] = useState(false);
  const [kal, setKal] = useState<Kalibrierung>(STANDARD_KALIBRIERUNG);
  const [plz, setPlz] = useState<Platzierung>(STANDARD_PLATZIERUNG);
  const [sichtbar, setSichtbar] = useState<Record<string, boolean>>({});
  const [modus, setModus] = useState<Modus>(null);
  const [punkte, setPunkte] = useState<THREE.Vector3[]>([]);
  const [messung, setMessung] = useState<number | null>(null);
  const [kalFrage, setKalFrage] = useState<{ a: THREE.Vector3; b: THREE.Vector3 } | null>(null);
  const [kalText, setKalText] = useState('');
  const [kollisionen, setKollisionen] = useState<Kollision[] | null>(null);
  /** Plan neu laden (die Heizhaus-Erkennung kann eine andere PDF-Seite wählen) */
  const [ladeZaehler, setLadeZaehler] = useState(0);
  const [erkennt, setErkennt] = useState<string | null>(null);
  const hh = useMemo(() => (plz.heizhaus ? liesHeizhaus(plz.heizhaus) : null), [plz.heizhaus]);
  /** Plan-Id, deren Heizhaus-Datei nach dem Laden automatisch übernommen wird */
  const uebernehmenFuer = useRef<string | null>(null);
  /** vom Heizhaus-Konfigurator angehängter Plan: beim Öffnen gleich wählen */
  const [startPlanId] = useState<string | null>(() => { const ss = sitzungsSpeicher(); return ss ? liesStartPlan(ss) : null; });
  const startPlan = useRef(startPlanId);
  useEffect(() => { const ss = sitzungsSpeicher(); if (ss && startPlanId) vergissStartPlan(ss); }, [startPlanId]);
  const bereit = useRef(false);

  // 3D-Ansicht einmal anlegen
  useEffect(() => {
    if (!ref.current) return;
    const a = new VerteilerAnsicht(ref.current);
    a.setzeAuswahlRueckruf((id) => waehle(id === 'gestell' ? 'sammler-vl' : id));
    ansicht.current = a;
    return () => { a.entsorge(); ansicht.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { ansicht.current?.zeige(aufbau, null); }, [aufbau]);
  useEffect(() => { const t = setTimeout(() => einpassen(), 100); return () => clearTimeout(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const frisch = useRef<string | null>(null);
  const [panelOffen, setPanelOffen] = useState(true);
  const panelRef = useRef(true);
  panelRef.current = panelOffen;
  /** Breite links, die das Bedienfeld überdeckt (12 px Rand + 330 px Karte + 12 px Luft) */
  const einpassen = () => ansicht.current?.alles(panelRef.current ? 354 : 0);
  useEffect(() => { einpassen(); }, [panelOffen]); // eslint-disable-line react-hooks/exhaustive-deps
  const letzte = useRef<Record<string, { kal: Kalibrierung; plz: Platzierung }>>({});
  /** nach der Erkennung gewählte PDF-Seite je Plan (bis sie gespeichert ist) */
  const seiteFuer = useRef<Record<string, number>>({});
  const ausstehend = useRef<{ id: string; kal: Kalibrierung; plz: Platzierung } | null>(null);

  // Planliste
  const neuLaden = useCallback(async () => {
    try {
      const l = await ablage.liste(projektId);
      setPlaene(l);
      const start = startPlan.current;
      setAktivId((alt) => alt ?? (start && l.some((p) => p.id === start) ? start : null) ?? l[0]?.id ?? null);
    } catch (e) { notifications.show({ color: 'red', message: (e as Error).message }); }
  }, [ablage, projektId]);
  useEffect(() => { void neuLaden(); }, [neuLaden]);

  // aktiven Plan laden
  useEffect(() => {
    const a = ansicht.current;
    if (!a) return;
    leere(a.planGruppe);
    setGeladen(null);
    setKollisionen(null);
    bereit.current = false;
    const eintrag = plaene.find((p) => p.id === aktivId);
    if (!eintrag) return;
    let ab = false;
    setLaedt(true);
    (async () => {
      try {
        const daten = await ablage.datei(projektId, eintrag.id);
        const zuletztKal = letzte.current[eintrag.id]?.kal ?? eintrag.kalibrierung;
        const seite = seiteFuer.current[eintrag.id] ?? zuletztKal?.pdf_seite ?? 1;
        const g = await ladePlan(eintrag.dateiname, daten, sitzung.ablage.art === 'server' ? dwgZuDxfServer : undefined, seite);
        if (ab) return;
        a.planGruppe.add(g.objekt);
        setGeladen(g);
        setSichtbar(Object.fromEntries(g.ebenen.map((e) => [e.name, true])));
        // zuletzt bearbeiteter Stand hat Vorrang vor der (evtl. älteren) Planliste
        const zuletzt = letzte.current[eintrag.id];
        setKal(zuletzt?.kal ?? eintrag.kalibrierung ?? { ...STANDARD_KALIBRIERUNG, massstab: g.massstabVorschlag ?? STANDARD_KALIBRIERUNG.massstab, ...(g.zObenVorschlag ? { z_oben: true } : {}) });
        setPlz(zuletzt?.plz ?? eintrag.platzierung ?? STANDARD_PLATZIERUNG);
        // frische Heizhaus-Datei: Heizhaus gleich übernehmen und den Verteiler aufstellen (einmal je Plan)
        if (g.uebergabe && !zuletzt && !eintrag.platzierung) uebernehmenFuer.current = eintrag.id;
        bereit.current = true;
        if (frisch.current === eintrag.id) frisch.current = null;
        setTimeout(() => einpassen(), 50);
      } catch (e) {
        notifications.show({ color: 'red', title: `„${eintrag.dateiname}“ nicht lesbar`, message: (e as Error).message });
        // gerade hochgeladene, nicht lesbare Datei nicht im Projekt behalten
        if (frisch.current === eintrag.id && !ab) {
          frisch.current = null;
          ablage.loesche(projektId, eintrag.id).catch(() => undefined);
          setAktivId(null);
          setPlaene((l) => l.filter((x) => x.id !== eintrag.id));
        }
      } finally {
        if (!ab) setLaedt(false);
      }
    })();
    return () => { ab = true; };
  }, [aktivId, plaene, ablage, projektId, sitzung.ablage.art, ladeZaehler]);

  // Kalibrierung auf den Plan, Platzierung auf den Verteiler anwenden
  useEffect(() => {
    const a = ansicht.current;
    if (!a) return;
    a.planGruppe.scale.setScalar(kal.massstab);
    a.planGruppe.rotation.y = (kal.drehung_grad * Math.PI) / 180;
    a.planGruppe.position.set(kal.versatz_x, 0, kal.versatz_z);
    // CAD-Modell mit Z oben aufrichten (Kind des Plans, damit Maßstab und Drehung weiter gelten)
    for (const kind of a.planGruppe.children) kind.rotation.x = kal.z_oben ? -Math.PI / 2 : 0;
    a.setzePlatzierung({ x: plz.x, z: plz.z, drehung_grad: plz.drehung_grad });
    a.heizhausGruppe.rotation.y = (kal.drehung_grad * Math.PI) / 180;
    a.heizhausGruppe.position.set(kal.versatz_x, 0, kal.versatz_z);
  }, [kal, plz]);

  // Heizhaus zeichnen: inneres Objekt liegt so, dass es deckungsgleich auf der Planseite sitzt (Seitenmitte, Leserichtung)
  useEffect(() => {
    const a = ansicht.current;
    if (!a) return;
    leere(a.heizhausGruppe);
    if (!hh) { a.planGruppe.visible = true; return; }
    a.heizhausGruppe.add(heizhausInnen(hh));
    // Aus einer Ansicht abgeleitet: Raum liegt nicht auf dem Planbild – Planbild ausblenden
    a.planGruppe.visible = !hh.ansicht;
  }, [hh, geladen]);

  // Ebenen ein-/ausblenden
  useEffect(() => { geladen?.ebenen.forEach((e) => { e.gruppe.visible = sichtbar[e.name] !== false; }); }, [sichtbar, geladen]);

  // Durchbrüche und Messpunkte zeichnen
  useEffect(() => {
    const a = ansicht.current;
    if (!a) return;
    leere(a.hilfsGruppe);
    for (const d of plz.durchbrueche) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(d.breite_m, d.hoehe_m, 0.4), new THREE.MeshBasicMaterial({ color: 0xb42318, transparent: true, opacity: 0.45, depthWrite: false }));
      box.position.set(d.x, d.y, d.z);
      a.hilfsGruppe.add(box);
    }
    punkte.forEach((p) => a.hilfsGruppe.add(marke(p, 0xf2b134)));
    if (punkte.length === 2) a.hilfsGruppe.add(linie(punkte[0], punkte[1], 0xf2b134));
  }, [plz.durchbrueche, punkte]);

  // Kalibrierung/Platzierung speichern (verzögert); beim Planwechsel oder Verlassen sofort nachholen
  const speichereJetzt = useCallback((id: string, k: Kalibrierung, p: Platzierung) => {
    ablage.aendere(projektId, id, { kalibrierung: k, platzierung: p }).catch((e) => notifications.show({ color: 'red', message: (e as Error).message }));
  }, [ablage, projektId]);
  useEffect(() => {
    if (!bereit.current || !aktivId || nurLesen) return;
    letzte.current[aktivId] = { kal, plz };
    ausstehend.current = { id: aktivId, kal, plz };
    const t = setTimeout(() => { ausstehend.current = null; speichereJetzt(aktivId, kal, plz); }, 800);
    return () => clearTimeout(t);
  }, [kal, plz, aktivId, speichereJetzt, nurLesen]);
  useEffect(() => () => {
    const o = ausstehend.current;
    if (o) { ausstehend.current = null; speichereJetzt(o.id, o.kal, o.plz); }
  }, [aktivId, speichereJetzt]);

  // Auf schmaler Planfläche (Handy, kleines Fenster) verdeckt das Bedienfeld den Plan: zum Antippen wegräumen
  useEffect(() => { if (modus && (ref.current?.clientWidth ?? 0) < 760) setPanelOffen(false); }, [modus]);
  const abbrechen = () => { if (modus !== 'platzieren' && modus !== 'durchbruch') setPunkte([]); setModus(null); };
  useEffect(() => {
    if (!modus) return;
    const taste = (e: KeyboardEvent) => { if (e.key === 'Escape') abbrechen(); };
    window.addEventListener('keydown', taste);
    return () => window.removeEventListener('keydown', taste);
  }, [modus]); // eslint-disable-line react-hooks/exhaustive-deps

  // Klicks im Plan
  const modusRef = useRef(modus);
  modusRef.current = modus;
  useEffect(() => {
    const a = ansicht.current;
    if (!a) return;
    if (!modus) { a.setzeBodenKlick(null); return; }
    a.setzeBodenKlick((p) => {
      const m = modusRef.current;
      if (m === 'kal1' || m === 'mess1') { setPunkte([p]); setModus(m === 'kal1' ? 'kal2' : 'mess2'); setMessung(null); }
      else if (m === 'kal2' || m === 'mess2') {
        setPunkte((alt) => {
          const a0 = alt[0];
          if (m === 'kal2') { setKalFrage({ a: a0, b: p }); setKalText(''); } else setMessung(Math.hypot(p.x - a0.x, p.z - a0.z, p.y - a0.y));
          return [a0, p];
        });
        setModus(null);
      } else if (m === 'platzieren') {
        setPlz((alt) => ({ ...alt, x: Math.round(p.x * 100) / 100, z: Math.round(p.z * 100) / 100 }));
        setModus(null);
      } else if (m === 'durchbruch') {
        const d: Durchbruch = { x: p.x, y: Math.max(0.3, p.y), z: p.z, breite_m: 0.3, hoehe_m: 0.3, text: `Durchbruch ${plz.durchbrueche.length + 1}` };
        setPlz((alt) => ({ ...alt, durchbrueche: [...alt.durchbrueche, d] }));
        setModus(null);
      }
    });
  }, [modus, plz.durchbrueche.length]);

  const kalibrieren = async () => {
    if (!kalFrage) return;
    try {
      const soll = liesZahl(kalText);
      if (!Number.isFinite(soll)) throw new Error('Bitte eine Zahl in Metern eingeben, z. B. 6,058.');
      if (soll > 500 && !await frage(`${m2(soll)} m – ist das wirklich in Metern gemeint? (Bei Millimetern bitte durch 1.000 teilen.)`, 'Ja, Meter', false)) return;
      // Punkte liegen in Szenenmetern beim aktuellen Maßstab → Faktor relativ dazu
      const f = kalibrierFaktor([kalFrage.a.x, kalFrage.a.z], [kalFrage.b.x, kalFrage.b.z], soll);
      setKal((k) => ({ ...k, massstab: k.massstab * f, versatz_x: k.versatz_x * f, versatz_z: k.versatz_z * f }));
      setKalFrage(null);
      setPunkte([]);
      setTimeout(() => einpassen(), 50);
      notifications.show({ color: 'green', message: `Maßstab gesetzt: ${m2(soll)} m.` });
    } catch (e) { notifications.show({ color: 'red', message: (e as Error).message }); }
  };

  const hochladen = async (f: File | null) => {
    if (!f) return;
    if (f.size > MAX_PLAN_BYTES) { notifications.show({ color: 'red', message: 'Datei ist größer als 100 MB.' }); return; }
    try {
      const e = await ablage.hochladen(projektId, f);
      frisch.current = e.id;
      setPlaene((l) => [...l, e]);
      setAktivId(e.id);
    } catch (err) { notifications.show({ color: 'red', message: (err as Error).message }); }
  };

  /** Läuft unter /verteiler/ neben dem Heizhaus-Konfigurator (ein Link, zwei Reiter)? */
  const gekoppelt = istGekoppelt(window.location.pathname);
  const heizhausHolen = async () => {
    const sp = lokalerSpeicher();
    const u = sp ? liesAktuellesHeizhaus(sp) : null;
    if (!u) {
      notifications.show({ color: 'orange', message: 'Im Reiter „Heizhaus“ ist noch kein Heizhaus angelegt. Bitte dort erst Bodenplatte und Wände setzen.' });
      return;
    }
    // gleiches Heizhaus schon im Projekt? Dann diesen Plan wählen statt einen zweiten anzulegen
    const name = uebergabeDateiname(u.uebergabe);
    for (const p of plaene.filter((x) => x.dateiname === name)) {
      const vorhanden = await ablage.datei(projektId, p.id).then((d) => new TextDecoder().decode(d)).catch(() => null);
      if (vorhanden === u.text) {
        setAktivId(p.id);
        notifications.show({ message: `Dieses Heizhaus ist schon im Projekt: „${name}“ ist gewählt.` });
        return;
      }
    }
    await hochladen(new File([u.text], name, { type: 'application/json' }));
  };

  const loeschen = async () => {
    const e = plaene.find((p) => p.id === aktivId);
    if (!e || !await frage(`Plan „${e.dateiname}“ aus dem Projekt entfernen?`, 'Entfernen')) return;
    try { await ablage.loesche(projektId, e.id); setAktivId(null); setPlaene((l) => l.filter((x) => x.id !== e.id)); } catch (err) { notifications.show({ color: 'red', message: (err as Error).message }); }
  };

  const raumhoeheAusModell = () => {
    const a = ansicht.current;
    if (!a || !geladen) return;
    const strahl = new THREE.Raycaster(new THREE.Vector3(plz.x, 0.2, plz.z), new THREE.Vector3(0, 1, 0));
    const t = strahl.intersectObjects(a.planGruppe.children, true).find((x) => x.object.visible);
    if (!t) { notifications.show({ color: 'orange', message: 'Über dem Aufstellort wurde keine Decke gefunden.' }); return; }
    setPlz((p) => ({ ...p, raumhoehe_m: Math.round(t.point.y * 100) / 100 }));
  };

  const kollisionPruefen = () => {
    const a = ansicht.current;
    if (!a || !geladen) return;
    setKollisionen(pruefeKollision(aufbau, a.verteilerMatrix(), a.planGruppe));
  };

  // ---------- Heizhaus aus dem Plan
  const [aufstellText, setAufstellText] = useState<string | null>(null);
  /** Verteiler im Heizhaus an die freie Wand stellen; übernimmt Raumhöhe und freie Wandlänge in die Prüfung */
  const aufstellen = (roh: Heizhaus, k: Kalibrierung, basis: Platzierung, platz: VerteilerPlatz | null = null): Platzierung => {
    // Raumhöhe nur angenommen: die bisherige Eingabe gilt (sonst bliebe die Warnung „Verteiler höher als der Raum“ zu Unrecht aus)
    const h: Heizhaus = roh.hoehe_angenommen && v.raum.hoehe_mm > 0
      ? { ...roh, hoehe_mm: v.raum.hoehe_mm, hinweise: roh.hinweise.map((x) => (/^Raumhöhe nicht im Plan/.test(x) ? `Raumhöhe nicht im Plan – bisherige Raumhöhe ${m2(v.raum.hoehe_mm / 1000)} m beibehalten.` : x)) }
      : roh;
    const a = platz ? stelleVerteilerAnPlatz(h, aufbau, platz) : stelleVerteilerAuf(h, aufbau);
    const neu: Platzierung = { ...basis, heizhaus: h, raumhoehe_m: h.hoehe_mm / 1000 };
    if (a) Object.assign(neu, heizhausZuSzene(h, k, a));
    setAufstellText(a ? `${a.text}, freie Wand ${m2(a.wandlaenge_mm / 1000)} m` : null);
    if (!a) notifications.show({ color: 'orange', message: 'Keine freie Wand gefunden, an die der Verteiler passt. Bitte per Klick platzieren.' });
    if (!nurLesen) setze((w) => ae.aendereRaum(w, { ...(roh.hoehe_angenommen ? {} : { hoehe_mm: h.hoehe_mm }), ...(a ? { wandlaenge_mm: a.wandlaenge_mm } : {}) }));
    return neu;
  };
  // aktueller Plan und Stand, auch nach langem Warten auf die Erkennung (keine veralteten Werte aus dem Klick-Zeitpunkt)
  const aktivRef = useRef(aktivId);
  aktivRef.current = aktivId;
  const standRef = useRef({ kal, plz });
  standRef.current = { kal, plz };
  const heizhausErkennen = async () => {
    const eintrag = plaene.find((p) => p.id === aktivId);
    if (!eintrag) return;
    setErkennt('Plan wird gelesen …');
    try {
      const daten = await ablage.datei(projektId, eintrag.id);
      const { fund, meldungen } = await heizhausAusPdf(eintrag.dateiname, daten, (a, t) => setErkennt(`${t} … ${Math.round(Math.min(1, a) * 100)} %`));
      if (!fund) {
        notifications.show({ color: 'orange', title: 'Kein Heizhaus erkannt', autoClose: 12000, message: meldungen.slice(0, 4).join(' ') || 'Im Plan wurden keine Wände oder Raummaße gefunden.' });
        return;
      }
      if (aktivRef.current !== eintrag.id) {
        notifications.show({ color: 'orange', message: `Erkennung für „${eintrag.dateiname}“ verworfen: inzwischen ist ein anderer Plan gewählt.` });
        return;
      }
      const { kal, plz } = standRef.current;
      const h = fund.heizhaus;
      // Aus einer Ansicht abgeleitet: Planbild bleibt ausgeblendet, Seite nicht wechseln (spart das Neuzeichnen großer Seiten)
      const bisher = kal.pdf_seite ?? 1;
      const seite = h.ansicht ? bisher : fund.seite;
      const neuKal: Kalibrierung = { ...STANDARD_KALIBRIERUNG, massstab: h.mm_je_pt / 35.28, drehung_grad: h.ansicht ? 0 : -h.lesewinkel_grad, pdf_seite: seite };
      const neuPlz = aufstellen(h, neuKal, plz);
      // sofort merken und speichern: beim Seitenwechsel wird der Plan neu geladen und liest diesen Stand
      letzte.current[eintrag.id] = { kal: neuKal, plz: neuPlz };
      speichereJetzt(eintrag.id, neuKal, neuPlz);
      setKal(neuKal);
      setPlz(neuPlz);
      if (seite !== bisher) { seiteFuer.current[eintrag.id] = seite; setLadeZaehler((n) => n + 1); }
      setTimeout(() => einpassen(), 120);
      notifications.show({ color: 'green', message: `Heizhaus erkannt (Seite ${fund.seite}): ${h.raeume.map((r) => `${r.name} ${m2((r.max[0] - r.min[0]) / 1000)} × ${m2((r.max[1] - r.min[1]) / 1000)} m`).join(', ')}, Raumhöhe ${m2(h.hoehe_mm / 1000)} m.` });
    } catch (e) {
      notifications.show({ color: 'red', message: `Erkennung fehlgeschlagen: ${(e as Error).message}` });
    } finally {
      setErkennt(null);
    }
  };

  /** Heizhaus aus dem Heizhaus-Konfigurator übernehmen: Maßstab 1:1, Verteiler auf den dort gesetzten Platz */
  const uebernehmen = (u: HeizhausUebergabe) => {
    const eintrag = plaene.find((p) => p.id === aktivId);
    if (!eintrag || nurLesen) return;
    const neuKal: Kalibrierung = { ...STANDARD_KALIBRIERUNG };
    const neuPlz = aufstellen(u.heizhaus, neuKal, { ...STANDARD_PLATZIERUNG, durchbrueche: plz.durchbrueche }, u.verteilerPlatz);
    letzte.current[eintrag.id] = { kal: neuKal, plz: neuPlz };
    speichereJetzt(eintrag.id, neuKal, neuPlz);
    setKal(neuKal);
    setPlz(neuPlz);
    setTimeout(() => einpassen(), 120);
    const r = u.heizhaus.raeume[0];
    notifications.show({ color: 'green', message: `${u.name} übernommen: ${m2((r.max[0] - r.min[0]) / 1000)} × ${m2((r.max[1] - r.min[1]) / 1000)} m innen, Raumhöhe ${m2(u.heizhaus.hoehe_mm / 1000)} m.` });
  };
  useEffect(() => {
    if (!geladen?.uebergabe || uebernehmenFuer.current !== aktivId) return;
    uebernehmenFuer.current = null;
    uebernehmen(geladen.uebergabe);
  }, [geladen]); // eslint-disable-line react-hooks/exhaustive-deps

  const akzeptiert = useMemo(() => Object.keys(ENDUNGEN).map((e) => `.${e}`).join(','), []);
  const name = (id: string) => (id.startsWith('sammler') ? 'Sammler' : id === 'gestell' ? 'Gestell' : v.abgaenge.find((x) => x.id === id)?.name ?? id);

  return (
    <div style={{ position: 'relative', height: '100%' }}>
      <div ref={ref} className="ansicht3d" />
      {laedt && <Group style={{ position: 'absolute', top: 52, right: 16, zIndex: 3 }}><Loader size="sm" /><Text size="sm">Plan wird geladen …</Text></Group>}
      {modus && (
        <div className="plan-hinweis" role="status">
          <Text size="sm" fw={500}>{MODUS_TEXT[modus]}</Text>
          <Button size="xs" variant="white" onClick={abbrechen} title="Esc">Abbrechen</Button>
        </div>
      )}
      {!modus && !panelOffen && messung !== null && (
        <div className="plan-hinweis" role="status">
          <Text size="sm">Gemessen: <strong>{m2(messung)} m</strong></Text>
          <Button size="xs" variant="white" onClick={() => { setMessung(null); setPunkte([]); }}>Schließen</Button>
        </div>
      )}
      <Group gap={6} className="plan-knoepfe">
        <Button size="xs" variant="default" onClick={einpassen}>Alles anzeigen</Button>
        <Button size="xs" variant="default" onClick={() => setPanelOffen((x) => !x)}>{panelOffen ? 'Bedienfeld ausblenden' : 'Bedienfeld zeigen'}</Button>
      </Group>
      <Card className="plan-bedienfeld" style={{ display: panelOffen ? undefined : 'none' }} p="sm">
        <ScrollArea h="100%" type="auto" offsetScrollbars>
          <Stack gap="sm">
            <Text size="xs" fw={600} c="dimmed" tt="uppercase">Kundenplan</Text>
            <Group gap="xs" wrap="nowrap">
              <Select style={{ flex: 1 }} size="sm" placeholder="Noch kein Plan" value={aktivId} data={plaene.map((p) => ({ value: p.id, label: p.dateiname }))} onChange={setAktivId} allowDeselect={false} disabled={!!erkennt} />
              {!nurLesen && aktivId && <Tooltip label="Plan entfernen"><ActionIcon variant="subtle" color="red" aria-label="Plan entfernen" onClick={() => void loeschen()}><IconTrash size={18} /></ActionIcon></Tooltip>}
            </Group>
            {!nurLesen && <FileButton onChange={(f) => void hochladen(f)} accept={dateiFilter(akzeptiert)}>{(p) => <Button variant="light" leftSection={<IconUpload size={16} />} {...p}>Plan hochladen</Button>}</FileButton>}
            {!nurLesen && gekoppelt && (
              <Tooltip label="Holt das Heizhaus, das zuletzt im Reiter „Heizhaus“ bearbeitet wurde, und stellt den Verteiler hinein" multiline w={260}>
                <Button variant="light" leftSection={<IconBuildingFactory2 size={16} />} data-test="heizhaus-holen" onClick={() => void heizhausHolen()}>Heizhaus aus Reiter „Heizhaus“</Button>
              </Tooltip>
            )}
            <Text size="xs" c="dimmed">DXF, DWG*, PDF, PNG, JPG, IFC, STEP, OBJ, GLTF/GLB, LAS (Punktwolke), Heizhaus-Datei (.heizhaus.json). *DWG nur mit Server-Konverter.</Text>
            {geladen?.hinweis && !hh && <Alert color="orange" p="xs"><Text size="xs">{geladen.hinweis}</Text></Alert>}
            {aktivId && (
              <HeizhausBereich hh={hh} nurLesen={nurLesen} erkennt={erkennt} aufstellText={aufstellText}
                istPdf={artVon(plaene.find((p) => p.id === aktivId)?.dateiname ?? '') === 'pdf'}
                ausDatei={!!geladen?.uebergabe} rueckweg={geladen?.uebergabe ? rueckweg(geladen.uebergabe, window.location.pathname) : null}
                onErkennen={() => { if (geladen?.uebergabe) uebernehmen(geladen.uebergabe); else void heizhausErkennen(); }}
                onAendern={(neu) => { const h: Heizhaus = neu.hoehe_mm !== hh?.hoehe_mm ? { ...neu, hoehe_angenommen: undefined } : neu; setPlz((p) => ({ ...p, heizhaus: h, raumhoehe_m: h.hoehe_mm / 1000 })); if (!nurLesen && h.hoehe_mm !== v.raum.hoehe_mm) setze((w) => ae.aendereRaum(w, { hoehe_mm: h.hoehe_mm })); }}
                onAufstellen={() => { if (hh) setPlz(aufstellen(hh, kal, plz)); }}
                onEntfernen={() => { setPlz((p) => ({ ...p, heizhaus: null })); setAufstellText(null); }} />
            )}

            {geladen && (
              <>
                <Divider label="Maßstab und Lage des Plans" labelPosition="left" />
                <Button variant="default" leftSection={<IconRuler2 size={16} />} disabled={nurLesen} onClick={() => { setPunkte([]); setModus('kal1'); }}>Maßstab kalibrieren</Button>
                <Group grow>
                  <NumberInput size="xs" label="Faktor" value={kal.massstab} decimalScale={6} decimalSeparator="," thousandSeparator="." disabled={nurLesen} min={0.000001} onChange={(x) => typeof x === 'number' && x > 0 && setKal((k) => ({ ...k, massstab: x }))} />
                  <NumberInput size="xs" label="Drehung °" value={kal.drehung_grad} decimalSeparator="," disabled={nurLesen} onChange={(x) => typeof x === 'number' && setKal((k) => ({ ...k, drehung_grad: x }))} />
                </Group>
                {geladen.dimension === '3d' && (
                  <Select size="xs" label="Einheit des Modells" value={null} placeholder="umrechnen …" data={[{ value: '1', label: 'Meter (Faktor 1)' }, { value: '0.01', label: 'Zentimeter (Faktor 0,01)' }, { value: '0.001', label: 'Millimeter (Faktor 0,001)' }, { value: '1000', label: 'mm-Modell als m eingelesen (×1000)' }]}
                    onChange={(x) => x && setKal((k) => ({ ...k, massstab: Number(x) }))} disabled={nurLesen} />
                )}
                {geladen.art === 'obj' && (
                  <Checkbox size="xs" label="Z-Achse zeigt nach oben (Modell aufrichten)" checked={!!kal.z_oben} disabled={nurLesen}
                    onChange={(e) => { const z = e.currentTarget.checked; setKal((k) => ({ ...k, z_oben: z })); setTimeout(() => einpassen(), 50); }} />
                )}

                <Divider label="Verteiler im Plan" labelPosition="left" />
                <Button variant="default" leftSection={<IconTarget size={16} />} disabled={nurLesen} onClick={() => setModus('platzieren')}>Per Klick platzieren</Button>
                <Group grow>
                  <NumberInput size="xs" label="X (m)" value={plz.x} decimalScale={2} decimalSeparator="," step={0.05} disabled={nurLesen} onChange={(x) => typeof x === 'number' && setPlz((p) => ({ ...p, x }))} />
                  <NumberInput size="xs" label="Z (m)" value={plz.z} decimalScale={2} decimalSeparator="," step={0.05} disabled={nurLesen} onChange={(x) => typeof x === 'number' && setPlz((p) => ({ ...p, z: x }))} />
                  <NumberInput size="xs" label="Drehung °" value={plz.drehung_grad} step={90} decimalSeparator="," disabled={nurLesen} onChange={(x) => typeof x === 'number' && setPlz((p) => ({ ...p, drehung_grad: x }))} />
                </Group>

                <Divider label="Messen und Markieren" labelPosition="left" />
                <Group grow>
                  <Button variant="default" size="xs" onClick={() => { setPunkte([]); setModus('mess1'); }}>Strecke messen</Button>
                  <Button variant="default" size="xs" disabled={nurLesen} onClick={() => setModus('durchbruch')}>Durchbruch</Button>
                </Group>
                {messung !== null && <Text size="sm">Gemessen: <strong>{m2(messung)} m</strong></Text>}
                {plz.durchbrueche.map((d, i) => (
                  <Group key={i} gap={4} wrap="nowrap" align="end">
                    <TextInput size="xs" label={i === 0 ? 'Durchbruch' : undefined} value={d.text} maxLength={60} disabled={nurLesen} style={{ flex: 2 }} onChange={(e) => { const t = e.currentTarget.value; setPlz((p) => ({ ...p, durchbrueche: p.durchbrueche.map((x, k) => (k === i ? { ...x, text: t } : x)) })); }} />
                    <NumberInput size="xs" label={i === 0 ? 'B (m)' : undefined} value={d.breite_m} decimalScale={2} decimalSeparator="," min={0.05} step={0.05} disabled={nurLesen} style={{ flex: 1 }} onChange={(x) => typeof x === 'number' && setPlz((p) => ({ ...p, durchbrueche: p.durchbrueche.map((y, k) => (k === i ? { ...y, breite_m: x } : y)) }))} />
                    <NumberInput size="xs" label={i === 0 ? 'H (m)' : undefined} value={d.hoehe_m} decimalScale={2} decimalSeparator="," min={0.05} step={0.05} disabled={nurLesen} style={{ flex: 1 }} onChange={(x) => typeof x === 'number' && setPlz((p) => ({ ...p, durchbrueche: p.durchbrueche.map((y, k) => (k === i ? { ...y, hoehe_m: x } : y)) }))} />
                    {!nurLesen && <ActionIcon variant="subtle" color="red" aria-label="Durchbruch löschen" onClick={() => setPlz((p) => ({ ...p, durchbrueche: p.durchbrueche.filter((_, k) => k !== i) }))}><IconTrash size={16} /></ActionIcon>}
                  </Group>
                ))}

                <Divider label="Raumhöhe" labelPosition="left" />
                <Group gap="xs" align="end" wrap="nowrap">
                  <NumberInput size="xs" label="Raumhöhe am Aufstellort (m)" value={plz.raumhoehe_m ?? ''} decimalScale={2} decimalSeparator="," min={1.5} disabled={nurLesen} style={{ flex: 1 }} onChange={(x) => setPlz((p) => ({ ...p, raumhoehe_m: typeof x === 'number' ? x : null }))} />
                  {geladen.dimension === '3d' && <Button size="xs" variant="default" onClick={raumhoeheAusModell}>Aus Modell</Button>}
                </Group>
                {plz.raumhoehe_m !== null && !nurLesen && (
                  <Button size="xs" variant="light" onClick={() => setze((w) => ae.aendereRaum(w, { hoehe_mm: Math.round((plz.raumhoehe_m ?? 0) * 1000) }))}>
                    Für die Prüfung übernehmen (bisher {m2(v.raum.hoehe_mm / 1000)})
                  </Button>
                )}

                {geladen.dimension === '3d' && (
                  <>
                    <Divider label="Kollision mit dem Gebäude" labelPosition="left" />
                    <Button variant="default" onClick={kollisionPruefen}>Kollision prüfen</Button>
                    {kollisionen && (kollisionen.length === 0
                      ? <Alert color="green" p="xs"><Text size="xs">Keine Überschneidung mit sichtbaren Gebäudeteilen.</Text></Alert>
                      : <Alert color="red" p="xs"><Stack gap={2}>{kollisionen.slice(0, 30).map((k, i) => <Text key={i} size="xs">{name(k.bauteil)} ↔ {k.element}</Text>)}{kollisionen.length > 30 && <Text size="xs">… und {kollisionen.length - 30} weitere</Text>}</Stack></Alert>)}
                  </>
                )}

                {geladen.ebenen.length > 0 && (
                  <>
                    <Divider label={`Ebenen (${geladen.ebenen.length})`} labelPosition="left" />
                    <Group gap="xs">
                      <Button size="compact-xs" variant="subtle" onClick={() => setSichtbar(Object.fromEntries(geladen.ebenen.map((e) => [e.name, true])))}>alle an</Button>
                      <Button size="compact-xs" variant="subtle" onClick={() => setSichtbar(Object.fromEntries(geladen.ebenen.map((e) => [e.name, false])))}>alle aus</Button>
                    </Group>
                    {geladen.ebenen.slice(0, 200).map((e) => (
                      <Checkbox key={e.name} size="xs" label={e.name} checked={sichtbar[e.name] !== false} onChange={(ev) => { const an = ev.currentTarget.checked; setSichtbar((s) => ({ ...s, [e.name]: an })); }} />
                    ))}
                  </>
                )}
              </>
            )}
          </Stack>
        </ScrollArea>
      </Card>
      <Modal opened={!!kalFrage} onClose={() => { setKalFrage(null); setPunkte([]); }} title="Maßstab kalibrieren">
        <Stack>
          <Text size="sm">Wie lang ist die angeklickte Strecke in Wirklichkeit? Im Plan gemessen: {kalFrage ? m2(Math.hypot(kalFrage.b.x - kalFrage.a.x, kalFrage.b.z - kalFrage.a.z)) : ''} m.</Text>
          <TextInput label="Länge in Metern" placeholder="z. B. 9,37" value={kalText} onChange={(e) => setKalText(e.currentTarget.value)} data-autofocus onKeyDown={(e) => { if (e.key === 'Enter') void kalibrieren(); }} />
          <Group justify="end"><Button variant="default" onClick={() => { setKalFrage(null); setPunkte([]); }}>Abbrechen</Button><Button onClick={() => void kalibrieren()}>Übernehmen</Button></Group>
        </Stack>
      </Modal>
    </div>
  );
}
