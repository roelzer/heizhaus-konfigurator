/** PDF-Plan (A3 quer, 3D-Bild, drei Ansichten mit Bemaßung, Schriftfeld, Stückliste) und Datenblatt/Angebot (A4) mit jsPDF. */
import { jsPDF } from 'jspdf';
import type { Ansicht2D, Mass2D } from '../kern/ansichten2d';
import type { Aufbau } from '../kern/aufbau';
import { abgangVolumenstrom, sammlerVolumenstrom } from '../kern/hydraulik';
import type { Verteiler } from '../kern/modell';
import type { Stueckliste } from '../kern/stueckliste';

export interface PdfKopf { projekt: string; kunde: string; ort: string; bearbeiter: string; stand: string; zeichnungsnr: string; firma: string; logo: string | null }

const FARBE: Record<string, [number, number, number]> = {
  vorlauf: [180, 35, 24], ruecklauf: [36, 70, 232], flansch: [79, 93, 107], armatur: [38, 51, 62], pumpe: [23, 112, 63], motor: [20, 33, 43],
  messgeraet: [154, 83, 0], gestell: [122, 137, 152], daemmung: [200, 200, 200], weiche: [58, 71, 83],
};
const MASSSTAEBE = [1, 2, 5, 10, 15, 20, 25, 50, 100];

/** Helvetica kennt nur WinAnsi: Sonderzeichen ersetzen */
export function pdfText(t: string): string {
  return t.replace(/[–—]/g, '-').replace(/Ø/g, 'DN').replace(/[↔]/g, '<->').replace(/[≥]/g, '>=').replace(/[≤]/g, '<=').replace(/[„“”]/g, '"').replace(/[‚‘’]/g, "'")
    .replace(/[^\x20-\x7E\u00A0-\u00FF€]/g, '');
}
const datum = () => new Date().toLocaleDateString('de-DE');
const zahl = (x: number, n = 0) => x.toLocaleString('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n });
const euro = (x: number | null) => (x === null ? '-' : `${zahl(x, 2)} €`);

/** kleinster Normmaßstab 1:n, bei dem alle Ansichten in die Fläche passen */
export function waehleMassstab(ansichten: Ansicht2D[], breite_mm: number, hoehe_mm: number, abstand_mm = 15): number {
  const gesamtB = ansichten.reduce((s, a) => s + (a.max[0] - a.min[0]), 0);
  const maxH = Math.max(...ansichten.map((a) => a.max[1] - a.min[1]));
  for (const n of MASSSTAEBE) {
    if (gesamtB / n + abstand_mm * (ansichten.length - 1) <= breite_mm && maxH / n <= hoehe_mm) return n;
  }
  return MASSSTAEBE[MASSSTAEBE.length - 1];
}

function zeichneMass(d: jsPDF, m: Mass2D, tx: (u: number, v: number) => [number, number], n: number) {
  d.setDrawColor(90, 90, 90);
  d.setLineWidth(0.12);
  d.setFontSize(6.5);
  d.setTextColor(40, 40, 40);
  const t = 1.2;
  if (m.richtung === 'h') {
    const vy = m.von[1] + m.versatz;
    const [x1, y] = tx(m.von[0], vy), [x2] = tx(m.bis[0], vy);
    const [, ya] = tx(0, m.von[1]);
    d.line(x1, ya, x1, y); d.line(x2, ya, x2, y); d.line(x1, y, x2, y);
    d.line(x1 - t / 2, y + t / 2, x1 + t / 2, y - t / 2); d.line(x2 - t / 2, y + t / 2, x2 + t / 2, y - t / 2);
    if (Math.abs(x2 - x1) > 3) d.text(m.text, (x1 + x2) / 2, y - 0.8, { align: 'center' });
  } else {
    const ux = m.von[0] + m.versatz;
    const [x, y1] = tx(ux, m.von[1]), [, y2] = tx(ux, m.bis[1]);
    const [xa] = tx(m.von[0], 0);
    d.line(xa, y1, x, y1); d.line(xa, y2, x, y2); d.line(x, y1, x, y2);
    d.line(x - t / 2, y1 + t / 2, x + t / 2, y1 - t / 2); d.line(x - t / 2, y2 + t / 2, x + t / 2, y2 - t / 2);
    if (Math.abs(y2 - y1) > 3) d.text(m.text, x + 1, (y1 + y2) / 2, { angle: 90, align: 'center' });
  }
  void n;
}

function zeichneAnsicht(d: jsPDF, a: Ansicht2D, x0: number, y0: number, n: number) {
  // Blatt: y nach unten; Ansicht: v nach oben
  const tx = (u: number, v: number): [number, number] => [x0 + (u - a.min[0]) / n, y0 + (a.max[1] - v) / n];
  d.setLineWidth(0.18);
  for (const e of a.elemente) {
    const c = FARBE[e.rolle] ?? [0, 0, 0];
    d.setDrawColor(c[0], c[1], c[2]);
    if (e.typ === 'kreis') { const [x, y] = tx(e.u, e.v); d.circle(x, y, e.d / 2 / n, 'S'); }
    else { const [x, y] = tx(e.u - e.b / 2, e.v + e.h / 2); d.rect(x, y, e.b / n, e.h / n, 'S'); }
  }
  for (const m of a.masse) zeichneMass(d, m, tx, n);
  d.setFontSize(6);
  d.setTextColor(20, 33, 43);
  for (const t of a.texte) { const [x, y] = tx(t.u, t.v); d.text(pdfText(t.text), x, y, { align: 'center', angle: a.blick === 'vorne' ? 0 : 0 }); }
  d.setFontSize(9);
  d.setFont('helvetica', 'bold');
  d.text(pdfText(a.titel), x0, y0 - 2);
  d.setFont('helvetica', 'normal');
}

function schriftfeld(d: jsPDF, x: number, y: number, k: PdfKopf, titel: string, massstab: string, seite: string) {
  const b = 180, h = 36;
  d.setDrawColor(20, 33, 43);
  d.setLineWidth(0.35);
  d.rect(x, y, b, h);
  d.setLineWidth(0.15);
  d.line(x, y + 12, x + b, y + 12);
  d.line(x + 60, y + 12, x + 60, y + h);
  d.line(x + 120, y + 12, x + 120, y + h);
  d.line(x, y + 24, x + b, y + 24);
  if (k.logo) { try { d.addImage(k.logo, x + 2, y + 1.5, 28, 9, undefined, 'FAST'); } catch { /* Logo ungültig */ } }
  d.setFontSize(11); d.setFont('helvetica', 'bold');
  d.text(pdfText(titel), x + (k.logo ? 34 : 3), y + 8);
  d.setFontSize(7); d.setFont('helvetica', 'normal');
  const feld = (fx: number, fy: number, l: string, w: string) => { d.setTextColor(79, 93, 107); d.text(l, fx + 2, fy + 3.5); d.setTextColor(20, 33, 43); d.setFontSize(8.5); d.text(pdfText(w).slice(0, 42), fx + 2, fy + 9); d.setFontSize(7); };
  feld(x, y + 12, 'Projekt', k.projekt); feld(x + 60, y + 12, 'Kunde / Ort', [k.kunde, k.ort].filter(Boolean).join(', ') || '-'); feld(x + 120, y + 12, 'Zeichnungsnr.', k.zeichnungsnr);
  feld(x, y + 24, 'Bearbeiter / Datum', `${k.bearbeiter || '-'} / ${datum()}`); feld(x + 60, y + 24, 'Massstab / Stand', `${massstab} / ${k.stand}`); feld(x + 120, y + 24, 'Firma / Blatt', `${k.firma} / ${seite}`);
}

function stuecklisteSeite(d: jsPDF, st: Stueckliste, k: PdfKopf, titel: string, mitPreisen: boolean, yStart = 20) {
  const spalten = mitPreisen
    ? [{ t: 'Pos', b: 10 }, { t: 'Bezeichnung', b: 52 }, { t: 'Merkmal', b: 58 }, { t: 'Menge', b: 14 }, { t: 'Art.-Nr.', b: 22 }, { t: 'EP', b: 16 }, { t: 'GP', b: 18 }]
    : [{ t: 'Pos', b: 10 }, { t: 'Bezeichnung', b: 62 }, { t: 'Merkmal', b: 70 }, { t: 'Menge', b: 16 }, { t: 'Art.-Nr.', b: 32 }];
  let y = yStart;
  const kopf = () => {
    d.setFontSize(12); d.setFont('helvetica', 'bold'); d.text(pdfText(titel), 15, y); y += 7;
    d.setFontSize(7.5); d.setFillColor(238, 241, 244); d.rect(15, y - 4, 190, 6, 'F');
    let x = 16; for (const s of spalten) { d.text(s.t, x, y); x += s.b; }
    d.setFont('helvetica', 'normal'); y += 6;
  };
  kopf();
  for (const p of st.positionen) {
    if (y > 280) { d.addPage('a4', 'portrait'); y = 20; kopf(); }
    const menge = p.einheit === 'm' ? `${zahl(p.menge, 2)} m` : `${p.menge} Stk`;
    const werte = mitPreisen ? [String(p.pos), p.bezeichnung, p.merkmal, menge, p.artikelnr || '-', euro(p.einzelpreis_eur), euro(p.gesamtpreis_eur)] : [String(p.pos), p.bezeichnung, p.merkmal, menge, p.artikelnr || '-'];
    let x = 16;
    let zeilen = 1;
    werte.forEach((w, i) => {
      const t = d.splitTextToSize(pdfText(w), spalten[i].b - 2) as string[];
      zeilen = Math.max(zeilen, t.length);
      d.text(t, x, y);
      x += spalten[i].b;
    });
    y += 3.6 * zeilen + 1.6;
    d.setDrawColor(221, 227, 233); d.setLineWidth(0.1); d.line(15, y - 3.6, 205, y - 3.6);
  }
  if (mitPreisen) {
    y += 3;
    d.setFont('helvetica', 'bold'); d.text(st.ohnePreis > 0 ? `Summe netto (unvollständig, ${st.ohnePreis} Positionen ohne Preis): ${euro(st.summe_eur)}` : `Summe netto: ${euro(st.summe_eur)}`, 205, y, { align: 'right' });
    d.setFont('helvetica', 'normal');
    if (st.ohnePreis > 0) { y += 5; d.setTextColor(154, 83, 0); d.text(`${st.ohnePreis} Positionen ohne Preis (in der Bauteilbibliothek ergänzen).`, 205, y, { align: 'right' }); d.setTextColor(20, 33, 43); }
  }
  void k;
  return y;
}

export function erzeugePlanPdf(v: Verteiler, ansichten: Ansicht2D[], st: Stueckliste, bild3d: string | null, k: PdfKopf): jsPDF {
  const d = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3' });
  d.setFont('helvetica', 'normal');
  d.setDrawColor(20, 33, 43); d.setLineWidth(0.5); d.rect(10, 10, 400, 277);
  // Oben: Vorder- und Seitenansicht über die ganze Breite; unten links Draufsicht, rechts daneben das 3D-Bild
  const [vo, se, ob] = ansichten;
  const nn = Math.max(waehleMassstab([vo, se], 385, 120), waehleMassstab([ob], 200, 78));
  zeichneAnsicht(d, vo, 15, 22, nn);
  zeichneAnsicht(d, se, 15 + (vo.max[0] - vo.min[0]) / nn + 15, 22, nn);
  zeichneAnsicht(d, ob, 15, 158, nn);
  if (bild3d) { try { d.addImage(bild3d, 'PNG', 250, 152, 150, 90, undefined, 'FAST'); } catch { /* Bild fehlt */ } d.setFontSize(9); d.setFont('helvetica', 'bold'); d.text('3D-Ansicht', 250, 150); d.setFont('helvetica', 'normal'); }
  // Kenndaten
  d.setFontSize(8);
  const L = Math.round(vo.max[0] - vo.min[0] - 1000), H = Math.round(vo.max[1] - vo.min[1] - 1000);
  const info = [`Medium: ${v.medium === 'heizung' ? 'Heizung' : 'Kälte'}, Vorlauf ${v.vorlauf_C} °C`, `Abgänge: ${v.abgaenge.length}`, `Gesamtmaß ca. ${zahl(L)} × ${zahl(H)} mm (L × H)`, `Volumenstrom Sammler: ${zahl(sammlerVolumenstrom(v), 2)} m³/h`, 'Maße in mm. Hydraulische Werte sind Vorschläge und vor Ausführung zu prüfen.'];
  info.forEach((t, i) => d.text(pdfText(t), 15, 250 + i * 4));
  schriftfeld(d, 225, 246, k, v.name, `1:${nn}`, '1/2');
  d.addPage('a4', 'portrait');
  stuecklisteSeite(d, st, k, `Stückliste – ${v.name}`, false);
  return d;
}

export function erzeugeDatenblattPdf(v: Verteiler, a: Aufbau, st: Stueckliste, bild3d: string | null, k: PdfKopf): jsPDF {
  const d = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  d.setFont('helvetica', 'normal');
  if (k.logo) { try { d.addImage(k.logo, 15, 12, 45, 15, undefined, 'FAST'); } catch { /* egal */ } }
  else { d.setFontSize(16); d.setFont('helvetica', 'bold'); d.text(pdfText(k.firma), 15, 22); }
  d.setFontSize(9); d.setFont('helvetica', 'normal');
  d.text(datum(), 195, 16, { align: 'right' });
  d.setFontSize(16); d.setFont('helvetica', 'bold');
  d.text('Datenblatt und Angebot Verteiler', 15, 38);
  d.setFontSize(10); d.setFont('helvetica', 'normal');
  const kopf = [['Projekt', k.projekt], ['Kunde', k.kunde || '-'], ['Ort', k.ort || '-'], ['Verteiler', v.name], ['Stand', k.stand]];
  kopf.forEach(([l, w], i) => { d.setTextColor(79, 93, 107); d.text(l, 15, 46 + i * 5); d.setTextColor(20, 33, 43); d.text(pdfText(w), 45, 46 + i * 5); });
  if (bild3d) { try { d.addImage(bild3d, 'PNG', 110, 42, 85, 53, undefined, 'FAST'); } catch { /* egal */ } }
  let y = 102;
  d.setFont('helvetica', 'bold'); d.setFontSize(11); d.text('Kenndaten', 15, y); d.setFont('helvetica', 'normal'); d.setFontSize(9); y += 6;
  const L = a.max[0] - a.min[0], T = a.max[2] - a.min[2], H = a.max[1];
  const daten = [
    ['Abmessungen (L × T × H)', `${zahl(L)} × ${zahl(T)} × ${zahl(H)} mm`],
    ['Sammler', `${v.sammler.profil === 'kasten' ? `Kastenprofil ${a.sammlerQuer_mm}×${a.sammlerQuer_mm}` : `Rohr DN ${a.sammlerDn}`}, ${v.sammler.material === 'stahl' ? 'Stahl' : 'Edelstahl'}`],
    ['Achsabstand VL/RL', `${zahl(v.sammler.achsabstand_mm)} mm`],
    ['Volumenstrom Sammler', `${zahl(sammlerVolumenstrom(v), 2)} m³/h`],
    ['Dämmung', v.daemmung.aktiv ? `${v.daemmung.dicke_mm} mm` : 'ohne'],
  ];
  daten.forEach(([l, w]) => { d.setTextColor(79, 93, 107); d.text(pdfText(l), 15, y); d.setTextColor(20, 33, 43); d.text(pdfText(w), 70, y); y += 5; });
  y += 4;
  d.setFont('helvetica', 'bold'); d.setFontSize(11); d.text('Abgänge', 15, y); d.setFontSize(8); y += 6;
  const sp = [['Abgang', 15], ['Art', 60], ['Leistung', 88], ['DN', 108], ['m³/h', 120], ['Pumpe', 136]] as const;
  sp.forEach(([t, x]) => d.text(t, x, y)); d.setFont('helvetica', 'normal'); y += 4.5;
  const ART: Record<string, string> = { erzeuger: 'Erzeuger', verbraucher: 'Verbraucher', puffer: 'Puffer', reserve: 'Reserve' };
  v.abgaenge.forEach((ab, i) => {
    if (y > 282) { d.addPage('a4', 'portrait'); y = 20; d.setFont('helvetica', 'bold'); sp.forEach(([t, x]) => d.text(t, x, y)); d.setFont('helvetica', 'normal'); y += 4.5; }
    const p = ab.pumpe;
    const w = [ab.name, ART[ab.art], `${zahl(ab.leistung_kW)} kW`, String(a.abgaenge[i].dn), zahl(abgangVolumenstrom(ab), 2), p ? `${p.doppelpumpe ? '2× ' : ''}${p.hersteller} ${p.modell}${p.mischer !== 'keiner' ? `, ${p.mischer}-Mischer` : ''}` : '-'];
    w.forEach((t, k2) => d.text((d.splitTextToSize(pdfText(t), (sp[k2 + 1]?.[1] ?? 196) - sp[k2][1] - 2) as string[])[0], sp[k2][1], y));
    y += 4.5;
  });
  d.addPage('a4', 'portrait');
  const ende = stuecklisteSeite(d, st, k, 'Positionen und Preise', true);
  d.setFontSize(7.5); d.setTextColor(79, 93, 107);
  d.text(d.splitTextToSize('Preise netto zzgl. MwSt., freibleibend. Hydraulische Werte (Volumenstrom, Nennweiten) sind Vorschläge des Konfigurators und vor Ausführung durch die Konstruktion zu prüfen.', 180) as string[], 15, Math.min(285, ende + 10));
  return d;
}
