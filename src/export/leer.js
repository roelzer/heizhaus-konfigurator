const KANAELE = 4; // RGBA

/**
 * Ein Bild, dessen Pixel alle gleich sind, enthält kein Modell: Beim Aufnehmen ist der Zeichenpuffer
 * verloren gegangen (leer/durchsichtig) oder es wurde nur der Hintergrund gerendert.
 * @param {Uint8ClampedArray} pixel RGBA-Werte wie aus `getImageData().data`
 * @returns {boolean} `true`, wenn alle Pixel gleich sind (oder es keine gibt)
 */
export function istBildLeer(pixel) {
  for (let i = KANAELE; i < pixel.length; i += 1) {
    if (pixel[i] !== pixel[i % KANAELE]) return false;
  }
  return true;
}
