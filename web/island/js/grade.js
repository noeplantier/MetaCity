// The cinema look of the golden hour and the evening, as a small table of colours: a colour of the picture goes in,
// the graded colour comes out. Worked out by code when first needed, so there is nothing to download or to license.

export const LUT = 16;        // steps along each of red, green and blue

// What the shadows, the middle tones and the lights are pushed toward (added to red, green and blue), and how much
// colour is kept. Teal shadows under warm lights: the dusk of the films.
export const LOOKS = {
  golden: { shadow: [-0.014, 0.006, 0.024], middle: [0.018, 0.002, -0.016], light: [0.034, 0.010, -0.026], saturation: 1.02 },
  dawn: { shadow: [-0.006, 0.004, 0.018], middle: [0.012, 0.002, -0.006], light: [0.022, 0.008, -0.010], saturation: 1.03 },
  evening: { shadow: [-0.030, 0.008, 0.030], middle: [0.060, 0.000, -0.052], light: [0.085, 0.022, -0.062], saturation: 1.04 },
};

const clamp = v => Math.min(1, Math.max(0, v));
const ramp = (from, to, v) => { const t = clamp((v - from) / (to - from)); return t * t * (3 - 2 * t); };
export const luma = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;

export function graded(colour, look) {
  const y = luma(colour);
  const shadow = 1 - ramp(0.05, 0.45, y), light = ramp(0.45, 0.95, y), middle = Math.max(0, 1 - shadow - light);
  const toned = colour.map((v, i) => v + look.shadow[i] * shadow + look.middle[i] * middle + look.light[i] * light);
  const grey = luma(toned);
  return toned.map(v => clamp(grey + (v - grey) * look.saturation));
}

/// The table as the GPU reads it: red runs fastest, then green, then blue.
export function paintLook(name) {
  const look = LOOKS[name], data = new Uint8Array(LUT * LUT * LUT * 4);
  for (let b = 0, at = 0; b < LUT; b++)
    for (let g = 0; g < LUT; g++)
      for (let r = 0; r < LUT; r++, at += 4) {
        const out = graded([r / (LUT - 1), g / (LUT - 1), b / (LUT - 1)], look);
        data.set([...out.map(v => Math.round(v * 255)), 255], at);
      }
  return data;
}
