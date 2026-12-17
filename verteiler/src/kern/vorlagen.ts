/** Startvorlagen. Grundlage: Simons Unterlagen (Beispiel-Heizhaus 400 kW, HiCAD-Beispielverteiler, 12/2026). */
import { ARMATUREN_STANDARD, type Abgang, type Verteiler } from './modell';
import { standardPumpe } from './aenderungen';

export function abgang(id: string, name: string, art: Abgang['art'], leistung_kW: number, extra: Partial<Abgang> = {}): Abgang {
  const a: Abgang = {
    id, name, art, leistung_kW, spreizung_K: 20, dn: null, seite: 'oben', stutzenhoehe_mm: 1100, abstand_mm: null,
    armaturen: { ...ARMATUREN_STANDARD }, pumpe: null, ...extra,
  };
  return a;
}

export function basis(name: string): Verteiler {
  return {
    version: 1, name, medium: 'heizung', vorlauf_C: 80,
    sammler: { profil: 'kasten', dn: null, material: 'stahl', achsabstand_mm: 400, achshoehe_mm: 700, ueberstand_mm: 300, befestigung: 'stuetzen' },
    abgaenge: [],
    zubehoer: { entluefter: true, entleerung: true, hydraulischeWeiche: false, druckhaltung: false, manometerSammler: true, thermometerSammler: true },
    daemmung: { aktiv: false, dicke_mm: 40 },
    raum: { hoehe_mm: 3500, wandlaenge_mm: 9000 },
  };
}

export interface Vorlage { id: string; titel: string; beschreibung: string; erzeuge: () => Verteiler }

export const VORLAGEN: Vorlage[] = [
  {
    id: 'heizhaus-400',
    titel: 'Heizhaus 400 kW mit Wärmepumpe (Beispiel)',
    beschreibung: 'Heizomat 400 kW, Wärmepumpe 50 kW, Reserve, Puffer, Netzabgang mit Doppelpumpe. Raumhöhe 3,50 m.',
    erzeuge: () => {
      const v = basis('Verteiler Heizhaus 400 kW');
      const kessel = abgang('a1', 'Heizomat 400 kW', 'erzeuger', 400);
      kessel.pumpe = { ...standardPumpe(kessel), ruecklaufanhebung: true };
      const wp = abgang('a2', 'Wärmepumpe 50 kW', 'erzeuger', 50, { spreizung_K: 7 });
      wp.pumpe = standardPumpe(wp);
      wp.pumpe.ruecklaufanhebung = false;
      const reserve = abgang('a3', 'Reserve', 'reserve', 0, { dn: 80 });
      const puffer = abgang('a4', 'Pufferspeicher', 'puffer', 400);
      const netz = abgang('a5', 'Netzabgang', 'verbraucher', 450, { spreizung_K: 25 });
      netz.armaturen = { ...netz.armaturen, waermemengenzaehler: true, manometer: true, schmutzfaenger: true };
      netz.pumpe = { ...standardPumpe(netz), doppelpumpe: true, ruecklaufanhebung: false };
      v.abgaenge = [kessel, wp, reserve, puffer, netz];
      v.raum = { hoehe_mm: 3500, wandlaenge_mm: 8000 };
      return v;
    },
  },
  {
    id: 'hicad-beispiel',
    titel: 'Beispielverteiler (HiCAD)',
    beschreibung: 'Kastenprofil-Sammler mit sechs Flanschabgängen, gemischter Heizkreis und Netzpumpen mit Schmutzfänger und Zähler.',
    erzeuge: () => {
      const v = basis('Beispielverteiler');
      const netz = abgang('a1', 'Netz', 'verbraucher', 600, { spreizung_K: 25 });
      netz.armaturen = { ...netz.armaturen, waermemengenzaehler: true, schmutzfaenger: true, manometer: true };
      netz.pumpe = { ...standardPumpe(netz), doppelpumpe: true, ruecklaufanhebung: false };
      const hk = abgang('a2', 'Heizkreis Gebäude', 'verbraucher', 60);
      hk.pumpe = { ...standardPumpe(hk), mischer: '3-wege', ruecklaufanhebung: false };
      const kessel = abgang('a3', 'Kessel', 'erzeuger', 500);
      const puffer = abgang('a4', 'Puffer', 'puffer', 500);
      const r1 = abgang('a5', 'Reserve 1', 'reserve', 0, { dn: 80 });
      const r2 = abgang('a6', 'Reserve 2', 'reserve', 0, { dn: 80 });
      v.abgaenge = [netz, hk, kessel, puffer, r1, r2];
      return v;
    },
  },
  {
    id: 'leer',
    titel: 'Leerer Verteiler',
    beschreibung: 'Nur Sammler, Abgänge selbst hinzufügen.',
    erzeuge: () => basis('Neuer Verteiler'),
  },
];
