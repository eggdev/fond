/** Where along the scroll, from 0 to 1, each of the seven story steps sits. */
export const STEP_AT: ReadonlyArray<number> = [0, 0.2, 0.36, 0.47, 0.57, 0.67, 1];

/** Where along the scroll each of the five layers is raised to view. */
export const LAYER_AT: ReadonlyArray<number> = [0.41, 0.47, 0.57, 0.67, 0.735];

export const explodedClamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const explodedSmoothstep = (edge0: number, edge1: number, x: number) => {
  const t = explodedClamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

const TILT = 52;
const TURN = -32;
const SHRINK = 0.12;
const SPREAD = 5;
const RAISE = 1.2;
const DIM = 0.4;

const LABEL_FROM = [0.33, 0.356, 0.381, 0.404, 0.431];
const LABEL_SPAN = 0.058;
const FOCUS_EDGES = [0.44, 0.547, 0.65, 0.708, 0.762];

export function explodedSceneAt(p: number) {
  const away = 1 - explodedSmoothstep(0.85, 0.99, p);
  const tilt = explodedSmoothstep(0.08, 0.25, p) * away;
  const spread = explodedSmoothstep(0.205, 0.37, p) * (1 - explodedSmoothstep(0.79, 0.93, p));
  const firstEdge = FOCUS_EDGES[0] ?? 0.44;
  const lastEdge = FOCUS_EDGES[4] ?? 0.762;
  const focus =
    p < firstEdge || p >= lastEdge
      ? -1
      : FOCUS_EDGES.findIndex((_, i) => i < 4 && p < (FOCUS_EDGES[i + 1] ?? 1)) + 1;
  const fade = 1 - explodedSmoothstep(0.768, 0.82, p);
  let bestStep = 0;
  let bestDist = Math.abs((STEP_AT[0] ?? 0) - p);
  for (let i = 1; i < STEP_AT.length; i++) {
    const dist = Math.abs((STEP_AT[i] ?? 0) - p);
    if (dist < bestDist) {
      bestDist = dist;
      bestStep = i;
    }
  }
  return {
    tilt: TILT * tilt,
    turn: TURN * tilt,
    size: 1 - SHRINK * tilt,
    lift: LAYER_AT.map((_, i) => i * SPREAD * spread + (i === focus ? RAISE : 0)),
    shade: LAYER_AT.map((_, i) => (focus < 0 || i === 0 || i === focus ? 1 : DIM)),
    label: LAYER_AT.map((_, i) => {
      const from = LABEL_FROM[i] ?? 0;
      return explodedSmoothstep(from, from + LABEL_SPAN, p) * fade;
    }),
    focus,
    step: bestStep,
  };
}
