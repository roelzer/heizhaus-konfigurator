/** Hydraulische Grundwerte (Phase 1: nur Vorschlag, Fachregeln folgen in Phase 3). */
import { DN_REIHE, type Abgang, type Nennweite, type Verteiler } from './modell';
import { ROHR, V_MAX_ABGANG_m_s, V_MAX_SAMMLER_m_s, WASSER_RHO_C_kWh_m3K } from './masse';

/** Volumenstrom in m³/h aus Leistung (kW) und Spreizung (K): V = Q / (ρ·c·ΔT) */
export function volumenstrom_m3h(leistung_kW: number, spreizung_K: number): number {
  if (!(leistung_kW > 0) || !(spreizung_K > 0)) return 0;
  return leistung_kW / (WASSER_RHO_C_kWh_m3K * spreizung_K);
}

export function innendurchmesser_mm(dn: Nennweite): number {
  const r = ROHR[dn];
  return r.aussen_mm - 2 * r.wand_mm;
}

/** Fließgeschwindigkeit in m/s */
export function geschwindigkeit_m_s(volumenstrom: number, dn: Nennweite): number {
  const d_m = innendurchmesser_mm(dn) / 1000;
  const flaeche_m2 = (Math.PI * d_m * d_m) / 4;
  return volumenstrom / 3600 / flaeche_m2;
}

/** Kleinste Nennweite, bei der die Geschwindigkeit höchstens v_max ist (größte DN, wenn keine reicht). */
export function dnVorschlag(volumenstrom: number, vMax: number): Nennweite {
  for (const dn of DN_REIHE) {
    if (geschwindigkeit_m_s(volumenstrom, dn) <= vMax) return dn;
  }
  return DN_REIHE[DN_REIHE.length - 1];
}

export function abgangVolumenstrom(a: Abgang): number {
  return volumenstrom_m3h(a.leistung_kW, a.spreizung_K);
}

export function abgangDn(a: Abgang): Nennweite {
  return a.dn ?? dnVorschlag(abgangVolumenstrom(a), V_MAX_ABGANG_m_s);
}

/**
 * Volumenstrom im Sammler: die größere Seite aus Erzeugern und Verbrauchern.
 * Annahme: Puffer zählt auf beiden Seiten mit (er kann laden und entladen), Reserve zählt nicht.
 */
export function sammlerVolumenstrom(v: Verteiler): number {
  let erzeuger = 0;
  let verbraucher = 0;
  for (const a of v.abgaenge) {
    const q = abgangVolumenstrom(a);
    if (a.art === 'erzeuger') erzeuger += q;
    else if (a.art === 'verbraucher') verbraucher += q;
    else if (a.art === 'puffer') {
      erzeuger += q;
      verbraucher += q;
    }
  }
  return Math.max(erzeuger, verbraucher);
}

export function sammlerDn(v: Verteiler): Nennweite {
  return v.sammler.dn ?? dnVorschlag(sammlerVolumenstrom(v), V_MAX_SAMMLER_m_s);
}

/** Annahme: Rauheit Stahlrohr 0,045 mm, Wasser 70 °C (ν = 0,41·10⁻⁶ m²/s, ρ = 978 kg/m³). Nur als Richtwert. */
const RAUHEIT_mm = 0.045;
const NU_m2_s = 0.41e-6;
export const RHO_kg_m3 = 978;

/** Druckgefälle R in Pa/m (Darcy-Weisbach, Reibungszahl nach Swamee-Jain; laminar 64/Re) */
export function druckgefaelle_Pa_m(volumenstrom: number, dn: Nennweite): number {
  const v = geschwindigkeit_m_s(volumenstrom, dn);
  if (v <= 0) return 0;
  const d = innendurchmesser_mm(dn) / 1000;
  const re = (v * d) / NU_m2_s;
  const lambda = re < 2300 ? 64 / re : 0.25 / Math.log10(RAUHEIT_mm / 1000 / (3.7 * d) + 5.74 / re ** 0.9) ** 2;
  return (lambda / d) * (RHO_kg_m3 * v * v) / 2;
}
