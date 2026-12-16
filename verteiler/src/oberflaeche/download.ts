/** Datei im Browser speichern (ohne Server). */
export function speichereDatei(inhalt: Blob | string, dateiname: string, typ = 'application/octet-stream') {
  const blob = typeof inhalt === 'string' ? new Blob([inhalt], { type: typ }) : inhalt;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = dateiname;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Dateiname ohne Sonderzeichen: „Verteiler Heizhaus 400“ → „Verteiler_Heizhaus 400“ */
export function dateiname(basis: string, endung: string) {
  const sauber = basis.normalize('NFKD').replace(/[^\w\- äöüÄÖÜß]/g, '').trim().replace(/\s+/g, '_').slice(0, 60) || 'Verteiler';
  return `${sauber}.${endung}`;
}
