import * as IxLogoMarqueeState from '@repo/design-system/ui/ix-logo-marquee-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

const asHtmlElement = (el: Element | null | undefined): HTMLElement | null =>
  el instanceof HTMLElement ? el : null;

const listen = (
  target: EventTarget,
  type: string,
  handler: EventListener,
  options?: AddEventListenerOptions,
) => {
  target.addEventListener(type, handler, options);
  return () => target.removeEventListener(type, handler, options);
};

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const marqueeLoop = Mount.makeStream(
  'IxLogoMarqueeLoop',
  {
    args: {
      speed: Schema.Number,
      direction: IxLogoMarqueeState.ixMarqueeDirectionSchema,
      gap: Schema.Number,
      paused: Schema.Boolean,
      reduced: Schema.Boolean,
    },
  },
  (node: unknown, args, changes) =>
    Stream.callback<typeof IxLogoMarqueeState.ixLogoMarqueeMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const root = node;
        let current = args;
        let held = false;
        let near = true;
        let offset = 0;
        let nudge = 0;
        let rate = 0;
        let span = 0;
        let copies = 4;
        let frame = 0;
        let last = 0;
        let observed: Element | undefined;

        const setHeld = (next: boolean) => {
          if (held !== next) {
            held = next;
            Queue.offerUnsafe(
              queue,
              IxLogoMarqueeState.ixLogoMarqueeMessage.HeldChanged({ held: next }),
            );
          }
        };

        const viewport = () => asHtmlElement(root.firstElementChild);
        const track = () => asHtmlElement(viewport()?.firstElementChild);
        const group = () => asHtmlElement(track()?.children[current.reduced ? 0 : 1]);

        const paint = () => {
          const t = track();
          if (t) {
            const x = current.reduced ? 0 : offset - span;
            t.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
          }
        };

        const measure = () => {
          const v = viewport();
          const g = group();
          if (!v || !g) {
            return;
          }
          const { width } = g.getBoundingClientRect();
          const loop = width > 0 ? width + current.gap : 0;
          span = loop;
          offset = loop > 0 ? IxLogoMarqueeState.clampMarquee(offset, -loop, loop) : 0;
          paint();
          const next = IxLogoMarqueeState.marqueeCopyCount(
            v.getBoundingClientRect().width,
            loop,
            current.reduced,
          );
          if (next !== copies) {
            copies = next;
            Queue.offerUnsafe(
              queue,
              IxLogoMarqueeState.ixLogoMarqueeMessage.MeasuredCopies({ copies: next }),
            );
          }
        };
        const v0 = viewport();
        if (typeof ResizeObserver === 'undefined') {
          measure();
        } else {
          const resize = new ResizeObserver(() => {
            const g = group();
            if (g !== null && g !== observed) {
              if (observed !== undefined) {
                resize.unobserve(observed);
              }
              resize.observe(g);
              observed = g;
            }
            measure();
          });
          if (v0) {
            resize.observe(v0);
          }
          measure();
          const g0 = group();
          if (g0) {
            resize.observe(g0);
            observed = g0;
          }
          yield* Effect.addFinalizer(() => Effect.sync(() => resize.disconnect()));
        }
        const tick = (now: number) => {
          frame = requestAnimationFrame(tick);
          const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
          last = now;
          const loop = span;
          if (loop <= 0) {
            return;
          }
          const moving = !(held || current.paused) && !current.reduced;
          rate += ((moving ? 1 : 0) - rate) * (1 - Math.exp(-dt / IxLogoMarqueeState.MARQUEE_RAMP));
          const pull = nudge * (1 - Math.exp(-dt / IxLogoMarqueeState.MARQUEE_SETTLE));
          nudge -= pull;
          const sign = current.direction === 'right' ? 1 : -1;
          let x = offset + sign * current.speed * rate * dt + pull;
          if (rate > 0.002 && Math.abs(nudge) < 0.25) {
            nudge = 0;
            x = IxLogoMarqueeState.foldMarqueeOffset(x, loop);
          } else {
            x = IxLogoMarqueeState.clampMarquee(x, -loop, loop);
          }
          offset = x;
          paint();
        };
        const start = () => {
          if (
            current.reduced ||
            !near ||
            frame !== 0 ||
            typeof requestAnimationFrame !== 'function'
          ) {
            return;
          }
          last = 0;
          frame = requestAnimationFrame(tick);
        };
        const stop = () => {
          if (frame !== 0 && typeof cancelAnimationFrame === 'function') {
            cancelAnimationFrame(frame);
          }
          frame = 0;
        };
        yield* Effect.addFinalizer(() => Effect.sync(stop));
        if (typeof IntersectionObserver !== 'undefined' && v0) {
          near = false;
          const io = new IntersectionObserver(
            (entries) => {
              const entry = entries.at(-1);
              if (entry) {
                near = entry.isIntersecting;
                if (near) {
                  start();
                } else {
                  stop();
                }
              }
            },
            { rootMargin: '96px' },
          );
          io.observe(v0);
          yield* Effect.addFinalizer(() => Effect.sync(() => io.disconnect()));
        } else {
          start();
        }
        const pin = () => {
          const v = viewport();
          if (!current.reduced && v) {
            if (v.scrollLeft !== 0) {
              v.scrollLeft = 0;
            }
            if (v.scrollTop !== 0) {
              v.scrollTop = 0;
            }
          }
        };

        const reveal = (target: HTMLElement) => {
          const v = viewport();
          const loop = span;
          if (!v || current.reduced || loop <= 0 || target === v) {
            return;
          }
          const view = v.getBoundingClientRect();
          const box = target.getBoundingClientRect();
          const pad = 12;
          let delta = 0;
          if (box.left < view.left + pad) {
            delta = view.left + pad - box.left;
          } else if (box.right > view.right - pad) {
            delta = view.right - pad - box.right;
          }
          if (delta !== 0) {
            nudge = IxLogoMarqueeState.clampMarquee(offset + nudge + delta, -loop, loop) - offset;
          }
        };

        const cleanups: (() => void)[] = [
          ...(v0 ? [listen(v0, 'scroll', pin, { passive: true })] : []),
          listen(root, 'pointerenter', (e) => {
            if (e instanceof PointerEvent && e.pointerType !== 'touch') {
              setHeld(true);
            }
          }),
          listen(root, 'pointerdown', () => setHeld(true)),
          listen(root, 'pointerup', (e) => {
            if (e instanceof PointerEvent && e.pointerType === 'touch') {
              setHeld(false);
            }
          }),
          listen(root, 'pointercancel', () => setHeld(false)),
          listen(root, 'pointerleave', () => setHeld(false)),
          listen(root, 'focusin', (e) => {
            setHeld(true);
            if (e.target instanceof HTMLElement) {
              reveal(e.target);
            }
          }),
          listen(root, 'focusout', () => setHeld(false)),
          listen(window, 'blur', () => setHeld(false)),
        ];
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            for (const fn of cleanups) {
              fn();
            }
          }),
        );

        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            const previous = current;
            current = next;
            if (next.gap !== previous.gap || next.reduced !== previous.reduced) {
              measure();
              if (next.reduced) {
                stop();
              } else {
                start();
              }
            }
          }),
        ).pipe(Effect.forkScoped);
      }),
    ),
);
