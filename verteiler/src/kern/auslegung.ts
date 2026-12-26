/**
 * Hydraulische Auslegung als Richtwert: Mischventil (kv, kvs, Autorität), Druckverlust je Abgang gegen die
 * Pumpe. Die Weiche steht in weiche.ts. Grundlage: Briefing „Heizkreisverteiler für Heizhaus“ vom 26.12.2026.
 * Fehlende Angaben (Netz, Zähler) werden nie als 0 gewertet, sondern als „fehlt“ gemeldet.
 */
import type { Aufbau } from './aufbau';
import { hatBodenGruppe } from './aufbau';
import { abgangVolumenstrom, druckgefaelle_Pa_m, geschwindigkeit_m_s, RHO_kg_m3 } from './hydraulik';
import {
  AUTORITAET_MIN, G_m_s2, KVS_REIHE, VENTIL_DP_MAX_kPa, VENTIL_DP_MIN_kPa, ZETA,
} from './masse';
import type { Abgang, Verteiler } from './modell';

// ---------- Mischventil ----------

/** Druckverlust in kPa bei Volumenstrom (m³/h) und kv-Wert: Δp = (V̇/kv)² bar */
export function ventilverlust_kPa(volumenstrom: number, kv: number): number {
  return kv > 0 ? (volumenstrom / kv) ** 2 * 100 : 0;
}

/** Nötiger kv-Wert in m³/h: kv = V̇ / √Δp (Δp in bar) */
export function kvWert(volumenstrom: number, dp_kPa: number): number {
  return dp_kPa > 0 ? volumenstrom / Math.sqrt(dp_kPa / 100) : 0;
}

/** Ventilautorität: Anteil des Ventils am Druckverlust der mengenvariablen Strecke (einschließlich Ventil) */
export function ventilautoritaet(ventil_kPa: number, strecke_kPa: number): number {
  const summe = ventil_kPa + strecke_kPa;
  return summe > 0 ? ventil_kPa / summe : 0;
}

/** Größter kvs-Wert der Reihe, der Mindestdruckverlust und Mindestautorität zugleich einhält; null = keiner passt. */
export function kvsVorschlag(volumenstrom: number, strecke_kPa: number): number | null {
  if (!(volumenstrom > 0)) return null;
  const noetig_kPa = Math.max(VENTIL_DP_MIN_kPa, (AUTORITAET_MIN / (1 - AUTORITAET_MIN)) * strecke_kPa);
  // kleine Toleranz, damit ein Wert genau auf der Grenze nicht an der Rechengenauigkeit scheitert
  const passend = KVS_REIHE.filter((k) => ventilverlust_kPa(volumenstrom, k) >= noetig_kPa * (1 - 1e-9));
  if (!passend.length) return null;
  const kvs = Math.max(...passend);
  // Volumenstrom größer, als die Reihe hergibt: nichts vorschlagen statt eines viel zu kleinen Ventils
  if (kvs === Math.max(...KVS_REIHE) && ventilverlust_kPa(volumenstrom, kvs) > Math.max(VENTIL_DP_MAX_kPa, noetig_kPa * 2.6)) return null;
  return kvs;
}

/** Hat der Abgang ein Regelventil (Mischer oder Rücklaufanhebung)? */
export const hatRegelventil = (a: Abgang) => !!a.pumpe && (a.pumpe.mischer !== 'keiner' || a.pumpe.ruecklaufanhebung);

// ---------- Druckverlust je Abgang ----------

export interface VentilErgebnis {
  /** nötiger kv-Wert für Mindestdruckverlust und Mindestautorität */
  kv_noetig: number;
  vorschlag: number | null;
  /** gerechneter Wert: Eingabe, sonst Vorschlag */
  kvs: number | null;
  verlust_kPa: number;
  strecke_kPa: number;
  /** Strecke nicht eingetragen: geschätzt aus dem Rohr am Verteiler */
  strecke_geschaetzt: boolean;
  /** nur beim 3-Wege-Ventil sinnvoll, sonst null */
  autoritaet: number | null;
}

export interface KreisErgebnis {
  volumenstrom_m3h: number;
  rohr_kPa: number;
  einzel_kPa: number;
  ventil: VentilErgebnis | null;
  /** null = Zähler vorhanden, Druckverlust nicht eingetragen; 0 = kein Zähler */
  zaehler_kPa: number | null;
  /** null = nicht eingetragen */
  netz_kPa: number | null;
  /** Summe der bekannten Anteile */
  summe_kPa: number;
  /** nötige Förderhöhe für die bekannten Anteile */
  foerderhoehe_m: number;
  /** was für ein Urteil über die Pumpe noch fehlt */
  fehlt: string[];
}

export const kPaInMeter = (kPa: number) => (kPa * 1000) / (RHO_kg_m3 * G_m_s2);

export function berechneKreis(v: Verteiler, auf: Aufbau, i: number): KreisErgebnis | null {
  const a = v.abgaenge[i];
  const q = abgangVolumenstrom(a);
  if (a.art === 'reserve' || !(q > 0)) return null;
  const dn = auf.abgaenge[i].dn;
  const w = geschwindigkeit_m_s(q, dn);
  const staudruck_kPa = (RHO_kg_m3 * w * w) / 2 / 1000;
  const boden = hatBodenGruppe(v, i);

  // Rohr: Vor- und Rücklaufstutzen; bei der Pumpengruppe am Boden die gezeichneten Leitungen
  let laenge_mm = 2 * Math.max(0, a.stutzenhoehe_mm - auf.sammlerQuer_mm / 2);
  let zeta = ZETA.sammler_aus + ZETA.sammler_ein;
  const ar = a.armaturen;
  // je Strang am Sammler und am Anschluss (wie in der Stückliste)
  let absperrungen = 4;
  if (boden) {
    const eigene = auf.koerper.filter((k) => k.bauteil === a.id && (k.rolle === 'vorlauf' || k.rolle === 'ruecklauf'));
    laenge_mm = Math.max(laenge_mm, eigene.reduce((s, k) => s + (k.art === 'zylinder' && !k.form ? k.laenge_mm : 0), 0));
    zeta += eigene.filter((k) => k.form === 'bogen').length * ZETA.bogen;
    absperrungen += 2;
    if (v.zubehoer.entluefter) zeta += ZETA.abscheider;
  }
  if (ar.absperrung !== 'keine') zeta += absperrungen * ZETA[ar.absperrung];
  if (ar.schmutzfaenger) zeta += ZETA.schmutzfaenger;
  const rohr_kPa = (druckgefaelle_Pa_m(q, dn) * laenge_mm) / 1e6;
  const einzel_kPa = zeta * staudruck_kPa;

  const h = a.hydraulik ?? {};
  let ventil: VentilErgebnis | null = null;
  if (hatRegelventil(a)) {
    const strecke_kPa = h.strecke_kPa ?? rohr_kPa + einzel_kPa;
    const vorschlag = kvsVorschlag(q, strecke_kPa);
    const kvs = h.kvs ?? vorschlag;
    const verlust_kPa = kvs === null ? 0 : ventilverlust_kPa(q, kvs);
    ventil = {
      kv_noetig: kvWert(q, Math.max(VENTIL_DP_MIN_kPa, (AUTORITAET_MIN / (1 - AUTORITAET_MIN)) * strecke_kPa)),
      vorschlag, kvs, verlust_kPa, strecke_kPa, strecke_geschaetzt: h.strecke_kPa === undefined,
      autoritaet: kvs === null || a.pumpe?.mischer === '4-wege' ? null : ventilautoritaet(verlust_kPa, strecke_kPa),
    };
  }
  const zaehler_kPa = ar.waermemengenzaehler ? h.zaehler_kPa ?? null : 0;
  const netz_kPa = h.netz_kPa ?? null;
  const fehlt: string[] = [];
  if (netz_kPa === null) fehlt.push('Druckverlust außerhalb des Verteilers');
  if (zaehler_kPa === null) fehlt.push('Druckverlust des Wärmemengenzählers');
  if (ventil && ventil.kvs === null) fehlt.push('kvs-Wert des Ventils');
  const summe_kPa = rohr_kPa + einzel_kPa + (ventil?.verlust_kPa ?? 0) + (zaehler_kPa ?? 0) + (netz_kPa ?? 0);
  return { volumenstrom_m3h: q, rohr_kPa, einzel_kPa, ventil, zaehler_kPa, netz_kPa, summe_kPa, foerderhoehe_m: kPaInMeter(summe_kPa), fehlt };
}
