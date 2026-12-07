// Architekturtests (Architekt). Regeln: docs/ARCHITEKTUR.md, Abschnitt 3.
// Lesen nur Dateien als Text; führen keinen Projektcode aus.
import { describe, it, expect } from 'vitest';
import { join } from 'node:path';
import {
  WURZEL, SRC, lies, gibtEs, dateien, relPfad, ohneKommentare, ohneBlockKommentare,
  zeileVon, importe, modulVon, zielVon,
} from './hilfen.js';

const MASSE = join(SRC, 'masse.js');
const JS = () => dateien(SRC, ['.js', '.mjs']);

// R1: Positivliste der erlaubten Importe je Modul.
const ERLAUBT = {
  masse: { module: [], design: false, pakete: [] },
  // AE-17: den Gerätekatalog liest nur der Kern; der Katalog selbst importiert nur seine Datendatei.
  katalog: { module: ['katalog'], design: false, pakete: [] },
  logik: { module: ['masse', 'logik', 'katalog'], design: false, pakete: [] },
  // AE-14: masse.js liest nur der Kern (logik/).
  ansicht3d: { module: ['logik', 'ansicht3d'], design: true, pakete: ['three'] },
  export: { module: ['logik', 'export'], design: true, pakete: ['jspdf'] },
  oberflaeche: { module: ['logik', 'export', 'oberflaeche'], design: true, pakete: [] },
  main: { module: ['oberflaeche', 'ansicht3d'], design: false, pakete: [] },
};

// AE-8: Positivliste der Abhängigkeiten in package.json (Systemschriften, keine Schriftpakete).
const ABHAENGIGKEITEN = ['three', 'jspdf'];
const ENTWICKLUNG = ['vite', 'vitest', 'jsdom'];

const SOLLMASSE = {
  wandLaenge_m: 6.058,
  wandHoehe_m: 2.591,
  wandDicke_m: 0.15,
  plattenDicke_m: 0.25,
  dachDicke_m: 0.25,
  rasterMin: 1,
  rasterMax: 4,
  startRasterX: 2,
  startRasterZ: 1,
};

function treffer(text, muster, datei, grund) {
  const aus = [];
  for (const m of text.matchAll(muster)) {
    aus.push(`${relPfad(datei)}:${zeileVon(text, m.index)} – ${grund}: ${m[0].trim()}`);
  }
  return aus;
}

describe('Architektur: Orte und zentrale Maß-Datei', () => {
  it('src/ enthält nur masse.js, main.js und die Module katalog, logik, ansicht3d, export, oberflaeche', () => {
    const fremd = dateien(SRC)
      .filter((d) => modulVon(d).startsWith('unbekannt:'))
      .map((d) => `${relPfad(d)} – Ort nicht vereinbart (docs/ARCHITEKTUR.md Abschnitt 2)`);
    expect(fremd).toEqual([]);
  });

  it('src/masse.js existiert und enthält die vereinbarten Maße (ISO 20′, Dicken, Raster)', () => {
    expect(gibtEs(MASSE), 'src/masse.js fehlt').toBe(true);
    const code = ohneKommentare(lies(MASSE));
    const gefunden = {};
    for (const m of code.matchAll(/export\s+const\s+([A-Za-z_$][\w$]*)\s*=\s*(-?[\d.]+)\s*;?/g)) {
      gefunden[m[1]] = Number(m[2]);
    }
    expect(gefunden).toMatchObject(SOLLMASSE);
  });
});

describe('Architektur: Abhängigkeitsrichtung', () => {
  it('R1/R2: jede Datei importiert nur, was ihr Modul darf (three nur ansicht3d, jspdf nur export, Oberfläche nicht ansicht3d)', () => {
    const verstoesse = [];
    for (const datei of JS()) {
      const modul = modulVon(datei);
      const regel = ERLAUBT[modul];
      if (!regel) continue; // unbekannte Orte meldet der Orts-Test
      for (const { ziel, zeile } of importe(lies(datei))) {
        const z = zielVon(datei, ziel);
        const ort = `${relPfad(datei)}:${zeile}`;
        if (z.art === 'datei' && !regel.module.includes(z.modul)) {
          verstoesse.push(`${ort} – ${modul} darf ${z.modul} nicht importieren ('${ziel}')`);
        } else if (z.art === 'design' && !regel.design) {
          verstoesse.push(`${ort} – ${modul} darf design/ nicht importieren ('${ziel}')`);
        } else if (z.art === 'paket' && !regel.pakete.includes(z.name)) {
          verstoesse.push(`${ort} – ${modul} darf Paket '${z.name}' nicht importieren`);
        } else if (z.art === 'fremd') {
          verstoesse.push(`${ort} – Import außerhalb von src/ und design/ ('${ziel}')`);
        }
      }
    }
    expect(verstoesse).toEqual([]);
  });

  it('R3: logik/ und masse.js benutzen keine Browser-Objekte (document, window, navigator, fetch …)', () => {
    const verboten = /(?<![\w$.])(document|window|navigator|globalThis|fetch|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|HTMLElement|requestAnimationFrame)\b/g;
    const verstoesse = [];
    for (const datei of JS().filter((d) => ['logik', 'masse'].includes(modulVon(d)))) {
      const code = ohneKommentare(lies(datei), { stringsLeeren: true });
      verstoesse.push(...treffer(code, verboten, datei, 'Browser-Objekt im Kern'));
    }
    expect(verstoesse).toEqual([]);
  });

  it('R9: außerhalb von src/logik/ kein Zugriff auf konfig.waende (nur istWand & Co.)', () => {
    const verstoesse = [];
    for (const datei of JS().filter((d) => !['logik', 'masse', 'katalog'].includes(modulVon(d)))) {
      const code = ohneKommentare(lies(datei), { stringsLeeren: true });
      verstoesse.push(...treffer(code, /(?<![\w$])waende(?![\w$])/g, datei, 'Wände nur über Logik-Funktionen (AE-15)'));
      verstoesse.push(...treffer(code, /\.\s*(?:geraete|lagen)(?![\w$])/g, datei, 'Geräte/Wandlagen nur über Logik-Funktionen (AE-18)'));
      verstoesse.push(...treffer(code, /\.\s*(?:innenwaende|oeffnungen|rauchrohr)(?![\w$])/g, datei,
        'Innenwände/Öffnungen/Rauchrohr nur über innenwaendeListe, oeffnungenListe, rauchrohre (AE-43)'));
    }
    expect(verstoesse).toEqual([]);
  });

  it('R12: Katalog-Datei – in jedem Abschnitt außer quellen jede Zahl mit Quelle, „geschätzt“ und bei Schätzung mit Herleitung (AE-47)', () => {
    const pfad = join(SRC, 'katalog', 'geraete.json');
    if (!gibtEs(pfad)) return; // entsteht in P7; bis dahin nichts zu prüfen
    const daten = JSON.parse(lies(pfad));
    const quellen = Object.keys(daten.quellen ?? {});
    expect(quellen.length, 'quellen fehlt').toBeGreaterThan(0);
    expect(typeof daten.geraete, 'geraete fehlt').toBe('object');
    const verstoesse = [];
    const pruefe = (wert, weg) => {
      if (typeof wert === 'number') {
        verstoesse.push(`${weg} – nackte Zahl, gehört als { wert, quelle, geschaetzt } geschrieben`);
      } else if (Array.isArray(wert)) {
        wert.forEach((w, i) => pruefe(w, `${weg}[${i}]`));
      } else if (wert && typeof wert === 'object') {
        if ('wert' in wert) {
          if (typeof wert.wert !== 'number' || !Number.isFinite(wert.wert)) verstoesse.push(`${weg}.wert – keine endliche Zahl`);
          if (!quellen.includes(wert.quelle)) verstoesse.push(`${weg}.quelle – „${wert.quelle}“ steht nicht in quellen`);
          if (typeof wert.geschaetzt !== 'boolean') verstoesse.push(`${weg}.geschaetzt – muss true oder false sein`);
          if (wert.geschaetzt === true && !(typeof wert.herleitung === 'string' && wert.herleitung.trim() !== '')) {
            verstoesse.push(`${weg}.herleitung – fehlt bei geschätztem Wert`);
          }
          return;
        }
        for (const [k, v] of Object.entries(wert)) pruefe(v, `${weg}.${k}`);
      }
    };
    // AE-47: jeder Abschnitt außer `quellen` (geraete, oeffnungen, …) folgt derselben Regel.
    for (const [abschnitt, inhalt] of Object.entries(daten)) {
      if (abschnitt === 'quellen') continue;
      if (inhalt === null || typeof inhalt !== 'object') {
        verstoesse.push(`${abschnitt} – Abschnitt muss ein Objekt sein (AE-47)`);
        continue;
      }
      pruefe(inhalt, abschnitt);
    }
    expect(verstoesse).toEqual([]);
  });

  it('R10: src/ansicht3d/ liest keine Export-Tokens (Schriftfeld-Rechteck nur in export/layout.js, W2)', () => {
    const verstoesse = [];
    for (const datei of JS().filter((d) => modulVon(d) === 'ansicht3d')) {
      const code = ohneKommentare(lies(datei));
      verstoesse.push(...treffer(code, /\btokens\s*(?:\.\s*export\b|\[\s*['"`]export['"`]\s*\])/g, datei, 'Export-Werte als Parameter von bildAufnehmen(vorgabe) bekommen'));
    }
    expect(verstoesse).toEqual([]);
  });

  it('R11: src/ansicht3d/ entscheidet keine Bildschirm-Anordnung (keine Breiten-/Höhen-Medienabfragen, W-N1)', () => {
    const muster = /matchMedia\s*\(\s*[`'"][^`'"]*\b(?:min|max)-(?:width|height)\b|\b(?:umbruchHandy_px|niedrigFensterHoehe_px)\b/g;
    const verstoesse = [];
    for (const datei of JS().filter((d) => modulVon(d) === 'ansicht3d')) {
      const code = ohneKommentare(lies(datei));
      verstoesse.push(...treffer(code, muster, datei, 'Anordnung kommt von der Oberfläche über erzeugeAnsicht(container, { verdeckung })'));
    }
    expect(verstoesse).toEqual([]);
  });

  it('R7: keine Kreis-Abhängigkeiten zwischen Dateien', () => {
    const kanten = new Map();
    for (const datei of JS()) {
      const ziele = importe(lies(datei))
        .map(({ ziel }) => zielVon(datei, ziel))
        .filter((z) => z.art === 'datei')
        .map((z) => z.pfad);
      kanten.set(datei, ziele);
    }
    const kreise = [];
    const zustand = new Map(); // 1 = in Arbeit, 2 = fertig
    const besuche = (knoten, weg) => {
      if (zustand.get(knoten) === 2) return;
      if (zustand.get(knoten) === 1) {
        const start = weg.indexOf(knoten);
        kreise.push([...weg.slice(start), knoten].map(relPfad).join(' → '));
        return;
      }
      zustand.set(knoten, 1);
      for (const ziel of kanten.get(knoten) ?? []) besuche(ziel, [...weg, knoten]);
      zustand.set(knoten, 2);
    };
    for (const datei of kanten.keys()) besuche(datei, []);
    expect(kreise).toEqual([]);
  });
});

// R13 (AE-49): Wachstumsbremse. Neue Logik kommt in neue Dateien statt in bestehende Funktionen.
// Die Ausnahmeliste darf nur schrumpfen (nie einen Wert erhöhen, nie eine Datei hinzufügen).
const ZEILEN_GRENZE = 550;
const ZEILEN_AUSNAHMEN = {
  'src/ansicht3d/ansicht.js': 1200,
  'src/oberflaeche/app.js': 920,
  'src/logik/aufstellung.js': 660,
};

function zeilenZahl(text) {
  const zeilen = text.split(/\r?\n/);
  if (zeilen[zeilen.length - 1] === '') zeilen.pop();
  return zeilen.length;
}

describe('Architektur: Wachstumsbremse', () => {
  it(`R13: jede JS-Datei unter src/ hat höchstens ${ZEILEN_GRENZE} Zeilen (Ausnahmen einzeln, AE-49)`, () => {
    const verstoesse = [];
    for (const datei of JS()) {
      const rel = relPfad(datei);
      const grenze = ZEILEN_AUSNAHMEN[rel] ?? ZEILEN_GRENZE;
      const anzahl = zeilenZahl(lies(datei));
      if (anzahl > grenze) {
        verstoesse.push(`${rel}: ${anzahl} Zeilen, erlaubt ${grenze} (AE-49). Erlaubter Weg: den neuen Teil in eine `
          + 'neue Datei im selben Modul auslagern und von hier importieren; die Grenze nicht anheben.');
      }
    }
    expect(verstoesse).toEqual([]);
  });

  it('R13: jede Ausnahme nennt eine vorhandene Datei (veraltete Einträge löschen, AE-49)', () => {
    const fehlend = Object.keys(ZEILEN_AUSNAHMEN).filter((rel) => !gibtEs(join(WURZEL, rel)));
    expect(fehlend).toEqual([]);
  });
});

describe('Architektur: keine Netzaufrufe, Maße und Farben zentral', () => {
  it('R4: keine Netzaufrufe und keine fremden Adressen in src/ und index.html', () => {
    const verstoesse = [];
    const netzJs = /(?<![\w$.])(fetch|XMLHttpRequest|WebSocket|EventSource)\b|\bsendBeacon\b|(?:https?:)?\/\/(?!www\.w3\.org\/)[a-z0-9-]+\.[a-z]/gi;
    for (const datei of JS()) {
      verstoesse.push(...treffer(ohneKommentare(lies(datei)), netzJs, datei, 'Netzaufruf/Adresse'));
    }
    const adresse = /https?:\/\/(?!www\.w3\.org\/)|(?:src|href)\s*=\s*["']\/\/|url\(\s*["']?\/\//gi;
    for (const datei of dateien(SRC, ['.css', '.html'])) {
      verstoesse.push(...treffer(ohneBlockKommentare(lies(datei)), adresse, datei, 'fremde Adresse'));
    }
    const index = join(WURZEL, 'index.html');
    if (gibtEs(index)) {
      const html = lies(index).replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
      verstoesse.push(...treffer(html, adresse, index, 'fremde Adresse'));
    }
    expect(verstoesse).toEqual([]);
  });

  it('R5: Maße nur in src/masse.js (keine Zahl an Namen auf _m/_m2/_m3, keine Container-Maße als Zahl)', () => {
    const benannt = /\b([A-Za-z_$][\w$]*_m[23]?)\s*(?:=(?![=>])|:)\s*(-?\s*(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?)(?![\w.])/g;
    const zahl = /(?<![\w.$])(\d*\.\d+|\d+)(?![\w.])/g;
    const containerMasse = new Set([6.058, 2.591, 2.438, 3.091, 0.15, 6058, 2591, 2438]);
    const verstoesse = [];
    for (const datei of JS().filter((d) => d !== MASSE)) {
      const code = ohneKommentare(lies(datei), { stringsLeeren: true });
      for (const m of code.matchAll(benannt)) {
        if (Number(m[2].replace(/\s/g, '')) !== 0) {
          verstoesse.push(`${relPfad(datei)}:${zeileVon(code, m.index)} – Maß gehört nach src/masse.js oder design/tokens.json: ${m[0].trim()}`);
        }
      }
      for (const m of code.matchAll(zahl)) {
        if (containerMasse.has(Number(m[1]))) {
          verstoesse.push(`${relPfad(datei)}:${zeileVon(code, m.index)} – Container-Maß als Zahl, aus src/masse.js nehmen: ${m[1]}`);
        }
      }
    }
    expect(verstoesse).toEqual([]);
  });

  it('R6: keine Farbwerte im Code (#rrggbb, 0xrrggbb, rgb(, hsl() – Farben nur aus design/tokens.json', () => {
    const hex = /(?<=['"`\s:(,])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g;
    const funktion = /\b(?:rgba?|hsla?)\s*\(/g;
    const hexZahl = /\b0x[0-9a-fA-F]{6}\b/g;
    const verstoesse = [];
    for (const datei of JS()) {
      const code = ohneKommentare(lies(datei));
      verstoesse.push(...treffer(code, hex, datei, 'Farbwert'));
      verstoesse.push(...treffer(code, funktion, datei, 'Farbwert'));
      verstoesse.push(...treffer(code, hexZahl, datei, 'Farbwert'));
    }
    for (const datei of dateien(SRC, ['.css'])) {
      const css = ohneBlockKommentare(lies(datei));
      verstoesse.push(...treffer(css, hex, datei, 'Farbwert'));
      verstoesse.push(...treffer(css, funktion, datei, 'Farbwert'));
    }
    expect(verstoesse).toEqual([]);
  });
});

describe('Architektur: Gerüst (Befehle aus .claude/dev-team.json)', () => {
  it('R8: package.json liefert test/build/dev und nur Abhängigkeiten aus der Positivliste', () => {
    const pfad = join(WURZEL, 'package.json');
    expect(gibtEs(pfad), 'package.json fehlt').toBe(true);
    const pkg = JSON.parse(lies(pfad));
    expect(pkg.type).toBe('module');
    expect(pkg.scripts?.test).toBe('vitest run');
    expect(pkg.scripts?.build).toMatch(/^vite build\b/);
    expect(pkg.scripts?.dev).toMatch(/^vite\b/);
    const fremd = [
      ...Object.keys(pkg.dependencies ?? {}).filter((n) => !ABHAENGIGKEITEN.includes(n)),
      ...Object.keys(pkg.devDependencies ?? {}).filter((n) => !ENTWICKLUNG.includes(n)),
    ];
    expect(fremd, 'nicht vereinbarte Abhängigkeit (AE-8)').toEqual([]);
    for (const n of ['three', 'jspdf']) expect(Object.keys(pkg.dependencies ?? {})).toContain(n);
    for (const n of ['vite', 'vitest']) expect(Object.keys(pkg.devDependencies ?? {})).toContain(n);
    const unscharf = Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })
      .filter(([, v]) => !/^\d+\.\d+\.\d+$/.test(v))
      .map(([n, v]) => `${n}@${v}`);
    expect(unscharf, 'Versionen exakt festlegen, ohne ^ oder ~ (AE-8)').toEqual([]);
  });

  it('R8: Node-Version festgeschrieben (engines.node und .nvmrc = 24)', () => {
    const pkg = JSON.parse(lies(join(WURZEL, 'package.json')));
    expect(pkg.engines?.node, 'engines.node fehlt').toMatch(/(^|[^\d])24(\.|$|\s)/);
    const nvmrc = join(WURZEL, '.nvmrc');
    expect(gibtEs(nvmrc), '.nvmrc fehlt').toBe(true);
    expect(lies(nvmrc).trim()).toMatch(/^v?24(\.\d+){0,2}$/);
  });

  it('R8: es gibt keine Projekt-.npmrc (niemand lenkt die Paketquelle um; Skripte aus über Setup --ignore-scripts)', () => {
    expect(gibtEs(join(WURZEL, '.npmrc')), '.npmrc darf es nicht geben (AE-8)').toBe(false);
  });

  it('R8: vitest.config.js sammelt nur tests/ und hat großzügige Zeitgrenze; vite.config.js hat base "./"', () => {
    const vitestPfad = join(WURZEL, 'vitest.config.js');
    const vitePfad = join(WURZEL, 'vite.config.js');
    expect(gibtEs(vitestPfad), 'vitest.config.js fehlt').toBe(true);
    expect(gibtEs(vitePfad), 'vite.config.js fehlt').toBe(true);
    const vitest = ohneKommentare(lies(vitestPfad));
    expect(vitest).toMatch(/include\s*:\s*\[\s*['"]tests\/[^'"]*['"]\s*\]/);
    expect(vitest).toMatch(/testTimeout\s*:\s*30_?000\b/);
    expect(ohneKommentare(lies(vitePfad))).toMatch(/base\s*:\s*['"]\.\/['"]/);
  });
});
