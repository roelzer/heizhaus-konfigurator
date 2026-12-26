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
  // iPhone fragt erst „Laden?“; bis dahin muss die Adresse gelten
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

const UMLAUTE: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', ß: 'ss' };

/** Dateiname ohne Sonderzeichen: „Stückliste Größe 1“ → „Stueckliste_Groesse_1“ (Umlaute ausgeschrieben, nicht verstümmelt) */
export function dateiname(basis: string, endung: string) {
  const sauber = basis.normalize('NFC').replace(/[äöüÄÖÜß]/g, (z) => UMLAUTE[z]).normalize('NFKD').replace(/[^\w\- ]/g, '')
    .trim().replace(/\s+/g, '_').slice(0, 60) || 'Verteiler';
  return `${sauber}.${endung}`;
}
