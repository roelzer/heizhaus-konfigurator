// Worktrees (.claude/worktrees) und der Ordner der verdeckten Tests (.dev-team) sind ausgeschlossen,
// damit Vitest keine doppelten Kopien der Tests und keine noch nicht freigegebenen Abnahmetests mitlaeuft.
//
// pool 'threads' statt des Standards 'forks' (Vitest 5.1.1): Jede Testdatei laeuft weiterhin isoliert
// (eigener Thread, isolate bleibt an), aber der Start ist deutlich billiger als ein neuer Node-Prozess.
// Unter Windows und bei mehreren parallelen Entwickler-Worktrees brauchte der Prozessstart pro Datei
// bis ueber 60 s; dann bricht Vitest mit "Timeout waiting for worker to respond" ab (feste Grenze,
// nicht einstellbar) und die betroffenen Testdateien laufen gar nicht. Mit Threads bleibt der Lauf gruen.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    exclude: ['**/node_modules/**', '.claude/worktrees/**', '.dev-team/**'],
    testTimeout: 30000,
    environment: 'node',
    pool: 'threads',
  },
});
