/** Hydraulische Weiche (Behälter): Größe nach Volumenstrom und Höchstgeschwindigkeit. Richtwert. */
import { abgangVolumenstrom, sammlerVolumenstrom } from './hydraulik';
import { V_MAX_WEICHE_m_s, WEICHE_REIHE, type WeicheMass } from './masse';
import type { Abgang, Verteiler } from './modell';

export const hatWeichenbehaelter = (v: Verteiler) => v.zubehoer.hydraulischeWeiche && v.zubehoer.weicheBauart !== 'notweiche';

export const weicheInnen_mm = (m: WeicheMass) => m.aussen_mm - 2 * m.wand_mm;

export function weicheGeschwindigkeit_m_s(volumenstrom: number, m: WeicheMass): number {
  const d_m = weicheInnen_mm(m) / 1000;
  return volumenstrom / 3600 / ((Math.PI * d_m * d_m) / 4);
}

export interface WeicheErgebnis {
  /** größere Seite aus Erzeugern und Verbrauchern (Puffer zählt wie beim Sammler auf beiden Seiten) */
  volumenstrom_m3h: number;
  erzeuger_m3h: number;
  verbraucher_m3h: number;
  durchmesser_noetig_mm: number;
  /** null = auch die größte Weiche der Reihe reicht nicht */
  vorschlag: WeicheMass | null;
  /** gezeichnete Weiche: Eingabe, sonst Vorschlag, sonst die größte */
  gewaehlt: WeicheMass;
  geschwindigkeit_m_s: number;
}

export function berechneWeiche(v: Verteiler): WeicheErgebnis {
  const q = sammlerVolumenstrom(v);
  const summe = (art: Abgang['art']) => v.abgaenge.filter((a) => a.art === art).reduce((s, a) => s + abgangVolumenstrom(a), 0);
  const reihe = [...WEICHE_REIHE].sort((a, b) => a.dn - b.dn);
  const vorschlag = reihe.find((m) => weicheGeschwindigkeit_m_s(q, m) <= V_MAX_WEICHE_m_s) ?? null;
  const gewaehlt = reihe.find((m) => m.dn === v.zubehoer.weicheDn) ?? vorschlag ?? reihe[reihe.length - 1];
  return {
    volumenstrom_m3h: q, erzeuger_m3h: summe('erzeuger'), verbraucher_m3h: summe('verbraucher'),
    durchmesser_noetig_mm: Math.sqrt((4 * (q / 3600)) / (Math.PI * V_MAX_WEICHE_m_s)) * 1000,
    vorschlag, gewaehlt, geschwindigkeit_m_s: weicheGeschwindigkeit_m_s(q, gewaehlt),
  };
}
