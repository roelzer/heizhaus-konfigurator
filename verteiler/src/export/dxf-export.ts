/** DXF (R12, ASCII, mm) mit Vorder-, Seiten- und Draufsicht, Bemaßung und Schriftfeld-Text. Rein. */
import type { Ansicht2D, Mass2D } from '../kern/ansichten2d';

const EBENE: Record<string, string> = {
  vorlauf: 'VORLAUF', ruecklauf: 'RUECKLAUF', flansch: 'FLANSCHE', armatur: 'ARMATUREN', pumpe: 'PUMPEN', motor: 'PUMPEN',
  messgeraet: 'MESSTECHNIK', gestell: 'GESTELL', daemmung: 'DAEMMUNG', weiche: 'ZUBEHOER',
};
const FARBE: Record<string, number> = { VORLAUF: 1, RUECKLAUF: 5, FLANSCHE: 8, ARMATUREN: 250, PUMPEN: 3, MESSTECHNIK: 30, GESTELL: 9, ZUBEHOER: 8, MASSE: 2, TEXT: 7, RAHMEN: 7 };

const zahl = (x: number) => (Math.round(x * 1000) / 1000).toString();
/** Text für DXF: nur druckbare Zeichen, Umlaute als %%-Codes sind in R12 unsicher → ASCII-Umschrift */
export function dxfText(t: string): string {
  return t.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss')
    .replace(/[–—]/g, '-').replace(/Ø/g, '%%c').replace(/[^\x20-\x7E]/g, '').slice(0, 250);
}

class Schreiber {
  z: string[] = [];
  linie(e: string, x1: number, y1: number, x2: number, y2: number) { this.z.push('0', 'LINE', '8', e, '10', zahl(x1), '20', zahl(y1), '30', '0', '11', zahl(x2), '21', zahl(y2), '31', '0'); }
  kreis(e: string, x: number, y: number, r: number) { this.z.push('0', 'CIRCLE', '8', e, '10', zahl(x), '20', zahl(y), '30', '0', '40', zahl(r)); }
  text(e: string, x: number, y: number, h: number, t: string, mitte = false) {
    this.z.push('0', 'TEXT', '8', e, '10', zahl(x), '20', zahl(y), '30', '0', '40', zahl(h), '1', dxfText(t));
    if (mitte) this.z.push('72', '1', '11', zahl(x), '21', zahl(y), '31', '0');
  }
  rechteck(e: string, x: number, y: number, b: number, h: number) {
    this.linie(e, x, y, x + b, y); this.linie(e, x + b, y, x + b, y + h); this.linie(e, x + b, y + h, x, y + h); this.linie(e, x, y + h, x, y);
  }
}

function mass(s: Schreiber, m: Mass2D, du: number, dv: number) {
  const tick = 40, th = 70;
  if (m.richtung === 'h') {
    const y = m.von[1] + m.versatz + dv;
    s.linie('MASSE', m.von[0] + du, m.von[1] + dv, m.von[0] + du, y - Math.sign(m.versatz) * tick);
    s.linie('MASSE', m.bis[0] + du, m.bis[1] + dv, m.bis[0] + du, y - Math.sign(m.versatz) * tick);
    s.linie('MASSE', m.von[0] + du, y, m.bis[0] + du, y);
    for (const x of [m.von[0], m.bis[0]]) s.linie('MASSE', x + du - tick / 2, y - tick / 2, x + du + tick / 2, y + tick / 2);
    s.text('MASSE', (m.von[0] + m.bis[0]) / 2 + du, y + 25, th, m.text, true);
  } else {
    const x = m.von[0] + m.versatz + du;
    s.linie('MASSE', m.von[0] + du, m.von[1] + dv, x + tick, m.von[1] + dv);
    s.linie('MASSE', m.bis[0] + du, m.bis[1] + dv, x + tick, m.bis[1] + dv);
    s.linie('MASSE', x, m.von[1] + dv, x, m.bis[1] + dv);
    for (const y of [m.von[1], m.bis[1]]) s.linie('MASSE', x - tick / 2, y + dv - tick / 2, x + tick / 2, y + dv + tick / 2);
    s.text('MASSE', x + 40, (m.von[1] + m.bis[1]) / 2 + dv, th, m.text);
  }
}

export interface DxfKopf { projekt: string; verteiler: string; kunde: string; datum: string; bearbeiter: string }

export function erzeugeDxf(ansichten: Ansicht2D[], kopf: DxfKopf): string {
  const s = new Schreiber();
  let versatzU = 0;
  let hoechst = 0;
  for (const a of ansichten) {
    const du = versatzU - a.min[0];
    const dv = -a.min[1];
    for (const e of a.elemente) {
      const eb = EBENE[e.rolle] ?? 'ZUBEHOER';
      if (e.typ === 'kreis') s.kreis(eb, e.u + du, e.v + dv, e.d / 2);
      else s.rechteck(eb, e.u - e.b / 2 + du, e.v - e.h / 2 + dv, e.b, e.h);
    }
    for (const m of a.masse) mass(s, m, du, dv);
    for (const t of a.texte) s.text('TEXT', t.u + du, t.v + dv, 70, t.text, true);
    s.text('TEXT', versatzU, a.max[1] - a.min[1] + 150, 120, a.titel);
    versatzU += a.max[0] - a.min[0] + 800;
    hoechst = Math.max(hoechst, a.max[1] - a.min[1] + 400);
  }
  // Schriftfeld unten rechts
  const b = 3600, h = 600, x = versatzU - 800 - b, y = -h - 400;
  s.rechteck('RAHMEN', x, y, b, h);
  const zeilen = [`Projekt: ${kopf.projekt}`, `Verteiler: ${kopf.verteiler}`, `Kunde: ${kopf.kunde || '-'}`, `Datum: ${kopf.datum}   Bearbeiter: ${kopf.bearbeiter || '-'}   Masse in mm`];
  zeilen.forEach((t, i) => s.text('TEXT', x + 60, y + h - 130 - i * 130, 80, t));
  s.rechteck('RAHMEN', -400, y - 200, versatzU, hoechst + h + 1000);

  const ebenen = Object.keys(FARBE);
  const tab = ['0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LAYER', '70', String(ebenen.length),
    ...ebenen.flatMap((e) => ['0', 'LAYER', '2', e, '70', '0', '62', String(FARBE[e]), '6', 'CONTINUOUS']), '0', 'ENDTAB', '0', 'ENDSEC'];
  return ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC',
    ...tab, '0', 'SECTION', '2', 'ENTITIES', ...s.z, '0', 'ENDSEC', '0', 'EOF', ''].join('\r\n');
}
