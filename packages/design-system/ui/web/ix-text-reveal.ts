import type { IxTextRevealOptions } from '@repo/design-system/ui/ix-text-reveal-options';
import * as IxTextRevealState from '@repo/design-system/ui/ix-text-reveal-state';
import { ixTextReveal as ixTextRevealStyles } from '@repo/design-system/ui/styles/ix-text-reveal';
import { button } from '@repo/design-system/ui/web/button';
import { ixTextWeb } from '@repo/design-system/ui/web/internal/ix-text.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';

const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const watchInView = Mount.makeStream(
  'IxTextRevealWatch',
  {
    args: {
      enabled: Schema.Boolean,
      once: Schema.Boolean,
      amount: Schema.Number,
    },
  },
  (node: unknown, args) =>
    Stream.callback<typeof IxTextRevealState.ixTextRevealMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          if (!args.enabled) {
            return null;
          }
          if (typeof IntersectionObserver === 'undefined' || !(node instanceof HTMLElement)) {
            Queue.offerUnsafe(queue, IxTextRevealState.ixTextRevealMessage.Seen());
            return null;
          }
          const observer = new IntersectionObserver(
            (entries) => {
              const hit = entries.some((entry) => entry.isIntersecting);
              if (hit) {
                Queue.offerUnsafe(queue, IxTextRevealState.ixTextRevealMessage.Seen());
                if (args.once) {
                  observer.disconnect();
                }
              } else if (!args.once) {
                Queue.offerUnsafe(queue, IxTextRevealState.ixTextRevealMessage.Left());
              }
            },
            { threshold: args.amount },
          );
          observer.observe(node);
          return () => observer.disconnect();
        }),
        (cleanup) => Effect.sync(() => cleanup?.()),
      ),
    ),
);

const IxTextRevealControl = Html.component(IxTextRevealState.ixTextRevealSpec).make({
  init: ($) => IxTextRevealState.ixTextRevealInitial($.props),
  update: {
    Seen: ($) => ($.model.inView ? $.model : $.evolve({ inView: true })),
    Left: ($) => ($.model.inView ? $.evolve({ inView: false }) : $.model),
    Replayed: ($) =>
      $.evolve({
        inView: true,
        generation: $.model.generation + 1,
        revealed: $.props.reducedMotion ? IxTextRevealState.textRevealGroups($.props).count : 0,
      }),
    Stepped: ($, { generation, from }) =>
      generation === $.model.generation && from === $.model.revealed
        ? $.evolve({ revealed: from + 1 })
        : $.model,
  },
  view: (h, model) => {
    const { props } = h;
    const { groups, step } = IxTextRevealState.textRevealGroups(props);
    const started = props.play && (!props.startOnView || model.inView);
    const animate = started && !props.reducedMotion;

    return h.div
      .attr('data-state', started ? 'revealed' : 'hidden')
      .attr('data-generation', String(model.generation))
      .class(stylex.props(ixTextRevealStyles.root).className, props.className)
      .onMount(
        watchInView({
          enabled: props.startOnView,
          once: props.once,
          amount: props.amount,
        }),
      )
      .children(
        h.span.key('sr').class(stylex.props(ixTextWeb.srOnly).className).children(props.text),
        h.span
          .key(`visual-${model.generation}`)
          .attr('aria-hidden', 'true')
          .class(stylex.props(ixTextWeb.revealInline).className)
          .children(
            groups.flatMap((group, g) => [
              ...(g > 0 ? [' '] : []),
              h.span
                .key(`${model.generation}-${group.key}`)
                .class(stylex.props(ixTextWeb.revealGroup).className)
                .children(
                  group.units.map((unit) => {
                    const el = h.span
                      .key(`${model.generation}-${unit.key}`)
                      .class(
                        stylex.props(
                          ixTextRevealStyles.unit,
                          ixTextWeb.revealUnit,
                          animate && ixTextWeb.revealAnimate,
                          !started && ixTextWeb.revealWaiting,
                        ).className,
                      )
                      .children(unit.text);
                    return animate
                      ? el.style({ animationDelay: `${Math.round(unit.index * step * 1000)}ms` })
                      : el;
                  }),
                ),
            ]),
          ),
        props.showReplay &&
          h.div
            .key('footer')
            .class(stylex.props(ixTextRevealStyles.footer).className)
            .children(
              button(h, {
                variant: 'outline',
                size: 'sm',
                label: props.replayLabel,
                onPress: IxTextRevealState.ixTextRevealMessage.Replayed(),
              }),
            ),
      );
  },
});

/** Staggered blur-up reveal of words or characters with optional replay. */
export function ixTextReveal<M>(h: Html.H<M>, options: IxTextRevealOptions) {
  return IxTextRevealControl(h, {
    key: options.key,
    props: {
      text: options.text,
      by: options.by ?? 'word',
      stagger: options.stagger ?? 0.055,
      maxDuration: options.maxDuration ?? 1.6,
      startOnView: options.startOnView ?? true,
      play: options.play ?? true,
      once: options.once ?? true,
      amount: options.amount ?? 0.35,
      showReplay: options.showReplay ?? false,
      replayLabel: options.replayLabel ?? 'Replay',
      reducedMotion: options.reducedMotion ?? prefersReducedMotion(),
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
