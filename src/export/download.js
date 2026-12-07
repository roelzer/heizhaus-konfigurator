// Die Objekt-Adresse muss den Download überleben; manche Browser lesen die Datei erst nach dem Klick.
const ADRESSE_FREIGEBEN_NACH_ms = 10000;

const zweistellig = (zahl) => String(zahl).padStart(2, '0');

/**
 * Dateiname `heizhaus_<X>x<Z>_JJJJ-MM-TT-HHMM.<art>` in Ortszeit, ohne Projektname
 * (der Projektname ist fremder Text und gehört nicht in einen Dateinamen).
 * @param {'png'|'pdf'} art
 * @param {number} rasterX
 * @param {number} rasterZ
 * @param {Date} datum
 * @returns {string}
 */
export function exportDateiname(art, rasterX, rasterZ, datum) {
  const tag = `${datum.getFullYear()}-${zweistellig(datum.getMonth() + 1)}-${zweistellig(datum.getDate())}`;
  const uhrzeit = `${zweistellig(datum.getHours())}${zweistellig(datum.getMinutes())}`;
  return `heizhaus_${rasterX}x${rasterZ}_${tag}-${uhrzeit}.${art}`;
}

/**
 * Löst den Browser-Download aus (Objekt-Adresse und `<a download>`); die Adresse wird nach 10 s freigegeben.
 * @param {Blob} blob
 * @param {string} dateiname
 * @returns {void}
 */
export function dateiHerunterladen(blob, dateiname) {
  const adresse = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = adresse;
  link.download = dateiname;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(adresse), ADRESSE_FREIGEBEN_NACH_ms);
  }
}
