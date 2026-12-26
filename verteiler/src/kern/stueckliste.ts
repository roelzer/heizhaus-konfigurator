/** Stückliste (BOM) aus Modell und Aufbau. Gleiche Positionen werden zusammengefasst. */
import { berechneWeiche } from './weiche';
import type { Verteiler } from './modell';
import { berechneAufbau, hatBodenGruppe, hatMischer, notweicheDn, type Aufbau } from './aufbau';
import { abgangDn } from './hydraulik';
import { artikel } from './katalog';
import { DRUCKHALTUNG_DN, KONSOLE_WANDABSTAND_mm, RAHMEN_PROFIL_mm } from './masse';

export type Gruppe = 'Sammler' | 'Abgänge' | 'Pumpen' | 'Armaturen' | 'Messtechnik' | 'Gestell' | 'Zubehör' | 'Dämmung';

export interface Position {
  pos: number;
  gruppe: Gruppe;
  schluessel: string;
  bezeichnung: string;
  merkmal: string;
  menge: number;
  einheit: 'Stk' | 'm';
  artikelnr: string;
  einzelpreis_eur: number | null;
  gesamtpreis_eur: number | null;
}

export interface Stueckliste {
  positionen: Position[];
  summe_eur: number;
  ohnePreis: number;
}

const GRUPPEN_REIHE: Gruppe[] = ['Sammler', 'Abgänge', 'Pumpen', 'Armaturen', 'Messtechnik', 'Gestell', 'Zubehör', 'Dämmung'];

export function berechneStueckliste(v: Verteiler, aufbau: Aufbau = berechneAufbau(v)): Stueckliste {
  const roh = new Map<string, Omit<Position, 'pos' | 'artikelnr' | 'einzelpreis_eur' | 'gesamtpreis_eur'>>();
  const add = (gruppe: Gruppe, schluessel: string, bezeichnung: string, merkmal: string, menge: number, einheit: 'Stk' | 'm' = 'Stk') => {
    if (menge <= 0) return;
    const key = `${schluessel}|${bezeichnung}|${merkmal}`;
    const alt = roh.get(key);
    if (alt) alt.menge += menge;
    else roh.set(key, { gruppe, schluessel, bezeichnung, merkmal, menge, einheit });
  };

  const s = v.sammler;
  const dnS = aufbau.sammlerDn;
  const L = aufbau.sammlerLaenge_mm;
  const mat = s.material === 'edelstahl' ? 'Edelstahl' : 'Stahl';
  const profil = s.profil === 'kasten' ? `Kastenprofil ${aufbau.sammlerQuer_mm}×${aufbau.sammlerQuer_mm}` : `Rohr DN ${dnS}`;
  add('Sammler', `sammler-${s.profil}`, 'Sammler Vorlauf', `${profil}, ${mat}, L = ${Math.round(L)} mm`, 1);
  add('Sammler', `sammler-${s.profil}`, 'Sammler Rücklauf', `${profil}, ${mat}, L = ${Math.round(L)} mm`, 1);
  add('Sammler', s.profil === 'kasten' ? 'endplatte' : 'kloepperboden', s.profil === 'kasten' ? 'Endplatte' : 'Klöpperboden', s.profil === 'kasten' ? `${aufbau.sammlerQuer_mm}×${aufbau.sammlerQuer_mm}` : `DN ${dnS}`, 4);

  v.abgaenge.forEach((a, i) => {
    const dn = abgangDn(a);
    const stutzenL = Math.max(0, a.stutzenhoehe_mm - aufbau.sammlerQuer_mm / 2);
    add('Abgänge', 'rohr', 'Stahlrohr (Stutzen)', `DN ${dn}`, round3((2 * stutzenL) / 1000), 'm');
    add('Abgänge', 'flansch', 'Vorschweißflansch PN16', `DN ${dn}`, 2);
    const absperr = a.armaturen.absperrung;
    if (absperr === 'klappe') add('Armaturen', 'klappe', 'Absperrklappe mit Handhebel', `DN ${dn}`, 2);
    if (absperr === 'kugelhahn') add('Armaturen', 'kugelhahn', 'Kugelhahn', `DN ${dn}`, 2);
    // Absperrung oben am Anschluss (bzw. am Ende der Pumpengruppe), getrennte Position
    if (absperr !== 'keine') add('Armaturen', `${absperr}-anschluss`, absperr === 'klappe' ? 'Absperrklappe am Anschluss' : 'Kugelhahn am Anschluss', `DN ${dn}`, 2);
    if (a.armaturen.schmutzfaenger) add('Armaturen', 'schmutzfaenger', 'Schmutzfänger', `DN ${dn}`, 1);
    if (a.armaturen.entleerung) add('Armaturen', 'kfe', 'KFE-Hahn (Entleerung)', 'DN 15', 2);
    if (a.armaturen.waermemengenzaehler) add('Messtechnik', 'wmz', 'Wärmemengenzähler', `DN ${dn}`, 1);
    if (a.armaturen.thermometer) add('Messtechnik', 'thermometer', 'Thermometer mit Tauchhülse', '0–120 °C', 2);
    // Pumpengruppe am Boden: Manometer vor und hinter den Pumpen
    if (a.armaturen.manometer) add('Messtechnik', 'manometer', 'Manometer mit Absperrhahn', '0–10 bar', hatBodenGruppe(v, i) ? 2 : 1);
    if (a.pumpe) {
      const p = a.pumpe;
      const name = `${p.hersteller} ${p.modell}`.trim() || 'Pumpe';
      add('Pumpen', `pumpe:${name}`, p.doppelpumpe ? 'Doppelpumpe' : 'Umwälzpumpe',
        `${name}, DN ${p.anschluss_dn}, ${fmt(p.foerderhoehe_m)} m, ${p.leistung_W} W, BL ${p.baulaenge_mm} mm`, 1);
      if (p.mischer !== 'keiner') add('Armaturen', `mischer-${p.mischer}`, `${p.mischer === '3-wege' ? '3' : '4'}-Wege-Mischer mit Stellantrieb`, `DN ${dn}`, 1);
      if (p.ruecklaufanhebung && p.mischer === 'keiner') add('Armaturen', 'rla', 'Rücklaufanhebung (3-Wege-Ventil mit Stellantrieb)', `DN ${dn}`, 1);
      if (hatMischer(a)) add('Abgänge', 'rohr', 'Stahlrohr (Bypass)', `DN ${dn}`, round3(s.achsabstand_mm / 1000), 'm');
      if (hatBodenGruppe(v, i)) {
        // Pumpengruppe am Boden: je Strang Grundrahmen und zwei Absperrungen; Leitungen nur als Richtwert in der Zeichnung
        const straenge = p.doppelpumpe ? 2 : 1;
        add('Pumpen', 'grundrahmen', 'Grundrahmen für stehende Pumpe (Pumpengruppe am Boden)', '', straenge);
        if (absperr !== 'keine') add('Armaturen', `${absperr}-pumpenstrang`, absperr === 'klappe' ? 'Absperrklappe im Pumpenstrang' : 'Kugelhahn im Pumpenstrang', `DN ${dn}`, 2 * straenge);
        // Leitungen und Bögen der Gruppe aus der Zeichnung (Stutzen zählen oben schon mit)
        const eigene = aufbau.koerper.filter((k) => k.bauteil === a.id && (k.rolle === 'vorlauf' || k.rolle === 'ruecklauf'));
        const boegen = eigene.filter((k) => k.form === 'bogen').length;
        const rohrLaenge = eigene.reduce((sum, k) => sum + (k.art === 'zylinder' && !k.form ? k.laenge_mm : 0), 0);
        const stutzenL = 2 * Math.max(0, a.stutzenhoehe_mm - aufbau.sammlerQuer_mm / 2);
        if (rohrLaenge > stutzenL) add('Abgänge', 'rohr', 'Stahlrohr (Pumpengruppe, Richtwert aus der Zeichnung)', `DN ${dn}`, round3((rohrLaenge - stutzenL) / 1000), 'm');
        if (boegen) add('Abgänge', 'bogen', 'Rohrbogen 90° (Bauart 3D)', `DN ${dn}`, boegen);
        if (v.zubehoer.entluefter) add('Armaturen', 'abscheider', 'Luft- und Schlammabscheider (Entgasung im Netzrücklauf)', `DN ${dn}`, 1);
      }
    }
  });

  const hoehe = Math.max(0, s.achshoehe_mm - aufbau.sammlerQuer_mm / 2);
  const n = aufbau.fuesse_x_mm.length * 2;
  if (s.befestigung === 'wandkonsole') {
    const tiefe = s.achsabstand_mm + aufbau.sammlerQuer_mm + KONSOLE_WANDABSTAND_mm;
    add('Gestell', 'konsole', 'Wandkonsole Vierkantrohr 60×60 mit Ankerplatte', `L = ${Math.round(tiefe)} mm`, aufbau.fuesse_x_mm.length);
    add('Gestell', 'duebel', 'Schwerlastanker (Satz je Konsole)', 'M12', aufbau.fuesse_x_mm.length);
  } else if (s.befestigung === 'rahmen') {
    add('Gestell', 'stuetze', 'Stütze Vierkantrohr 80×80', `H = ${Math.round(Math.max(0, hoehe - RAHMEN_PROFIL_mm))} mm`, n);
    add('Gestell', 'rahmen', 'Grundrahmen U-Profil 80', '', round3((2 * aufbau.sammlerLaenge_mm + aufbau.fuesse_x_mm.length * (s.achsabstand_mm + RAHMEN_PROFIL_mm)) / 1000), 'm');
  } else {
    add('Gestell', 'stuetze', 'Stütze Vierkantrohr 80×80', `H = ${Math.round(hoehe)} mm`, n);
    add('Gestell', 'fussplatte', 'Fußplatte mit Dübel', '160×160×12', n);
  }

  const z = v.zubehoer;
  // mit Pumpengruppe am Boden sitzt die Entgasung als Abscheider im Netzrücklauf (siehe Abgang), sonst Entlüfter am Sammler
  if (z.entluefter && !v.abgaenge.some((_, i) => hatBodenGruppe(v, i))) add('Zubehör', 'entluefter', 'Schnellentlüfter mit Absperrung', 'DN 15', 1);
  if (z.entleerung) add('Zubehör', 'kfe', 'KFE-Hahn (Entleerung)', 'DN 15', 2);
  if (z.thermometerSammler) add('Messtechnik', 'thermometer', 'Thermometer mit Tauchhülse', '0–120 °C', 2);
  if (z.manometerSammler) add('Messtechnik', 'manometer', 'Manometer mit Absperrhahn', '0–10 bar', 1);
  if (z.hydraulischeWeiche && z.weicheBauart === 'notweiche') add('Zubehör', 'notweiche', 'Notweiche (Bypass zwischen den Sammlern mit Absperrklappe, normal zu)', `DN ${notweicheDn(v)}`, 1);
  else if (z.hydraulischeWeiche) add('Zubehör', 'weiche', 'Hydraulische Weiche', `DN ${berechneWeiche(v).gewaehlt.dn}, Anschluss DN ${dnS}`, 1);
  if (z.druckhaltung) {
    add('Zubehör', 'druckhaltung-anschluss', 'Anschluss Druckhaltung mit Kappenventil', `DN ${DRUCKHALTUNG_DN}`, 1);
    add('Zubehör', 'mag', 'Membran-Ausdehnungsgefäß', 'Größe nach Berechnung', 1);
  }

  if (v.daemmung.aktiv && v.daemmung.dicke_mm > 0) {
    add('Dämmung', 'daemmung', 'Dämmung Sammler', `${v.daemmung.dicke_mm} mm`, round3((2 * L) / 1000), 'm');
    const stutzen = v.abgaenge.reduce((sum, a) => sum + 2 * a.stutzenhoehe_mm, 0);
    add('Dämmung', 'daemmung-stutzen', 'Dämmung Stutzen', `${v.daemmung.dicke_mm} mm`, round3(stutzen / 1000), 'm');
  }

  const liste = [...roh.values()].sort((a, b) => GRUPPEN_REIHE.indexOf(a.gruppe) - GRUPPEN_REIHE.indexOf(b.gruppe));
  let summe = 0;
  let ohnePreis = 0;
  const positionen: Position[] = liste.map((p, i) => {
    const art = artikel(`${p.schluessel}|${p.merkmal}`) ?? artikel(p.schluessel);
    const ep = art?.preis_eur ?? null;
    const gp = ep === null ? null : round2(ep * p.menge);
    if (gp === null) ohnePreis++;
    else summe += gp;
    return { ...p, pos: (i + 1) * 10, artikelnr: art?.artikelnr ?? '', einzelpreis_eur: ep, gesamtpreis_eur: gp };
  });
  return { positionen, summe_eur: round2(summe), ohnePreis };
}

function round2(x: number) { return Math.round(x * 100) / 100; }
function round3(x: number) { return Math.round(x * 1000) / 1000; }
function fmt(x: number) { return String(x).replace('.', ','); }

/** CSV für Excel (Semikolon, deutsches Komma, UTF-8 mit BOM). Formel-Einschleusung wird entschärft. */
export function stuecklisteCsv(st: Stueckliste, kopf: { projekt: string; verteiler: string }): string {
  const zelle = (x: string | number | null) => {
    if (x === null) return '';
    let t = typeof x === 'number' ? String(x).replace('.', ',') : x;
    if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
    return /[;"\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const zeilen = [
    ['Projekt', kopf.projekt], ['Verteiler', kopf.verteiler], [],
    ['Pos', 'Gruppe', 'Bezeichnung', 'Merkmal', 'Menge', 'Einheit', 'Artikelnr.', 'Einzelpreis €', 'Gesamtpreis €'],
    ...st.positionen.map((p) => [p.pos, p.gruppe, p.bezeichnung, p.merkmal, p.menge, p.einheit, p.artikelnr, p.einzelpreis_eur, p.gesamtpreis_eur]),
    [], ['', '', 'Summe (ohne Positionen ohne Preis)', '', '', '', '', '', st.summe_eur],
  ];
  return '\uFEFF' + zeilen.map((z) => z.map(zelle).join(';')).join('\r\n') + '\r\n';
}
