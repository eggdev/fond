import type { OnboardingMotion } from '@repo/design-system/ui/ix-onboarding-options';

type Spring = Pick<OnboardingMotion, 'stiffness' | 'damping' | 'mass'>;

/**
 * How far a spring at rest has come from 0 to 1 after `seconds`, with no
 * starting velocity: motion's spring, for any damping ratio. The onboarding
 * default (280, 30, 0.8) is a hair over critical, so it does not overshoot.
 */
export function onboardingSpring(spec: Spring, seconds: number) {
  if (seconds <= 0) {
    return 0;
  }
  const natural = Math.sqrt(spec.stiffness / spec.mass);
  const ratio = spec.damping / (2 * Math.sqrt(spec.stiffness * spec.mass));
  if (Math.abs(ratio - 1) < 1e-6) {
    return 1 - Math.exp(-natural * seconds) * (1 + natural * seconds);
  }
  if (ratio < 1) {
    const damped = natural * Math.sqrt(1 - ratio * ratio);
    const decay = Math.exp(-ratio * natural * seconds);
    return (
      1 -
      decay *
        (Math.cos(damped * seconds) + ((ratio * natural) / damped) * Math.sin(damped * seconds))
    );
  }
  const spread = natural * Math.sqrt(ratio * ratio - 1);
  const fast = -ratio * natural - spread;
  const slow = -ratio * natural + spread;
  return 1 - (fast * Math.exp(slow * seconds) - slow * Math.exp(fast * seconds)) / (fast - slow);
}

/**
 * The seconds after which the spring stays within `rest` of its end, out of
 * a travel of 1: motion stops a spring the same way (its `restDelta`).
 */
export function onboardingSpringSeconds(spec: Spring, rest = 0.001) {
  let last = 0;
  for (let at = 0; at < 4; at += 0.004) {
    if (Math.abs(1 - onboardingSpring(spec, at)) > rest) {
      last = at;
    }
  }
  return last + 0.004;
}

/** motion's `easeIn`, `cubic-bezier(0.42, 0, 1, 1)`, solved for its progress. */
export function onboardingEaseIn(fraction: number) {
  const t = Math.min(1, Math.max(0, fraction));
  // x(u) = 3(1-u)²u·0.42 + 3(1-u)u² + u³, y(u) = 3(1-u)u² + u³.
  let low = 0;
  let high = 1;
  let u = t;
  for (let step = 0; step < 24; step += 1) {
    const x = 3 * (1 - u) * (1 - u) * u * 0.42 + 3 * (1 - u) * u * u + u * u * u;
    if (Math.abs(x - t) < 1e-6) {
      break;
    }
    if (x < t) {
      low = u;
    } else {
      high = u;
    }
    u = (low + high) / 2;
  }
  return 3 * (1 - u) * u * u + u * u * u;
}

/** The CSS form of `onboardingEaseIn`, for the web's opacity fade. */
export const onboardingEaseInCss = 'cubic-bezier(0.42, 0, 1, 1)';
