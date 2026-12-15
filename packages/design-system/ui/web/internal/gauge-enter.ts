import * as GaugeSpring from '@repo/design-system/ui/gauge-spring';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

/** What a notch looks like before it enters. The first paint is this, then the mount springs it in. */
export const notchHidden = { opacity: '0', transform: 'scale(0.85)' } as const;

/**
 * Springs a notch in from nothing after a delay, as the source's `motion.path` does. The frames
 * write the style themselves, so the notch is a step of the spring at any moment, not only at the
 * ends. Under reduced motion it appears at once.
 */
export const enterNotch = Mount.make(
  'DesignSystemGaugeNotch',
  { args: { delay: Schema.Number } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof SVGElement)) {
        return Component.noop;
      }
      let { delay } = args;
      let frame = 0;
      const rest = () => {
        node.style.opacity = '1';
        node.style.transform = 'scale(1)';
      };
      // The first frame is the start: the notch waits out its delay from there.
      let start: number | undefined;
      const step = (now: number) => {
        start ??= now;
        const late = (now - start) / 1000 - delay;
        const progress = GaugeSpring.gaugeSpring(late);
        node.style.opacity = String(Math.min(1, progress));
        node.style.transform = `scale(${0.85 + 0.15 * progress})`;
        if (late < GaugeSpring.gaugeSpringSeconds) {
          frame = requestAnimationFrame(step);
        } else {
          rest();
        }
      };
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        rest();
      } else {
        frame = requestAnimationFrame(step);
      }
      yield* Effect.addFinalizer(() => Effect.sync(() => cancelAnimationFrame(frame)));
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          ({ delay } = next);
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);
