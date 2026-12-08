// @vitest-environment jsdom
// Restpunkte Auftrag 3 in der Oberfläche (Bauplan A3-R, AE-51, DESIGN §22.2/§22.4): M19 bei längs überlappender
// Innenwand, Kamin-Abstand unter dem Steuerkreuz mit Ansage, Feld „Abstand vom Modulrand“ zeigt den gesetzten Wert.
// Grundriss in jsdom wie a3-ausbau-dom.test.js: Maßstab 88 px / 12,116 m, Plattenmitte bei x 88 px, y 66 px.
// Kamin von Hand: ak30 bei x −3,0 m, Ø 200 mm, automatischer Kamin lokal x 1,62 m → Welt x −1,38 m:
// links −1,38 − 0,10 + 5,908 = 4,428 m („4,43“), vorne 2,879 − 0,10 = 2,779 m („2,78“). Nach „rechts“:
// lokal round(17,2) = 17 dm → Welt x −1,30 m → links 4,508 m („4,51“), vorne gleich.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  $, ansage, haus, starte, matchMediaAttrappe,
} from './a3-app-hilfe.js';
import {
  erzeugeKonfiguration, setzeAlleWaende, fuegeInnenwandHinzu, fuegeOeffnungHinzu,
} from '../../src/logik/konfiguration.js';
import { innenwaendeListe, oeffnungenListe } from '../../src/logik/ausbau-daten.js';
import { kaminAbstand } from '../../src/logik/rauchrohr.js';
import { meldungInnenwand, kaminAbstandText, ansageKamin } from '../../src/oberflaeche/ausbau-texte.js';

vi.mock('../../src/export/export.js', () => ({ exportiere: vi.fn() }));
vi.mock('../../src/export/pdf.js', () => ({ ladePdfModulVor: vi.fn(() => Promise.resolve()) }));

const S = String.fromCharCode(0x202f);
const MASSSTAB = 88 / 12.116;

beforeEach(() => {
  history.replaceState(null, '', '/');
  document.body.replaceChildren();
  matchMediaAttrappe();
});

function ok(ergebnis) {
  expect(ergebnis.ok, JSON.stringify(ergebnis.grund)).toBe(true);
  return ergebnis.konfig;
}
function planKlick(x_m, z_m, art = 'click') {
  const flaeche = document.querySelector('.schema-flaeche');
  flaeche.dispatchEvent(new MouseEvent(art, {
    bubbles: true, clientX: 88 + x_m * MASSSTAB, clientY: 66 + z_m * MASSSTAB,
  }));
}
const setze = (kennung, wert) => {
  const feld = $(kennung);
  feld.value = wert;
  feld.dispatchEvent(new Event('input', { bubbles: true }));
  feld.dispatchEvent(new Event('change', { bubbles: true }));
};
const meldung = () => $('meldung')?.textContent ?? '';
const kesselAllein = () => haus(2, 1, [{ modell: 'ak30', x_dm: -30, z_dm: 0 }]);
const kesselMitZyklon = () => haus(2, 1, [{ modell: 'ak150', x_dm: -30, z_dm: 0 }, { modell: 'mc202', x_dm: 20, z_dm: 0 }]);

describe('M19 bei längs überlappender Innenwand (AE-51)', () => {
  it('test_a24r_m19: Text mit 1-basierter Nummer', () => {
    expect(meldungInnenwand({ grund: 'innenwand', mit: 1 }, [], 16, 0.5)).toEqual({
      nr: 'M19', art: 'warnung', text: 'Geht nicht: Die Wand würde Innenwand 2 längs überlappen.',
    });
    expect(meldungInnenwand({ grund: 'innenwand', mit: 0 }, [], 16, 0.5).text).toBe('Geht nicht: Die Wand würde Innenwand 1 längs überlappen.');
  });

  it('Wand im Grundriss deckungsgleich nachzeichnen → Vorschau rot, M19, Liste bleibt bei 1 Wand', () => {
    const { app } = starte(ok(fuegeInnenwandHinzu(erzeugeKonfiguration(2, 1), { x1_dm: 0, z1_dm: -20, x2_dm: 0, z2_dm: 20 })));
    $('werkzeug-wand-ziehen').click();
    planKlick(0, -2);
    planKlick(0, 2, 'pointermove');
    expect($('plan-vorschau').classList.contains('abgewiesen')).toBe(true);
    planKlick(0, 2);
    expect(meldung()).toContain('Geht nicht: Die Wand würde Innenwand 1 längs überlappen.');
    expect(innenwaendeListe(app.holeKonfiguration())).toEqual([{ x1_dm: 0, z1_dm: -20, x2_dm: 0, z2_dm: 20 }]);
  });
});

describe('Kamin-Abstand unter dem Steuerkreuz (§22.4)', () => {
  it('test_a26r_kamin_text: Text und Ansage mit schmalem Leerzeichen vor „m“', () => {
    expect(kaminAbstandText({ links_m: 1.2, vorne_m: 0.5 })).toBe(`Abstand links 1,20${S}m · vorne 0,50${S}m`);
    expect(ansageKamin({ links_m: 1.2, vorne_m: 0.5 })).toBe(`Kamin: Abstand links 1,20${S}m · vorne 0,50${S}m.`);
    expect(kaminAbstandText({ links_m: 12.346, vorne_m: 0 })).toBe(`Abstand links 12,35${S}m · vorne 0,00${S}m`);
  });

  it('Rohr wählen → Ausgabe unter dem Kreuz; nach „rechts“ neuer Text und eigene Ansage', () => {
    const { app } = starte(kesselAllein());
    expect($('kamin-abstand')).toBeNull();
    $('rauchrohr-liste').querySelector('li').click();
    const ausgabe = $('kamin-abstand');
    expect(ausgabe.tagName).toBe('OUTPUT');
    expect(ausgabe.textContent).toBe(`Abstand links 4,43${S}m · vorne 2,78${S}m`);
    expect(ausgabe.textContent).toBe(kaminAbstandText(kaminAbstand(app.holeKonfiguration(), 0)));
    // direkt nach dem Steuerkreuz
    expect(ausgabe.previousElementSibling.classList.contains('steuerkreuz')).toBe(true);
    $('kamin-rechts').focus();
    $('kamin-rechts').click();
    expect($('kamin-abstand')).toBe(ausgabe);
    expect(ausgabe.textContent).toBe(`Abstand links 4,51${S}m · vorne 2,78${S}m`);
    expect(ansage()).toContain(`Kamin: Abstand links 4,51${S}m · vorne 2,78${S}m.`);
    expect(ansage()).toContain(ansageKamin(kaminAbstand(app.holeKonfiguration(), 0)));
    expect(document.activeElement).toBe($('kamin-rechts'));
  });

  it('Rohrhöhe ändern behält die Höhen-Ansage', () => {
    starte(kesselAllein());
    $('rauchrohr-liste').querySelector('li').click();
    $('rauchrohr-hoeher').click();
    expect(ansage().startsWith('Rohrhöhe ')).toBe(true);
    expect(ansage()).not.toContain('Kamin:');
  });

  it('mit Multizyklon gibt es keinen Kamin-Abstand', () => {
    starte(kesselMitZyklon());
    $('rauchrohr-liste').querySelector('li').click();
    expect($('rauchrohr-hoehe')).not.toBeNull();
    expect($('kamin-abstand')).toBeNull();
  });
});

describe('Feld „Abstand vom Modulrand“ zeigt den wirklich gesetzten Wert (§22.2)', () => {
  it('test_a25r_abstand_feld: gerundet, bei Abweisung der alte Wert, bei Feldfehler bleibt die Eingabe', () => {
    const k = ok(fuegeOeffnungHinzu(setzeAlleWaende(erzeugeKonfiguration(2, 1)), { modell: 'tu1021', wand: 'vorne-0', pos_dm: 30 }));
    const { app } = starte(k);
    $('oeffnung-zeile-0').click();
    const feld = $('oeffnung-abstand');
    feld.focus();
    expect(document.activeElement).toBe(feld);
    // 0,54 + 0,50 (halbe Türbreite) = 1,04 m → Mitte 10 dm → Abstand 0,50 m
    setze('oeffnung-abstand', '0,54');
    expect(oeffnungenListe(app.holeKonfiguration())[0].pos_dm).toBe(10);
    expect(feld.value).toBe('0,50');
    setze('oeffnung-abstand', '0,0');
    expect(meldung()).toContain('das Wandmodul ist zu kurz');
    expect(oeffnungenListe(app.holeKonfiguration())[0].pos_dm).toBe(10);
    expect(feld.value).toBe('0,50');
    setze('oeffnung-abstand', 'abc');
    expect(feld.value).toBe('abc');
    expect(feld.getAttribute('aria-invalid')).toBe('true');
    expect(oeffnungenListe(app.holeKonfiguration())[0].pos_dm).toBe(10);
    setze('oeffnung-abstand', '-0,1');
    expect(feld.value).toBe('-0,1');
    expect(feld.getAttribute('aria-invalid')).toBe('true');
  });

  it('Punkt als Dezimalzeichen wird ebenso gerundet übernommen', () => {
    const k = ok(fuegeOeffnungHinzu(setzeAlleWaende(erzeugeKonfiguration(2, 1)), { modell: 'tu1021', wand: 'vorne-0', pos_dm: 30 }));
    const { app } = starte(k);
    $('oeffnung-zeile-0').click();
    $('oeffnung-abstand').focus();
    setze('oeffnung-abstand', '1.26');
    expect(oeffnungenListe(app.holeKonfiguration())[0].pos_dm).toBe(18);
    expect($('oeffnung-abstand').value).toBe('1,30');
  });
});
