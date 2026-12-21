/**
 * Zifferblätter für Thermometer und Manometer als Textur (DESIGN-3D V5): Skalenbogen 270°, Haupt- und Nebenstriche,
 * Zahlen und Einheit. Je Art einmal gezeichnet und wiederverwendet. Nur im Browser (braucht eine Leinwand).
 */
import * as THREE from 'three';

const SKALEN = {
  thermo: { zahlen: ['0', '20', '40', '60', '80', '100', '120'], einheit: '°C' },
  mano: { zahlen: ['0', '1', '2', '3', '4', '5', '6'], einheit: 'bar' },
} as const;

const cache = new Map<keyof typeof SKALEN, THREE.CanvasTexture>();

export function skalenTextur(art: keyof typeof SKALEN): THREE.CanvasTexture | null {
  const vorhanden = cache.get(art);
  if (vorhanden) return vorhanden;
  if (typeof document === 'undefined') return null;
  const groesse = 256;
  const c = document.createElement('canvas');
  c.width = groesse;
  c.height = groesse;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const m = groesse / 2;
  ctx.fillStyle = '#F4F4F0';
  ctx.fillRect(0, 0, groesse, groesse);
  ctx.strokeStyle = '#14212B';
  ctx.fillStyle = '#14212B';
  const start = (-225 * Math.PI) / 180; // −135° von oben, Canvas-Winkel ab +x im Uhrzeigersinn
  const bogen = (270 * Math.PI) / 180;
  const { zahlen, einheit } = SKALEN[art];
  const haupt = (zahlen.length - 1) * 2; // 12 Abschnitte → 13 Hauptstriche
  const neben = haupt * 4;
  for (let i = 0; i <= neben; i++) {
    const w = start + (bogen * i) / neben;
    const istHaupt = i % 4 === 0;
    const r1 = m * 0.86;
    const r2 = istHaupt ? m * 0.72 : m * 0.79;
    ctx.lineWidth = istHaupt ? 2.5 : 1;
    ctx.beginPath();
    ctx.moveTo(m + Math.cos(w) * r1, m + Math.sin(w) * r1);
    ctx.lineTo(m + Math.cos(w) * r2, m + Math.sin(w) * r2);
    ctx.stroke();
  }
  ctx.font = '600 22px "IBM Plex Sans", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  zahlen.forEach((z, i) => {
    const w = start + (bogen * i) / (zahlen.length - 1);
    ctx.fillText(z, m + Math.cos(w) * m * 0.56, m + Math.sin(w) * m * 0.56);
  });
  ctx.font = '500 20px "IBM Plex Sans", "Segoe UI", sans-serif';
  ctx.fillText(einheit, m, m + m * 0.5);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(art, tex);
  return tex;
}
