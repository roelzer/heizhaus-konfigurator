// start.bat: Doppelklick-Start unter Windows für Leute, die das Repo herunterladen.
// Batch-Dateien lassen sich hier nicht ausführen; geprüft werden die Stellen, an denen
// eine start.bat erfahrungsgemäß still kaputtgeht.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const WURZEL = join(import.meta.dirname, '..', '..');
const START_BAT = join(WURZEL, 'start.bat');

function rohBytes() {
  return readFileSync(START_BAT);
}

function text() {
  return rohBytes().toString('utf8');
}

function befehlsZeilen() {
  return text()
    .split('\r\n')
    .map((z) => z.trim())
    .filter((z) => z !== '' && !/^(rem\b|::)/i.test(z));
}

describe('start.bat', () => {
  it('liegt im Projektordner', () => {
    expect(existsSync(START_BAT)).toBe(true);
  });

  // cmd.exe liest LF-only-Batchdateien bei Sprungmarken und Klammerblöcken fehlerhaft.
  it('hat durchgehend CRLF-Zeilenenden', () => {
    const t = text();
    expect(t).toContain('\r\n');
    expect(t.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  });

  // Ein BOM macht aus "@echo off" in der ersten Zeile einen unbekannten Befehl.
  it('beginnt ohne BOM mit @echo off', () => {
    const b = rohBytes();
    expect([b[0], b[1], b[2]]).not.toEqual([0xef, 0xbb, 0xbf]);
    expect(befehlsZeilen()[0].toLowerCase()).toBe('@echo off');
  });

  it('stellt UTF-8 für Umlaute ein und setzt eine Titelzeile', () => {
    const zeilen = befehlsZeilen().map((z) => z.toLowerCase());
    expect(zeilen).toContain('chcp 65001 >nul');
    expect(zeilen.some((z) => z.startsWith('title '))).toBe(true);
  });

  // Ohne /d bleibt cd beim Doppelklick von einem anderen Laufwerk wirkungslos;
  // ohne Anführungszeichen scheitert es am Leerzeichen im Ordnernamen.
  it('wechselt mit Anführungszeichen in den eigenen Ordner', () => {
    expect(befehlsZeilen()).toContain('cd /d "%~dp0"');
  });

  it('prüft vor allem anderen, ob Node.js installiert ist, und nennt die Version aus .nvmrc', () => {
    const zeilen = befehlsZeilen();
    const nodePruefung = zeilen.findIndex((z) => /^where node\b/i.test(z));
    const ersterNpm = zeilen.findIndex((z) => /\bnpm\b/i.test(z));
    expect(nodePruefung).toBeGreaterThan(-1);
    expect(nodePruefung).toBeLessThan(ersterNpm);
    const version = readFileSync(join(WURZEL, '.nvmrc'), 'utf8').trim();
    expect(text()).toContain('https://nodejs.org');
    expect(text()).toMatch(new RegExp(`\\b${version}\\b`));
  });

  it('installiert die Pakete wie das Setup, aber nur wenn node_modules fehlt', () => {
    const zeilen = befehlsZeilen();
    const setup = JSON.parse(readFileSync(join(WURZEL, '.claude', 'dev-team.json'), 'utf8')).setup;
    const installation = zeilen.findIndex((z) => z.includes(setup));
    const abfrage = zeilen.findIndex((z) => /^if (not )?exist "?node_modules\\?"?/i.test(z));
    expect(installation).toBeGreaterThan(-1);
    expect(abfrage).toBeGreaterThan(-1);
    expect(abfrage).toBeLessThan(installation);
  });

  it('startet den Dev-Server mit Browser-Öffnen ohne festen Port', () => {
    const t = text();
    expect(t).toContain('npm run dev -- --open');
    expect(t).not.toMatch(/--port\b/);
  });

  // npm ist unter Windows npm.cmd; ohne "call" kehrt die Batchdatei nach npm nie zurück,
  // die Fehlerprüfung danach würde nie laufen.
  it('ruft npm immer mit call auf', () => {
    const npmZeilen = befehlsZeilen().filter((z) => /(^|[\s(&])npm\s/i.test(z) && !/^echo\b/i.test(z));
    expect(npmZeilen.length).toBeGreaterThanOrEqual(2);
    for (const z of npmZeilen) {
      expect(z).toMatch(/(^|[\s(&])call npm\s/i);
    }
  });

  // Bei einem Fehler soll das Fenster offen bleiben, damit die Meldung lesbar ist.
  it('hält nach Fehlern mit pause an und beendet mit Fehlercode', () => {
    const t = text().toLowerCase();
    expect(t).toMatch(/if errorlevel 1/);
    expect(t).toContain('pause');
    expect(t).toMatch(/exit \/b 1/);
  });

  it('erklärt, wie man den Server beendet', () => {
    expect(text()).toContain('Strg+C');
  });
});
