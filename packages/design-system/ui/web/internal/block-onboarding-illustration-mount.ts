import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

type MorphValues = {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly rx: number;
  readonly o: number;
  readonly d: number;
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutQuart = (t: number) => 1 - (1 - t) ** 4;
const isReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/** Glides an SVG rect or path from its current geometry to the target scene values. */
export const morphMount = Mount.make(
  'BlockOnboardingIllustrationMorph',
  {
    args: {
      x: Schema.Number,
      y: Schema.Number,
      w: Schema.Number,
      h: Schema.Number,
      rx: Schema.Number,
      o: Schema.Number,
      d: Schema.Number,
    },
  },
  (node: unknown, first, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof SVGElement)) {
        yield* Stream.runDrain(changes);
        return;
      }
      let now: MorphValues = first;
      let frameId: number | undefined;
      const write = (v: MorphValues) => {
        if (v.d < 0) {
          node.setAttribute('width', String(v.w));
          node.setAttribute('height', String(v.h));
          node.setAttribute('rx', String(v.rx));
          node.setAttribute('x', String(v.x));
          node.setAttribute('y', String(v.y));
        } else {
          node.setAttribute('stroke-dasharray', `${v.d} 1`);
        }
        node.setAttribute('opacity', String(v.o));
      };
      const stop = () => {
        if (frameId !== undefined) {
          cancelAnimationFrame(frameId);
          frameId = undefined;
        }
      };

      yield* Effect.addFinalizer(() => Effect.sync(stop));
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          stop();
          const from = now;
          if (isReducedMotion() || typeof requestAnimationFrame === 'undefined') {
            now = next;
            write(now);
            return;
          }
          let elapsed = 0;
          const duration = 600;
          const step = () => {
            elapsed += 16;
            const raw = Math.min(1, elapsed / duration);
            const t = easeOutQuart(raw);
            now = {
              x: lerp(from.x, next.x, t),
              y: lerp(from.y, next.y, t),
              w: lerp(from.w, next.w, t),
              h: lerp(from.h, next.h, t),
              rx: lerp(from.rx, next.rx, t),
              o: lerp(from.o, next.o, t),
              d: lerp(from.d, next.d, t),
            };
            write(now);
            frameId = raw < 1 ? requestAnimationFrame(step) : undefined;
          };
          frameId = requestAnimationFrame(step);
        }),
      );
    }).pipe(Effect.as(Component.noop)),
);
