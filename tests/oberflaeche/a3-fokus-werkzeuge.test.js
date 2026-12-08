// @vitest-environment jsdom
// Fokus nach Knöpfen, die die Anzeige neu aufbauen oder Werkzeuge ausblenden (Review-Befund W1; DESIGN §21.4,
// §22.8, „der Fokus geht nicht an einem gesperrten Knopf verloren“). Wer per Tastatur bedient, darf nach
// „+“, Kamin-Pfeil, „Automatisch führen“, × oder „Entfernen“ nicht am Seitenanfang landen.
// Ein Tastendruck Enter auf einem Knopf löst im Browser `click` aus; die Tests rufen daher focus() und click().
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { setzeRauchrohr } from '../../src/logik/konfiguration.js';
import { liesKonfiguration } from '../../src/logik/adresse.js';
import {
  $, haus, starte, matchMediaAttrappe,
} from './a3-app-hilfe.js';

vi.mock('../../src/export/export.js', () => ({ exportiere: vi.fn() }));
vi.mock('../../src/export/pdf.js', () => ({ ladePdfModulVor: vi.fn(() => Promise.resolve()) }));

// Rohrachse ak150 = 2,10 m (a3-rauchrohr-dom.test.js): bei 21 dm ist „−“ gesperrt, bei 60 dm „+“.
const kesselMitZyklon = () => haus(2, 1, [{ modell: 'ak150', x_dm: -30, z_dm: 0 }, { modell: 'mc202', x_dm: 20, z_dm: 0 }]);
const kesselAllein = () => haus(2, 1, [{ modell: 'ak30', x_dm: -30, z_dm: 0 }]);

// 2 × 1 geschlossen, Heizkessel 150 kW, eine Innenwand, Rolltor vorne und Tür hinten (wie a3-listen-fokus).
const AUSBAU = 'v=3&r=2x1&w=hinten-0,hinten-1,rechts-0,vorne-0,vorne-1,links-0&d=0&l=1&g=ak150.-33.6.0.0'
  + '&i=0.-20.0.20&o=rt3522.vorne-0.30,tu1021.hinten-1.30';

beforeEach(() => {
  history.replaceState(null, '', '/');
  document.body.replaceChildren();
  matchMediaAttrappe();
});

function drueckeMitFokus(kennung) {
  const knopf = $(kennung);
  knopf.focus();
  knopf.click();
}

function rohrWaehlen(konfig) {
  const gestartet = starte(konfig);
  $('rauchrohr-liste').querySelector('li').click();
  return gestartet;
}

function ausbauStarten() {
  const gelesen = liesKonfiguration(AUSBAU);
  expect(gelesen.status).not.toBe('ungueltig');
  return starte(gelesen.konfig);
}

describe('Rauchrohr-Werkzeuge behalten den Fokus', () => {
  it('„+“ gedrückt: Fokus bleibt auf „+“', () => {
    rohrWaehlen(kesselMitZyklon());
    drueckeMitFokus('rauchrohr-hoeher');
    expect($('rauchrohr-hoehe').textContent).toMatch(/^2,20\sm$/);
    expect(document.activeElement).toBe($('rauchrohr-hoeher'));
  });

  it('„+“ erreicht die Grenze und wird gesperrt: Fokus auf „−“', () => {
    rohrWaehlen(setzeRauchrohr(kesselMitZyklon(), 0, { hoehe_dm: 59 }));
    drueckeMitFokus('rauchrohr-hoeher');
    expect($('rauchrohr-hoeher').disabled).toBe(true);
    expect(document.activeElement).toBe($('rauchrohr-tiefer'));
  });

  it('„−“ erreicht die Rohrachse und wird gesperrt: Fokus auf „+“', () => {
    rohrWaehlen(setzeRauchrohr(kesselMitZyklon(), 0, { hoehe_dm: 22 }));
    drueckeMitFokus('rauchrohr-tiefer');
    expect($('rauchrohr-tiefer').disabled).toBe(true);
    expect(document.activeElement).toBe($('rauchrohr-hoeher'));
  });

  it('Kamin-Pfeil gedrückt: Fokus bleibt auf dem Pfeil', () => {
    rohrWaehlen(kesselAllein());
    drueckeMitFokus('kamin-rechts');
    expect(document.activeElement).toBe($('kamin-rechts'));
  });

  it('„Automatisch führen“ gedrückt: Fokus bleibt auf dem Knopf', () => {
    rohrWaehlen(setzeRauchrohr(kesselMitZyklon(), 0, { hoehe_dm: 30 }));
    drueckeMitFokus('rauchrohr-automatisch');
    expect($('rauchrohr-hoehe').textContent).toMatch(/^2,10\sm$/);
    expect(document.activeElement).toBe($('rauchrohr-automatisch'));
  });
});

describe('× in den Listen von „5 Innenausbau“ (§21.4: Liste leer → Auswahlfeld)', () => {
  it('× auf der letzten Innenwand: Fokus auf „Wand ziehen“', () => {
    ausbauStarten();
    drueckeMitFokus('innenwand-entfernen-0');
    expect($('innenwand-zeile-0')).toBeNull();
    expect(document.activeElement).toBe($('werkzeug-wand-ziehen'));
  });

  it('× auf Öffnung 2, dann auf Öffnung 1: erst Fokus auf dem ×-Knopf darüber, dann auf der Öffnungs-Auswahl', () => {
    ausbauStarten();
    drueckeMitFokus('oeffnung-entfernen-1');
    expect(document.activeElement).toBe($('oeffnung-entfernen-0'));
    $('oeffnung-entfernen-0').click();
    expect($('oeffnung-zeile-0')).toBeNull();
    expect(document.activeElement).toBe($('oeffnung-auswahl'));
  });
});

describe('„Entfernen“ in den Werkzeugen: Fokus auf die Liste, nicht an den Seitenanfang', () => {
  it('Innenwand entfernt, Liste leer: Fokus auf „Wand ziehen“', () => {
    ausbauStarten();
    $('innenwand-zeile-0').click();
    drueckeMitFokus('innenwand-entfernen');
    expect($('innenwand-zeile-0')).toBeNull();
    expect(document.activeElement).toBe($('werkzeug-wand-ziehen'));
  });

  it('erste Öffnung entfernt: Fokus auf Zeile 1 (die bisherige zweite Öffnung)', () => {
    ausbauStarten();
    $('oeffnung-zeile-0').click();
    drueckeMitFokus('oeffnung-entfernen');
    expect($('oeffnung-zeile-1')).toBeNull();
    expect(document.activeElement).toBe($('oeffnung-zeile-0'));
  });

  it('letzte Öffnung der Liste entfernt: Fokus auf die Zeile davor', () => {
    ausbauStarten();
    $('oeffnung-zeile-1').click();
    drueckeMitFokus('oeffnung-entfernen');
    expect(document.activeElement).toBe($('oeffnung-zeile-0'));
  });

  it('erste von drei Öffnungen entfernt: Fokus auf Zeile 1 (gleiche Stelle, nicht die letzte)', () => {
    const gelesen = liesKonfiguration(`${AUSBAU},tu1021.hinten-0.30`);
    expect(gelesen.status).toBe('ok');
    starte(gelesen.konfig);
    $('oeffnung-zeile-0').click();
    drueckeMitFokus('oeffnung-entfernen');
    expect($('oeffnung-zeile-1')).not.toBeNull();
    expect($('oeffnung-zeile-2')).toBeNull();
    expect(document.activeElement).toBe($('oeffnung-zeile-0'));
  });

  it('beide Öffnungen nacheinander entfernt: Fokus auf der Öffnungs-Auswahl', () => {
    ausbauStarten();
    $('oeffnung-zeile-0').click();
    drueckeMitFokus('oeffnung-entfernen');
    $('oeffnung-zeile-0').click();
    drueckeMitFokus('oeffnung-entfernen');
    expect($('oeffnung-zeile-0')).toBeNull();
    expect(document.activeElement).toBe($('oeffnung-auswahl'));
  });
});
