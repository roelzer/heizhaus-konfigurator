import { defineConfig } from 'vite';

// Dieselben Kopfzeilen setzt public/.htaccess beim Hosting (docs/ARCHITEKTUR.md §8).
// HSTS steht nur dort: lokal ohne HTTPS wäre es wirkungslos.
const sicherheitsKopfzeilen = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'none'; font-src 'none'; object-src 'none'; worker-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': "nosniff",
  'Referrer-Policy': "no-referrer",
};

export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 1000,
    // Kein Polyfill-Skript: Die CSP erlaubt nur Skripte aus der eigenen Datei-Herkunft.
    modulePreload: { polyfill: false },
  },
  preview: {
    headers: sicherheitsKopfzeilen,
  },
});
