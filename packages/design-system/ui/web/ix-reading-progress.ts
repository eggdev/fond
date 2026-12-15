import type { IxReadingProgressOptions } from '@repo/design-system/ui/ix-reading-progress-options';
import * as IxReadingProgressState from '@repo/design-system/ui/ix-reading-progress-state';
import { ixReadingProgress as ixReadingProgressStyles } from '@repo/design-system/ui/styles/ix-reading-progress';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixProgressWeb } from '@repo/design-system/ui/web/internal/ix-progress.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check } from 'lucide';

const TrackReading = Mount.makeStream(
  'IxTrackReading',
  {
    args: {
      target: Schema.String,
      scroller: Schema.String,
      steps: Schema.Number,
      controlled: Schema.Boolean,
    },
  },
  (_node: unknown, args, changes) =>
    Stream.callback<number>((queue) =>
      Effect.gen(function* () {
        const setup = (current: typeof args) => {
          if (current.controlled || typeof document === 'undefined') {
            return null;
          }
          const scrollEl =
            current.scroller === '' ? null : document.querySelector<HTMLElement>(current.scroller);
          const targetEl =
            current.target === '' ? null : document.querySelector<HTMLElement>(current.target);
          const source: EventTarget = scrollEl ?? window;
          let frame = 0;

          const read = () => {
            frame = 0;
            const viewport = scrollEl ? scrollEl.clientHeight : window.innerHeight;
            let ratio: number;
            if (targetEl) {
              const rect = targetEl.getBoundingClientRect();
              const base = scrollEl ? scrollEl.getBoundingClientRect().top : 0;
              const travel = rect.height - viewport;
              ratio = travel <= 0 ? 1 : (base - rect.top) / travel;
            } else if (scrollEl) {
              const travel = scrollEl.scrollHeight - scrollEl.clientHeight;
              ratio = travel <= 0 ? 1 : scrollEl.scrollTop / travel;
            } else {
              const doc = document.documentElement;
              const travel = doc.scrollHeight - viewport;
              ratio = travel <= 0 ? 1 : window.scrollY / travel;
            }
            Queue.offerUnsafe(
              queue,
              IxReadingProgressState.stepFromReadingRatio(ratio, current.steps),
            );
          };

          const schedule = () => {
            if (frame !== 0) {
              return;
            }
            if (typeof requestAnimationFrame === 'function') {
              frame = requestAnimationFrame(read);
            } else {
              read();
            }
          };

          source.addEventListener('scroll', schedule, { passive: true });
          window.addEventListener('resize', schedule);
          const observer =
            typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
          if (observer) {
            if (targetEl) {
              observer.observe(targetEl);
            }
            if (scrollEl) {
              observer.observe(scrollEl);
            }
            if (!targetEl && !scrollEl) {
              observer.observe(document.documentElement);
            }
          }
          read();

          return () => {
            source.removeEventListener('scroll', schedule);
            window.removeEventListener('resize', schedule);
            observer?.disconnect();
            if (frame !== 0 && typeof cancelAnimationFrame === 'function') {
              cancelAnimationFrame(frame);
            }
            frame = 0;
          };
        };

        let cleanup = setup(args);
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              cleanup?.();
              cleanup = setup(next);
            }),
          ),
        );
        yield* Effect.addFinalizer(() => Effect.sync(() => cleanup?.()));
      }),
    ),
);

const IxReadingProgressControl = Html.component(IxReadingProgressState.ixReadingProgressSpec).make({
  init: () => ({ step: 0 }),
  update: {
    Read: ($, { step }) => ($.model.step === step ? $.model : $.evolve({ step })),
  },
  view: (h, model) => {
    const {
      target,
      scroller,
      progress: controlledProgress,
      steps,
      words,
      wordsPerMinute,
      label,
      doneLabel,
      className,
    } = h.props;
    const controlled = controlledProgress !== undefined;
    const activeStep = controlled
      ? IxReadingProgressState.stepFromReadingRatio(controlledProgress, steps)
      : model.step;
    const derived = IxReadingProgressState.deriveIxReadingProgress({
      step: activeStep,
      steps,
      words,
      wordsPerMinute,
      doneLabel,
    });

    return h.div
      .class(stylex.props(ixReadingProgressStyles.root).className, className)
      .onMount(
        TrackReading({ target, scroller, steps, controlled }).pipe(
          Mount.map((step) => IxReadingProgressState.ixReadingProgressMessage.Read({ step })),
        ),
      )
      .children(
        h.div
          .attrs({
            role: 'progressbar',
            'aria-label': label,
            'aria-valuemin': '0',
            'aria-valuemax': String(derived.steps),
            'aria-valuenow': String(derived.step),
            'aria-valuetext': derived.valueText,
            'data-state': derived.complete ? 'complete' : 'reading',
          })
          .class(stylex.props(ixReadingProgressStyles.track).className)
          .children(
            h.div.class(stylex.props(ixReadingProgressStyles.rail).className).children(
              h.span
                .attr('aria-hidden', 'true')
                .class(
                  stylex.props(ixReadingProgressStyles.fill, ixProgressWeb.fillScale).className,
                )
                .style({ transform: `scaleX(${derived.progress})` }),
            ),
          ),
        derived.estimate &&
          h.div
            .key('estimate')
            .class(
              stylex.props(
                ixReadingProgressStyles.estimate,
                ixProgressWeb.stack,
                ixProgressWeb.tabular,
              ).className,
            )
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class(
                  stylex.props(ixReadingProgressStyles.finish, ixProgressWeb.stackSizer).className,
                )
                .children(icon(h, { icon: Check, size: 12 }), derived.finish),
              h.span
                .attr('aria-hidden', 'true')
                .class(
                  stylex.props(
                    ixReadingProgressStyles.readout,
                    ixProgressWeb.stackSlot,
                    derived.complete
                      ? ixProgressWeb.stackSlotHidden
                      : ixProgressWeb.stackSlotVisible,
                  ).className,
                )
                .children(derived.readout),
              h.span
                .attr('aria-hidden', 'true')
                .class(
                  stylex.props(
                    ixReadingProgressStyles.finish,
                    ixProgressWeb.stackSlot,
                    derived.complete
                      ? ixProgressWeb.stackSlotVisible
                      : ixProgressWeb.stackSlotHidden,
                  ).className,
                )
                .children(
                  icon(h, { icon: Check, size: 12 }),
                  h.span
                    .class(stylex.props(ixReadingProgressStyles.finishText).className)
                    .children(derived.finish),
                ),
            ),
      );
  },
});

export function ixReadingProgress<M>(h: Html.H<M>, options: IxReadingProgressOptions = {}) {
  return IxReadingProgressControl(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: IxReadingProgressState.ixReadingProgressProps(options),
  });
}
