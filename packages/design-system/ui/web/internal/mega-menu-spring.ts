/** A spring, as motion describes it: stiffness and damping, with a mass of 1. */
export type SpringSpec = {
  readonly kind: 'spring';
  readonly stiffness: number;
  readonly damping: number;
};

/** An ease-out tween that lasts `seconds`. */
type TweenSpec = { readonly kind: 'tween'; readonly seconds: number };

export type MotionSpec = SpringSpec | TweenSpec;

export const springSpec = (stiffness: number, damping: number): SpringSpec => ({
  kind: 'spring',
  stiffness,
  damping,
});

const settled = new Map<string, number>();

/** How far the spring has come from 0 to 1 after `seconds`, overshooting on the way (it is underdamped). */
function springValue(spec: SpringSpec, seconds: number) {
  if (seconds <= 0) {
    return 0;
  }
  const natural = Math.sqrt(spec.stiffness);
  const ratio = spec.damping / (2 * natural);
  const damped = natural * Math.sqrt(1 - ratio * ratio);
  const decay = Math.exp(-ratio * natural * seconds);
  return (
    1 -
    decay * (Math.cos(damped * seconds) + ((ratio * natural) / damped) * Math.sin(damped * seconds))
  );
}

/** The last time the spring is farther than a thousandth from rest, so it is at rest after. */
function springSeconds(spec: SpringSpec) {
  const key = `${spec.stiffness}/${spec.damping}`;
  const known = settled.get(key);
  if (known !== undefined) {
    return known;
  }
  let last = 0;
  for (let at = 0; at < 4; at += 0.005) {
    if (Math.abs(1 - springValue(spec, at)) > 0.001) {
      last = at;
    }
  }
  settled.set(key, last + 0.005);
  return last + 0.005;
}

/** The CSS `ease-out` curve, `cubic-bezier(0, 0, 0.58, 1)`, solved for its progress. */
function easeOut(fraction: number) {
  const t = Math.min(1, Math.max(0, fraction));
  let u = t;
  for (let step = 0; step < 8; step += 1) {
    const x = 3 * (1 - u) * u * u * 0.58 + u * u * u;
    const slope = 3 * 0.58 * (2 * u - 3 * u * u) + 3 * u * u;
    if (Math.abs(x - t) < 0.0001 || slope === 0) {
      break;
    }
    u = Math.min(1, Math.max(0, u - (x - t) / slope));
  }
  return 3 * (1 - u) * u * u + u * u * u;
}

/** The progress of a motion `seconds` into it, and whether it is over. */
export function motionValue(spec: MotionSpec, seconds: number) {
  if (spec.kind === 'tween') {
    return { value: easeOut(seconds / spec.seconds), finished: seconds >= spec.seconds };
  }
  return { value: springValue(spec, seconds), finished: seconds >= springSeconds(spec) };
}
