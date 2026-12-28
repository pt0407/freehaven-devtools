// What each maker's cars look like from the front and the back, drawn for
// fascia.js. Across: 0 the middle, 1 the corner, beyond 1 along the side. Up: 0
// the bottom of the bumper, 1 the edge of the bonnet. Radii, widths and depths
// are metres. `profile` is how far the face stands out at each height.
import { LOOK } from './shape.js';

const { gloss, chrome, plastic, darkAlloy, alloy } = LOOK;
const plateRecess = (k0 = 0.44, k1 = 0.72, w = 0.25) => ({ middle: true, shape: [[0, k1], [w, k1], [w * 0.94, k0], [0, k0]], fill: 'none', deep: 0.028, paint: true, round: 0.02 });

const SALOON = [[-0.3, -0.03], [0, -0.04], [0.05, 0.002], [0.16, 0.032], [0.4, 0.036], [0.5, 0.012], [0.75, -0.016], [0.92, -0.06], [1.05, -0.12]];
const SPORT = [[-0.3, 0], [0, 0.01], [0.05, 0.035], [0.22, 0.038], [0.42, 0.014], [0.7, -0.07], [1.02, -0.2]];
const TRUCK = [[-0.2, -0.06], [0, -0.05], [0.05, 0.05], [0.14, 0.07], [0.34, 0.07], [0.375, 0.012], [0.5, 0], [0.92, -0.012], [1.05, -0.06]];
const SUV = [[-0.2, -0.05], [0, -0.045], [0.06, 0.012], [0.16, 0.034], [0.42, 0.036], [0.5, 0.012], [0.88, -0.014], [1.05, -0.09]];
const BOX = [[-0.2, -0.05], [0, -0.03], [0.05, 0.05], [0.3, 0.055], [0.36, 0.004], [0.95, 0], [1.05, -0.03]];
const REAR = [[-0.3, -0.04], [0, -0.05], [0.06, 0.004], [0.18, 0.044], [0.4, 0.048], [0.47, 0.014], [0.76, 0.002], [0.94, -0.018], [1.05, -0.06]];
const TAILGATE = [[-0.2, -0.05], [0, -0.03], [0.05, 0.05], [0.3, 0.06], [0.35, 0.004], [1, 0], [1.05, -0.02]];

export const NOSES = {
  // KAIDO: a thin bright bar runs from lamp to lamp over a wide mouth
  kaido: () => ({
    profile: SALOON, plate: 0.33,
    lamps: [{ shape: [[0.5, 0.7], [0.55, 0.845], [0.98, 0.93], [1.5, 0.99], [1.66, 0.96], [1.32, 0.8], [0.93, 0.685]], eyes: [[0.67, 0.768, 0.033], [0.83, 0.792, 0.035]], guides: [[[0.535, 0.71], [0.578, 0.82], [0.98, 0.9], [1.55, 0.962]]], amber: [[0.9, 0.715, 0.975, 0.755]] }],
    holes: [
      { middle: true, shape: [[0, 0.835], [0.475, 0.835], [0.45, 0.7], [0, 0.685]], fill: 'slats', gap: 0.034, wide: 0.013 },
      { middle: true, shape: [[0, 0.52], [0.52, 0.52], [0.66, 0.2], [0.56, 0.1], [0, 0.1]], fill: 'mesh', frame: gloss },
      { shape: [[0.8, 0.48], [0.95, 0.5], [0.935, 0.2], [0.75, 0.14]], fill: 'none', frame: gloss, border: 0.01 },
    ],
    rounds: [[0.86, 0.31, 0.034, { inside: true, rim: gloss, proud: -0.012 }]],
    strips: [{ middle: true, path: [[-0.46, 0.765], [0.46, 0.765]], proud: 0.014, wide: 0.02 }],
    gaps: [[[0, 0.955], [0.6, 0.955], [0.9, 0.965]], [[0.7, 0.69], [0.7, 0.6]]],
    panels: [{ middle: true, shape: [[0, 0.075], [0.82, 0.1], [0.9, 0.05], [0, 0]], look: 'plastic', out: 0.012 }],
    dots: [[0.3, 0.6], [0.74, 0.56]],
  }),
  kaidoSuv: () => ({
    profile: SUV, plate: 0.36,
    lamps: [{ shape: [[0.56, 0.72], [0.6, 0.86], [0.98, 0.93], [1.35, 0.95], [1.3, 0.82], [0.95, 0.71]], eyes: [[0.71, 0.785, 0.036], [0.86, 0.8, 0.036]], guides: [[[0.595, 0.73], [0.63, 0.84], [0.98, 0.9], [1.3, 0.92]]], amber: [[0.9, 0.735, 0.97, 0.77]] }],
    holes: [
      { middle: true, shape: [[0, 0.87], [0.53, 0.87], [0.5, 0.66], [0.42, 0.56], [0, 0.56]], fill: 'mesh', gap: 0.045, frame: chrome, border: 0.02 },
      { middle: true, shape: [[0, 0.4], [0.56, 0.4], [0.62, 0.2], [0, 0.2]], fill: 'slats', gap: 0.045 },
      { shape: [[0.76, 0.55], [0.94, 0.56], [0.92, 0.32], [0.72, 0.26]], fill: 'none', frame: gloss, border: 0.012 },
    ],
    rounds: [[0.84, 0.42, 0.038, { inside: true, rim: gloss, proud: -0.012 }]],
    gaps: [[[0, 0.945], [0.6, 0.945], [0.95, 0.955]]],
    panels: [{ middle: true, shape: [[0, 0.16], [0.5, 0.16], [0.58, 0.03], [0, 0.02]], look: 'alloy', out: 0.014 }, { shape: [[0.55, 0.17], [1.25, 0.24], [1.25, 0.02], [0.62, 0.02]], look: 'plastic', out: 0.008 }],
    dots: [[0.32, 0.5], [0.66, 0.5]],
  }),
  kaidoVan: () => ({
    profile: SUV, plate: 0.3,
    lamps: [{ shape: [[0.5, 0.74], [0.54, 0.85], [1, 0.95], [1.55, 1.02], [1.5, 0.92], [0.95, 0.74]], eyes: [[0.7, 0.8, 0.03], [0.84, 0.825, 0.032]], guides: [[[0.53, 0.755], [0.56, 0.835], [1, 0.925], [1.48, 0.995]]] }],
    holes: [
      { middle: true, shape: [[0, 0.86], [0.5, 0.86], [0.46, 0.75], [0, 0.74]], fill: 'slats', gap: 0.03, wide: 0.012, finish: chrome },
      { middle: true, shape: [[0, 0.56], [0.64, 0.56], [0.72, 0.16], [0, 0.14]], fill: 'crate', gap: 0.06, frame: gloss },
      { shape: [[0.82, 0.5], [0.95, 0.52], [0.94, 0.24], [0.8, 0.2]], fill: 'none', frame: chrome, border: 0.01 },
    ],
    rounds: [[0.88, 0.35, 0.03, { inside: true, rim: gloss, proud: -0.012 }]],
    gaps: [[[0, 0.95], [0.6, 0.95], [0.95, 0.96]]], dots: [[0.3, 0.64], [0.72, 0.6]],
    panels: [{ middle: true, shape: [[0, 0.09], [0.85, 0.11], [0.92, 0.05], [0, 0]], look: 'plastic', out: 0.012 }],
  }),

  // STAHLBERG: an upright shield with standing bars, and lamps with two hooks of light
  stahlberg: () => ({
    profile: SALOON, plate: 0.2,
    lamps: [{ shape: [[0.5, 0.7], [0.53, 0.88], [1, 0.955], [1.4, 0.985], [1.32, 0.83], [0.95, 0.69]], eyes: [[0.66, 0.785, 0.034], [0.83, 0.81, 0.034]], guides: [[[0.55, 0.725], [0.68, 0.725], [0.74, 0.775], [0.74, 0.85]], [[0.76, 0.74], [0.88, 0.745], [0.92, 0.8], [0.92, 0.885], [1.3, 0.94]]], wide: 0.013 }],
    holes: [
      { middle: true, shape: [[0, 0.93], [0.36, 0.93], [0.4, 0.78], [0.33, 0.45], [0, 0.42]], fill: 'bars', gap: 0.05, wide: 0.014, finish: alloy, frame: chrome, border: 0.024 },
      { middle: true, shape: [[0, 0.3], [0.6, 0.3], [0.68, 0.12], [0, 0.1]], fill: 'mesh', gap: 0.05 },
      { shape: [[0.62, 0.5], [0.94, 0.56], [0.93, 0.2], [0.76, 0.17]], fill: 'mesh', gap: 0.05, frame: gloss },
    ],
    strips: [{ path: [[0.66, 0.36], [0.92, 0.42]], proud: 0.016, wide: 0.014 }],
    gaps: [[[0.4, 0.955], [0.6, 0.955], [0.95, 0.975]]], dots: [[0.5, 0.58], [0.8, 0.62]],
    panels: [{ middle: true, shape: [[0, 0.07], [0.82, 0.095], [0.9, 0.045], [0, 0]], look: 'gloss', out: 0.014 }],
  }),
  stahlbergBox: () => ({
    profile: BOX, plate: 0.19,
    holes: [
      { middle: true, shape: [[0, 0.93], [0.52, 0.93], [0.52, 0.5], [0.46, 0.44], [0, 0.44]], fill: 'slats', gap: 0.085, wide: 0.034, finish: darkAlloy, frame: chrome, border: 0.02, round: 0.03 },
      { middle: true, shape: [[0, 0.3], [0.66, 0.3], [0.62, 0.08], [0, 0.08]], fill: 'mesh', frame: gloss },
      { shape: [[0.74, 0.3], [0.94, 0.3], [0.93, 0.1], [0.72, 0.1]], fill: 'mesh', gap: 0.04, frame: gloss, border: 0.01 },
    ],
    rounds: [[0.76, 0.7, 0.092, { halo: true }]],
    strips: [{ path: [[0.98, 0.36], [1.5, 0.36]], look: 'plastic', wide: 0.05, out: 0.006, show: true }],
    gaps: [[[0, 0.965], [0.95, 0.965]], [[0.6, 0.94], [0.6, 0.38]]],
    panels: [{ middle: true, shape: [[0, 0.05], [0.7, 0.05], [0.66, -0.02], [0, -0.02]], look: 'alloy', out: 0.03 }],
  }),

  // VARRO: knife-thin lamps running back up the wings over three deep mouths
  varro: () => ({
    profile: SPORT, plate: 0,
    lamps: [{ shape: [[0.6, 0.66], [0.62, 0.8], [0.98, 1], [1.5, 1.35], [1.95, 1.7], [1.62, 1.2], [1.05, 0.8]], round: 0.01, eyes: [[0.78, 0.79, 0.028]], guides: [[[0.625, 0.7], [0.7, 0.735], [1.02, 0.86], [1.5, 1.2], [1.85, 1.62]]], wide: 0.012, deep: 0.06 }],
    holes: [
      { middle: true, shape: [[0, 0.44], [0.4, 0.44], [0.46, 0.14], [0, 0.12]], fill: 'mesh', gap: 0.042 },
      { shape: [[0.5, 0.46], [0.94, 0.62], [0.93, 0.16], [0.54, 0.13]], fill: 'mesh', gap: 0.042, frame: gloss },
    ],
    strips: [{ path: [[0.62, 0.32], [0.92, 0.42]], proud: 0.03, wide: 0.02, look: 'carbon' }],
    gaps: [[[0, 0.72], [0.4, 0.74], [0.6, 0.82]]],
    panels: [{ middle: true, shape: [[0, 0.1], [0.92, 0.12], [1, 0.02], [0, -0.03]], look: 'carbon', out: 0.03 }],
  }),
  varroGt: () => ({
    profile: SPORT, plate: 0,
    lamps: [{ shape: [[0.58, 0.64], [0.62, 0.83], [1, 1], [1.7, 1.28], [1.85, 1.26], [1.4, 0.94], [0.98, 0.66]], eyes: [[0.76, 0.76, 0.034], [0.9, 0.8, 0.03]], guides: [[[0.61, 0.67], [0.65, 0.81], [1, 0.95], [1.65, 1.22]]], wide: 0.013 }],
    holes: [
      { middle: true, shape: [[0, 0.62], [0.42, 0.62], [0.54, 0.42], [0.5, 0.12], [0, 0.12]], fill: 'slats', gap: 0.036, wide: 0.012, finish: chrome, frame: gloss },
      { shape: [[0.7, 0.44], [0.94, 0.5], [0.92, 0.18], [0.72, 0.14]], fill: 'mesh', gap: 0.045 },
    ],
    gaps: [[[0, 0.74], [0.4, 0.75], [0.62, 0.84]]],
    panels: [{ middle: true, shape: [[0, 0.09], [0.9, 0.11], [0.98, 0.02], [0, -0.02]], look: 'carbon', out: 0.026 }],
  }),
  // flat, folded and full of angles
  varroWedge: () => ({
    profile: SPORT, plate: 0,
    lamps: [{ shape: [[0.56, 0.72], [0.6, 0.88], [1, 1.08], [1.7, 1.5], [1.5, 1.16], [1, 0.78]], round: 0.004, guides: [[[0.62, 0.77], [0.78, 0.79], [0.72, 0.87]], [[0.8, 0.8], [0.95, 0.83], [0.9, 0.97]], [[1.02, 0.86], [1.3, 1.02], [1.5, 1.28]]], wide: 0.014, deep: 0.05 }],
    holes: [
      { shape: [[0.12, 0.5], [0.95, 0.68], [0.93, 0.16], [0.6, 0.1], [0.2, 0.12]], fill: 'mesh', gap: 0.042, frame: gloss, round: 0.006 },
    ],
    strips: [{ path: [[0.5, 0.58], [0.62, 0.12]], proud: 0.05, wide: 0.03, look: 'gloss' }, { path: [[0.62, 0.34], [0.93, 0.42]], proud: 0.03, wide: 0.022, look: 'carbon' }],
    gaps: [[[0, 0.7], [0.3, 0.72], [0.56, 0.8]]],
    panels: [{ middle: true, shape: [[0, 0.1], [0.92, 0.12], [1, 0.02], [0, -0.05]], look: 'carbon', out: 0.04, round: 0.004 }],
  }),

  // BRANNOCK: broad shoulders and plenty of grille
  hellion: () => ({
    profile: [[-0.2, 0], [0, 0.01], [0.05, 0.03], [0.4, 0.03], [0.5, 0], [0.56, -0.03], [0.9, -0.03], [0.95, 0.012], [1.05, -0.05]], plate: 0.27,
    holes: [
      { middle: true, shape: [[0, 0.9], [0.92, 0.9], [0.965, 0.76], [0.92, 0.6], [0, 0.58]], fill: 'crate', gap: 0.05, frame: gloss, deep: 0.075 },
      { middle: true, shape: [[0, 0.42], [0.6, 0.42], [0.72, 0.14], [0, 0.12]], fill: 'mesh' },
    ],
    rounds: [[0.54, 0.75, 0.06, { inside: true, halo: true, rim: gloss, proud: -0.004 }], [0.8, 0.75, 0.06, { inside: true, halo: true, rim: gloss, proud: -0.004 }], [0.86, 0.28, 0.035, { rim: gloss }]],
    strips: [{ path: [[1.04, 0.7], [1.22, 0.7]], look: 'amber', wide: 0.045, out: 0.006, show: true }],
    gaps: [[[0, 0.955], [0.95, 0.955]]],
    panels: [{ middle: true, shape: [[0, 0.09], [0.94, 0.12], [1, 0.02], [0, -0.03]], look: 'plastic', out: 0.035 }],
  }),
  truck: (m) => ({
    profile: TRUCK, plate: 0.22,
    lamps: [{ shape: [[0.68, 0.5], [0.67, 0.92], [1, 0.94], [1.32, 0.94], [1.28, 0.56], [0.97, 0.5]], eyes: [[0.83, 0.82, 0.045], [0.83, 0.62, 0.045]], guides: [[[1.24, 0.905], [0.705, 0.9], [0.71, 0.535], [1.2, 0.56]]], wide: 0.02, amber: [[0.76, 0.7, 0.92, 0.73]] }],
    holes: [
      { middle: true, shape: [[0, 0.95], [0.6, 0.95], [0.61, 0.52], [0.54, 0.44], [0, 0.44]], fill: 'crate', gap: 0.055, frame: m.dark ? gloss : chrome, border: 0.045, deep: 0.08 },
      { middle: true, shape: [[0, 0.17], [0.4, 0.17], [0.42, 0.07], [0, 0.07]], fill: 'slats', gap: 0.035 },
      { shape: [[0.68, 0.26], [0.86, 0.26], [0.86, 0.12], [0.68, 0.12]], fill: 'none', frame: gloss, border: 0.01 },
    ],
    rounds: [[0.77, 0.19, 0.036, { inside: true, rim: gloss, proud: -0.012 }]],
    strips: [{ middle: true, path: [[-0.6, 0.7], [0.6, 0.7]], proud: 0.03, wide: 0.05, look: m.dark ? 'gloss' : 'chrome' }],
    panels: [{ middle: true, shape: [[0, 0.355], [1.18, 0.355], [1.2, 0.28], [0, 0.28]], look: m.dark ? 'plastic' : 'chrome', out: 0.012, round: 0.012 }, { shape: [[0.44, 0.27], [1.18, 0.27], [1.16, 0.04], [0.48, 0.04]], look: m.dark ? 'plastic' : 'chrome', out: 0.006, round: 0.012, under: true }],
    gaps: [[[0, 0.965], [1, 0.965]]],
  }),
  sentinel: () => ({
    profile: SALOON, plate: 0.29,
    lamps: [{ shape: [[0.56, 0.62], [0.55, 0.88], [1, 0.93], [1.3, 0.95], [1.26, 0.74], [0.96, 0.61]], eyes: [[0.7, 0.755, 0.042], [0.86, 0.765, 0.04]], guides: [[[0.59, 0.66], [0.585, 0.85], [1, 0.895], [1.24, 0.915]]], wide: 0.015, amber: [[0.88, 0.64, 0.96, 0.675]] }],
    holes: [
      { middle: true, shape: [[0, 0.92], [0.47, 0.92], [0.46, 0.56], [0.38, 0.48], [0, 0.48]], fill: 'mesh', gap: 0.045, frame: chrome, border: 0.024, finish: darkAlloy },
      { middle: true, shape: [[0, 0.36], [0.62, 0.36], [0.7, 0.12], [0, 0.1]], fill: 'slats', gap: 0.04 },
      { shape: [[0.8, 0.4], [0.95, 0.42], [0.94, 0.2], [0.8, 0.18]], fill: 'none', frame: chrome, border: 0.01 },
    ],
    rounds: [[0.875, 0.3, 0.032, { inside: true, rim: gloss, proud: -0.012 }]],
    gaps: [[[0, 0.95], [0.6, 0.95], [0.95, 0.965]]], dots: [[0.52, 0.42], [0.75, 0.5]],
    panels: [{ middle: true, shape: [[0, 0.07], [0.84, 0.09], [0.92, 0.04], [0, 0]], look: 'plastic', out: 0.012 }],
  }),
  van: () => ({
    profile: BOX, plate: 0.18,
    lamps: [{ shape: [[0.58, 0.58], [0.56, 0.8], [0.92, 1], [1.35, 1.1], [1.3, 0.76], [0.96, 0.57]], eyes: [[0.72, 0.7, 0.05], [0.88, 0.76, 0.04]], guides: [[[0.6, 0.61], [0.59, 0.78], [0.93, 0.965], [1.28, 1.05]]], amber: [[0.84, 0.61, 0.96, 0.65]] }],
    holes: [
      { middle: true, shape: [[0, 0.86], [0.5, 0.82], [0.5, 0.5], [0, 0.5]], fill: 'slats', gap: 0.07, wide: 0.03, finish: plastic, frame: plastic, border: 0.02 },
      { middle: true, shape: [[0, 0.27], [0.5, 0.27], [0.5, 0.09], [0, 0.09]], fill: 'crate', gap: 0.05 },
    ],
    rounds: [[0.78, 0.17, 0.04, { rim: plastic }]],
    panels: [{ middle: true, shape: [[0, 0.33], [1.2, 0.33], [1.2, 0.0], [0, 0.0]], look: 'plastic', out: 0.002, round: 0.01, under: true }],
    gaps: [[[0, 0.9], [0.5, 0.86]]],
  }),
  // the old cab: an egg crate of chrome between two pairs of round lamps, and a girder of a bumper
  kingsway: () => ({
    profile: [[-0.1, -0.03], [0.08, 0], [0.16, 0.08], [0.36, 0.09], [0.42, 0.01], [0.9, -0.01], [1.08, -0.03]], plate: 0,
    rounds: [[0.79, 0.73, 0.074, {}], [0.585, 0.73, 0.064, {}], [0.69, 0.49, 0.034, { proud: 0.014 }]],
    holes: [{ middle: true, shape: [[0, 0.86], [0.46, 0.86], [0.46, 0.5], [0, 0.5]], fill: 'crate', gap: 0.045, finish: chrome, frame: chrome, border: 0.02, deep: 0.04 }],
    panels: [{ middle: true, shape: [[0, 0.38], [1.2, 0.38], [1.2, 0.14], [0, 0.14]], look: 'chrome', out: 0.05, round: 0.03 }],
    strips: [{ path: [[0.52, 0.88], [1, 0.88]], proud: 0.012, wide: 0.014 }],
  }),
  // one line of light from side to side over a plain face
  halo: () => ({
    profile: SPORT, plate: 0,
    lamps: [{ shape: [[0.58, 0.68], [0.6, 0.78], [1, 0.87], [1.55, 0.95], [1.4, 0.82], [0.96, 0.71]], round: 0.01, guides: [[[0.59, 0.735], [1, 0.8], [1.45, 0.895]]], tiles: [[0.64, 0.7, 0.9, 0.73, 3]], wide: 0.018, deep: 0.045 }],
    strips: [{ middle: true, path: [[-0.6, 0.735], [0.6, 0.735]], look: 'head', wide: 0.016, out: 0.006, show: true }],
    holes: [{ middle: true, shape: [[0, 0.26], [0.6, 0.26], [0.7, 0.12], [0, 0.11]], fill: 'slats', gap: 0.03, wide: 0.012 }],
    panels: [{ middle: true, shape: [[0, 0.09], [0.86, 0.11], [0.93, 0.03], [0, 0]], look: 'gloss', out: 0.012 }],
  }),
  // the same at both ends: a dark band with the lamps standing at its corners
  pod: () => ({
    profile: [[-0.1, -0.03], [0.04, 0.02], [0.2, 0.034], [0.5, 0.03], [0.8, 0.012], [1.05, -0.03]], plate: 0.22,
    lamps: [{ shape: [[0.66, 0.6], [0.66, 0.74], [0.98, 0.8], [1.32, 0.82], [1.28, 0.36], [1.02, 0.34], [0.94, 0.58]], round: 0.02, guides: [[[0.68, 0.67], [0.98, 0.7], [1.1, 0.68], [1.14, 0.42]]], tiles: [[0.7, 0.62, 0.92, 0.645, 3]], wide: 0.024, deep: 0.05 }],
    panels: [{ middle: true, shape: [[0, 0.76], [0.65, 0.745], [0.65, 0.58], [0, 0.56]], look: 'gloss', out: 0.006, round: 0.02 }, { middle: true, shape: [[0, 0.1], [0.9, 0.12], [0.96, 0], [0, -0.02]], look: 'plastic', out: 0.012 }],
    strips: [{ middle: true, path: [[-0.6, 0.665], [0.6, 0.665]], look: 'head', wide: 0.01, out: 0.01, show: true }],
  }),
  bus: () => ({
    profile: [[-0.1, -0.02], [0.05, 0.03], [0.3, 0.03], [0.34, 0], [1.1, 0]], plate: 0.45,
    rounds: [[0.82, 0.62, 0.085, { rim: chrome }], [0.62, 0.62, 0.085, { rim: chrome }]],
    strips: [{ path: [[0.92, 0.8], [0.98, 0.8]], look: 'amber', wide: 0.08, show: true }],
    panels: [{ middle: true, shape: [[0, 0.3], [1.1, 0.3], [1.1, 0], [0, 0]], look: 'plastic', out: 0.02, round: 0.01, under: true }],
    holes: [{ middle: true, shape: [[0, 0.8], [0.34, 0.8], [0.34, 0.5], [0, 0.5]], fill: 'slats', gap: 0.05 }],
  }),

  // SOLACE: nothing to cool, so no grille: one line of light
  solace: () => ({
    profile: SALOON, plate: 0.42,
    lamps: [{ shape: [[0.5, 0.72], [0.54, 0.83], [1, 0.95], [1.62, 1.04], [1.45, 0.9], [0.96, 0.75]], round: 0.012, tiles: [[0.58, 0.745, 0.9, 0.79, 4]], guides: [[[0.525, 0.8], [0.56, 0.815], [1, 0.925], [1.52, 1.005]]], wide: 0.014, deep: 0.055 }],
    holes: [
      { middle: true, shape: [[0, 0.25], [0.68, 0.25], [0.74, 0.12], [0, 0.11]], fill: 'slats', gap: 0.03, wide: 0.012 },
      { shape: [[0.86, 0.52], [0.95, 0.55], [0.94, 0.24], [0.88, 0.2]], fill: 'none', frame: gloss, border: 0.008, round: 0.01 },
    ],
    gaps: [[[0, 0.93], [0.6, 0.93], [0.95, 0.955]]], dots: [[0.3, 0.36], [0.72, 0.4]],
    panels: [{ middle: true, shape: [[0, 0.09], [0.86, 0.11], [0.93, 0.04], [0, 0]], look: 'gloss', out: 0.014 }],
  }),
  solaceSport: () => ({
    profile: SPORT, plate: 0,
    lamps: [{ shape: [[0.5, 0.66], [0.52, 0.76], [1, 0.98], [1.8, 1.42], [1.66, 1.2], [1, 0.8]], round: 0.008, tiles: [[0.6, 0.71, 0.92, 0.77, 4]], guides: [[[0.52, 0.735], [1, 0.94], [1.74, 1.36]]], wide: 0.012, deep: 0.05 }],
    holes: [{ middle: true, shape: [[0, 0.34], [0.62, 0.34], [0.7, 0.13], [0, 0.12]], fill: 'slats', gap: 0.034, wide: 0.014 }, { shape: [[0.8, 0.5], [0.95, 0.58], [0.93, 0.18], [0.8, 0.15]], fill: 'none', frame: gloss, border: 0.008 }],
    strips: [{ middle: true, path: [[-0.5, 0.7], [0.5, 0.7]], look: 'head', wide: 0.012, out: 0.004, show: true }],
    gaps: [[[0, 0.78], [0.5, 0.8]]],
    panels: [{ middle: true, shape: [[0, 0.1], [0.92, 0.12], [1, 0.02], [0, -0.04]], look: 'carbon', out: 0.034 }],
  }),

  // the rocket edition: no lamps to be seen, only a blade of light tucked under a
  // sharp edge, and below it one dark mouth from corner to corner
  solaceRocket: () => ({
    profile: [[-0.3, 0.02], [0, 0.02], [0.3, 0.0], [1, -0.05], [1.05, -0.05]], plate: 0,
    holes: [{ middle: true, shape: [[0, 0.8], [0.72, 0.8], [0.86, 0.34], [0.84, 0.12], [0, 0.12]], fill: 'none', deep: 0.17, back: LOOK.well, round: 0.004 }],
    strips: [{ middle: true, path: [[-0.7, 0.825], [0.7, 0.825]], look: 'head', wide: 0.009, out: 0.003, show: true }, { path: [[0.725, 0.82], [0.835, 0.45]], look: 'head', wide: 0.009, out: 0.003, show: true }],
    panels: [{ middle: true, shape: [[0, 0.1], [0.98, 0.14], [1, 0.02], [0, -0.04]], look: 'carbon', out: 0.05, round: 0.004 }, ],
  }),

  // HOSHINO: one big open mouth and a hard stare
  hoshino: () => ({
    profile: [[-0.2, 0.01], [0, 0.02], [0.06, 0.04], [0.3, 0.036], [0.55, 0.012], [0.78, -0.03], [1.04, -0.13]], plate: 0,
    lamps: [{ shape: [[0.55, 0.64], [0.57, 0.8], [0.95, 0.96], [1.55, 1.16], [1.6, 1.08], [1.2, 0.82], [0.92, 0.66]], round: 0.01, eyes: [[0.7, 0.735, 0.036], [0.86, 0.79, 0.036]], guides: [[[0.58, 0.785], [0.95, 0.925], [1.5, 1.12]], [[0.6, 0.665], [0.9, 0.69]]], wide: 0.013, amber: [[0.88, 0.7, 0.955, 0.735]] }],
    holes: [
      { middle: true, shape: [[0, 0.7], [0.42, 0.7], [0.5, 0.5], [0.56, 0.12], [0, 0.12]], fill: 'mesh', gap: 0.05, frame: gloss, deep: 0.08 },
      { shape: [[0.68, 0.5], [0.94, 0.56], [0.92, 0.16], [0.68, 0.13]], fill: 'mesh', gap: 0.05, frame: gloss, border: 0.01 },
    ],
    strips: [{ middle: true, path: [[-0.48, 0.44], [0.48, 0.44]], proud: 0.004, wide: 0.09, look: 'paintless' }],
    gaps: [[[0, 0.83], [0.55, 0.85]]],
    panels: [{ middle: true, shape: [[0, 0.1], [0.94, 0.12], [1, 0.02], [0, -0.03]], look: 'carbon', out: 0.045 }],
  }),
  roadster: () => ({
    profile: SPORT, plate: 0,
    lamps: [{ shape: [[0.62, 0.74], [0.66, 0.9], [1, 1.04], [1.5, 1.2], [1.42, 1.04], [1, 0.8]], round: 0.014, eyes: [[0.8, 0.86, 0.032]], guides: [[[0.65, 0.77], [0.98, 0.86], [1.4, 1.08]]], wide: 0.012, deep: 0.06 }],
    holes: [
      { middle: true, shape: [[0, 0.5], [0.34, 0.5], [0.46, 0.34], [0.4, 0.13], [0, 0.12]], fill: 'mesh', gap: 0.045, frame: gloss },
      { shape: [[0.76, 0.44], [0.93, 0.48], [0.91, 0.2], [0.76, 0.18]], fill: 'none', round: 0.03 },
    ],
    rounds: [[0.845, 0.33, 0.03, { inside: true, rim: gloss, proud: -0.012 }]],
    gaps: [[[0, 0.78], [0.62, 0.84]]],
    panels: [{ middle: true, shape: [[0, 0.09], [0.88, 0.11], [0.96, 0.02], [0, -0.02]], look: 'plastic', out: 0.02 }],
  }),
  // big round eyes high on the wings and hardly any face between them
  falke: () => ({
    profile: [[-0.2, 0], [0, 0.01], [0.06, 0.036], [0.3, 0.036], [0.5, 0.006], [0.75, -0.06], [1.04, -0.2]], plate: 0,
    lamps: [{ shape: [[0.62, 0.84], [0.66, 1.02], [0.84, 1.16], [1.12, 1.26], [1.4, 1.26], [1.44, 1.06], [1.2, 0.9], [0.86, 0.78]], round: 0.07, eyes: [[0.84, 0.94, 0.05]], tiles: [], guides: [[[0.72, 0.86], [0.76, 1.02]], [[0.9, 0.82], [0.96, 0.9]]], wide: 0.014, deep: 0.05, base: LOOK.lampPale }],
    holes: [
      { middle: true, shape: [[0, 0.32], [0.42, 0.32], [0.48, 0.12], [0, 0.11]], fill: 'mesh', gap: 0.045 },
      { shape: [[0.54, 0.38], [0.94, 0.46], [0.92, 0.16], [0.56, 0.12]], fill: 'slats', gap: 0.045, wide: 0.016, frame: gloss, border: 0.01 },
    ],
    strips: [{ path: [[0.58, 0.47], [0.93, 0.54]], look: 'head', wide: 0.016, out: 0.005, show: true }],
    gaps: [[[0, 0.8], [0.4, 0.8], [0.6, 0.98]]],
    panels: [{ middle: true, shape: [[0, 0.09], [0.92, 0.11], [0.98, 0.02], [0, -0.03]], look: 'plastic', out: 0.024 }],
  }),

  // MIRABEL: round and cheerful, with a bright moustache
  mirabel: () => ({
    profile: [[-0.2, -0.04], [0, -0.04], [0.06, 0], [0.2, 0.03], [0.4, 0.03], [0.6, 0.005], [0.85, -0.03], [1.04, -0.1]], plate: 0.36,
    rounds: [[0.74, 0.82, 0.088, { halo: true }], [0.72, 0.5, 0.038, { rim: gloss }]],
    holes: [
      { middle: true, shape: [[0, 0.28], [0.6, 0.28], [0.66, 0.12], [0, 0.11]], fill: 'slats', gap: 0.035 },
    ],
    strips: [{ path: [[0.09, 0.72], [0.46, 0.75]], proud: 0.016, wide: 0.018 }, { middle: true, path: [[-0.6, 0.4], [0.6, 0.4]], look: 'gloss', wide: 0.01 }],
    gaps: [[[0, 0.62], [0.46, 0.64], [0.56, 0.9], [0.62, 1.0]]],
    panels: [{ middle: true, shape: [[0, 0.08], [0.82, 0.1], [0.9, 0.04], [0, 0]], look: 'plastic', out: 0.012 }],
  }),

  // ASHCOMBE: a temple front
  ashcombe: () => ({
    profile: [[-0.2, -0.03], [0, -0.03], [0.06, 0.012], [0.2, 0.036], [0.36, 0.036], [0.44, 0.004], [0.9, 0], [1.05, -0.05]], plate: 0.2,
    lamps: [{ shape: [[0.62, 0.68], [0.62, 0.87], [1, 0.885], [1.18, 0.885], [1.18, 0.72], [0.98, 0.68]], round: 0.02, tiles: [[0.67, 0.73, 0.94, 0.82, 3]], guides: [[[1.13, 0.86], [0.645, 0.85], [0.645, 0.705], [1.1, 0.72]]], wide: 0.012 }],
    holes: [
      { middle: true, shape: [[0, 0.985], [0.42, 0.985], [0.42, 0.42], [0, 0.42]], fill: 'bars', gap: 0.034, wide: 0.022, finish: chrome, frame: chrome, border: 0.032, deep: 0.05, round: 0.008 },
      { middle: true, shape: [[0, 0.3], [0.6, 0.3], [0.62, 0.12], [0, 0.12]], fill: 'mesh', gap: 0.04, frame: chrome, border: 0.01 },
      { shape: [[0.72, 0.36], [0.94, 0.38], [0.93, 0.16], [0.74, 0.14]], fill: 'mesh', gap: 0.04, frame: chrome, border: 0.01 },
    ],
    gaps: [[[0.44, 0.96], [0.96, 0.96]]],
    panels: [{ middle: true, shape: [[0, 0.07], [0.86, 0.09], [0.94, 0.04], [0, 0]], look: 'gloss', out: 0.014 }],
  }),
  moorland: () => ({
    profile: SUV, plate: 0.3,
    lamps: [{ shape: [[0.58, 0.72], [0.58, 0.86], [1, 0.9], [1.4, 0.92], [1.36, 0.8], [0.97, 0.72]], round: 0.01, tiles: [[0.63, 0.755, 0.9, 0.81, 4]], guides: [[[1.32, 0.9], [0.605, 0.845], [0.605, 0.74], [0.95, 0.745]]], wide: 0.012, deep: 0.055 }],
    holes: [
      { middle: true, shape: [[0, 0.86], [0.53, 0.86], [0.52, 0.72], [0, 0.7]], fill: 'mesh', gap: 0.032, finish: darkAlloy, frame: gloss },
      { middle: true, shape: [[0, 0.44], [0.72, 0.44], [0.78, 0.2], [0, 0.18]], fill: 'slats', gap: 0.04, wide: 0.018, frame: gloss },
    ],
    gaps: [[[0, 0.93], [0.6, 0.93], [0.98, 0.94]]], dots: [[0.3, 0.55], [0.75, 0.56]],
    panels: [{ middle: true, shape: [[0, 0.14], [0.6, 0.14], [0.66, 0.02], [0, 0.0]], look: 'alloy', out: 0.012 }],
  }),

  // NORRVIK: standing bars crossed by a slanting one, and hammers in the lamps
  norrvik: () => ({
    profile: SALOON, plate: 0.33,
    lamps: [{ shape: [[0.52, 0.7], [0.52, 0.87], [1, 0.92], [1.38, 0.95], [1.32, 0.8], [0.96, 0.7]], round: 0.012, eyes: [[0.62, 0.75, 0.026], [0.86, 0.83, 0.026]], guides: [[[0.55, 0.785], [0.9, 0.79]], [[0.9, 0.73], [0.9, 0.865]]], wide: 0.022 }],
    holes: [
      { middle: true, shape: [[0, 0.885], [0.42, 0.885], [0.44, 0.76], [0.39, 0.57], [0, 0.55]], fill: 'bars', gap: 0.042, wide: 0.014, finish: chrome, frame: chrome, border: 0.018 },
      { middle: true, shape: [[0, 0.42], [0.56, 0.42], [0.64, 0.14], [0, 0.12]], fill: 'slats', gap: 0.04 },
      { shape: [[0.8, 0.5], [0.94, 0.52], [0.93, 0.18], [0.76, 0.16]], fill: 'none', frame: gloss, border: 0.01 },
    ],
    strips: [{ middle: true, path: [[-0.38, 0.6], [0.4, 0.85]], proud: 0.012, wide: 0.026 }, { path: [[0.78, 0.2], [0.93, 0.22]], proud: 0.012, wide: 0.012 }],
    gaps: [[[0, 0.945], [0.6, 0.945], [0.95, 0.96]]], dots: [[0.52, 0.56], [0.75, 0.58]],
    panels: [{ middle: true, shape: [[0, 0.08], [0.84, 0.1], [0.9, 0.04], [0, 0]], look: 'gloss', out: 0.012 }],
  }),

  // ---- older cars ----
  dustdevil: () => ({
    profile: [[-0.1, -0.05], [0.1, -0.03], [0.24, 0.05], [0.4, 0.055], [0.46, -0.02], [0.52, -0.06], [0.9, -0.06], [0.97, 0.012], [1.05, -0.02]], plate: 0.16,
    holes: [{ middle: true, shape: [[0, 0.93], [0.955, 0.93], [0.965, 0.52], [0, 0.5]], fill: 'bars', gap: 0.03, wide: 0.01, finish: gloss, frame: chrome, border: 0.018, deep: 0.05, round: 0.02 }],
    strips: [{ middle: true, path: [[0, 0.92], [0, 0.52]], proud: 0.02, wide: 0.06, look: 'chrome' }, { path: [[0.62, 0.9], [0.62, 0.54]], look: 'groove', wide: 0.008, out: 0.006 }],
    panels: [{ middle: true, shape: [[0, 0.41], [1.16, 0.41], [1.16, 0.24], [0, 0.24]], look: 'chrome', out: 0.03, round: 0.03 }],
    rounds: [[0.6, 0.12, 0.045, { rim: chrome }]],
  }),
  parkway: () => ({
    profile: [[-0.1, -0.03], [0.08, 0], [0.18, 0.07], [0.4, 0.08], [0.46, 0.01], [0.9, -0.01], [1, 0.05], [1.08, 0]], plate: 0,
    rounds: [[0.64, 0.8, 0.075, {}], [0.86, 0.82, 0.075, {}], [0.8, 0.3, 0.05, { proud: 0.02 }]],
    holes: [{ middle: true, shape: [[0, 0.7], [0.96, 0.66], [0.94, 0.48], [0, 0.46]], fill: 'crate', gap: 0.036, finish: chrome, frame: chrome, border: 0.018, deep: 0.035 }],
    panels: [{ middle: true, shape: [[0, 0.4], [1.2, 0.42], [1.2, 0.14], [0.5, 0.18], [0, 0.16]], look: 'chrome', out: 0.045, round: 0.04 }],
    strips: [{ middle: true, path: [[-0.5, 0.92], [0, 0.9], [0.5, 0.92]], proud: 0.02, wide: 0.02 }],
  }),
  rubble: () => ({
    profile: [[-0.2, -0.12], [0, -0.1], [0.04, 0.09], [0.24, 0.1], [0.3, -0.03], [0.4, -0.03], [1, -0.03]], plate: 0,
    holes: [-0.42, -0.28, -0.14, 0, 0.14, 0.28, 0.42].filter((x) => x >= 0).map((x) => ({ shape: [[x - 0.042, 0.9], [x + 0.042, 0.9], [x + 0.036, 0.46], [x - 0.036, 0.46]], fill: 'mesh', gap: 0.05, round: 0.03, ...(x ? {} : { middle: false }) })),
    rounds: [[0.68, 0.74, 0.088, { halo: true, rim: gloss }], [0.62, 0.17, 0.045, { rim: plastic }]],
    panels: [{ middle: true, shape: [[0, 0.27], [0.92, 0.27], [0.92, 0.05], [0, 0.05]], look: 'plastic', out: 0.02, round: 0.02 }],
    gaps: [[[0, 0.97], [0.95, 0.97]]],
  }),
};

export const TAILS = {
  kaido: () => ({
    profile: REAR, plate: 0.58,
    lamps: [{ shape: [[0.5, 0.69], [0.52, 0.85], [1, 0.9], [1.42, 0.92], [1.34, 0.74], [0.96, 0.67]], guides: [[[0.535, 0.715], [0.55, 0.82], [1, 0.87], [1.36, 0.89]], [[0.68, 0.72], [0.96, 0.735], [1.28, 0.77]]], wide: 0.017, white: [[0.57, 0.73, 0.66, 0.775]], amber: [[0.72, 0.76, 0.9, 0.79]] }],
    holes: [plateRecess(0.44, 0.71)],
    gaps: [[[0, 0.415], [0.44, 0.415], [0.5, 0.44], [0.515, 0.69]]], dots: [[0.3, 0.3], [0.66, 0.3]],
    strips: [{ path: [[0.72, 0.2], [0.92, 0.21]], look: 'reflector', wide: 0.026, out: 0.004 }, { middle: true, path: [[-0.24, 0.74], [0.24, 0.74]], proud: 0.012, wide: 0.02 }],
    panels: [{ middle: true, shape: [[0, 0.16], [0.6, 0.16], [0.7, 0.02], [0, 0]], look: 'plastic', out: 0.008, fins: 4 }],
  }),
  hatch: () => ({
    profile: REAR, plate: 0.22,
    lamps: [{ shape: [[0.56, 0.7], [0.54, 0.9], [1, 0.94], [1.38, 0.96], [1.3, 0.72], [0.96, 0.66]], guides: [[[0.58, 0.72], [0.57, 0.87], [1, 0.905], [1.32, 0.925]], [[0.72, 0.7], [0.7, 0.86]], [[0.86, 0.69], [0.84, 0.87]]], wide: 0.016, white: [[0.6, 0.72, 0.68, 0.76]] }],
    holes: [plateRecess(0.09, 0.35)],
    gaps: [[[0, 0.44], [0.6, 0.44], [0.66, 0.5], [0.62, 0.68]]], dots: [[0.36, 0.34], [0.7, 0.34]],
    strips: [{ path: [[0.72, 0.17], [0.92, 0.18]], look: 'reflector', wide: 0.026, out: 0.004 }],
    panels: [{ middle: true, shape: [[0, 0.06], [0.72, 0.07], [0.78, 0], [0, -0.03]], look: 'plastic', out: 0.008, fins: 4 }],
  }),
  suv: () => ({
    profile: REAR, plate: 0.55,
    lamps: [{ shape: [[0.52, 0.7], [0.52, 0.86], [1, 0.92], [1.36, 0.94], [1.3, 0.72], [0.95, 0.66]], guides: [[[0.545, 0.84], [1, 0.895], [1.3, 0.915]], [[0.7, 0.715], [0.96, 0.7], [1.26, 0.745]], [[1.04, 0.72], [1.06, 0.89]]], wide: 0.018, white: [[0.56, 0.73, 0.66, 0.775]], amber: [[0.7, 0.76, 0.92, 0.79]] }],
    holes: [plateRecess(0.42, 0.68)],
    gaps: [[[0, 0.35], [0.72, 0.35], [0.8, 0.42], [0.78, 0.67]]], dots: [[0.3, 0.27], [0.68, 0.28]],
    strips: [{ path: [[0.7, 0.2], [0.93, 0.21]], look: 'reflector', wide: 0.028, out: 0.012 }, { middle: true, path: [[-0.3, 0.72], [0.3, 0.72]], proud: 0.014, wide: 0.026 }],
    panels: [{ middle: true, shape: [[0, 0.3], [1.3, 0.32], [1.3, 0.02], [0, 0.02]], look: 'plastic', out: 0.003, under: true }, { middle: true, shape: [[0, 0.12], [0.5, 0.12], [0.58, 0.02], [0, 0]], look: 'alloy', out: 0.014 }],
  }),
  stahlberg: () => ({
    profile: REAR, plate: 0.24,
    lamps: [{ shape: [[0.42, 0.7], [0.44, 0.81], [1, 0.88], [1.4, 0.92], [1.34, 0.78], [0.95, 0.68]], guides: [[[0.45, 0.79], [1, 0.855], [1.34, 0.89]], [[0.5, 0.72], [0.96, 0.71], [1.02, 0.74], [1.28, 0.8]]], wide: 0.016, white: [[0.5, 0.74, 0.6, 0.768]] }],
    holes: [plateRecess(0.1, 0.36)],
    strips: [{ middle: true, path: [[-0.42, 0.755], [0.42, 0.755]], proud: 0.014, wide: 0.018 }, { path: [[0.72, 0.21], [0.92, 0.22]], look: 'reflector', wide: 0.024, out: 0.004 }],
    gaps: [[[0, 0.44], [0.4, 0.44], [0.48, 0.5], [0.46, 0.7]]], dots: [[0.36, 0.34], [0.7, 0.36]],
    panels: [{ middle: true, shape: [[0, 0.08], [0.78, 0.09], [0.84, 0], [0, -0.02]], look: 'gloss', out: 0.01 }],
  }),
  stahlbergBox: () => ({
    profile: TAILGATE, plate: 0,
    lamps: [{ shape: [[0.8, 0.12], [0.8, 0.27], [0.97, 0.27], [0.97, 0.12]], round: 0.012, guides: [[[0.82, 0.16], [0.95, 0.16]], [[0.82, 0.23], [0.95, 0.23]]], wide: 0.02, white: [[0.84, 0.185, 0.93, 0.205]] }],
    gaps: [[[0.86, 1], [0.86, 0.36], [0, 0.36]]],
    panels: [{ middle: true, shape: [[0, 0.1], [0.7, 0.1], [0.7, 0], [0, 0]], look: 'plastic', out: 0.03 }],
  }),
  varro: () => ({
    profile: [[-0.2, -0.05], [0, -0.04], [0.06, 0], [0.3, 0.02], [0.5, 0.03], [0.62, 0], [0.9, -0.05], [1.04, -0.1]], plate: 0.36,
    rounds: [[0.52, 0.74, 0.066, { rim: gloss }], [0.79, 0.76, 0.066, { rim: gloss }]],
    holes: [
      { middle: true, shape: [[0, 0.9], [0.36, 0.9], [0.34, 0.66], [0, 0.64]], fill: 'slats', gap: 0.03, wide: 0.012 },
      { shape: [[0.62, 0.54], [0.94, 0.58], [0.92, 0.3], [0.66, 0.26]], fill: 'mesh', gap: 0.042 },
    ],
    strips: [{ path: [[0.7, 0.2], [0.9, 0.22]], look: 'reflector', wide: 0.018 }],
    panels: [{ middle: true, shape: [[0, 0.22], [0.82, 0.22], [0.9, 0.02], [0, -0.03]], look: 'carbon', out: 0.012, fins: 5 }],
  }),
  varroGt: () => ({
    profile: REAR, plate: 0.33,
    lamps: [{ shape: [[0.36, 0.78], [0.38, 0.84], [1, 0.93], [1.4, 0.98], [1.3, 0.78], [0.96, 0.6], [0.88, 0.6], [0.92, 0.8]], round: 0.01, guides: [[[0.4, 0.812], [0.95, 0.875], [0.94, 0.65]], [[1.02, 0.9], [1.34, 0.945]]], wide: 0.016, deep: 0.05 }],
    holes: [plateRecess(0.2, 0.46)],
    gaps: [[[0, 0.54], [0.5, 0.54], [0.58, 0.62], [0.56, 0.8]]], dots: [[0.4, 0.4], [0.7, 0.42]],
    strips: [{ path: [[0.72, 0.22], [0.9, 0.23]], look: 'reflector', wide: 0.02 }],
    panels: [{ middle: true, shape: [[0, 0.17], [0.8, 0.17], [0.88, 0], [0, -0.03]], look: 'carbon', out: 0.012, fins: 5 }],
  }),
  varroWedge: () => ({
    profile: [[-0.2, -0.05], [0, -0.04], [0.1, 0], [0.4, 0.03], [0.6, 0.02], [1.04, -0.1]], plate: 0.36,
    lamps: [{ shape: [[0.5, 0.74], [0.54, 0.86], [1, 0.92], [1.36, 0.96], [1.2, 0.8], [0.95, 0.72]], round: 0.004, guides: [[[0.55, 0.83], [0.66, 0.765], [0.72, 0.855]], [[0.76, 0.86], [0.86, 0.77], [0.94, 0.885]]], wide: 0.02, deep: 0.05 }],
    holes: [{ shape: [[0.3, 0.6], [0.95, 0.64], [0.92, 0.26], [0.42, 0.24]], fill: 'mesh', gap: 0.042, round: 0.004 }, { middle: true, shape: [[0, 0.88], [0.36, 0.88], [0.34, 0.7], [0, 0.7]], fill: 'mesh', gap: 0.035, round: 0.004 }],
    panels: [{ middle: true, shape: [[0, 0.22], [0.84, 0.22], [0.94, 0], [0, -0.04]], look: 'carbon', out: 0.02, fins: 6, round: 0.004 }],
  }),
  // a slot from side to side, two long lamps glowing in it
  bar: () => ({
    profile: [[-0.2, -0.03], [0, -0.03], [0.06, 0.01], [0.2, 0.04], [0.45, 0.044], [0.55, 0], [0.62, -0.02], [0.88, -0.02], [0.95, 0.015], [1.05, -0.03]], plate: 0.3,
    lamps: [{ shape: [[0.3, 0.64], [0.3, 0.87], [0.9, 0.87], [0.96, 0.76], [0.92, 0.64]], round: 0.02, guides: [[[0.33, 0.67], [0.33, 0.84], [0.89, 0.84], [0.93, 0.76], [0.89, 0.67], [0.33, 0.67]]], wide: 0.022, pots: [], white: [] }],
    holes: [{ middle: true, shape: [[0, 0.87], [0.275, 0.87], [0.275, 0.64], [0, 0.64]], fill: 'mesh', gap: 0.04, round: 0.01 }, plateRecess(0.17, 0.43)],
    gaps: [[[0, 0.52], [0.93, 0.53]]], strips: [{ path: [[0.7, 0.24], [0.92, 0.25]], look: 'reflector', wide: 0.026, out: 0.004 }],
    panels: [{ middle: true, shape: [[0, 0.12], [0.86, 0.13], [0.92, 0], [0, -0.02]], look: 'plastic', out: 0.012, fins: 4 }],
  }),
  truck: (m) => ({
    profile: TAILGATE, plate: 0.2,
    lamps: [{ shape: [[0.8, 0.46], [0.8, 0.92], [1, 0.92], [1.2, 0.92], [1.2, 0.46], [0.98, 0.46]], guides: [[[1.16, 0.885], [0.825, 0.885], [0.825, 0.5], [1.16, 0.5]], [[0.9, 0.6], [0.9, 0.78]]], wide: 0.02, white: [[0.855, 0.52, 0.94, 0.58]], round: 0.012 }],
    gaps: [[[0.765, 1], [0.765, 0.4], [0, 0.4]]],
    strips: [{ path: [[0.8, 0.36], [1.1, 0.36]], look: 'reflector', wide: 0.02, out: 0.02 }],
    panels: [{ middle: true, shape: [[0, 0.33], [1.12, 0.33], [1.12, 0.06], [0, 0.06]], look: m.dark ? 'plastic' : 'chrome', out: 0.02, round: 0.015, under: true }, { middle: true, shape: [[0, 0.8], [0.16, 0.8], [0.14, 0.7], [0, 0.7]], look: 'gloss', out: 0.012 }],
  }),
  sentinel: () => ({
    profile: REAR, plate: 0.58,
    lamps: [{ shape: [[0.56, 0.62], [0.56, 0.87], [1, 0.91], [1.2, 0.92], [1.18, 0.66], [0.96, 0.6]], guides: [[[0.59, 0.65], [0.59, 0.84], [1, 0.88], [1.15, 0.89], [1.14, 0.69], [0.96, 0.63], [0.59, 0.65]]], wide: 0.02, white: [[0.68, 0.71, 0.84, 0.77]] }],
    holes: [plateRecess(0.44, 0.71)],
    gaps: [[[0, 0.415], [0.46, 0.415], [0.53, 0.45], [0.54, 0.62]]], dots: [[0.3, 0.3], [0.66, 0.3]],
    strips: [{ path: [[0.72, 0.2], [0.92, 0.21]], look: 'reflector', wide: 0.026, out: 0.004 }, { middle: true, path: [[-0.54, 0.77], [0.54, 0.77]], proud: 0.014, wide: 0.022 }],
    panels: [{ middle: true, shape: [[0, 0.1], [0.7, 0.1], [0.78, 0], [0, -0.02]], look: 'plastic', out: 0.008 }],
  }),
  van: () => ({
    profile: TAILGATE, plate: 0.46,
    lamps: [{ shape: [[0.84, 0.4], [0.84, 0.94], [1, 0.95], [1.12, 0.95], [1.12, 0.4]], round: 0.014, tiles: [[0.86, 0.72, 0.97, 0.9]], white: [[0.86, 0.45, 0.97, 0.55]], amber: [[0.86, 0.58, 0.97, 0.69]], guides: [] }],
    gaps: [[[0, 1], [0, 0.36]], [[0.8, 1], [0.8, 0.36], [0, 0.36]]],
    panels: [{ middle: true, shape: [[0, 0.32], [1.1, 0.32], [1.1, 0], [0, 0]], look: 'plastic', out: 0.02, round: 0.01, under: true }, { middle: false, shape: [[0.05, 0.62], [0.12, 0.62], [0.12, 0.5], [0.05, 0.5]], look: 'gloss', out: 0.025 }],
  }),
  bus: () => ({
    profile: [[-0.1, -0.02], [0.05, 0.03], [0.3, 0.03], [0.34, 0], [1.1, 0]], plate: 0.45,
    rounds: [[0.82, 0.88, 0.06, {}], [0.82, 0.68, 0.06, {}], [0.82, 0.48, 0.05, { white: true }]],
    holes: [{ middle: true, shape: [[0, 0.95], [0.6, 0.95], [0.6, 0.58], [0, 0.58]], fill: 'slats', gap: 0.05, wide: 0.024 }],
    panels: [{ middle: true, shape: [[0, 0.3], [1.1, 0.3], [1.1, 0], [0, 0]], look: 'plastic', out: 0.02, round: 0.01, under: true }],
  }),
  kingsway: () => ({
    profile: [[-0.1, -0.03], [0.08, 0], [0.16, 0.08], [0.36, 0.09], [0.42, 0.01], [1.05, -0.02]], plate: 0.58,
    rounds: [[0.84, 0.72, 0.062, {}], [0.84, 0.52, 0.042, { white: true }]],
    panels: [{ middle: true, shape: [[0, 0.38], [1.2, 0.38], [1.2, 0.14], [0, 0.14]], look: 'chrome', out: 0.05, round: 0.03 }],
    gaps: [[[0, 0.44], [0.66, 0.44], [0.68, 0.94]]], strips: [{ middle: true, path: [[-0.24, 0.79], [0.24, 0.79]], proud: 0.02, wide: 0.02 }],
  }),
  halo: () => ({
    profile: REAR, plate: 0.24, words: 0,
    lamps: [{ shape: [[0.6, 0.74], [0.6, 0.83], [1, 0.9], [1.5, 0.95], [1.4, 0.83], [0.96, 0.75]], guides: [[[0.61, 0.785], [1, 0.83], [1.42, 0.895]]], wide: 0.02, deep: 0.045, white: [[0.64, 0.755, 0.74, 0.775]] }],
    strips: [{ middle: true, path: [[-0.61, 0.785], [0.61, 0.785]], look: 'tail', wide: 0.018, out: 0.007, show: true }],
    holes: [plateRecess(0.1, 0.37)], panels: [{ middle: true, shape: [[0, 0.08], [0.8, 0.09], [0.86, 0], [0, -0.02]], look: 'gloss', out: 0.01, fins: 4 }],
  }),
  pod: () => ({ ...NOSES.pod(), words: 0, mark: 0, strips: [{ middle: true, path: [[-0.6, 0.665], [0.6, 0.665]], look: 'tail', wide: 0.01, out: 0.01, show: true }] }),
  lightbar: () => ({
    profile: REAR, plate: 0.24,
    lamps: [{ shape: [[0.46, 0.72], [0.46, 0.82], [1, 0.9], [1.44, 0.95], [1.34, 0.82], [0.96, 0.72]], guides: [[[0.47, 0.785], [1, 0.865], [1.38, 0.92]], [[0.62, 0.745], [0.95, 0.745], [1.02, 0.77], [1.3, 0.85]]], wide: 0.018, deep: 0.05, white: [[0.5, 0.735, 0.58, 0.758]] }],
    strips: [{ middle: true, path: [[-0.47, 0.785], [0.47, 0.785]], look: 'tail', wide: 0.018, out: 0.007, show: true }, { path: [[0.74, 0.2], [0.92, 0.21]], look: 'reflector', wide: 0.022 }],
    holes: [plateRecess(0.1, 0.37)],
    gaps: [[[0, 0.45], [0.48, 0.45], [0.55, 0.52], [0.53, 0.72]]], dots: [[0.36, 0.33], [0.7, 0.35]],
    panels: [{ middle: true, shape: [[0, 0.08], [0.8, 0.09], [0.86, 0], [0, -0.02]], look: 'gloss', out: 0.01, fins: 4 }],
  }),
  // the rocket edition: a sharp trailing edge, a line of light right across under
  // it, and everything below cut away round the nozzles
  solaceRocket: () => ({
    profile: [[-0.3, -0.2], [0, -0.17], [0.3, -0.12], [0.56, -0.05], [0.62, 0.0], [0.8, 0.045], [1, 0.05], [1.05, 0.02]], plate: 0, mark: 0, words: 0.8,
    holes: [{ middle: true, shape: [[0, 0.54], [0.86, 0.54], [0.8, 0.12], [0.7, 0.06], [0, 0.06]], fill: 'none', deep: 0.16, back: LOOK.well, round: 0.006 }],
    strips: [{ middle: true, path: [[-0.99, 0.6], [0.99, 0.6]], look: 'tail', wide: 0.026, out: 0.006, show: true }],
    panels: [{ middle: true, shape: [[0, 0.09], [0.8, 0.1], [0.84, 0.0], [0, -0.05]], look: 'carbon', out: 0.02, fins: 8, round: 0.004 }],
  }),
  // four round lamps, close together
  hoshino: () => ({
    profile: REAR, plate: 0.55,
    rounds: [[0.56, 0.76, 0.062, { rim: gloss, halo: true }], [0.8, 0.78, 0.062, { rim: gloss, halo: true }]],
    holes: [plateRecess(0.42, 0.68), { shape: [[0.76, 0.42], [0.94, 0.45], [0.93, 0.2], [0.8, 0.16]], fill: 'mesh', gap: 0.045 }],
    gaps: [[[0, 0.385], [0.6, 0.385], [0.94, 0.52]]],
    panels: [{ middle: true, shape: [[0, 0.2], [0.7, 0.2], [0.78, 0], [0, -0.04]], look: 'carbon', out: 0.016, fins: 6 }],
  }),
  roadster: () => ({
    profile: REAR, plate: 0.3,
    lamps: [{ shape: [[0.54, 0.7], [0.56, 0.86], [0.8, 0.9], [1.2, 0.95], [1.16, 0.78], [0.95, 0.7]], round: 0.03, pots: [[0.68, 0.785, 0.04]], guides: [[[0.82, 0.84], [1, 0.87], [1.14, 0.9]], [[0.82, 0.75], [1, 0.77], [1.1, 0.8]]], wide: 0.014 }],
    holes: [plateRecess(0.16, 0.44)],
    gaps: [[[0, 0.52], [0.5, 0.52], [0.6, 0.6], [0.58, 0.7]]],
    panels: [{ middle: true, shape: [[0, 0.12], [0.7, 0.13], [0.78, 0], [0, -0.03]], look: 'plastic', out: 0.01, fins: 3 }],
    strips: [{ path: [[0.72, 0.24], [0.9, 0.25]], look: 'reflector', wide: 0.02 }],
  }),
  falke: () => ({
    profile: [[-0.2, -0.05], [0, -0.04], [0.06, 0.01], [0.2, 0.05], [0.42, 0.05], [0.6, 0.01], [0.85, -0.06], [1.04, -0.12]], plate: 0.36,
    lamps: [{ shape: [[0.48, 0.72], [0.5, 0.8], [1, 0.88], [1.5, 0.98], [1.42, 0.86], [0.96, 0.74]], round: 0.01, guides: [[[0.49, 0.765], [1, 0.835], [1.44, 0.93]]], wide: 0.022, deep: 0.045 }],
    strips: [{ middle: true, path: [[-0.5, 0.765], [0.5, 0.765]], look: 'tail', wide: 0.02, out: 0.006, show: true }],
    holes: [plateRecess(0.24, 0.5), { middle: true, shape: [[0, 0.98], [0.5, 0.96], [0.48, 0.86], [0, 0.87]], fill: 'bars', gap: 0.05, wide: 0.02, finish: gloss }],
    panels: [{ middle: true, shape: [[0, 0.17], [0.72, 0.17], [0.8, 0], [0, -0.03]], look: 'plastic', out: 0.012, fins: 5 }],
  }),
  mirabel: () => ({
    profile: REAR, plate: 0.55,
    lamps: [{ shape: [[0.72, 0.56], [0.7, 0.84], [0.95, 0.88], [1.14, 0.88], [1.14, 0.58], [0.95, 0.55]], round: 0.05, guides: [[[0.76, 0.61], [0.745, 0.8], [0.95, 0.835], [1.09, 0.835], [1.09, 0.62], [0.95, 0.6], [0.76, 0.61]]], wide: 0.02, white: [[0.82, 0.68, 0.92, 0.75]], rim: chrome }],
    holes: [plateRecess(0.42, 0.68)], gaps: [[[0, 0.33], [0.62, 0.33], [0.68, 0.45], [0.64, 1]]],
    strips: [{ middle: true, path: [[-0.26, 0.72], [0.26, 0.72]], proud: 0.014, wide: 0.02 }, { path: [[0.72, 0.22], [0.9, 0.23]], look: 'reflector', wide: 0.024 }],
    panels: [{ middle: true, shape: [[0, 0.12], [0.74, 0.13], [0.8, 0], [0, -0.02]], look: 'plastic', out: 0.008 }],
  }),
  ashcombe: () => ({
    profile: REAR, plate: 0.52,
    lamps: [{ shape: [[0.76, 0.58], [0.76, 0.86], [1, 0.87], [1.08, 0.87], [1.08, 0.6], [0.98, 0.58]], round: 0.016, guides: [[[0.79, 0.61], [0.79, 0.83], [0.96, 0.835], [0.96, 0.61], [0.79, 0.61]]], wide: 0.018, white: [[0.83, 0.69, 0.92, 0.74]], rim: chrome }],
    holes: [plateRecess(0.38, 0.65)],
    gaps: [[[0, 0.355], [0.62, 0.355], [0.7, 0.42], [0.7, 1]]],
    strips: [{ middle: true, path: [[-0.68, 0.68], [0.68, 0.68]], proud: 0.016, wide: 0.022 }, { middle: true, path: [[-1.1, 0.24], [1.1, 0.24]], proud: 0.012, wide: 0.016 }],
    panels: [{ middle: true, shape: [[0, 0.07], [0.8, 0.08], [0.86, 0], [0, -0.02]], look: 'gloss', out: 0.008 }],
  }),
  moorland: () => ({
    profile: REAR, plate: 0.5,
    lamps: [{ shape: [[0.82, 0.42], [0.82, 0.92], [1, 0.93], [1.08, 0.93], [1.08, 0.44]], round: 0.01, guides: [[[0.85, 0.46], [0.85, 0.88]], [[0.93, 0.46], [0.93, 0.88]]], wide: 0.022, deep: 0.04 }],
    holes: [plateRecess(0.38, 0.64)],
    strips: [{ middle: true, path: [[-0.82, 0.74], [0.82, 0.74]], look: 'gloss', wide: 0.07, out: 0.006, show: true }, { path: [[0.72, 0.2], [0.92, 0.2]], look: 'reflector', wide: 0.024 }],
    gaps: [[[0, 0.33], [0.72, 0.33], [0.78, 0.4], [0.78, 1]]],
    panels: [{ middle: true, shape: [[0, 0.13], [0.66, 0.13], [0.72, 0.01], [0, 0]], look: 'alloy', out: 0.012 }],
  }),
  // lamps that climb the back pillars
  norrvik: () => ({
    profile: REAR, plate: 0.52,
    lamps: [{ shape: [[0.56, 0.62], [0.58, 0.73], [0.84, 0.76], [0.86, 1.0], [0.985, 1.0], [1.22, 0.92], [1.18, 0.66], [0.96, 0.6]], round: 0.008, guides: [[[0.6, 0.665], [0.92, 0.69], [0.93, 0.97]], [[1.02, 0.68], [1.14, 0.72], [1.16, 0.88]]], wide: 0.02, deep: 0.05, white: [[0.64, 0.63, 0.78, 0.65]] }],
    holes: [plateRecess(0.38, 0.62)], gaps: [[[0, 0.35], [0.7, 0.35], [0.78, 0.42], [0.76, 0.62]]], dots: [[0.3, 0.27], [0.68, 0.28]],
    strips: [{ middle: true, path: [[-0.3, 0.66], [0.3, 0.66]], proud: 0.014, wide: 0.02 }, { path: [[0.72, 0.2], [0.92, 0.21]], look: 'reflector', wide: 0.024 }],
    panels: [{ middle: true, shape: [[0, 0.09], [0.8, 0.1], [0.86, 0], [0, -0.02]], look: 'gloss', out: 0.01 }],
  }),
  dustdevil: () => ({
    profile: [[-0.1, -0.05], [0.1, -0.03], [0.24, 0.05], [0.42, 0.055], [0.48, -0.01], [0.55, -0.03], [0.85, -0.03], [0.95, 0.03], [1.05, 0]], plate: 0.14,
    lamps: [{ shape: [[0.14, 0.6], [0.14, 0.82], [0.92, 0.82], [0.94, 0.6]], round: 0.014, tiles: [[0.18, 0.635, 0.52, 0.785], [0.55, 0.635, 0.9, 0.785]], guides: [], rim: chrome, deep: 0.04 }],
    panels: [{ middle: true, shape: [[0, 0.42], [1.14, 0.42], [1.14, 0.25], [0, 0.25]], look: 'chrome', out: 0.03, round: 0.03 }],
    gaps: [[[0, 0.93], [0.86, 0.93]]],
  }),
  parkway: () => ({
    profile: [[-0.1, -0.03], [0.08, 0], [0.18, 0.07], [0.42, 0.08], [0.48, 0.01], [1.05, 0]], plate: 0.56,
    holes: [{ middle: true, shape: [[0, 0.72], [0.9, 0.7], [0.9, 0.5], [0, 0.48]], fill: 'crate', gap: 0.036, finish: chrome, frame: chrome, border: 0.018, deep: 0.03 }],
    rounds: [[0.82, 0.3, 0.075, { proud: 0.03, white: true }]],
    panels: [{ middle: true, shape: [[0, 0.42], [1.2, 0.44], [1.2, 0.14], [0, 0.16]], look: 'chrome', out: 0.045, round: 0.04 }],
    gaps: [[[0, 0.79], [0.75, 0.79]]],
  }),
  rubble: () => ({
    profile: [[-0.2, -0.1], [0, -0.08], [0.04, 0.07], [0.24, 0.08], [0.3, 0], [1, 0]], plate: 0,
    lamps: [{ shape: [[0.8, 0.42], [0.8, 0.7], [0.97, 0.7], [0.97, 0.42]], round: 0.014, flat: true, guides: [[[0.82, 0.45], [0.82, 0.67], [0.95, 0.67], [0.95, 0.45], [0.82, 0.45]]], wide: 0.02, rim: gloss, white: [[0.855, 0.53, 0.915, 0.59]] }],
    gaps: [[[0.74, 1], [0.74, 0.34], [0, 0.34]]],
    panels: [{ middle: true, shape: [[0, 0.26], [0.94, 0.26], [0.94, 0.05], [0, 0.05]], look: 'plastic', out: 0.02, round: 0.02 }],
  }),
};
