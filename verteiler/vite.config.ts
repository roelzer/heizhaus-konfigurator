import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

/**
 * Texterkennung (tesseract.js) läuft ganz im Browser. Worker, Rechenkern und deutsche Sprachdaten werden aus
 * node_modules unter /ocr/ mit ausgeliefert, damit nichts von fremden Servern (CDN) geladen wird.
 */
const require = createRequire(import.meta.url);
const kern = dirname(require.resolve('tesseract.js-core/package.json'));
const tess = dirname(require.resolve('tesseract.js/package.json'));
const deu = dirname(require.resolve('@tesseract.js-data/deu/package.json'));
const OCR_DATEIEN: Record<string, string> = {
  'worker.min.js': join(tess, 'dist/worker.min.js'),
  'tesseract-core-lstm.wasm.js': join(kern, 'tesseract-core-lstm.wasm.js'),
  'tesseract-core-simd-lstm.wasm.js': join(kern, 'tesseract-core-simd-lstm.wasm.js'),
  'tesseract-core-relaxedsimd-lstm.wasm.js': join(kern, 'tesseract-core-relaxedsimd-lstm.wasm.js'),
  'deu.traineddata.gz': join(deu, '4.0.0_best_int/deu.traineddata.gz'),
};

function ocrDateien(): Plugin {
  return {
    name: 'ocr-dateien',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /\/ocr\/([\w.-]+)$/.exec((req.url ?? '').split('?')[0]);
        const pfad = m ? OCR_DATEIEN[m[1]] : undefined;
        if (!pfad) return next();
        res.setHeader('Content-Type', pfad.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
        res.end(readFileSync(pfad));
      });
    },
    generateBundle() {
      for (const [name, pfad] of Object.entries(OCR_DATEIEN)) {
        this.emitFile({ type: 'asset', fileName: `ocr/${name}`, source: readFileSync(pfad) });
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), ocrDateien()],
  worker: { format: 'es' },
  server: { host: '127.0.0.1', port: 5180, proxy: { '/api': 'http://127.0.0.1:8090' } },
  test: { include: ['tests/**/*.test.{ts,tsx}'], environment: 'node' },
});
