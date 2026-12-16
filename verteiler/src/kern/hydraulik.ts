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
