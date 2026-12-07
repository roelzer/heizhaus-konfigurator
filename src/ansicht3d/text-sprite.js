// Text als Sprite mit fester Bildschirmgröße (DESIGN.md §6.1). Von szene.js (Maßketten, Seitenbuchstaben)
// und den Modell-Dateien (Gefällepfeile, Höhenlinie, Abstandsmaße) gemeinsam benutzt, damit es nur eine
// Stelle gibt, die Text auf eine Leinwand zeichnet.
import { CanvasTexture, Color, Sprite, SpriteMaterial, SRGBColorSpace } from 'three';
import tokens from '../../design/tokens.json';

/** Text wird doppelt so fein gezeichnet wie angezeigt: scharf auf hochauflösenden Bildschirmen. */
const TEXT_AUFLOESUNG = 2;
/** Maßzahlen zuletzt zeichnen (alle anderen Objekte haben die Reihenfolge 0), siehe textSprite(). */
const MASSZAHL_ZULETZT = 1;

/**
 * Text als Sprite. Als WebGL-Objekt erscheint er auch im Exportbild (AE-6). Die Skalierung setzt
 * skaliereBeschriftung().
 * `ueberAllem`: ohne Tiefentest und zuletzt gezeichnet – für Maßzahlen. Wände und Dach liegen in der
 * Start- und Draufsicht näher an der Kamera als die Maßkette am Boden und schnitten sie sonst an (Befund 25).
 * Seitenbuchstaben bleiben im Tiefentest: Die der abgewandten Seiten verschwinden hinter dem Haus.
 * Weil Maßzahlen so auch auf Wand oder Dach liegen können, stehen sie auf einem deckenden Schild
 * (siehe mitSchild).
 * `schluessel`: Name des Eintrags in `userData`, der den Text trägt. Die Maßzahlen und Seitenbuchstaben
 * der Platte heißen `text`; alle späteren Beschriftungen (Gefälle, Höhe, Abstände) `beschriftung`, damit
 * Prüfungen über die Plattenbeschriftung ihre Zählung behalten.
 * @param {string} name
 * @param {string} text
 * @param {{ wert: string }} farbToken
 * @param {string} familie
 * @param {boolean} [ueberAllem]
 * @param {'text' | 'beschriftung'} [schluessel]
 * @returns {Sprite}
 * @throws {Error} wenn der Browser keine 2D-Zeichenfläche liefert
 */
export function textSprite(name, text, farbToken, familie, ueberAllem = false, schluessel = 'text') {
  const groesse = tokens.schrift.groesse.mass3d;
  const leinwand = document.createElement('canvas');
  const ctx = leinwand.getContext('2d');
  if (ctx === null) {
    throw new Error('Beschriftung der 3D-Ansicht nicht möglich: Der Browser liefert keine 2D-Zeichenfläche.');
  }
  const schrift = `${groesse.schnitt} ${groesse.px * TEXT_AUFLOESUNG}px ${familie}`;
  ctx.font = schrift;
  // Das Schild der Maßzahl reicht seitlich je abstand.xxs über den Text; oben und unten gibt die
  // Zeilenhöhe (14 px bei 12 px Schrift) den Rand vor, denn die Sprite-Höhe ist die Zeilenhöhe.
  const rand_px = ueberAllem ? tokens.abstand.xxs * TEXT_AUFLOESUNG : 0;
  leinwand.width = Math.ceil(ctx.measureText(text).width) + 2 * rand_px;
  leinwand.height = groesse.zeile * TEXT_AUFLOESUNG;
  // Eine neue Größe setzt den Zeichenzustand der Leinwand zurück, darum erst danach einstellen.
  ctx.font = schrift;
  ctx.fillStyle = farbToken.wert;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, leinwand.width / 2, leinwand.height / 2);

  const textur = new CanvasTexture(leinwand);
  textur.colorSpace = SRGBColorSpace;
  const material = new SpriteMaterial({
    map: textur, sizeAttenuation: false, transparent: true, depthTest: !ueberAllem, depthWrite: !ueberAllem,
  });
  if (ueberAllem) mitSchild(material, tokens.farbe.flaeche);
  const sprite = new Sprite(material);
  if (ueberAllem) sprite.renderOrder = MASSZAHL_ZULETZT;
  sprite.name = name;
  Object.assign(sprite.userData, {
    [schluessel]: text,
    hoehe_px: groesse.zeile,
    seitenverhaeltnis: leinwand.width / leinwand.height,
  });
  return sprite;
}

/**
 * Deckendes Schild unter dem Text wie in technischen Zeichnungen (Review W1: dunkle Maßzahl auf dunklem
 * Dach hatte nur 2:1 Kontrast). Im Shader statt auf der Leinwand: Wo die Textur durchsichtig ist, zeigt
 * sich die Schildfarbe, unter der Schrift deren Farbe; das ganze Sprite wird deckend. Farbe
 * tokens.farbe.flaeche – der helle Grund des Schriftfelds; Maßlinienfarbe darauf über 4,5:1.
 * export.hintergrund wäre im Export unsichtbar passend, darf hier aber nicht gelesen werden (R10).
 */
function mitSchild(material, farbToken) {
  const schildFarbe = { value: new Color(farbToken.wert) };
  material.onBeforeCompile = (shader) => {
    if (!shader.fragmentShader.includes('#include <map_fragment>')) {
      throw new Error('Schild der Maßzahl nicht möglich: Der Sprite-Shader von three.js hat sich geändert.');
    }
    shader.uniforms.schildFarbe = schildFarbe;
    const mischen = 'diffuseColor = vec4( mix( schildFarbe, diffuseColor.rgb, diffuseColor.a ), 1.0 );';
    const mitMischen = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n\t${mischen}`);
    shader.fragmentShader = `uniform vec3 schildFarbe;\n${mitMischen}`;
  };
}

/**
 * Setzt den Ankerpunkt eines Text-Sprites (three.js `center`: x 0 = linker, 1 = rechter Rand;
 * y 0 = unterer, 1 = oberer Rand). 'ueber' – Text steht `luecke_px` über dem Punkt; 'unter' – hängt
 * `luecke_px` darunter; 'linksUnter' – hängt darunter und endet waagerecht am Punkt; 'mitte' – mittig.
 * Die Lücke ist ein Anteil der Zeilenhöhe und wächst darum mit der Exportschrift mit.
 * @param {Sprite} sprite
 * @param {'ueber' | 'unter' | 'linksUnter' | 'mitte'} ausrichtung
 * @param {number} luecke_px
 */
export function richteAus(sprite, ausrichtung, luecke_px) {
  const anteil = luecke_px / sprite.userData.hoehe_px;
  const anker = {
    ueber: [0.5, -anteil],
    unter: [0.5, 1 + anteil],
    linksUnter: [1, 1 + anteil],
    mitte: [0.5, 0.5],
  }[ausrichtung];
  if (anker === undefined) throw new Error(`Unbekannte Ausrichtung der Beschriftung: ${String(ausrichtung)}`);
  sprite.center.set(...anker);
}
