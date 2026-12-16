import * as UiIxTypingIndicatorOptions from '@repo/design-system/ui/ix-typing-indicator-options';
import type {
  IxTypingIndicatorOptions,
  IxTypingPresenceOptions,
} from '@repo/design-system/ui/ix-typing-indicator-options';
import { ixTypingIndicator as ixTypingIndicatorStyles } from '@repo/design-system/ui/styles/ix-typing-indicator';
import { button } from '@repo/design-system/ui/web/button';
import { ixTextWeb } from '@repo/design-system/ui/web/internal/ix-text.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const IxTypingPresenceControl = Html.component(UiIxTypingIndicatorOptions.ixTypingRosterSpec).make({
  init: () => ({
    ...UiIxTypingIndicatorOptions.emptyTypingRoster,
    seen: [],
    shown: [],
    typists: [],
  }),
  update: {
    Ping: ($, { name }) =>
      $.evolve(UiIxTypingIndicatorOptions.typingPing($.model, name, $.model.clockMs, $.props)),
    Send: ($, { name }) => $.evolve(UiIxTypingIndicatorOptions.typingSend($.model, name)),
    Clear: ($, { name }) =>
      $.evolve(UiIxTypingIndicatorOptions.typingClear($.model, name, $.model.clockMs, $.props)),
    Reset: ($) => $.evolve(UiIxTypingIndicatorOptions.typingReset($.model)),
    Swept: ($, { seq, elapsed }) =>
      $.model.sweepSeq === seq
        ? $.evolve(
            UiIxTypingIndicatorOptions.typingSweep($.model, $.model.clockMs + elapsed, $.props),
          )
        : $.model,
    Released: ($, { seq, elapsed }) =>
      $.model.releaseSeq === seq && $.model.releasing
        ? $.evolve(
            UiIxTypingIndicatorOptions.typingRelease($.model, $.model.clockMs + elapsed, $.props),
          )
        : $.model,
  },
  subscriptions: ({ model }) => UiIxTypingIndicatorOptions.ixTypingRosterSubscriptions(model),
  parts: (p, model) => ({
    typists: model.typists,
    beat: model.beat,
    sending: model.sending,
    ping: p.part('button', (el, name: string) =>
      el.on('click', UiIxTypingIndicatorOptions.ixTypingRosterMessage.Ping({ name })),
    ),
    send: p.part('button', (el, name: string) =>
      el.on('click', UiIxTypingIndicatorOptions.ixTypingRosterMessage.Send({ name })),
    ),
    clear: p.part('button', (el, name: string) =>
      el.on('click', UiIxTypingIndicatorOptions.ixTypingRosterMessage.Clear({ name })),
    ),
    reset: p.part('button', (el) =>
      el.on('click', UiIxTypingIndicatorOptions.ixTypingRosterMessage.Reset()),
    ),
  }),
});

/** Manages a timed roster of active typists and exposes action buttons to its view. */
export function ixTypingPresence<M, R = never>(
  h: Html.H<M>,
  options: IxTypingPresenceOptions<View.Content<M, R>>,
) {
  return IxTypingPresenceControl(h, {
    key: options.key,
    props: {
      timeout: options.timeout ?? 3000,
      minVisible: options.minVisible ?? 900,
    },
    view: (parts) =>
      options.view({
        typists: parts.typists,
        beat: parts.beat,
        sending: parts.sending,
        pingButton: (label, name) =>
          parts.ping(button(h, { variant: 'outline', size: 'sm', label }).key(label), name),
        sendButton: (label, name) =>
          parts.send(button(h, { variant: 'outline', size: 'sm', label }).key(label), name),
        clearButton: (label, name) =>
          parts.clear(button(h, { variant: 'outline', size: 'sm', label }).key(label), name),
        resetButton: (label) =>
          parts.reset(button(h, { variant: 'outline', size: 'sm', label }).key(label)),
      }),
  });
}

const IxTypingIndicatorControl = Html.component(
  UiIxTypingIndicatorOptions.ixTypingIndicatorSpec,
).make({
  init: ($) => ({
    announced: UiIxTypingIndicatorOptions.describeTyping($.props.typists, $.props.max),
    wave: 0,
  }),
  update: {
    Announced: ($, { text }) =>
      $.model.announced === text ? $.model : $.evolve({ announced: text }),
    Pulsed: ($, { step }) => $.evolve({ wave: step }),
  },
  subscriptions: ({ model, props }) =>
    UiIxTypingIndicatorOptions.ixTypingIndicatorSubscriptions(model, props, false),
  view: (h, model) => {
    const { props } = h;
    const label = UiIxTypingIndicatorOptions.describeTyping(props.typists, props.max);
    const active = props.typists.length > 0;
    const width = Math.round(props.size * 2);
    const dot = Math.round(props.size * 0.23);
    const gap = Math.round(props.size * 0.15);
    const visibleLabel = label && !props.sending ? label : '';
    let state = 'idle';
    if (active) {
      state = props.sending ? 'sending' : 'active';
    }

    return h.div
      .attr('data-state', state)
      .class(stylex.props(ixTypingIndicatorStyles.root).className, props.className)
      .children(
        h.div
          .key('bubble')
          .attr('aria-hidden', 'true')
          .class(
            stylex.props(
              ixTypingIndicatorStyles.bubble,
              ixTextWeb.typingBubbleMotion,
              !active && ixTextWeb.typingBubbleHidden,
              active && props.sending && ixTextWeb.typingBubbleSending,
            ).className,
          )
          .style({ width: `${width}px`, height: `${props.size}px`, gap: `${gap}px` })
          .children(
            [0, 1, 2].map((i) =>
              h.span
                .key(`dot-${i}`)
                .class(
                  stylex.props(
                    ixTypingIndicatorStyles.dot,
                    active && !props.reducedMotion
                      ? ixTextWeb.typingDotWave
                      : ixTextWeb.typingDotReduced,
                  ).className,
                )
                .style({
                  width: `${dot}px`,
                  height: `${dot}px`,
                  ...(active && !props.reducedMotion ? { animationDelay: `${i * 180}ms` } : {}),
                }),
            ),
          ),
        props.showLabel &&
          visibleLabel !== '' &&
          h.span
            .key('label')
            .attr('aria-hidden', 'true')
            .class(stylex.props(ixTypingIndicatorStyles.label, ixTextWeb.typingLabel).className)
            .children(visibleLabel),
        h.span
          .key('status')
          .attrs({ role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' })
          .class(stylex.props(ixTextWeb.srOnly).className)
          .children(model.announced),
      );
  },
});

/** A chat typing bubble with three animated dots and an accessible status announcement. */
export function ixTypingIndicator<M>(h: Html.H<M>, options: IxTypingIndicatorOptions) {
  return IxTypingIndicatorControl(h, {
    key: options.key,
    props: {
      typists: [...options.typists],
      sending: options.sending ?? false,
      max: options.max ?? 2,
      size: options.size ?? 34,
      showLabel: options.showLabel ?? true,
      announceAfter: options.announceAfter ?? 700,
      reducedMotion: options.reducedMotion ?? prefersReducedMotion(),
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
