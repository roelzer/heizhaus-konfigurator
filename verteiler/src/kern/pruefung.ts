/** Prüfungen: Platzbedarf, Kollision mit Raum, Abstände, Dimensionen. Liefert Hinweise, ändert nichts. */
import type { Verteiler } from './modell';
import type { Aufbau } from './aufbau';
import { hatBodenGruppe } from './aufbau';
import { abgangVolumenstrom, geschwindigkeit_m_s, sammlerVolumenstrom } from './hydraulik';
import { berechneKreis } from './auslegung';
import { berechneWeiche, hatWeichenbehaelter } from './weiche';
import { AUTORITAET_MIN, VENTIL_DP_MAX_kPa, V_MAX_WEICHE_m_s, MIN_BODENFREIHEIT_mm, MIN_DECKENFREIHEIT_mm, V_MAX_ABGANG_m_s, V_MAX_SAMMLER_m_s } from './masse';

const komma = (x: number, n = 1) => x.toLocaleString('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n });

const kvsText = (x: number) => x.toLocaleString('de-DE', { maximumFractionDigits: 2 });

export type Stufe = 'fehler' | 'warnung' | 'hinweis';
export interface Hinweis { stufe: Stufe; bauteil: string | null; text: string }

const mm = (x: number) => `${Math.round(x).toLocaleString('de-DE')} mm`;
const ms = (x: number) => `${x.toFixed(2).replace('.', ',')} m/s`;

export function pruefe(v: Verteiler, auf: Aufbau): Hinweis[] {
  const h: Hinweis[] = [];
  const daemm = v.daemmung.aktiv ? v.daemmung.dicke_mm : 0;
  // Dämmung ist als eigener Körper schon in auf.max enthalten
  const oben = auf.max[1];
  const frei = v.raum.hoehe_mm - oben;
  if (frei < 0) h.push({ stufe: 'fehler', bauteil: null, text: `Verteiler ist ${mm(-frei)} höher als der Raum (${mm(oben)} bei ${mm(v.raum.hoehe_mm)} Raumhöhe).` });
  else if (frei < MIN_DECKENFREIHEIT_mm) h.push({ stufe: 'warnung', bauteil: null, text: `Nur ${mm(frei)} bis zur Decke – empfohlen sind mindestens ${mm(MIN_DECKENFREIHEIT_mm)} zum Montieren und Entlüften.` });

  const breite = auf.max[0] - auf.min[0];
  if (breite > v.raum.wandlaenge_mm) h.push({ stufe: 'fehler', bauteil: null, text: `Verteiler ist ${mm(breite)} lang, an der Wand sind nur ${mm(v.raum.wandlaenge_mm)} frei.` });

  const unterkante = v.sammler.achshoehe_mm - auf.sammlerQuer_mm / 2 - daemm;
  if (unterkante < MIN_BODENFREIHEIT_mm) h.push({ stufe: 'warnung', bauteil: 'sammler-vl', text: `Sammler-Unterkante ${mm(unterkante)} über Boden – empfohlen mindestens ${mm(MIN_BODENFREIHEIT_mm)} (Entleerung, Reinigung).` });

  if (auf.min[1] < 0) h.push({ stufe: 'fehler', bauteil: null, text: `Ein Abgang nach unten reicht ${mm(-auf.min[1])} unter den Fußboden.` });

  const vS = sammlerVolumenstrom(v);
  const geschwS = geschwindigkeit_m_s(vS, auf.sammlerDn);
  if (geschwS > V_MAX_SAMMLER_m_s) h.push({ stufe: 'warnung', bauteil: 'sammler-vl', text: v.sammler.dn !== null ? `Sammler DN ${auf.sammlerDn}: ${ms(geschwS)} – Vorschlag höchstens ${ms(V_MAX_SAMMLER_m_s)}.` : `Sammler: auch mit der größten Nennweite DN ${auf.sammlerDn} sind es ${ms(geschwS)} (Vorschlag höchstens ${ms(V_MAX_SAMMLER_m_s)}). Zwei Sammler oder größeres Profil prüfen.` });

  v.abgaenge.forEach((a, i) => {
    const lage = auf.abgaenge[i];
    if (i > 0 && lage.abstand_mm < lage.mindestabstand_mm) h.push({ stufe: 'fehler', bauteil: a.id, text: `„${a.name}“: Abstand ${mm(lage.abstand_mm)} zum vorigen Abgang, nötig sind ${mm(lage.mindestabstand_mm)} (Flansche/Pumpen stoßen an).` });
    const stutzen = a.stutzenhoehe_mm - auf.sammlerQuer_mm / 2;
    if (lage.einbaulaenge_mm > stutzen) h.push({ stufe: 'warnung', bauteil: a.id, text: `„${a.name}“: Einbauten brauchen ${mm(lage.einbaulaenge_mm)}, der Stutzen hat nur ${mm(stutzen)}. Stutzenhöhe vergrößern.` });
    if (lage.dn > auf.sammlerDn) h.push({ stufe: 'warnung', bauteil: a.id, text: `„${a.name}“: DN ${lage.dn} ist größer als der Sammler (DN ${auf.sammlerDn}).` });
    const q = abgangVolumenstrom(a);
    const geschw = geschwindigkeit_m_s(q, lage.dn);
    if (geschw > V_MAX_ABGANG_m_s) h.push({ stufe: 'warnung', bauteil: a.id, text: a.dn !== null ? `„${a.name}“: DN ${lage.dn} ergibt ${ms(geschw)} – Vorschlag höchstens ${ms(V_MAX_ABGANG_m_s)}.` : `„${a.name}“: auch mit der größten Nennweite DN ${lage.dn} sind es ${ms(geschw)} (Vorschlag höchstens ${ms(V_MAX_ABGANG_m_s)}).` });
    if (a.art !== 'reserve' && !(a.leistung_kW > 0)) h.push({ stufe: 'hinweis', bauteil: a.id, text: `„${a.name}“: keine Leistung eingetragen, Nennweite und Volumenstrom fehlen.` });
    if (a.pumpe?.aufstellung === 'boden' && !hatBodenGruppe(v, i)) h.push({ stufe: 'hinweis', bauteil: a.id, text: `„${a.name}“: Pumpengruppe am Boden geht nur am ersten oder letzten Abgang mit Anschluss oben (bzw. nur an einem) – die Pumpe sitzt im Stutzen.` });
    if (a.pumpe && a.pumpe.anschluss_dn !== lage.dn) h.push({ stufe: 'hinweis', bauteil: a.id, text: `„${a.name}“: Pumpe hat DN ${a.pumpe.anschluss_dn}, Abgang DN ${lage.dn} – Reduzierung nötig.` });
    pruefeKreis(v, auf, i, h);
  });
  if (hatWeichenbehaelter(v)) pruefeWeiche(v, h);
  return h;
}

/** Mischventil und Pumpe eines Abgangs */
function pruefeKreis(v: Verteiler, auf: Aufbau, i: number, h: Hinweis[]) {
  const a = v.abgaenge[i];
  const k = berechneKreis(v, auf, i);
  if (!k) return;
  const ventil = k.ventil;
  if (ventil) {
    if (ventil.kvs === null) h.push({ stufe: 'warnung', bauteil: a.id, text: `„${a.name}“: Für ${komma(k.volumenstrom_m3h, 2)} m³/h passt kein Ventil der üblichen kvs-Reihe. Ventil mit dem Hersteller auslegen und kvs-Wert eintragen.` });
    else {
      if (ventil.autoritaet !== null && ventil.autoritaet < AUTORITAET_MIN * (1 - 1e-9)) h.push({ stufe: 'warnung', bauteil: a.id, text: `„${a.name}“: Ventilautorität ${komma(ventil.autoritaet, 2)} mit kvs ${kvsText(ventil.kvs)} – mindestens ${komma(AUTORITAET_MIN)} nötig, sonst regelt der Mischer schlecht. ${ventil.vorschlag === null ? 'Ventil mit dem Hersteller auslegen.' : `Vorschlag: kvs ${kvsText(ventil.vorschlag)}.`}` });
      if (ventil.verlust_kPa > VENTIL_DP_MAX_kPa) h.push({ stufe: 'warnung', bauteil: a.id, text: `„${a.name}“: Ventil mit kvs ${kvsText(ventil.kvs)} hat ${komma(ventil.verlust_kPa)} kPa Druckverlust (Richtwert höchstens ${VENTIL_DP_MAX_kPa} kPa).` });
    }
  }
  if (!a.pumpe) return;
  const hoehe = a.pumpe.foerderhoehe_m;
  if (hoehe < k.foerderhoehe_m) h.push({ stufe: 'warnung', bauteil: a.id, text: `„${a.name}“: Pumpe fördert ${komma(hoehe)} m, nötig sind ${k.fehlt.length ? 'schon ohne die fehlenden Angaben' : 'rund'} ${komma(k.foerderhoehe_m)} m (${komma(k.summe_kPa)} kPa).` });
  else if (k.fehlt.length) h.push({ stufe: 'hinweis', bauteil: a.id, text: `„${a.name}“: Pumpe noch nicht geprüft, es fehlt: ${k.fehlt.join(', ')}.` });
}

function pruefeWeiche(v: Verteiler, h: Hinweis[]) {
  const w = berechneWeiche(v);
  if (!(w.volumenstrom_m3h > 0)) return;
  if (w.geschwindigkeit_m_s > V_MAX_WEICHE_m_s * (1 + 1e-9)) {
    h.push({ stufe: 'warnung', bauteil: 'weiche', text: `Hydraulische Weiche DN ${w.gewaehlt.dn}: ${ms(w.geschwindigkeit_m_s)} bei ${komma(w.volumenstrom_m3h, 2)} m³/h, empfohlen höchstens ${ms(V_MAX_WEICHE_m_s)}. ${w.vorschlag ? `Vorschlag: DN ${w.vorschlag.dn}.` : `Nötig sind innen ${mm(Math.ceil(w.durchmesser_noetig_mm))}, größer als die Rohrreihe. Weiche beim Hersteller auslegen lassen.`}` });
  }
  // ein Puffer kann die Spitze decken, dann keine Aussage
  const puffer = v.abgaenge.some((a) => a.art === 'puffer');
  if (!puffer && w.erzeuger_m3h > 0 && w.verbraucher_m3h > w.erzeuger_m3h) h.push({ stufe: 'hinweis', bauteil: 'weiche', text: `Hydraulische Weiche: Die Verbraucher ziehen ${komma(w.verbraucher_m3h, 2)} m³/h, die Erzeuger liefern ${komma(w.erzeuger_m3h, 2)} m³/h. Bei Volllast mischt sich Rücklauf in den Vorlauf, die Vorlauftemperatur sinkt.` });
}
