// 3D-Ansicht (ARCHITEKTUR §6, AE-6, AE-10, AE-11; DESIGN.md §4–§7): verbindet three.js, Kamera-Bedienung,
// Treffer-Entscheidung, Animationen und Bildaufnahme. Die Ansicht hält keinen eigenen Konfigurationszustand – sie zeigt nur,
// was die Oberfläche mit zeige() reicht, und meldet Klicks als Kanten-Id zurück (AE-2).
import {
  AmbientLight,
  Box3,
  Color,
  DirectionalLight,
  Group,
  MathUtils,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import tokens from '../../design/tokens.json';
import {
  kantenAbschnitte, istKante, istWand, alleWaendeGesetzt, verschiebeGeraet,
} from '../logik/konfiguration.js';
import { abschnittLinie, dachQuader } from '../logik/geometrie.js';
import {
  wandLagen, geraeteListe, geraetGrundflaeche, aufRaster_dm,
} from '../logik/aufstellung.js';
import {
  baueSzenenInhalt,
  baueVorschau,
  baueFokus,
  baueFokusStreifen,
  entsorgeSzenenInhalt,
  skaliereBeschriftung,
} from './szene.js';
import {
  einpassung, startPosition, draufsichtPosition, maxNeigung_rad, freiesRechteck, ausschnitt,
} from './kamera.js';
import {
  waehleStrahlTreffer, waehleGeraetTreffer, entscheideTreffer, vorschauArt, vorschauKante,
} from './treffer.js';
import { baueAuswahl, baueHoehenlinien, baueAbgewiesenesGeraet } from './auswahl-modell.js';
import { zeigerArt, leererGestenZustand, verarbeiteZeiger } from './geste.js';
import { fortschritt } from './animation.js';
import { schneidetSchriftfeld } from './bildaufnahme.js';

const s3d = tokens.szene3d;
const g3 = tokens.geraete3d;

/** Senkrechter Sichtwinkel: wenig Verzerrung, Modell trotzdem nah genug für Fingertreffer. */
const SICHTFELD_GRAD = s3d.kamera.sichtfeld_grad;
/** Mehr als doppelte Pixeldichte kostet auf Handys viel Leistung, ohne sichtbar zu helfen. */
const MAX_PIXELDICHTE = 2;
/** Clipping-Ebenen relativ zur Einpassung: nah genug für den kleinsten Abstand, weit genug fürs Raster. */
const NAH_TEILER = 100;
const FERN_FAKTOR = 10;
/** Start- bzw. Endhöhe des Dachs beim Senken/Abheben als Anteil der Wandhöhe über der Endlage. */
const DACH_HUB_ANTEIL = 0.5;
/** Eine Wand mit Höhe 0 hätte eine nicht umkehrbare Matrix (schwarze Beleuchtung); kleinste Höhe. */
const KLEINSTE_WACHSTUMS_SKALA = 0.001;
/**
 * Exportbild: Abstand des Modells zum Bildrand (szene3d.kamera.$einpassen „Rand 48 px“ = abstand.xxl).
 * Zum Schriftfeld hin gilt einpassRand_px, wie am Bildschirm.
 */
const EXPORT_EINPASS_RAND_PX = tokens.abstand.xxl;
/** Im Exportbild unsichtbar (AE-6); die Überlagerungen (Vorschau, Fokus) kommen dazu. */
const OHNE_IM_BILD = new Set(['markierung', 'trefferband', 'geist']);
/** Beschriftung zählt beim Freihalten des Schriftfelds zum Modell. */
const BESCHRIFTUNG = new Set(['masskette', 'seitenLabel', 'hoehenkette']);
/** Alles, was zum Dach gehört: Tragschicht und Aufbau. Es senkt sich und hebt ab, als wäre es ein Stück. */
const DACH_TEILE = new Set([
  'dach', 'dachgefaelle', 'attika', 'attikainnen', 'abdeckblech', 'ablauf', 'ablaufring', 'speier',
  'gefaellepfeil', 'kehllinie', 'gefaelleText',
]);
/** Flächen und Linien der Wartungsflächen eines Geräts; sie erscheinen erst nach dem Einschweben. */
const WARTUNG_TEILE = new Set(['wartungsflaeche', 'wandstreifen', 'mindestmass', 'wartung-verstellt']);
/** Der Boden (Plattenoberkante) für den Zeigerstrahl beim Ziehen. */
const BODEN = new Plane(new Vector3(0, 1, 0), 0);
const REDUZIERTE_BEWEGUNG = '(prefers-reduced-motion: reduce)';
/** Das Einblenden dauert die halbe Einschwebezeit: Fortschritt mal 2, höchstens 1. */
const EINBLEND_VERVIELFACHER = 2;

/** @typedef {import('../logik/konfiguration.js').Konfiguration} Konfiguration */
/** @typedef {import('../logik/konfiguration.js').KantenId} KantenId */

function abstandZurStrecke_px(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const laenge2 = dx * dx + dy * dy;
  const t = laenge2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / laenge2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * @typedef {{ links_px: number, oben_px: number, breite_px: number, hoehe_px: number }} Flaeche
 * @typedef {{ breite_px: number, hoehe_px: number, hintergrund: string, rand_px: number, schriftfeld: Flaeche }} AufnahmeVorgabe
 */

const istZahl = (wert) => typeof wert === 'number' && Number.isFinite(wert);

/**
 * Die Vorgabe kommt von außen (exportAufnahmeVorgabe über die Oberfläche, R10); fehlt etwas, soll der
 * Export mit einer klaren Meldung scheitern statt mit einem leeren oder verzerrten Bild.
 * @param {unknown} vorgabe
 * @throws {Error}
 */
function pruefeVorgabe(vorgabe) {
  const f = vorgabe?.schriftfeld;
  const gueltig = vorgabe !== null && typeof vorgabe === 'object'
    && Number.isInteger(vorgabe.breite_px) && vorgabe.breite_px > 0
    && Number.isInteger(vorgabe.hoehe_px) && vorgabe.hoehe_px > 0
    && typeof vorgabe.hintergrund === 'string' && vorgabe.hintergrund !== ''
    && istZahl(vorgabe.rand_px) && vorgabe.rand_px >= 0
    && f !== null && typeof f === 'object'
    && [f.links_px, f.oben_px, f.breite_px, f.hoehe_px].every(istZahl);
  if (!gueltig) {
    throw new Error('Bildaufnahme nicht möglich: Die Aufnahme-Vorgabe ist unvollständig '
      + '(erwartet breite_px, hoehe_px, hintergrund, rand_px und schriftfeld).');
  }
}

const gleichesGeraet = (a, b) => a.modell === b.modell && a.x_dm === b.x_dm && a.z_dm === b.z_dm
  && a.drehung === b.drehung && a.gespiegelt === b.gespiegelt;

/**
 * Index des Geräts, das gegenüber der alten Konfiguration neu eingefügt wurde – nur wenn die Anzahl um genau
 * eins gestiegen ist (A16: sinkt sie oder springt sie, z. B. beim Laden einer Adresse, schwebt nichts ein).
 * @param {Konfiguration} alt
 * @param {Konfiguration} neu
 * @returns {number | null}
 */
function eingefuegtesGeraet(alt, neu) {
  const vorher = geraeteListe(alt);
  const nachher = geraeteListe(neu);
  if (nachher.length !== vorher.length + 1) return null;
  const abweichung = vorher.findIndex((g, i) => !gleichesGeraet(g, nachher[i]));
  return abweichung === -1 ? vorher.length : abweichung;
}

/**
 * Erzeugt die 3D-Ansicht im Container.
 * @param {HTMLElement} container
 * @param {{
 *   verdeckung?: () => { rechts_px: number },
 *   aufstellung?: {
 *     zustand: () => { ausgewaehlt: number | null, wartungZeigen: boolean },
 *     beiAuswahl: (index: number | null) => void,
 *     beiVerschieben: (lage: { index: number, x_dm: number, z_dm: number }) => void,
 *     beiGeraetVorschau: (vorschau: { index: number, x_px: number, y_px: number } | null) => void,
 *   },
 * }} [optionen]  `verdeckung`: wie viel der Fläche rechts von einem schwebenden Element verdeckt ist
 *   (Desktop: Schriftfeld-Spalte). Die Anordnung entscheidet die Oberfläche (R11); fehlt die Abfrage, ist
 *   nichts verdeckt. `aufstellung`: Auswahl und Ziehen von Geräten; ohne sie sind Geräte nur zu sehen.
 * @returns {{
 *   bereit: Promise<void>,
 *   zeige(konfig: Konfiguration): void,
 *   beiKantenKlick(rueckruf: (kantenId: KantenId) => void): void,
 *   beiMehrdeutig(rueckruf: () => void): void,
 *   beiVerloren(rueckruf: () => void): void,
 *   beiKameraBewegung(rueckruf: () => void): void,
 *   beiVorschau(rueckruf: (vorschau: { kantenId: KantenId, art: 'setzen'|'entfernen', x_px: number, y_px: number } | null) => void): void,
 *   zeigeFokus(kantenId: KantenId | null): void,
 *   kameraZuruecksetzen(): void,
 *   draufsicht(): void,
 *   bildAufnehmen(vorgabe: AufnahmeVorgabe): { dataUrl: string, breite_px: number, hoehe_px: number },
 *   entsorge(): void,
 * }}
 * @throws {Error} wenn der Browser kein WebGL kann
 */
export function erzeugeAnsicht(container, optionen = {}) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true });
  } catch (cause) {
    throw new Error('3D-Ansicht nicht möglich: Dieser Browser kann kein WebGL.', { cause });
  }
  const leinwand = renderer.domElement;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXELDICHTE));
  container.appendChild(leinwand);

  const szene = new Scene();
  szene.background = new Color(s3d.hintergrund.wert);
  szene.add(new AmbientLight(new Color(tokens.farbe.weiss.wert), s3d.licht.umgebung));
  const sonne = new DirectionalLight(new Color(tokens.farbe.weiss.wert), s3d.licht.richtung);
  // Nur die Richtung zählt (Richtungslicht zielt auf den Ursprung), nicht die Länge des Vektors.
  sonne.position.fromArray(s3d.licht.richtungVon_xyz);
  szene.add(sonne);

  const aufstellung = optionen.aufstellung;

  const kamera = new PerspectiveCamera(SICHTFELD_GRAD, 1);
  // Muss vor OrbitControls hören: Greift die Maus ein Gerät, sperrt dieser Handler die Kamera, bevor
  // OrbitControls (es prüft `enabled` beim Drücken) die Bewegung als Kameradrehung auffasst.
  leinwand.addEventListener('pointerdown', beginneZiehen);
  const steuerung = new OrbitControls(kamera, leinwand);
  steuerung.maxPolarAngle = maxNeigung_rad;

  const rueckrufe = { kante: [], mehrdeutig: [], verloren: [], kamera: [], vorschau: [] };
  const raycaster = new Raycaster();
  const bildpunkt = new Vector2();

  /** @type {Konfiguration | null} */
  let konfig = null;
  let inhalt = null;
  let trefferKoerper = [];
  let ueberlagerung = [];
  /** Auswahl, Abstandsmaße, Höhenlinien (aus `zeige`); nie im Exportbild. */
  let geraeteUeberlagerung = [];
  let ausgewaehlt = null;
  /** Gerät unter der Maus beim Ziehen: { index, pointerId, start_px, griff, start, aktiv, versuch }. */
  let ziehen = null;
  let geist = null;
  let gemeldetesGeraet = null;
  /** Zählt `zeige()`-Aufrufe, damit nach dem Loslassen auffällt, ob die Oberfläche ein Verschieben angenommen hat. */
  let zeigeZaehler = 0;
  let gezeigteVorschau = null;
  let fokusKante = null;
  let letzteEinpassung = null;
  let einpassenAusstehend = false;
  let breite_px = 0;
  let hoehe_px = 0;
  let geplant = 0;
  let entsorgt = false;
  let kontextVerloren = false;
  let erstesBild = null;
  const bereit = new Promise((erfuellen) => { erstesBild = erfuellen; });

  /** Laufende Animationen: { art: 'inhalt'|'kamera', start_ms, dauer_ms, reduziert, schritt(p) }. */
  let animationen = [];
  /** Letzte Position der schwebenden Maus (Client-Koordinaten) oder null. */
  let letzterZeiger = null;
  let schwebenGeplant = 0;
  let schwebenNachAnimation = false;
  let gemeldeteVorschau = null;
  let gesten = leererGestenZustand();
  /** Zwischen OrbitControls „start“ und „end“: Änderungen der Kamera kommen vom Nutzer (T11). */
  let nutzerSteuert = false;

  function rendern() {
    geplant = 0;
    if (kontextVerloren) return;
    schreiteAnimationen();
    if (breite_px === 0 || hoehe_px === 0) return;
    renderer.render(szene, kamera);
    if (erstesBild) {
      erstesBild();
      erstesBild = null;
    }
  }

  function starteAnimation(art, dauer_ms, schritt) {
    const reduziert = window.matchMedia(REDUZIERTE_BEWEGUNG).matches;
    const p = fortschritt(0, dauer_ms, reduziert);
    schritt(p);
    if (p < 1) animationen.push({ art, start_ms: performance.now(), dauer_ms, reduziert, schritt });
    anfordern();
  }

  function schreiteAnimationen() {
    if (animationen.length === 0) return;
    const jetzt_ms = performance.now();
    animationen = animationen.filter((a) => {
      const p = fortschritt(jetzt_ms - a.start_ms, a.dauer_ms, a.reduziert);
      a.schritt(p);
      return p < 1;
    });
    // AE-10: Nur solange etwas läuft, wird weiter Bild für Bild gerendert.
    if (animationen.length > 0) {
      anfordern();
    } else if (schwebenNachAnimation) {
      schwebenNachAnimation = false;
      planeSchweben();
    }
  }

  /** Springt die Animationen der Art (ohne Art: alle) ans Ende, z. B. vor Neubau oder Bildaufnahme. */
  function beendeAnimationen(art) {
    const fertig = animationen.filter((a) => art === undefined || a.art === art);
    animationen = animationen.filter((a) => !fertig.includes(a));
    for (const a of fertig) a.schritt(1);
  }

  /** Bricht Animationen der Art ab, ohne ans Ende zu springen (Nutzer übernimmt die Kamera). */
  function brichAnimationenAb(art) {
    const vorher = animationen.length;
    animationen = animationen.filter((a) => a.art !== art);
    // Während der Kamerafahrt sind die Zoom-Grenzen offen; ohne Fahrt gelten wieder die festen.
    if (art === 'kamera' && animationen.length < vorher && letzteEinpassung !== null) setzeGrenzen(letzteEinpassung);
  }

  /** Rendern bei Bedarf (AE-10): höchstens einmal pro Bildschirmbild, kein Dauer-Loop. */
  function anfordern() {
    if (geplant === 0 && !entsorgt) geplant = requestAnimationFrame(rendern);
  }

  function pruefeAktiv() {
    if (entsorgt) throw new Error('Die 3D-Ansicht wurde bereits entsorgt.');
  }

  function gibtKante(kantenId) {
    return konfig !== null && istKante(konfig, kantenId);
  }

  function setzeGrenzen(e) {
    steuerung.minDistance = e.minAbstand_m;
    steuerung.maxDistance = e.maxAbstand_m;
    kamera.near = e.minAbstand_m / NAH_TEILER;
    kamera.far = e.maxAbstand_m * FERN_FAKTOR;
    kamera.updateProjectionMatrix();
  }

  function berechneEinpassung() {
    const modell = new Box3();
    for (const koerper of trefferKoerper) modell.expandByObject(koerper);
    return einpassung(modell, SICHTFELD_GRAD, kamera.aspect);
  }

  /** Kamera ans Ziel, mit Kamerafahrt (tokens.bewegung.kamera_ms) oder sofort. */
  function springeZu(position, fahren) {
    if (letzteEinpassung === null) return;
    brichAnimationenAb('kamera');
    const zielNeu = letzteEinpassung.ziel.clone();
    const positionNeu = position.clone();
    if (!fahren) {
      steuerung.target.copy(zielNeu);
      kamera.position.copy(positionNeu);
      steuerung.update();
      anfordern();
      return;
    }
    const zielVon = steuerung.target.clone();
    const positionVon = kamera.position.clone();
    // OrbitControls zöge die Kamera sonst sofort auf die neuen Zoom-Grenzen (Sprung statt Fahrt).
    steuerung.minDistance = 0;
    steuerung.maxDistance = Infinity;
    starteAnimation('kamera', tokens.bewegung.kamera_ms, (p) => {
      // Die jüngste Einpassung: Das Fenster kann sich während der Fahrt geändert haben.
      if (p === 1) setzeGrenzen(letzteEinpassung);
      steuerung.target.lerpVectors(zielVon, zielNeu, p);
      kamera.position.lerpVectors(positionVon, positionNeu, p);
      steuerung.update();
    });
  }

  /**
   * Verdeckter Streifen rechts, frisch von der Oberfläche abgefragt (W-N1). Ein ungültiges Ergebnis oder
   * eine werfende Abfrage soll die Szene nicht unbedienbar machen: Fehler sichtbar loggen, dann gilt
   * für dieses Bild „nichts verdeckt“.
   * @returns {number}
   */
  function verdecktRechts_px() {
    if (optionen.verdeckung === undefined) return 0;
    let ergebnis;
    try {
      ergebnis = optionen.verdeckung();
    } catch (fehler) {
      console.error('3D-Ansicht: Die Abfrage der Verdeckung ist fehlgeschlagen:', fehler);
      return 0;
    }
    const wert = ergebnis?.rechts_px;
    if (typeof wert !== 'number' || !Number.isFinite(wert) || wert < 0) {
      console.error('3D-Ansicht: Ungültige Verdeckung (erwartet { rechts_px: Zahl ≥ 0 }):', ergebnis);
      return 0;
    }
    return wert;
  }

  function freiAmBildschirm() {
    return freiesRechteck(breite_px, hoehe_px, verdecktRechts_px());
  }

  /**
   * Bildversatz (T1): Das Ziel (Drehpunkt) liegt in der Mitte des freien Rechtecks, am Desktop also
   * links neben dem Schriftfeld. Ohne Versatz bleibt die Kamera unverändert (mittig).
   */
  function setzeVersatz() {
    if (breite_px === 0 || hoehe_px === 0) {
      kamera.clearViewOffset();
      return;
    }
    const frei = freiAmBildschirm();
    const versatzX_px = breite_px / 2 - (frei.links_px + frei.breite_px / 2);
    const versatzY_px = hoehe_px / 2 - (frei.oben_px + frei.hoehe_px / 2);
    if (versatzX_px === 0 && versatzY_px === 0) kamera.clearViewOffset();
    else kamera.setViewOffset(breite_px, hoehe_px, versatzX_px, versatzY_px, breite_px, hoehe_px);
  }

  /**
   * Kameraposition für eine Ansicht aus `vonKugel` (Position der Umkugel-Einpassung): gleiche Blickrichtung,
   * Abstand so, dass Modell und Beschriftung ins freie Rechteck passen (Startansicht und Draufsicht).
   * Ohne Flächengröße bleibt es bei der Umkugel; eingepasst wird dann bei der ersten echten Größe.
   */
  function eingepasst(vonKugel) {
    if (breite_px === 0 || hoehe_px === 0) return vonKugel;
    const richtung = vonKugel.clone().sub(letzteEinpassung.ziel).normalize();
    const { abstand_m } = ausschnitt({
      punkte: modellPunkte(),
      marken: beschriftungsMarken(),
      ziel: letzteEinpassung.ziel,
      richtung,
      sichtfeld_grad: SICHTFELD_GRAD,
      breite_px,
      hoehe_px,
      frei: freiAmBildschirm(),
      zentrieren: 'ziel',
    });
    return richtung.multiplyScalar(abstand_m).add(letzteEinpassung.ziel);
  }

  /** Startposition: Blickrichtung aus den Tokens, Abstand so, dass das Modell ins freie Rechteck passt. */
  function startZiel() {
    return eingepasst(startPosition(letzteEinpassung));
  }

  function einpassen(fahren) {
    // Ohne Größe ist das Seitenverhältnis unbekannt; eingepasst wird dann bei der ersten echten Größe.
    einpassenAusstehend = breite_px === 0 || hoehe_px === 0;
    letzteEinpassung = berechneEinpassung();
    setzeGrenzen(letzteEinpassung);
    setzeVersatz();
    springeZu(startZiel(), fahren && !einpassenAusstehend);
  }

  function skaliereText() {
    if (inhalt === null || hoehe_px === 0) return;
    skaliereBeschriftung(inhalt, hoehe_px, SICHTFELD_GRAD);
    for (const objekt of geraeteUeberlagerung) skaliereBeschriftung(objekt, hoehe_px, SICHTFELD_GRAD);
  }

  function groesseAnpassen() {
    breite_px = container.clientWidth;
    hoehe_px = container.clientHeight;
    if (breite_px === 0 || hoehe_px === 0) return;
    renderer.setSize(breite_px, hoehe_px);
    kamera.aspect = breite_px / hoehe_px;
    setzeVersatz();
    kamera.updateProjectionMatrix();
    skaliereText();
    if (einpassenAusstehend) {
      einpassen(false);
    } else if (letzteEinpassung !== null) {
      // Grenzen hängen vom Seitenverhältnis ab; die Kamera selbst bleibt, wo der Nutzer sie hingestellt hat.
      // Während einer Kamerafahrt sind die Grenzen offen; die Fahrt setzt sie am Ende selbst.
      letzteEinpassung = berechneEinpassung();
      if (!animationen.some((a) => a.art === 'kamera')) setzeGrenzen(letzteEinpassung);
    }
    anfordern();
  }

  function entferneUeberlagerung() {
    for (const objekt of ueberlagerung) {
      szene.remove(objekt);
      entsorgeSzenenInhalt(objekt);
    }
    ueberlagerung = [];
  }

  function baueUeberlagerung() {
    entferneUeberlagerung();
    if (gezeigteVorschau !== null && !gibtKante(gezeigteVorschau)) gezeigteVorschau = null;
    if (fokusKante !== null && !gibtKante(fokusKante)) fokusKante = null;
    if (gezeigteVorschau !== null) ueberlagerung.push(baueVorschau(konfig, gezeigteVorschau));
    if (fokusKante !== null) ueberlagerung.push(baueFokus(konfig, fokusKante), baueFokusStreifen(konfig, fokusKante));
    for (const objekt of ueberlagerung) szene.add(objekt);
    anfordern();
  }

  function entferneGeraeteUeberlagerung() {
    for (const objekt of geraeteUeberlagerung) {
      szene.remove(objekt);
      entsorgeSzenenInhalt(objekt);
    }
    geraeteUeberlagerung = [];
  }

  /** Auswahl-Darstellung und Höhenlinien; nur bei neuem `zeige()` neu gebaut, nicht bei jedem Hover. */
  function baueGeraeteUeberlagerung() {
    entferneGeraeteUeberlagerung();
    if (ausgewaehlt !== null) geraeteUeberlagerung.push(...baueAuswahl(konfig, ausgewaehlt));
    geraeteUeberlagerung.push(...baueHoehenlinien(konfig));
    for (const objekt of geraeteUeberlagerung) szene.add(objekt);
  }

  /** Liest Auswahl und Schalter von der Oberfläche; eine Auswahl, die es nicht (mehr) gibt, gilt als keine. */
  function liesAufstellung(neueKonfig) {
    if (aufstellung === undefined) return { ausgewaehlt: null, wartungZeigen: true, ausbau: null };
    const zustand = aufstellung.zustand();
    const index = zustand.ausgewaehlt;
    const vorhanden = Number.isInteger(index) && index >= 0 && index < geraeteListe(neueKonfig).length;
    return {
      ausgewaehlt: vorhanden ? index : null, wartungZeigen: zustand.wartungZeigen !== false, ausbau: zustand.ausbau ?? null,
    };
  }

  function setzeVorschau(kantenId) {
    if (kantenId === gezeigteVorschau) return;
    gezeigteVorschau = kantenId;
    leinwand.style.cursor = kantenId === null ? '' : 'pointer';
    baueUeberlagerung();
  }

  /** Bildschirmabstände (px) zu den Mittellinien der Trefferbänder aller Abschnitte. */
  function bildschirmAbstaende(punkt, rechteck) {
    const aufBildschirm = (x, z) => {
      const v = new Vector3(x, s3d.trefferbandHoehe_m, z).project(kamera);
      return { x: ((v.x + 1) / 2) * rechteck.width, y: ((1 - v.y) / 2) * rechteck.height, vorKamera: v.z < 1 };
    };
    const aus = [];
    for (const { id } of kantenAbschnitte(konfig)) {
      const { start, ende } = abschnittLinie(konfig, id);
      const laenge = Math.hypot(ende.x_m - start.x_m, ende.z_m - start.z_m);
      const kx = ((ende.x_m - start.x_m) / laenge) * s3d.markierungLuecke_m;
      const kz = ((ende.z_m - start.z_m) / laenge) * s3d.markierungLuecke_m;
      const a = aufBildschirm(start.x_m + kx, start.z_m + kz);
      const b = aufBildschirm(ende.x_m - kx, ende.z_m - kz);
      if (a.vorKamera && b.vorKamera) aus.push({ kantenId: id, abstand_px: abstandZurStrecke_px(punkt, a, b) });
    }
    return aus;
  }

  /** Index des Geräts, zu dem ein getroffenes Teil gehört. */
  function geraetIndexVon(objekt) {
    let o = objekt;
    while (o !== null && o.name !== 'geraet') o = o.parent;
    return o === null ? null : o.userData.geraetIndex;
  }

  /** Strahl durch einen Bildschirmpunkt (Client-Koordinaten); liefert den Punkt relativ zur Fläche. */
  function richteStrahl(clientX, clientY) {
    const rechteck = leinwand.getBoundingClientRect();
    const punkt = { x: clientX - rechteck.left, y: clientY - rechteck.top };
    bildpunkt.set((punkt.x / rechteck.width) * 2 - 1, -(punkt.y / rechteck.height) * 2 + 1);
    raycaster.setFromCamera(bildpunkt, kamera);
    return { punkt, rechteck };
  }

  /** Bodenpunkt unter einem Bildschirmpunkt oder null (Blick parallel zum Boden). */
  function bodenpunkt(clientX, clientY) {
    richteStrahl(clientX, clientY);
    const p = raycaster.ray.intersectPlane(BODEN, new Vector3());
    return p === null ? null : { x_m: p.x, z_m: p.z };
  }

  function entscheide(clientX, clientY, zeiger) {
    if (konfig === null) return { art: 'nichts' };
    const { punkt, rechteck } = richteStrahl(clientX, clientY);
    const treffer = raycaster.intersectObjects(trefferKoerper, false).map((t) => ({
      art: t.object.userData.trefferArt,
      kantenId: t.object.userData.kantenId,
      abstand_m: t.distance,
    }));
    if (aufstellung !== undefined) {
      // Geräte sind Gruppen aus vielen Teilen; die Weltmatrizen sind seit einer Bewegung evtl. noch alt.
      inhalt.updateMatrixWorld(true);
      const geraete = inhalt.children.filter((o) => o.name === 'geraet');
      // Linien (Konturen) trifft der Strahl mit einer Toleranz von Metern; gewählt wird nur über Körper.
      for (const t of raycaster.intersectObjects(geraete, true).filter((h) => h.object.isMesh)) {
        treffer.push({ art: 'geraet', geraetIndex: geraetIndexVon(t.object), abstand_m: t.distance });
      }
      const index = waehleGeraetTreffer(treffer);
      if (index !== null) return { art: 'geraet', index };
    }
    const direkt = waehleStrahlTreffer(treffer);
    const abstaende = direkt === null ? bildschirmAbstaende(punkt, rechteck) : [];
    return entscheideTreffer({ direkt, abstaende, zeiger });
  }

  function meldeVorschau(vorschau) {
    // null nur einmal melden: Die Oberfläche blendet das Schild aus, mehr ist nicht zu tun.
    if (vorschau === null && gemeldeteVorschau === null) return;
    gemeldeteVorschau = vorschau;
    rueckrufe.vorschau.forEach((r) => r(vorschau));
  }

  /** Mauszeiger über einem Gerät (nur mit `aufstellung`); null nur einmal melden. */
  function meldeGeraet(vorschau) {
    if (aufstellung === undefined || (vorschau === null && gemeldetesGeraet === null)) return;
    gemeldetesGeraet = vorschau;
    aufstellung.beiGeraetVorschau(vorschau);
  }

  function planeSchweben() {
    if (schwebenGeplant === 0 && !entsorgt && letzterZeiger !== null) {
      schwebenGeplant = requestAnimationFrame(pruefeSchweben);
    }
  }

  /** Maus-Hover, höchstens einmal je Bild: 3D-Vorschau und Mauszeiger-Schild (beiVorschau). */
  function pruefeSchweben() {
    schwebenGeplant = 0;
    if (letzterZeiger === null) return;
    // Während Wand, Dach oder Kamera sich bewegen, passt der Treffer noch nicht zum Endstand.
    if (animationen.length > 0) {
      schwebenNachAnimation = true;
      return;
    }
    const rechteck = container.getBoundingClientRect();
    const ergebnis = entscheide(letzterZeiger.clientX, letzterZeiger.clientY, 'mouse');
    if (ergebnis.art === 'geraet') {
      // Über einem Gerät gibt es keine Kantenvorschau; dafür das Schild „ziehen zum Verschieben“.
      setzeVorschau(null);
      meldeVorschau(null);
      leinwand.style.cursor = 'grab';
      meldeGeraet({
        index: ergebnis.index,
        x_px: letzterZeiger.clientX - rechteck.left,
        y_px: letzterZeiger.clientY - rechteck.top,
      });
      return;
    }
    meldeGeraet(null);
    const kantenId = vorschauKante(ergebnis);
    setzeVorschau(kantenId);
    if (kantenId === null) {
      meldeVorschau(null);
      return;
    }
    meldeVorschau({
      kantenId,
      art: vorschauArt(istWand(konfig, kantenId)),
      x_px: letzterZeiger.clientX - rechteck.left,
      y_px: letzterZeiger.clientY - rechteck.top,
    });
  }

  function schildAus() {
    letzterZeiger = null;
    schwebenNachAnimation = false;
    meldeVorschau(null);
    meldeGeraet(null);
  }

  /** Zeigerverfolgung (DESIGN.md §6.2): Zustand und Aktionen kommen aus geste.js. */
  function zeigerBehandlung(typ) {
    return (ereignis) => {
      const { zustand, aktionen } = verarbeiteZeiger(gesten, {
        typ,
        pointerId: ereignis.pointerId,
        pointerType: ereignis.pointerType,
        taste: ereignis.button,
        x_px: ereignis.clientX,
        y_px: ereignis.clientY,
        zeit_ms: ereignis.timeStamp,
      });
      gesten = zustand;
      const zeiger = zeigerArt(ereignis.pointerType);
      for (const aktion of aktionen) {
        if (aktion === 'schweben') {
          letzterZeiger = { clientX: ereignis.clientX, clientY: ereignis.clientY };
          planeSchweben();
        } else if (aktion === 'druckVorschau') {
          setzeVorschau(vorschauKante(entscheide(ereignis.clientX, ereignis.clientY, zeiger)));
        } else if (aktion === 'vorschauAus') {
          setzeVorschau(null);
        } else if (aktion === 'schildAus') {
          schildAus();
        } else if (aktion === 'tipp') {
          const ergebnis = entscheide(ereignis.clientX, ereignis.clientY, zeiger);
          if (ergebnis.art === 'geraet') aufstellung.beiAuswahl(ergebnis.index);
          else if (ergebnis.art === 'kante') rueckrufe.kante.forEach((r) => r(ergebnis.kantenId));
          else if (ergebnis.art === 'mehrdeutig') rueckrufe.mehrdeutig.forEach((r) => r());
          else if (aufstellung !== undefined) aufstellung.beiAuswahl(null);
        }
      }
    };
  }

  function beiKontextVerlust(ereignis) {
    ereignis.preventDefault();
    // Ohne Kontext wird nichts mehr gezeigt; bereit darf dann nicht mehr erfüllt werden (Z-Laden → M9).
    kontextVerloren = true;
    erstesBild = null;
    console.error('3D-Ansicht: Der Browser hat den WebGL-Kontext beendet.');
    rueckrufe.verloren.forEach((r) => r());
  }

  /** Drücken bzw. Mausrad: Die Kamerafahrt endet, das Schild verschwindet – bewegt ist noch nichts. */
  function beiKameraStart() {
    nutzerSteuert = true;
    brichAnimationenAb('kamera');
    schildAus();
  }

  /** Erst eine echte Änderung der Ansicht durch den Nutzer zählt als Kamerabewegung (T11). */
  function beiKameraAenderung() {
    anfordern();
    if (nutzerSteuert) rueckrufe.kamera.forEach((r) => r());
  }

  function beiKameraEnde() {
    nutzerSteuert = false;
  }

  /**
   * Das neue Gerät schwebt von `einschwebenHoehe_m` herab und blendet dabei ein (A16); seine Wartungsflächen
   * erscheinen erst am Ende. Das Einschweben ist die einzige Bewegung der Geräte (DESIGN.md §20).
   */
  function schwebeEin(index) {
    const gruppe = geraetGruppe(index);
    const wartung = inhalt.children.filter((o) => WARTUNG_TEILE.has(o.name) && o.userData.geraetIndex === index);
    const material = [];
    gruppe.traverse((o) => {
      if (o.material) for (const m of [o.material].flat()) material.push({ m, transparent: m.transparent, deckkraft: m.opacity });
    });
    starteAnimation('inhalt', g3.einschweben_ms, (p) => {
      gruppe.position.y = g3.einschwebenHoehe_m * (1 - p);
      // Deckkraft 0 → 1 in der ersten Hälfte der Zeit.
      const eingeblendet = Math.min(1, p * EINBLEND_VERVIELFACHER);
      for (const { m, transparent, deckkraft } of material) {
        m.transparent = transparent || p < 1;
        m.opacity = deckkraft * eingeblendet;
      }
      for (const teil of wartung) teil.visible = p === 1;
    });
  }

  /** Neu gesetzte Wände wachsen, das Dach senkt sich bzw. hebt ab (DESIGN.md §4 A2, A4, A9, A10). */
  function animiereAenderung(alt, neu, altesDach) {
    if (alt !== null) {
      for (const wand of inhalt.children.filter((o) => o.name === 'wand')) {
        if (istWand(alt, wand.userData.kantenId)) continue;
        starteAnimation('inhalt', tokens.bewegung.wandWachsen_ms, (p) => {
          wand.scale.y = Math.max(p, KLEINSTE_WACHSTUMS_SKALA);
        });
      }
      const dachTeile = inhalt.children.filter((o) => DACH_TEILE.has(o.name));
      if (dachTeile.length > 0 && !alt.dach) {
        const hub_m = dachQuader(neu).minY_m * DACH_HUB_ANTEIL;
        // Die Gefälletexte tragen ihre Höhe in `position.y` (alle anderen Teile in der Form): relativ verschieben.
        const startY_m = dachTeile.map((teil) => teil.position.y);
        starteAnimation('inhalt', tokens.bewegung.dachSenken_ms, (p) => {
          dachTeile.forEach((teil, i) => { teil.position.y = startY_m[i] + hub_m * (1 - p); });
        });
      }
      const eingefuegt = eingefuegtesGeraet(alt, neu);
      if (eingefuegt !== null) schwebeEin(eingefuegt);
    }
    if (altesDach === undefined) return;
    // Nur beim Abnehmen (A9) hebt das Dach ab; fällt eine Wand weg, verschwindet es sofort (A4).
    const gleicheGroesse = alt.rasterX === neu.rasterX && alt.rasterZ === neu.rasterZ;
    if (neu.dach || !gleicheGroesse || !alleWaendeGesetzt(neu)) {
      entsorgeSzenenInhalt(altesDach);
      return;
    }
    const hub_m = dachQuader(alt).minY_m * DACH_HUB_ANTEIL;
    altesDach.name = 'dachAbnehmen';
    szene.add(altesDach);
    starteAnimation('inhalt', tokens.bewegung.dachAbheben_ms, (p) => {
      altesDach.position.y = hub_m * p;
      if (p < 1) return;
      szene.remove(altesDach);
      entsorgeSzenenInhalt(altesDach);
    });
  }

  /**
   * Punkte, die beim Einpassen im freien Rechteck liegen müssen (Startansicht und Exportbild): Ecken des
   * Modells mit voller Wandhöhe (Geister-Körper) sowie Maßketten-Linien und Buchstaben-Anker. Einzelne
   * Punkte statt eines Kastens um alles: Dessen leere Ecken machten das Modell bei Schrägsicht unnötig klein.
   */
  function modellPunkte() {
    const modell = new Box3();
    // Der Kamin ragt bis 0,40 m über den fiktiven First, weit über Wände und Dach: Er gehört mit ins Bild.
    for (const koerper of [...trefferKoerper, ...inhalt.getObjectsByProperty('name', 'kaminMantel')]) {
      modell.expandByObject(koerper);
    }
    const punkte = [];
    for (const x of [modell.min.x, modell.max.x]) {
      for (const y of [modell.min.y, modell.max.y]) {
        for (const z of [modell.min.z, modell.max.z]) punkte.push(new Vector3(x, y, z));
      }
    }
    for (const teil of inhalt.children.filter((o) => BESCHRIFTUNG.has(o.name))) {
      teil.updateMatrixWorld(true);
      teil.traverse((o) => {
        if (o.isSprite) {
          punkte.push(o.getWorldPosition(new Vector3()));
        } else if (o.isLineSegments) {
          const lage = o.geometry.getAttribute('position');
          for (let i = 0; i < lage.count; i += 1) {
            punkte.push(new Vector3().fromBufferAttribute(lage, i).applyMatrix4(o.matrixWorld));
          }
        }
      });
    }
    return punkte;
  }

  /**
   * Bildkästen der Beschriftung am Bildschirm: Texte haben eine feste Größe in px (skaliereBeschriftung),
   * darum zählen sie beim Einpassen nicht als Punkt, sondern als Kasten um ihren Ankerpunkt
   * (Sprite-`center`: x 0 = linker Rand, y 0 = unterer Rand des Kastens).
   * @param {number} [faktor]  Schriftgröße relativ zur Bildschirmgröße (Exportbild: mass3dExport / mass3d)
   * @returns {import('./kamera.js').Marke[]}
   */
  function beschriftungsMarken(faktor = 1) {
    const marken = [];
    for (const teil of inhalt.children.filter((o) => BESCHRIFTUNG.has(o.name))) {
      teil.updateMatrixWorld(true);
      teil.traverse((o) => {
        if (!o.isSprite || o.userData.hoehe_px === undefined) return;
        const hoehe_px = o.userData.hoehe_px * faktor;
        const breite_px = hoehe_px * o.userData.seitenverhaeltnis;
        marken.push({
          punkt: o.getWorldPosition(new Vector3()),
          links_px: o.center.x * breite_px,
          rechts_px: (1 - o.center.x) * breite_px,
          oben_px: (1 - o.center.y) * hoehe_px,
          unten_px: o.center.y * hoehe_px,
        });
      });
    }
    return marken;
  }

  /**
   * AE-6, DESIGN.md §7/§10 T10: Blickrichtung beibehalten; das Modell liegt mittig im Rechteck links vom
   * Schriftfeld (bis einpassRand_px davor) mit EXPORT_EINPASS_RAND_PX zum Bildrand – nicht blattfüllend,
   * damit Maßzahlen und Rahmen Luft haben. Zur Sicherheit wird danach geprüft, dass nichts über den Rahmen
   * (vorgabe.rand_px) ragt oder das Schriftfeld schneidet.
   * @param {AufnahmeVorgabe} vorgabe
   */
  function richteAufnahmeEin(vorgabe) {
    const { breite_px: bildBreite_px, hoehe_px: bildHoehe_px, rand_px, schriftfeld } = vorgabe;
    const punkte = modellPunkte();
    const ziel = new Box3().setFromPoints(punkte).getCenter(new Vector3());
    const richtung = kamera.getWorldDirection(new Vector3()).negate();
    const frei = {
      links_px: EXPORT_EINPASS_RAND_PX,
      oben_px: EXPORT_EINPASS_RAND_PX,
      breite_px: schriftfeld.links_px - s3d.kamera.einpassRand_px - EXPORT_EINPASS_RAND_PX,
      hoehe_px: bildHoehe_px - 2 * EXPORT_EINPASS_RAND_PX,
    };
    const schrift = tokens.schrift.groesse;
    const a = ausschnitt({
      punkte,
      marken: beschriftungsMarken(schrift.mass3dExport.px / schrift.mass3d.px),
      ziel,
      richtung,
      sichtfeld_grad: SICHTFELD_GRAD,
      breite_px: bildBreite_px,
      hoehe_px: bildHoehe_px,
      frei,
      zentrieren: 'huelle',
    });
    kamera.setViewOffset(bildBreite_px, bildHoehe_px, a.versatzX_px, a.versatzY_px, bildBreite_px, bildHoehe_px);
    kamera.position.copy(ziel).addScaledVector(richtung, a.abstand_m);
    kamera.updateMatrixWorld();
    const bildPunkte = punkte.map((p) => {
      const v = p.clone().project(kamera);
      return { x: ((v.x + 1) / 2) * bildBreite_px, y: ((1 - v.y) / 2) * bildHoehe_px };
    });
    const imRahmen = bildPunkte.every((q) => q.x >= rand_px && q.x <= bildBreite_px - rand_px
      && q.y >= rand_px && q.y <= bildHoehe_px - rand_px);
    if (!imRahmen || schneidetSchriftfeld(bildPunkte, schriftfeld)) {
      throw new Error('Bildaufnahme nicht möglich: Kein Ausschnitt lässt Rahmen und Schriftfeld frei.');
    }
  }

  function geraetGruppe(index) {
    return inhalt.children.find((o) => o.name === 'geraet' && o.userData.geraetIndex === index);
  }

  function entferneGeist() {
    if (geist === null) return;
    szene.remove(geist);
    entsorgeSzenenInhalt(geist);
    geist = null;
    anfordern();
  }

  /** Das Gerät steht wieder an seiner Stelle in der Konfiguration, das Geister-Gerät ist weg. */
  function stelleGeraetWiederHer(index) {
    entferneGeist();
    const gruppe = geraetGruppe(index);
    const g = geraeteListe(konfig)[index];
    gruppe.position.x = g.x_dm / 10;
    gruppe.position.z = g.z_dm / 10;
    gruppe.rotation.y = MathUtils.degToRad(g.drehung);
    anfordern();
  }

  function beendeZiehenZustand() {
    ziehen = null;
    steuerung.enabled = true;
    leinwand.style.cursor = '';
  }

  /**
   * Maus drückt auf ein Gerät (nur mit `aufstellung`): Kamera sperren, bis losgelassen wird. Ob daraus ein
   * Tippen (Auswahl) oder ein Ziehen wird, zeigt erst die Bewegung.
   */
  function beginneZiehen(ereignis) {
    if (aufstellung === undefined || konfig === null || zeigerArt(ereignis.pointerType) !== 'mouse' || ereignis.button !== 0) return;
    const ergebnis = entscheide(ereignis.clientX, ereignis.clientY, 'mouse');
    const griff = ergebnis.art === 'geraet' ? bodenpunkt(ereignis.clientX, ereignis.clientY) : null;
    if (griff === null) return;
    const g = geraeteListe(konfig)[ergebnis.index];
    ziehen = {
      index: ergebnis.index,
      pointerId: ereignis.pointerId,
      start_px: { x: ereignis.clientX, y: ereignis.clientY },
      griff,
      start: { x_dm: g.x_dm, z_dm: g.z_dm },
      aktiv: false,
      versuch: null,
    };
    steuerung.enabled = false;
    leinwand.setPointerCapture(ereignis.pointerId);
    meldeGeraet(null);
  }

  /** Das Gerät folgt dem Zeiger im 10-cm-Raster; ist die Stelle ungültig, zeigt ein rotes Geister-Gerät sie. */
  function bewegeGeraet(ereignis) {
    if (ziehen === null || ereignis.pointerId !== ziehen.pointerId) return;
    if (!ziehen.aktiv) {
      const weg_px = Math.hypot(ereignis.clientX - ziehen.start_px.x, ereignis.clientY - ziehen.start_px.y);
      if (weg_px <= tokens.masse.tippBewegungMax_px) return;
      ziehen.aktiv = true;
      leinwand.style.cursor = 'grabbing';
    }
    const p = bodenpunkt(ereignis.clientX, ereignis.clientY);
    if (p === null) return;
    const x_dm = aufRaster_dm(ziehen.start.x_dm / 10 + (p.x_m - ziehen.griff.x_m));
    const z_dm = aufRaster_dm(ziehen.start.z_dm / 10 + (p.z_m - ziehen.griff.z_m));
    ziehen.versuch = { x_dm, z_dm };
    const gruppe = geraetGruppe(ziehen.index);
    entferneGeist();
    const probe = verschiebeGeraet(konfig, ziehen.index, x_dm, z_dm);
    if (probe.ok) {
      // Nahe am Partner rastet das Gerät ein: Die Vorschau zeigt die eingerastete Lage.
      const lage = geraeteListe(probe.konfig)[ziehen.index];
      gruppe.position.x = lage.x_dm / 10;
      gruppe.position.z = lage.z_dm / 10;
      gruppe.rotation.y = MathUtils.degToRad(lage.drehung);
    } else {
      gruppe.position.x = ziehen.start.x_dm / 10;
      gruppe.position.z = ziehen.start.z_dm / 10;
      geist = baueAbgewiesenesGeraet(geraetGrundflaeche({ ...geraeteListe(konfig)[ziehen.index], x_dm, z_dm }));
      szene.add(geist);
    }
    anfordern();
  }

  /**
   * Loslassen: Die Oberfläche bekommt die Stelle auch dann gemeldet, wenn sie ungültig ist – sie entscheidet
   * und erklärt dem Nutzer, warum nicht. Zeigt sie danach nichts Neues (abgewiesen), springt das Gerät zurück.
   */
  function beendeZiehen(ereignis) {
    if (ziehen === null || ereignis.pointerId !== ziehen.pointerId) return;
    const z = ziehen;
    beendeZiehenZustand();
    const geaendert = z.versuch !== null
      && (z.versuch.x_dm !== z.start.x_dm || z.versuch.z_dm !== z.start.z_dm);
    const vorher = zeigeZaehler;
    if (geaendert) aufstellung.beiVerschieben({ index: z.index, x_dm: z.versuch.x_dm, z_dm: z.versuch.z_dm });
    if (z.versuch !== null && zeigeZaehler === vorher) stelleGeraetWiederHer(z.index);
  }

  function brichZiehenAb(ereignis) {
    if (ziehen === null || ereignis.pointerId !== ziehen.pointerId) return;
    const { index } = ziehen;
    beendeZiehenZustand();
    stelleGeraetWiederHer(index);
  }

  const leinwandEreignisse = [
    ['pointerdown', zeigerBehandlung('runter')],
    ['pointermove', zeigerBehandlung('bewegung')],
    ['pointermove', bewegeGeraet],
    ['pointerup', zeigerBehandlung('hoch')],
    ['pointerup', beendeZiehen],
    ['pointercancel', zeigerBehandlung('abbruch')],
    ['pointercancel', brichZiehenAb],
    ['pointerleave', zeigerBehandlung('raus')],
    ['webglcontextlost', beiKontextVerlust],
  ];
  for (const [art, behandlung] of leinwandEreignisse) leinwand.addEventListener(art, behandlung);
  const steuerungsEreignisse = [
    ['start', beiKameraStart],
    ['change', beiKameraAenderung],
    ['end', beiKameraEnde],
  ];
  for (const [art, behandlung] of steuerungsEreignisse) steuerung.addEventListener(art, behandlung);

  const groessenBeobachter = new ResizeObserver(groesseAnpassen);
  groessenBeobachter.observe(container);
  groesseAnpassen();
  anfordern();

  return {
    bereit,

    zeige(neueKonfig) {
      pruefeAktiv();
      const alt = konfig;
      const groesseNeu = alt === null
        || alt.rasterX !== neueKonfig.rasterX
        || alt.rasterZ !== neueKonfig.rasterZ;
      const aufstellungsZustand = liesAufstellung(neueKonfig);
      const neuerInhalt = baueSzenenInhalt(neueKonfig, aufstellungsZustand);
      beendeAnimationen('inhalt');
      // Ein laufendes Ziehen gilt nicht mehr: Die Geräte darunter sind neu gebaut.
      if (ziehen !== null) beendeZiehenZustand();
      entferneGeist();
      zeigeZaehler += 1;
      konfig = neueKonfig;
      ausgewaehlt = aufstellungsZustand.ausgewaehlt;
      let altesDach;
      if (inhalt !== null) {
        // Das ganze Dach (Tragschicht und Aufbau) bleibt für die Abheb-Animation erhalten.
        const dachTeile = inhalt.children.filter((o) => DACH_TEILE.has(o.name));
        if (dachTeile.length > 0) {
          altesDach = new Group();
          for (const teil of dachTeile) {
            // Im Abhebe-Stück heißt nur die Gruppe „dach…“; die Tragschicht gibt den Namen „dach“ ab.
            if (teil.name === 'dach') teil.name = 'dachTragschicht';
            altesDach.add(teil);
          }
        }
        szene.remove(inhalt);
        entsorgeSzenenInhalt(inhalt);
      }
      inhalt = neuerInhalt;
      szene.add(inhalt);
      trefferKoerper = inhalt.children.filter((o) => o.userData.trefferArt !== undefined);
      baueGeraeteUeberlagerung();
      skaliereText();
      // Die Anordnung kann sich geändert haben (die Oberfläche ruft dann zeige()): Verdeckung neu abfragen.
      // Ein Lagenwechsel ändert die Höhe: Die Kamera passt sich an, ohne Fahrt (DESIGN.md §20).
      if (groesseNeu) einpassen(alt !== null);
      else if (alt !== null && wandLagen(alt) !== wandLagen(neueKonfig)) einpassen(false);
      else setzeVersatz();
      animiereAenderung(alt, neueKonfig, altesDach);
      baueUeberlagerung();
      // Unter der ruhenden Maus kann jetzt eine andere Aktion anstehen (oder keine Kante mehr).
      planeSchweben();
    },

    beiKantenKlick(rueckruf) { rueckrufe.kante.push(rueckruf); },
    beiMehrdeutig(rueckruf) { rueckrufe.mehrdeutig.push(rueckruf); },
    beiVerloren(rueckruf) { rueckrufe.verloren.push(rueckruf); },
    beiKameraBewegung(rueckruf) { rueckrufe.kamera.push(rueckruf); },
    beiVorschau(rueckruf) { rueckrufe.vorschau.push(rueckruf); },

    zeigeFokus(kantenId) {
      pruefeAktiv();
      if (kantenId !== null && !gibtKante(kantenId)) {
        throw new Error(`Unbekannte Kante „${String(kantenId)}“ für den Fokus.`);
      }
      fokusKante = kantenId;
      baueUeberlagerung();
    },

    kameraZuruecksetzen() {
      pruefeAktiv();
      if (letzteEinpassung !== null) springeZu(startZiel(), true);
    },

    draufsicht() {
      pruefeAktiv();
      if (letzteEinpassung !== null) springeZu(eingepasst(draufsichtPosition(letzteEinpassung)), true);
    },

    bildAufnehmen(vorgabe) {
      pruefeAktiv();
      pruefeVorgabe(vorgabe);
      if (kontextVerloren) throw new Error('Bildaufnahme nicht möglich: Der WebGL-Kontext ist verloren.');
      if (konfig === null) throw new Error('Bildaufnahme nicht möglich: Es wird noch keine Konfiguration gezeigt.');
      beendeAnimationen();
      const { breite_px: bildBreite_px, hoehe_px: bildHoehe_px } = vorgabe;
      const vorher = {
        position: kamera.position.clone(),
        seitenverhaeltnis: kamera.aspect,
        groesse: renderer.getSize(new Vector2()),
        pixeldichte: renderer.getPixelRatio(),
        hintergrund: szene.background,
      };
      const ausgeblendet = [
        ...inhalt.children.filter((o) => OHNE_IM_BILD.has(o.name)),
        // Auswahl-Konturen von Innenausbau und Rauchrohr hängen tiefer im Inhalt.
        ...inhalt.getObjectsByProperty('name', 'auswahlKontur'),
        ...ueberlagerung,
        ...geraeteUeberlagerung,
        ...(geist === null ? [] : [geist]),
      ].filter((o) => o.visible);
      try {
        for (const o of ausgeblendet) o.visible = false;
        szene.background = new Color(vorgabe.hintergrund);
        renderer.setPixelRatio(1);
        renderer.setSize(bildBreite_px, bildHoehe_px, false);
        kamera.aspect = bildBreite_px / bildHoehe_px;
        kamera.updateProjectionMatrix();
        richteAufnahmeEin(vorgabe);
        skaliereBeschriftung(inhalt, bildHoehe_px, SICHTFELD_GRAD, tokens.schrift.groesse.mass3dExport.px);
        // Ohne preserveDrawingBuffer gilt der Bildpuffer nur bis zum Ende dieses Aufrufs: Rendern
        // und Auslesen deshalb direkt hintereinander, ohne await dazwischen.
        renderer.render(szene, kamera);
        const dataUrl = leinwand.toDataURL('image/png');
        return { dataUrl, breite_px: bildBreite_px, hoehe_px: bildHoehe_px };
      } finally {
        for (const o of ausgeblendet) o.visible = true;
        szene.background = vorher.hintergrund;
        // Reihenfolge wichtig: setPixelRatio rechnet intern mit der zuletzt gesetzten Größe. Erst die
        // alte Größe (noch mit Pixeldichte 1), dann die alte Dichte – sonst entstünde kurz eine
        // Zeichenfläche von 1600 × 1000 × Pixeldichte (auf dem Handy 4800 × 3000).
        renderer.setSize(vorher.groesse.x, vorher.groesse.y, false);
        renderer.setPixelRatio(vorher.pixeldichte);
        kamera.aspect = vorher.seitenverhaeltnis;
        setzeVersatz();
        kamera.updateProjectionMatrix();
        kamera.position.copy(vorher.position);
        kamera.updateMatrixWorld();
        if (breite_px > 0 && hoehe_px > 0) {
          skaliereText();
          renderer.render(szene, kamera);
        }
      }
    },

    entsorge() {
      if (entsorgt) return;
      entsorgt = true;
      if (geplant !== 0) cancelAnimationFrame(geplant);
      geplant = 0;
      if (schwebenGeplant !== 0) cancelAnimationFrame(schwebenGeplant);
      schwebenGeplant = 0;
      letzterZeiger = null;
      brichAnimationenAb('kamera');
      beendeAnimationen();
      groessenBeobachter.disconnect();
      for (const [art, behandlung] of leinwandEreignisse) leinwand.removeEventListener(art, behandlung);
      leinwand.removeEventListener('pointerdown', beginneZiehen);
      for (const [art, behandlung] of steuerungsEreignisse) steuerung.removeEventListener(art, behandlung);
      steuerung.dispose();
      ziehen = null;
      entferneGeist();
      entferneUeberlagerung();
      entferneGeraeteUeberlagerung();
      if (inhalt !== null) {
        szene.remove(inhalt);
        entsorgeSzenenInhalt(inhalt);
        inhalt = null;
      }
      trefferKoerper = [];
      for (const liste of Object.values(rueckrufe)) liste.length = 0;
      renderer.dispose();
      leinwand.remove();
    },
  };
}
