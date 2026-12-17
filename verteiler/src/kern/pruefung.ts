/** Prüfungen: Platzbedarf, Kollision mit Raum, Abstände, Dimensionen. Liefert Hinweise, ändert nichts. */
import type { Verteiler } from './modell';
import type { Aufbau } from './aufbau';
import { hatBodenGruppe } from './aufbau';
import { abgangVolumenstrom, geschwindigkeit_m_s, sammlerVolumenstrom } from './hydraulik';
import { MIN_BODENFREIHEIT_mm, MIN_DECKENFREIHEIT_mm, V_MAX_ABGANG_m_s, V_MAX_SAMMLER_m_s } from './masse';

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
  });
  return h;
}
