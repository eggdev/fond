import { Clock, Effect, Stream } from 'effect';
import { Subscription } from 'effect/ui';

export function chartFrames<M>(frame: (elapsed: number) => M) {
  return Subscription.make(
    'chart-animation',
    Stream.unwrap(
      Clock.currentTimeMillis.pipe(
        Effect.map((start) =>
          Stream.tick('16 millis').pipe(
            Stream.mapEffect(() => Clock.currentTimeMillis),
            Stream.map((now) => frame(now - start)),
          ),
        ),
      ),
    ),
  );
}
export function chartEase(fraction: number) {
  const t = Math.min(1, Math.max(0, fraction));
  if (t === 0 || t === 1) {
    return t;
  }
  // Solve the source animation's CSS ease cubic-bezier(0.25, 0.1, 0.25, 1).
  let u = t;
  for (let i = 0; i < 8; i++) {
    const error = ((u - 0.75) * u + 0.75) * u - t;
    if (Math.abs(error) < 0.0001) {
      break;
    }
    u = Math.max(0, Math.min(1, u - error / ((3 * u - 1.5) * u + 0.75)));
  }
  return ((-1.7 * u + 2.4) * u + 0.3) * u;
}
