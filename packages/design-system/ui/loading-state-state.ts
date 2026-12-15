/*
 * The patterns shared by the web and native loaders. A loader draws a 3 x 3 grid of pixels
 * with a shimmering label. The patterns are Drive (square cells, a chevron wavefront), Dots
 * (the same, round cells) and Orbit (a comet lapping the perimeter of the grid).
 */

/** Elapsed seconds as the loader shows them: `0.4s`, then `1m 5.0s`. */
export function formatElapsed(seconds: number) {
  if (seconds < 60) {
    return `${seconds.toFixed(1)}s`;
  }
  return `${Math.floor(seconds / 60)}m ${(seconds % 60).toFixed(1)}s`;
}

const chevron = globalThis.Array.from({ length: 9 }, (_, i) => {
  const row = Math.floor(i / 3);
  const column = i % 3;
  return (column + Math.abs(row - 1)) * 90;
});
const orbitOrder = [0, 1, 2, 5, 8, 7, 6, 3];
const orbit = globalThis.Array.from({ length: 9 }, (_, i) => {
  const step = orbitOrder.indexOf(i);
  return step === -1 ? null : step * 110;
});

type Pattern = {
  /** The delay of each cell in milliseconds, or `null` for a cell that never lights. */
  readonly delays: ReadonlyArray<number | null>;
  /** The length of one pulse in milliseconds. */
  readonly duration: number;
  readonly round: boolean;
};
export const patterns: globalThis.Record<'Drive' | 'Dots' | 'Orbit', Pattern> = {
  Drive: { delays: chevron, duration: 650, round: false },
  Dots: { delays: chevron, duration: 650, round: true },
  Orbit: { delays: orbit, duration: 950, round: false },
};
/** The opacity of a resting cell. */
export const pixelRest = 0.15;

// CSS `ease-in-out`, cubic-bezier(0.42, 0, 0.58, 1).
function easeInOut(x: number) {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 16; i++) {
    const t = (low + high) / 2;
    const inverse = 1 - t;
    const curveX = 3 * inverse * inverse * t * 0.42 + 3 * inverse * t * t * 0.58 + t ** 3;
    if (curveX < x) {
      low = t;
    } else {
      high = t;
    }
  }
  const t = (low + high) / 2;
  const inverse = 1 - t;
  return 3 * t * t * inverse + t ** 3;
}

/**
 * One pulse of a cell as the share of the way from `pixelRest` to full opacity, sampled each
 * frame: rest, up to full at 40%, back to rest. The cell's delay shifts the phase, since
 * a native loop cannot wait once and then repeat.
 */
export function pixelFrames(delay: number, duration: number) {
  const frame = 1000 / 60;
  return globalThis.Array.from({ length: Math.round(duration / frame) }, (_, i) => {
    const phase = ((((i * frame - delay) % duration) + duration) % duration) / duration;
    return phase < 0.4 ? easeInOut(phase / 0.4) : 1 - easeInOut((phase - 0.4) / 0.6);
  });
}
