// Verteiler-Teil der Projektdatei im Browser-Speicher (gleiche Adresse wie der Verteiler-Konfigurator).
// Speichern: das zuletzt im Verteiler geöffnete Projekt kommt mit in die Projektdatei.
// Öffnen: der Verteiler aus der Datei wird dort abgelegt und als „zuletzt geöffnet“ gemerkt, damit der Reiter
// „Verteiler“ ihn zeigt. Ein vorhandenes Projekt mit anderem Inhalt wird nie überschrieben, sondern bekommt
// eine Kopie daneben. Beide Wege laufen nur auf Klick (A8: beim Bearbeiten bleibt der Speicher unberührt).
import { LETZTES_PROJEKT_SCHLUESSEL } from './reiter.js';

/** Projektspeicher des Verteiler-Konfigurators (verteiler/src/daten/ablage.ts). */
export const VERTEILER_PROJEKTE_SCHLUESSEL = 'verteiler-konfigurator:projekte:v1';
/** Wie im Verteiler; „__proto__“ & Co. sind ausgeschlossen (keine Objekt-Sonderschlüssel als Id). */
const PROJEKT_ID = /^(?!__)[\w-]{1,64}$/;

/** Liest den Projektspeicher roh; null, wenn er fehlt; wirft, wenn er beschädigt ist (dann nichts anfassen). */
function liesSpeicher(speicher) {
  const text = speicher.getItem(VERTEILER_PROJEKTE_SCHLUESSEL);
  if (text === null) return null;
  const roh = JSON.parse(text);
  if (roh === null || typeof roh !== 'object' || Array.isArray(roh)) throw new Error('Projektspeicher beschädigt');
  return roh;
}

/**
 * Das zuletzt im Verteiler geöffnete Projekt (roh, wie der Verteiler es ablegt) oder null.
 * @param {Pick<Storage, 'getItem'> | null} speicher
 * @returns {object | null}
 */
export function letztesVerteilerProjekt(speicher) {
  if (!speicher) return null;
  try {
    const id = speicher.getItem(LETZTES_PROJEKT_SCHLUESSEL);
    if (!id || !PROJEKT_ID.test(id)) return null;
    const projekte = liesSpeicher(speicher)?.projekte;
    const projekt = projekte && Object.hasOwn(projekte, id) ? projekte[id] : null;
    if (!projekt || typeof projekt !== 'object' || !projekt.verteiler || typeof projekt.verteiler !== 'object') return null;
    return { ...projekt, id };
  } catch {
    return null;
  }
}

/**
 * Legt den Verteiler aus einer Projektdatei im Verteiler-Speicher ab.
 * @param {{ id: string | null, name: string, kunde: string, ort: string, notiz: string, version: number, verteiler: object }} v
 * @param {Pick<Storage, 'getItem' | 'setItem'> | null} speicher
 * @param {Date} jetzt
 * @returns {{ ok: true, id: string, kopie: boolean } | { ok: false }}
 */
export function legeVerteilerAb(v, speicher, jetzt) {
  if (!speicher) return { ok: false };
  try {
    const roh = liesSpeicher(speicher) ?? {};
    const projekte = roh.projekte && typeof roh.projekte === 'object' ? roh.projekte : {};
    const staende = roh.staende && typeof roh.staende === 'object' ? roh.staende : {};
    const eintrag = {
      name: v.name || 'Projekt', kunde: v.kunde, ort: v.ort, notiz: v.notiz,
      verteiler: v.verteiler, version: v.version, geaendert_am: jetzt.toISOString(), geaendert_von: 'Projektdatei',
    };
    let id = v.id ?? `p${jetzt.getTime().toString(36)}`;
    let kopie = false;
    const vorhanden = Object.hasOwn(projekte, id) ? projekte[id] : null;
    if (vorhanden && JSON.stringify(vorhanden.verteiler) === JSON.stringify(v.verteiler)) {
      speicher.setItem(LETZTES_PROJEKT_SCHLUESSEL, id);
      return { ok: true, id, kopie: false };
    }
    if (vorhanden) {
      // Dieselbe Datei schon einmal als Kopie geöffnet? Dann diese Kopie nehmen statt einer weiteren.
      const gleicheKopie = Object.keys(projekte).find((k) => k.startsWith(`${id.slice(0, 50)}-d`)
        && JSON.stringify(projekte[k]?.verteiler) === JSON.stringify(v.verteiler));
      if (gleicheKopie !== undefined) {
        speicher.setItem(LETZTES_PROJEKT_SCHLUESSEL, gleicheKopie);
        return { ok: true, id: gleicheKopie, kopie: true };
      }
      id = `${id.slice(0, 50)}-d${jetzt.getTime().toString(36)}`;
      eintrag.name = `${eintrag.name} (aus Datei)`.slice(0, 120);
      kopie = true;
    }
    projekte[id] = { ...eintrag, id };
    if (!Array.isArray(staende[id])) staende[id] = [];
    speicher.setItem(VERTEILER_PROJEKTE_SCHLUESSEL, JSON.stringify({ ...roh, projekte, staende }));
    speicher.setItem(LETZTES_PROJEKT_SCHLUESSEL, id);
    return { ok: true, id, kopie };
  } catch {
    return { ok: false };
  }
}
