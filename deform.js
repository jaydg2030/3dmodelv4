// Shared deformation math used by both the earthquake and tsunami modules.
// Everything here is a simplified, illustrative model scaled for visibility.
import { SLAB_TOP_PTS } from './config.js';
import { interpY } from './interp.js';

export function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// ---- Overriding-plate deformation (one field, one strain state) ----
// s is the stored elastic strain (0 = unstrained, 1 = fully loaded). Loading
// displaces the plate by +field(s); the rupture returns s to 0, so the earthquake
// releases exactly what was accumulated. Coseismic sense (s: 1 -> 0): seaward
// motion that fades inland (about 50 m near the trench, about 5 m at the coast),
// uplift offshore, subsidence at the coast. Magnitudes are exaggerated.

const gauss = (x, c, w) => Math.exp(-((x - c) ** 2) / (2 * w * w));
const slabY = x => interpY(SLAB_TOP_PTS, x);

// Horizontal: loading drags the plate landward (-x). Inland stays put.
export function plateDx(x, s) {
  return -2.0 * s * Math.exp(-((Math.min(x, 0) / 17) ** 2));
}

// Vertical change of a point that stays in contact with the slab surface.
function slideDy(x, s) {
  return slabY(x + plateDx(x, s)) - slabY(x);
}

// Top surface: the trench tip follows the interface down-dip, the outer
// forearc is pulled down, and the region near the coast bulges up.
export function plateTopDy(x, s) {
  const tip = smoothstep(-10, -1, x);
  return tip * slideDy(x, s)
    - s * (0.9 * gauss(x, -7, 4) * (1 - tip) - 0.8 * gauss(x, -23, 6.5));
}

// Underside: slides along the slab where it is the fault interface; the
// flat base resting on the mantle wedge only moves horizontally.
export function plateBottomDy(x, s) {
  return smoothstep(-24, -19, x) * slideDy(x, s);
}

// Fraction of the stored strain released at x, rt seconds after the rupture
// starts. It behaves like a damped spring: it snaps back, overshoots, and
// settles at 1. The rupture spreads both ways from the hypocenter. (The visible
// bounce is exaggerated for teaching.)
export const HYPO_X = -10;
const SPRING_W = (2 * Math.PI) / 30, SPRING_DECAY = 12;
export function releaseAt(x, rt) {
  const u = rt - 0.6 * Math.abs(x - HYPO_X);
  if (u <= 0) return 0;
  return 1 - Math.exp(-u / SPRING_DECAY)
    * (Math.cos(SPRING_W * u) + Math.sin(SPRING_W * u) / (SPRING_W * SPRING_DECAY));
}

// How far the rupture front has passed x (used to color the fault).
export function frontAt(x, rt) {
  return smoothstep(0, 10, rt - 0.6 * Math.abs(x - HYPO_X));
}

// Seafloor height change caused by the rupture (what lifts the water).
export function seafloorDisp(x, slip) {
  return -plateTopDy(Math.min(x, 0), slip) * (1 - smoothstep(0, 4, x));
}

// Sea-surface height change, rt seconds after the rupture starts
// (illustrative, vertically exaggerated). The water is lifted by the seafloor
// as it springs up, and that hump immediately starts splitting into waves:
// one toward the coast and a smaller one out to sea.
export function waveElev(x, z, rt, slip) {
  if (rt <= 0) return 0;
  const hump = seafloorDisp(x, slip) * releaseAt(Math.min(x, 0), rt);
  const tau = rt - 12;
  if (tau <= 0) return hump;

  const g = (c, w) => Math.exp(-((x - c) ** 2) / (2 * w * w));
  const xc = -4 - 0.2 * tau; // landward crest reaches the shore near tau = 95
  const prog = Math.min(1, (-4 - xc) / 19);
  const A = (0.8 + 2.5 * prog ** 1.5) * slip * (1 - smoothstep(110, 220, tau));
  const sig = 8 - 3 * prog;
  const landward = A * (g(xc, sig) - 0.4 * g(xc - 2 * sig, 0.8 * sig) + 0.35 * g(xc + 2.4 * sig, sig));
  const seaward = 0.45 * slip * g(-2 + 0.35 * tau, 8);

  const blend = smoothstep(0, 25, tau);
  const zmod = 0.9 + 0.1 * Math.cos(z / 7);
  return (1 - blend) * hump + blend * (landward + seaward) * zmod;
}
