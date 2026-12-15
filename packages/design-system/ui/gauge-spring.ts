/** The spring a notch enters with: stiffness 300, damping 20, mass 1. */
const stiffness = 300;
const damping = 20;
const natural = Math.sqrt(stiffness);
const ratio = damping / (2 * natural);
const damped = natural * Math.sqrt(1 - ratio * ratio);

/** Seconds after which a notch has come to rest: past it the spring is within a thousandth of 1. */
export const gaugeSpringSeconds = 0.8;

/**
 * How far a notch has come, from 0 to 1, a given number of seconds after its delay. It overshoots
 * 1 by about a tenth on the way and rests at 1.
 */
export function gaugeSpring(seconds: number) {
  if (seconds <= 0) {
    return 0;
  }
  if (seconds >= gaugeSpringSeconds) {
    return 1;
  }
  const decay = Math.exp(-ratio * natural * seconds);
  return (
    1 -
    decay * (Math.cos(damped * seconds) + ((ratio * natural) / damped) * Math.sin(damped * seconds))
  );
}
