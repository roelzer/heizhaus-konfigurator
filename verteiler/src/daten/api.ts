/** Zugriff auf den Server (/api/v1). Sitzung per Cookie, ändernde Anfragen mit CSRF-Kopfzeile. */
export class ApiFehler extends Error {
  constructor(public status: number, text: string) { super(text); }
}

function csrf(): string {
  const m = document.cookie.match(/(?:^|;\s*)vk_csrf=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}

export async function anfrage<T>(pfad: string, opt: { methode?: string; json?: unknown; form?: FormData; roh?: boolean } = {}): Promise<T> {
  const methode = opt.methode ?? (opt.json !== undefined || opt.form ? 'POST' : 'GET');
  const kopf: Record<string, string> = {};
  if (methode !== 'GET') kopf['X-CSRF-Token'] = csrf();
  if (opt.json !== undefined) kopf['Content-Type'] = 'application/json';
  const antwort = await fetch(`/api/v1${pfad}`, {
    method: methode, headers: kopf, credentials: 'same-origin',
    body: opt.form ?? (opt.json !== undefined ? JSON.stringify(opt.json) : undefined),
  });
  if (!antwort.ok) {
    let text = `Fehler ${antwort.status}`;
    try {
      const j = await antwort.json();
      if (typeof j?.detail === 'string') text = j.detail;
    } catch { /* kein JSON */ }
    throw new ApiFehler(antwort.status, text);
  }
  if (opt.roh) return (await antwort.blob()) as T;
  if (antwort.status === 204) return undefined as T;
  return (await antwort.json()) as T;
}

export interface Benutzer { id: number; email: string; name: string; rolle: 'admin' | 'konstruktion' | 'vertrieb'; muss_passwort_aendern: boolean }

/** Ist ein Server da? null = Einzelplatz (kein Server), sonst angemeldeter Nutzer oder 'abgemeldet'. */
export async function pruefeServer(): Promise<Benutzer | 'abgemeldet' | null> {
  try {
    return await anfrage<Benutzer>('/auth/ich');
  } catch (e) {
    if (e instanceof ApiFehler && e.status === 401) return 'abgemeldet';
    return null;
  }
}
