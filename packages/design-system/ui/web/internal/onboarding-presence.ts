import * as IxOnboardingMotion from '@repo/design-system/ui/ix-onboarding-motion';
import * as IxOnboardingState from '@repo/design-system/ui/ix-onboarding-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

const Args = {
  present: Schema.Boolean,
  direction: Schema.Number,
  enter: Schema.Boolean,
  focus: Schema.Boolean,
  offset: Schema.Number,
  stiffness: Schema.Number,
  damping: Schema.Number,
  mass: Schema.Number,
  exitDuration: Schema.Number,
};
type PresenceArgs = Schema.Struct<typeof Args>['Type'];

const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The spring as WAAPI keyframes from `from` to 1, one per 10 ms, and its length. */
function springFrames(args: PresenceArgs, from: number) {
  const seconds = IxOnboardingMotion.onboardingSpringSeconds(args, 0.005);
  const frames: Keyframe[] = [];
  for (let at = 0; at < seconds; at += 0.01) {
    frames.push({ opacity: from + (1 - from) * IxOnboardingMotion.onboardingSpring(args, at) });
  }
  frames.push({ opacity: 1 });
  return { frames, duration: seconds * 1000 };
}

/**
 * The step panel's presence, as the source's `AnimatePresence mode="wait"`
 * around a motion element: while `present` is false the panel exits (a
 * 120 ms ease-in fade, sliding `offset` pixels against the move) and then
 * sends `ExitedPanel`; the next panel enters with a spring from `offset`
 * pixels along the move. As in motion, the fade runs on the compositor
 * (WAAPI) and the slide on animation frames, so a frame mid-motion matches
 * the source's. Under reduced motion the panel swaps at once. Without a DOM
 * (the test host) it never runs, and the test sends `ExitedPanel` itself.
 */
export const onboardingPresence = Mount.makeStream(
  'OnboardingPanelPresence',
  { args: Args },
  (node: unknown, initial, changes) =>
    Stream.callback<typeof IxOnboardingState.OnboardingFlowMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        let args = initial;
        let x = 0;
        let run = 0;
        let frame = 0;
        let fade: Animation | undefined;
        const place = (value: number) => {
          x = value;
          node.style.transform = value === 0 ? '' : `translateX(${value}px)`;
        };
        const stop = () => {
          run += 1;
          cancelAnimationFrame(frame);
          if (fade) {
            const { opacity } = getComputedStyle(node);
            fade.cancel();
            fade = undefined;
            node.style.opacity = opacity;
          }
        };
        // Slides from `from` to `to` on animation frames: `progress` maps
        // seconds to 0..1, and the slide ends at `seconds` and calls `done`.
        // The clock starts at the current frame's time, as motion's
        // frame-synced clock does, so an enter that follows an exit ending on
        // a frame advances a whole frame on its first step.
        const slide = (
          from: number,
          to: number,
          progress: (s: number) => number,
          seconds: number,
          done?: () => void,
        ) => {
          const id = run;
          const { currentTime } = document.timeline;
          let began = typeof currentTime === 'number' ? currentTime : undefined;
          place(from);
          const step = (now: number) => {
            if (id !== run) {
              return;
            }
            began ??= now;
            const elapsed = Math.max(0, now - began) / 1000;
            const finished = elapsed >= seconds;
            place(finished ? to : from + (to - from) * progress(elapsed));
            if (finished) {
              done?.();
              return;
            }
            frame = requestAnimationFrame(step);
          };
          frame = requestAnimationFrame(step);
        };
        const enter = (fromStart: boolean) => {
          stop();
          if (reducedMotion()) {
            place(0);
            node.style.opacity = '';
            return;
          }
          const fromX = fromStart ? args.direction * args.offset : x;
          const fromOpacity = fromStart ? 0 : Number(node.style.opacity || '1');
          node.style.opacity = '';
          const { frames, duration } = springFrames(args, fromOpacity);
          fade = node.animate(frames, { duration, easing: 'linear' });
          const travel = Math.abs(fromX) || 1;
          const seconds = IxOnboardingMotion.onboardingSpringSeconds(
            args,
            Math.min(0.5 / travel, 0.01),
          );
          slide(fromX, 0, (s) => IxOnboardingMotion.onboardingSpring(args, s), seconds);
        };
        const exit = () => {
          stop();
          const id = run;
          const done = () => {
            if (id === run) {
              Queue.offerUnsafe(queue, IxOnboardingState.OnboardingFlowMessage.ExitedPanel());
            }
          };
          if (reducedMotion()) {
            done();
            return;
          }
          const seconds = args.exitDuration;
          const fromOpacity = node.style.opacity || '1';
          node.style.opacity = '';
          fade = node.animate([{ opacity: fromOpacity }, { opacity: 0 }], {
            duration: seconds * 1000,
            easing: IxOnboardingMotion.onboardingEaseInCss,
            fill: 'forwards',
          });
          // The fade and the slide share their length; the slide's frames end
          // the exit, since the fade's `finished` lands a frame late.
          slide(
            x,
            args.direction * -args.offset,
            (s) => IxOnboardingMotion.onboardingEaseIn(s / seconds),
            seconds,
            done,
          );
        };

        if (args.focus) {
          node.focus({ preventScroll: true });
        }
        if (!args.present) {
          exit();
        } else if (args.enter) {
          enter(true);
        }
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              const was = args.present;
              args = next;
              if (was && !next.present) {
                exit();
              } else if (!was && next.present) {
                enter(false);
              }
            }),
          ),
        );
        yield* Effect.addFinalizer(() => Effect.sync(stop));
      }),
    ),
);
