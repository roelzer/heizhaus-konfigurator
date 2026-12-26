/**
 * 3D-Ansicht (three.js): zeigt einen berechneten Aufbau, Auswahl per Klick, Kameraansichten, Bild-Export
 * und (Phase 2) Kundenpläne als Hintergrund. Keine Fachlogik hier – alles kommt fertig aus src/kern.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { detailForm, type MatArt } from './details';
import { bauteilAusTreffer, fasseZusammen } from './zusammenfassen';
import { eingepasst, passendesModell, type TeilModell } from './teilmodelle';
import type { Aufbau, Koerper, Rolle } from '../kern/aufbau';
import { skalenTextur } from './skalen';
import { AUSWAHL_FARBE, AUSWAHL_LEUCHTEN, BODEN_FARBE, HINTERGRUND, LACK, OHNE_KANTE, ROLLEN_FARBE, ROLLEN_FARBE_STAHL, ROLLEN_STAHL_OBERFLAECHE, SAMMLER_STAHL, WERKSTOFF, type Farbschema } from './farben';

export type Blick = 'iso' | 'vorne' | 'oben' | 'seite';
const MM = 0.001; // Szene in Metern

export class VerteilerAnsicht {
  readonly renderer: THREE.WebGLRenderer;
  readonly szene = new THREE.Scene();
  readonly kamera: THREE.PerspectiveCamera;
  readonly steuerung: OrbitControls;
  private verteilerGruppe = new THREE.Group();
  private beschriftungGruppe = new THREE.Group();
  /** Hintergrund-Gruppe für Kundenpläne (Phase 2); Kinder werden von außen gesetzt */
  readonly planGruppe = new THREE.Group();
  /** Hilfslinien und Marken (Messen, Kalibrieren, Durchbrüche) */
  readonly hilfsGruppe = new THREE.Group();
  /** aus dem Plan erkanntes Heizhaus (eigene Gruppe: nicht mit dem Planmaßstab skaliert) */
  readonly heizhausGruppe = new THREE.Group();
  private bodenKlick: ((p: THREE.Vector3) => void) | null = null;
  /** Verteiler-Lage im Plan (Phase 2): Position in m, Drehung um y in Grad */
  private platzierung = { x: 0, z: 0, drehung_grad: 0 };
  private auswahl: string | null = null;
  private aufbau: Aufbau | null = null;
  private beiAuswahl: (bauteil: string | null) => void = () => {};
  private beobachter: ResizeObserver;
  private laeuft = true;
  private erstesMal = true;
  private materialCache = new Map<string, THREE.Material>();
  private farbschema: Farbschema = 'stahl';
  private umgebung: THREE.Texture;
  private teilmodelle: TeilModell[] = [];
  private hervorCache = new Map<THREE.Material, THREE.Material>();
  private sonne = new THREE.DirectionalLight(0xffffff, 2.2);
  /** Gegenlicht ohne Schatten: helle Kante an den Silhouetten, löst die Figur vom Hintergrund (DESIGN-3D V2) */
  private gegenlicht = new THREE.DirectionalLight(0xdfe8ff, 0.7);
  private schattenBoden = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.28, depthWrite: false }));

  constructor(private behaelter: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(HINTERGRUND);
    behaelter.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.setAttribute('aria-label', '3D-Ansicht des Verteilers');

    this.kamera = new THREE.PerspectiveCamera(40, 1, 0.01, 500);
    this.kamera.position.set(4, 3, 5);
    this.steuerung = new OrbitControls(this.kamera, this.renderer.domElement);
    this.steuerung.enableDamping = true;
    this.steuerung.screenSpacePanning = true;

    // Licht wie in einer hellen Halle: Umgebungsreflexe (Metall glänzt), weiche Schatten; neutrale Tonwerte,
    // damit Herstellerfarben (grün, gelb, rot) farbtreu bleiben (DESIGN-3D V2)
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.umgebung = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.szene.environment = this.umgebung;
    this.szene.environmentIntensity = 0.8;
    this.szene.add(new THREE.HemisphereLight(0xffffff, 0x6b7580, 0.5));
    this.sonne.position.set(-3, 8, 6);
    this.sonne.castShadow = true;
    this.sonne.shadow.mapSize.set(2048, 2048);
    this.sonne.shadow.bias = -0.0004;
    this.sonne.shadow.normalBias = 0.02;
    this.sonne.shadow.radius = 3;
    this.szene.add(this.sonne, this.sonne.target, this.gegenlicht, this.gegenlicht.target);
    this.schattenBoden.rotation.x = -Math.PI / 2;
    this.schattenBoden.position.y = 0.0005;
    this.schattenBoden.receiveShadow = true;
    this.schattenBoden.renderOrder = -1;
    this.szene.add(this.schattenBoden);
    const boden = new THREE.GridHelper(40, 80, BODEN_FARBE, BODEN_FARBE);
    (boden.material as THREE.Material).opacity = 0.6;
    (boden.material as THREE.Material).transparent = true;
    this.szene.add(boden, this.planGruppe, this.heizhausGruppe, this.verteilerGruppe, this.beschriftungGruppe, this.hilfsGruppe);

    this.beobachter = new ResizeObserver(() => this.groesse());
    this.beobachter.observe(behaelter);
    this.groesse();
    this.renderer.domElement.addEventListener('pointerdown', this.unten);
    this.renderer.domElement.addEventListener('pointerup', this.oben);
    const schleife = () => {
      if (!this.laeuft) return;
      this.steuerung.update();
      this.renderer.render(this.szene, this.kamera);
      requestAnimationFrame(schleife);
    };
    schleife();
  }

  setzeAuswahlRueckruf(f: (bauteil: string | null) => void) { this.beiAuswahl = f; }

  /** Klickmodus „Punkt im Plan wählen“ (Kalibrieren, Messen, Platzieren); null = normale Auswahl */
  setzeBodenKlick(f: ((p: THREE.Vector3) => void) | null) {
    this.bodenKlick = f;
    this.renderer.domElement.style.cursor = f ? 'crosshair' : '';
  }

  /** Lage des Verteilers in der Szene (für die Kollisionsprüfung) */
  verteilerMatrix(): THREE.Matrix4 {
    this.verteilerGruppe.updateMatrixWorld(true);
    return this.verteilerGruppe.matrixWorld.clone();
  }

  zeige(aufbau: Aufbau, auswahl: string | null) {
    this.aufbau = aufbau;
    this.auswahl = auswahl;
    leere(this.verteilerGruppe);
    leere(this.beschriftungGruppe);
    // Schema „Stahl“ zeigt wie der Werkstattplan den blanken Stahl: Dämmung ausgeblendet (sie steht im Modell und in der Stückliste)
    for (const k of aufbau.koerper) if (!(this.farbschema === 'stahl' && k.rolle === 'daemmung')) this.verteilerGruppe.add(this.netz(k));
    // Wenige große Netze statt hunderter kleiner, dazu Plan-Kantenlinien (DESIGN-3D V0, V1)
    fasseZusammen(this.verteilerGruppe, auswahl, AUSWAHL_FARBE);
    this.schattenAnpassen(aufbau);
    for (const b of aufbau.beschriftungen) {
      const s = textSprite(b.text, b.bauteil === auswahl);
      s.position.set(b.pos[0] * MM, b.pos[1] * MM, b.pos[2] * MM);
      this.beschriftungGruppe.add(s);
    }
    this.wendePlatzierungAn();
    if (this.erstesMal) {
      this.erstesMal = false;
      this.blick('iso');
    }
  }

  /** Farbschema: „stahl“ wie die Werkstattpläne, „medium“ Vorlauf rot / Rücklauf blau */
  setzeFarbschema(f: Farbschema) {
    if (f === this.farbschema) return;
    this.farbschema = f;
    if (this.aufbau) this.zeige(this.aufbau, this.auswahl);
  }

  /** Herstellermodelle aus der Bauteilbibliothek; ersetzen die eigene Darstellung passender Teile */
  setzeTeilmodelle(m: TeilModell[]) {
    this.teilmodelle = m;
    this.hervorCache.forEach((x) => x.dispose());
    this.hervorCache.clear();
    if (this.aufbau) this.zeige(this.aufbau, this.auswahl);
  }

  /** Lage des Verteilers im Kundenplan (Meter, Grad). */
  setzePlatzierung(p: { x: number; z: number; drehung_grad: number }) {
    this.platzierung = p;
    this.wendePlatzierungAn();
  }

  private wendePlatzierungAn() {
    for (const g of [this.verteilerGruppe, this.beschriftungGruppe]) {
      g.position.set(this.platzierung.x, 0, this.platzierung.z);
      g.rotation.y = (this.platzierung.drehung_grad * Math.PI) / 180;
    }
  }

  /** Lackierter Stahl für Rohre und Gehäuse in der Rollenfarbe; Dämmung als Alu-Mantel durchscheinend */
  private material(farbe: number, rolle: string, gewaehlt: boolean, sammler = false): THREE.Material {
    const key = `${farbe}-${rolle}-${gewaehlt}-${sammler}`;
    let m = this.materialCache.get(key);
    if (!m) {
      const daemm = rolle === 'daemmung';
      const gestell = rolle === 'gestell';
      // Schema „Stahl“: Rohr, Sammler, Flansch, Armatur und Gestell in eigenen Grautönen und Oberflächen (DESIGN-3D V2)
      const stahl = this.farbschema === 'stahl' ? (sammler ? SAMMLER_STAHL : ROLLEN_STAHL_OBERFLAECHE[rolle as Rolle]) : undefined;
      // Auswahl: Teil bleibt in seiner Farbe, leuchtet leicht und bekommt gelbe Kanten (statt gelb übermalt)
      m = new THREE.MeshStandardMaterial({
        color: stahl?.farbe ?? farbe,
        metalness: stahl?.metall ?? (daemm ? 0.75 : gestell ? 0.7 : 0.25), roughness: stahl?.rauheit ?? (daemm ? 0.38 : 0.42),
        transparent: daemm, opacity: daemm ? 0.32 : 1, depthWrite: !daemm,
        emissive: gewaehlt && !daemm ? AUSWAHL_LEUCHTEN : 0x000000,
        polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
      });
      this.materialCache.set(key, m);
    }
    return m;
  }

  /** Werkstoffe der Detailteile (verzinkt, Guss, Messing …); ausgewählt leuchten sie mit */
  private werkstoff(art: Exclude<MatArt, 'grund'>, gewaehlt: boolean): THREE.Material {
    const key = `w-${art}-${gewaehlt}`;
    let m = this.materialCache.get(key);
    if (!m) {
      const w = WERKSTOFF[art];
      const werte = {
        color: w.farbe, metalness: w.metall, roughness: w.rauheit,
        emissive: gewaehlt ? AUSWAHL_LEUCHTEN : (w.leuchten ?? 0x000000),
        polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
      };
      // Lackglanz auf Pumpen, Behältern und Griffen (DESIGN-3D V2)
      m = LACK.has(art) ? new THREE.MeshPhysicalMaterial({ ...werte, clearcoat: 0.5, clearcoatRoughness: 0.25 }) : new THREE.MeshStandardMaterial(werte);
      if (art === 'skalaThermo' || art === 'skalaMano') (m as THREE.MeshStandardMaterial).map = skalenTextur(art === 'skalaThermo' ? 'thermo' : 'mano');
      if (OHNE_KANTE.has(art)) m.userData.ohneKante = true;
      this.materialCache.set(key, m);
    }
    return m;
  }

  private hervorgehoben(m: THREE.Material): THREE.Material {
    let h = this.hervorCache.get(m);
    if (!h) {
      h = m.clone();
      if ('emissive' in h) (h as THREE.MeshStandardMaterial).emissive = new THREE.Color(0x664400);
      else if ('color' in h) (h as THREE.MeshBasicMaterial).color = new THREE.Color(AUSWAHL_FARBE);
      this.hervorCache.set(m, h);
    }
    return h;
  }

  /** Schattenkamera auf den Verteiler zuschneiden, Schattenboden darunter legen */
  private schattenAnpassen(aufbau: Aufbau) {
    const min = new THREE.Vector3(...aufbau.min).multiplyScalar(MM);
    const max = new THREE.Vector3(...aufbau.max).multiplyScalar(MM);
    const mitte = min.clone().add(max).multiplyScalar(0.5);
    const r = Math.max(0.5, max.clone().sub(min).length() * 0.75);
    const c = this.sonne.shadow.camera;
    c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 0.1; c.far = 40;
    c.updateProjectionMatrix();
    this.verteilerGruppe.updateMatrixWorld(true);
    const welt = mitte.clone().applyMatrix4(this.verteilerGruppe.matrixWorld);
    this.sonne.target.position.copy(welt);
    this.sonne.position.copy(welt).add(new THREE.Vector3(-3, 8, 6));
    this.gegenlicht.target.position.copy(welt);
    this.gegenlicht.position.copy(welt).add(new THREE.Vector3(4, 5, -7));
    this.schattenBoden.scale.set(r * 4, r * 4, 1);
    this.schattenBoden.position.set(welt.x, 0.0005, welt.z);
  }

  private netz(k: Koerper): THREE.Object3D {
    const gewaehlt = this.auswahl !== null && k.bauteil === this.auswahl;
    const mat = this.material((this.farbschema === 'stahl' ? ROLLEN_FARBE_STAHL : ROLLEN_FARBE)[k.rolle], k.rolle, gewaehlt, k.bauteil.startsWith('sammler'));
    if (k.teil && this.teilmodelle.length) {
      const m = passendesModell(this.teilmodelle, k.teil);
      if (m && k.teil.neben) return new THREE.Group(); // steckt schon im Herstellermodell
      const g = m ? eingepasst(m.objekt, k) : null;
      if (g) {
        g.traverse((o) => {
          o.userData.bauteil = k.bauteil;
          o.userData.geteilt = true; // Geometrie gehört dem Bibliotheksmodell, nicht freigeben
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = true; mesh.receiveShadow = true;
          if (gewaehlt && !Array.isArray(mesh.material)) mesh.material = this.hervorgehoben(mesh.material);
        });
        return g;
      }
    }
    const detail = detailForm(k, (art) => (art === 'grund' ? mat : this.werkstoff(art, gewaehlt)));
    if (detail && k.form === 'sieb') this.siebSchraeg(detail, k);
    if (detail) {
      detail.traverse((o) => {
        o.userData.bauteil = k.bauteil;
        const netz = o as THREE.Mesh;
        if (!netz.isMesh) return;
        // Nur Teile über 30 mm werfen Schatten (Schrauben, Muttern, Zeiger nicht) – spart den Schattenpass (DESIGN-3D V0)
        netz.geometry.computeBoundingSphere();
        netz.castShadow = (netz.geometry.boundingSphere?.radius ?? 1) * 2 > 0.03;
        netz.receiveShadow = true;
      });
      return detail;
    }
    let geo: THREE.BufferGeometry;
    let mesh: THREE.Mesh;
    if (k.art === 'quader') {
      geo = new THREE.BoxGeometry(k.groesse[0] * MM, k.groesse[1] * MM, k.groesse[2] * MM);
      mesh = new THREE.Mesh(geo, mat);
    } else {
      geo = new THREE.CylinderGeometry((k.durchmesser_mm / 2) * MM, (k.durchmesser_mm / 2) * MM, k.laenge_mm * MM, 48);
      mesh = new THREE.Mesh(geo, mat);
      if (k.achse === 'x') mesh.rotation.z = Math.PI / 2;
      if (k.achse === 'z') mesh.rotation.x = Math.PI / 2;
    }
    mesh.position.set(k.mitte[0] * MM, k.mitte[1] * MM, k.mitte[2] * MM);
    mesh.userData.bauteil = k.bauteil;
    if (k.rolle === 'daemmung') mesh.renderOrder = 2;
    else { mesh.castShadow = true; mesh.receiveShadow = true; }
    return mesh;
  }

  /**
   * Schmutzfänger in Y-Form (DESIGN-3D V7): Den Siebstutzen um 45° zur Abströmseite neigen, Drehpunkt auf der
   * Rohrachse. Ohne passenden Schmutzfänger-Körper bleibt er senkrecht. Nur Darstellung, die Hülle bleibt.
   */
  private siebSchraeg(g: THREE.Group, k: Koerper) {
    if (k.art !== 'zylinder' || !this.aufbau) return;
    const koerper = this.aufbau.koerper.find((x) => x.bauteil === k.bauteil && x.form === 'schmutzfaenger');
    if (!koerper || koerper.art !== 'zylinder' || koerper.achse === k.achse) return;
    const einheit = (achse: 'x' | 'y' | 'z', r: number) => new THREE.Vector3(achse === 'x' ? r : 0, achse === 'y' ? r : 0, achse === 'z' ? r : 0);
    const stutzen = einheit(k.achse, k.richtung ?? 1);
    const fluss = einheit(koerper.achse, koerper.richtung ?? 1);
    const achse = new THREE.Vector3().crossVectors(stutzen, fluss).normalize();
    const drehung = new THREE.Quaternion().setFromAxisAngle(achse, Math.PI / 4);
    const drehpunkt = new THREE.Vector3(...k.mitte).multiplyScalar(MM);
    const i = k.achse === 'x' ? 0 : k.achse === 'y' ? 1 : 2;
    drehpunkt.setComponent(i, koerper.mitte[i] * MM);
    g.position.sub(drehpunkt).applyQuaternion(drehung).add(drehpunkt);
    g.quaternion.premultiply(drehung);
  }

  blick(b: Blick) {
    const box = new THREE.Box3().setFromObject(this.verteilerGruppe);
    if (box.isEmpty()) return;
    const mitte = box.getCenter(new THREE.Vector3());
    const groesse = box.getSize(new THREE.Vector3());
    const r = Math.max(groesse.x, groesse.y, groesse.z) * 1.25 + 0.5;
    const richtung = {
      iso: new THREE.Vector3(0.75, 0.6, 1.1), vorne: new THREE.Vector3(0, 0, 1),
      oben: new THREE.Vector3(0, 1, 0.0001), seite: new THREE.Vector3(1, 0, 0),
    }[b].normalize();
    const drehung = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (this.platzierung.drehung_grad * Math.PI) / 180);
    richtung.applyQuaternion(drehung);
    this.kamera.position.copy(mitte).addScaledVector(richtung, r / Math.tan((this.kamera.fov * Math.PI) / 360) * 0.6);
    this.steuerung.target.copy(mitte);
    this.steuerung.update();
  }

  /** Ganze Szene inkl. Plan einpassen. linksVerdeckt_px: Breite, die links von einem Bedienfeld überdeckt ist –
   *  das Bild wird dann in die freie Fläche rechts davon eingepasst. */
  alles(linksVerdeckt_px = 0) {
    const box = new THREE.Box3().setFromObject(this.verteilerGruppe).union(new THREE.Box3().setFromObject(this.planGruppe)).union(new THREE.Box3().setFromObject(this.heizhausGruppe));
    if (box.isEmpty()) return;
    const b = Math.max(1, this.behaelter.clientWidth);
    const h = Math.max(1, this.behaelter.clientHeight);
    this.linksVerdeckt_px = Math.min(Math.max(0, linksVerdeckt_px), b * 0.6);
    const mitte = box.getCenter(new THREE.Vector3());
    const r = box.getSize(new THREE.Vector3()).length();
    const freiSeitenverhaeltnis = (b - this.linksVerdeckt_px) / h;
    const abstand = (r / 2 / Math.tan((this.kamera.fov * Math.PI) / 360)) * 1.1 * Math.max(1, 1 / freiSeitenverhaeltnis) + 0.5;
    // Fernebene mitwachsen lassen, sonst verschwinden große Pläne (Lageplan, falsch skaliertes Modell) ganz
    this.kamera.far = Math.max(500, (abstand + r) * 2);
    this.kamera.position.copy(mitte).add(new THREE.Vector3(0.6, 0.9, 0.8).normalize().multiplyScalar(abstand));
    this.steuerung.target.copy(mitte);
    this.groesse();
  }

  private linksVerdeckt_px = 0;

  bildPng(breite = 1600, hoehe = 1000): string {
    // Für Plan und Datenblatt ohne Auswahl-Hervorhebung zeichnen
    const auswahl = this.auswahl;
    if (auswahl !== null && this.aufbau) this.zeige(this.aufbau, null);
    try { return this.bildOhneAuswahl(breite, hoehe); } finally { if (auswahl !== null && this.aufbau) this.zeige(this.aufbau, auswahl); }
  }

  private bildOhneAuswahl(breite: number, hoehe: number): string {
    const alt = this.renderer.getSize(new THREE.Vector2());
    this.renderer.setSize(breite, hoehe, false);
    this.kamera.aspect = breite / hoehe;
    this.kamera.clearViewOffset();
    this.kamera.updateProjectionMatrix();
    this.renderer.render(this.szene, this.kamera);
    const url = this.renderer.domElement.toDataURL('image/png');
    this.renderer.setSize(alt.x, alt.y, false);
    this.groesse();
    return url;
  }

  aufbauJetzt() { return this.aufbau; }

  private startPunkt: { x: number; y: number } | null = null;
  /** Beim Zoomen mit zwei Fingern ist kein Antippen gemeint, auch nicht beim Loslassen des letzten Fingers */
  private unten = (e: PointerEvent) => { this.startPunkt = e.isPrimary ? { x: e.clientX, y: e.clientY } : null; };
  private oben = (e: PointerEvent) => {
    // ein Finger wackelt beim Antippen mehr als eine Maus
    if (!this.startPunkt || Math.hypot(e.clientX - this.startPunkt.x, e.clientY - this.startPunkt.y) > (e.pointerType === 'mouse' ? 5 : 12)) return;
    const r = this.renderer.domElement.getBoundingClientRect();
    const zeiger = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const strahl = new THREE.Raycaster();
    strahl.params.Line.threshold = 0.005; // Kantenlinien zählen ohnehin nicht, nur kurz prüfen
    strahl.setFromCamera(zeiger, this.kamera);
    if (this.bodenKlick) {
      const planTreffer = strahl.intersectObjects(this.planGruppe.children, true).find((t) => t.object.visible && !(t.object instanceof THREE.LineSegments) && !(t.object instanceof THREE.Points));
      const p = planTreffer?.point ?? strahl.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
      if (p) this.bodenKlick(p.clone());
      return;
    }
    const treffer = strahl.intersectObjects(this.verteilerGruppe.children, true).find((t) => {
      if (!(t.object as THREE.Mesh).isMesh) return false; // Kantenlinien zählen nicht
      const m = (t.object as THREE.Mesh).material as THREE.Material;
      return !m.transparent;
    });
    const bauteil = treffer ? bauteilAusTreffer(treffer) : null;
    this.beiAuswahl(bauteil);
  };

  private groesse() {
    const b = Math.max(1, this.behaelter.clientWidth);
    const h = Math.max(1, this.behaelter.clientHeight);
    this.renderer.setSize(b, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.kamera.aspect = b / h;
    // Bild um die halbe verdeckte Breite nach rechts schieben (Bildmitte = Mitte der freien Fläche)
    if (this.linksVerdeckt_px > 0) this.kamera.setViewOffset(b, h, -this.linksVerdeckt_px / 2, 0, b, h);
    else this.kamera.clearViewOffset();
    this.kamera.updateProjectionMatrix();
  }

  entsorge() {
    this.laeuft = false;
    this.beobachter.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.unten);
    this.renderer.domElement.removeEventListener('pointerup', this.oben);
    leere(this.verteilerGruppe);
    leere(this.beschriftungGruppe);
    leere(this.planGruppe);
    leere(this.hilfsGruppe);
    leere(this.heizhausGruppe);
    this.materialCache.forEach((m) => m.dispose());
    this.umgebung.dispose();
    this.hervorCache.forEach((m) => m.dispose());
    for (const t of this.teilmodelle) t.objekt.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
    });
    this.schattenBoden.geometry.dispose();
    (this.schattenBoden.material as THREE.Material).dispose();
    this.sonne.dispose();
    this.gegenlicht.dispose();
    this.steuerung.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

export function leere(g: THREE.Object3D) {
  for (const c of [...g.children]) {
    g.remove(c);
    c.traverse((o) => {
      if (o.userData.geteilt) return;
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (o.userData.kanten && mat && !Array.isArray(mat)) mat.dispose();
      if (o instanceof THREE.Sprite && mat && !Array.isArray(mat)) {
        (mat as THREE.SpriteMaterial).map?.dispose();
        mat.dispose();
      }
    });
  }
}

function textSprite(text: string, hervor: boolean): THREE.Sprite {
  // Doppelt aufgelöst gezeichnet, damit die Schrift auch vergrößert scharf bleibt (DESIGN-3D §4)
  const f = 2 * Math.min(2, Math.max(1, typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1));
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;
  const font = `600 ${22 * f}px "IBM Plex Sans", "Segoe UI", sans-serif`;
  ctx.font = font;
  const hoehe = 36 * f;
  const b = Math.ceil(ctx.measureText(text).width) + 20 * f;
  c.width = b;
  c.height = hoehe;
  ctx.font = font;
  ctx.fillStyle = hervor ? '#F2B134' : 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.roundRect(f / 2, f / 2, b - f, hoehe - f, 8 * f);
  ctx.fill();
  ctx.strokeStyle = '#C9D0D6';
  ctx.lineWidth = f;
  ctx.stroke();
  ctx.fillStyle = '#14212B';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 10 * f, hoehe / 2 + f);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  const h = 0.11;
  s.scale.set((h * b) / hoehe, h, 1);
  s.renderOrder = 10;
  return s;
}
