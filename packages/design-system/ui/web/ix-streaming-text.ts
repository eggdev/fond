import type { IxStreamingTextOptions } from '@repo/design-system/ui/ix-streaming-text-options';
import * as IxStreamingTextState from '@repo/design-system/ui/ix-streaming-text-state';
import { ixStreamingText as ixStreamingTextStyles } from '@repo/design-system/ui/styles/ix-streaming-text';
import { ixTextWeb } from '@repo/design-system/ui/web/internal/ix-text.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const IxStreamingTextControl = Html.component(IxStreamingTextState.ixStreamingSpec).make({
  init: ($) => IxStreamingTextState.ixStreamingInitial($.props),
  update: {
    Advance: ($, { by }) => {
      if ($.model.status !== 'streaming') {
        return $.model;
      }
      const total = $.props.text.length;
      const next = Math.min(total, $.model.index + by);
      if (next < total) {
        return next === $.model.index ? $.model : $.evolve({ index: next });
      }
      return $.evolve({ index: total, status: 'done' }).emit(
        IxStreamingTextState.ixStreamingEvents.Done(),
      );
    },
    Start: ($) =>
      $.model.status === 'idle' || $.model.status === 'paused'
        ? $.evolve({ status: 'streaming' })
        : $.model,
    Pause: ($) => ($.model.status === 'streaming' ? $.evolve({ status: 'paused' }) : $.model),
    Skip: ($) => {
      const total = $.props.text.length;
      const done = $.evolve({ index: total, status: 'done' });
      return $.model.status === 'done'
        ? done
        : done.emit(IxStreamingTextState.ixStreamingEvents.Done());
    },
    Reset: ($) => $.evolve(IxStreamingTextState.ixStreamingInitial($.props)),
    Replay: ($) =>
      $.props.reducedMotion
        ? $.evolve({ index: $.props.text.length, status: 'done' }).emit(
            IxStreamingTextState.ixStreamingEvents.Done(),
          )
        : $.evolve({ index: 0, status: 'streaming' }),
  },
  subscriptions: ({ model, props }) => IxStreamingTextState.ixStreamingSubscriptions(model, props),
  view: (h, model) => {
    const { props } = h;
    const { visible, status, done } = IxStreamingTextState.ixStreamingDerived(model, props);
    const blink = !props.reducedMotion && (status === 'idle' || status === 'paused');

    return h.div
      .attrs({
        role: 'group',
        'aria-label': props.label,
        'aria-busy': `${status === 'streaming'}`,
      })
      .class(stylex.props(ixStreamingTextStyles.root).className, props.className)
      .children(
        h.p
          .attr('aria-hidden', 'true')
          .class(stylex.props(ixStreamingTextStyles.body, ixTextWeb.streamBody).className)
          .children(
            h.span
              .key('ghost')
              .class(stylex.props(ixTextWeb.streamGhost).className)
              .children(props.text),
            h.span
              .key('live')
              .class(stylex.props(ixTextWeb.streamLive).className)
              .children(
                visible,
                h.span
                  .key('caret')
                  .attr('aria-hidden', 'true')
                  .class(stylex.props(ixTextWeb.caretSlot).className)
                  .children(
                    h.span.class(
                      stylex.props(
                        ixStreamingTextStyles.caret,
                        ixTextWeb.caretBar,
                        blink && ixTextWeb.caretBlink,
                        done && ixTextWeb.caretHidden,
                      ).className,
                    ),
                  ),
              ),
          ),
        h.span
          .key('status')
          .attrs({ role: 'status', 'aria-live': 'polite' })
          .class(stylex.props(ixTextWeb.srOnly).className)
          .children(done ? props.text : ''),
        props.showSkip &&
          h.div
            .key('actions')
            .class(stylex.props(ixStreamingTextStyles.footer).className)
            .children(
              h.button
                .attrs({
                  type: 'button',
                  'aria-label': done ? `Replay ${props.label}` : 'Skip to the end',
                })
                .class(
                  stylex.props(
                    ixStreamingTextStyles.action,
                    ixTextWeb.interactive,
                    ixTextWeb.streamAction,
                  ).className,
                )
                .on(
                  'click',
                  done
                    ? IxStreamingTextState.ixStreamingMessage.Replay()
                    : IxStreamingTextState.ixStreamingMessage.Skip(),
                )
                .children(done ? 'Replay' : 'Skip'),
            ),
      );
  },
});

/** Incrementally streams text with a caret and a Skip/Replay control. */
export function ixStreamingText<M>(h: Html.H<M>, options: IxStreamingTextOptions<M>) {
  return IxStreamingTextControl(h, {
    key: options.key,
    props: {
      text: options.text,
      tokensPerSecond: options.tokensPerSecond ?? 18,
      autoStart: options.autoStart ?? true,
      showSkip: options.showSkip ?? true,
      label: options.label ?? 'Streamed response',
      reducedMotion: options.reducedMotion ?? prefersReducedMotion(),
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: {
      Done: () => options.onDone?.(),
    },
  });
}
