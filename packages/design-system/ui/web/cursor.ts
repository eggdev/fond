import type { CursorOptions, CursorVariant } from '@repo/design-system/ui/cursor-options';
import * as CursorState from '@repo/design-system/ui/cursor-state';
import { cursor as cursorStyles } from '@repo/design-system/ui/styles/cursor';
import { cursorWeb } from '@repo/design-system/ui/web/internal/cursor.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Subscription } from 'effect/ui';
import { Html } from 'effect/ui/html';

const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function caretStyle(variant: CursorVariant) {
  if (variant === 'block') {
    return cursorStyles.caretBlock;
  }
  if (variant === 'underline') {
    return cursorStyles.caretUnderline;
  }
  return cursorStyles.caretDefault;
}

const Control = Html.component({
  name: 'Cursor',
  props: CursorState.CursorProps,
  model: CursorState.CursorModel,
  message: CursorState.CursorMessage,
}).make({
  init: ($) => CursorState.initialCursorModel($.props),
  update: {
    Started: ($, { cycle }) =>
      cycle === $.model.cycle ? $.evolve({ phase: 'typing', count: 0 }) : $.model,
    Typed: ($, { count, cycle }) => {
      if (cycle !== $.model.cycle) {
        return $.model;
      }
      if (count >= $.props.text.length) {
        return $.evolve({ phase: 'finished', count: $.props.text.length });
      }
      return $.evolve({ phase: 'typing', count });
    },
    Restarted: ($, { cycle }) =>
      cycle === $.model.cycle
        ? $.evolve({
            phase: $.props.delay <= 0 ? 'typing' : 'waiting',
            count: 0,
            cycle: cycle + 1,
          })
        : $.model,
  },
  subscriptions: ({
    model,
    props,
  }): ReadonlyArray<Subscription.Subscription<typeof CursorState.CursorMessage.Type>> =>
    CursorState.cursorSubscriptions(model, props),
  view: (h, model) => {
    const { label, color, variant, reducedMotion, className } = h.props;
    const text = CursorState.displayedCursorText(model, h.props);
    const showCard = CursorState.showCursorCard(model, h.props);
    const colorStyle = color === undefined ? undefined : { backgroundColor: color };
    return h.div
      .class(stylex.props(cursorStyles.root, cursorWeb.inline).className, className)
      .attrs({
        role: 'status',
        'aria-live': 'polite',
        'aria-label': label ? `${label}: ${h.props.text}` : h.props.text,
        'data-variant': variant,
      })
      .children(
        showCard &&
          h.div
            .key('card')
            .class(stylex.props(cursorStyles.card, cursorWeb.card).className)
            .children(
              h.span.class(stylex.props(cursorStyles.text).className).children(text),
              h.span
                .attrs({ 'aria-hidden': 'true', 'data-caret': variant })
                .class(
                  stylex.props(
                    caretStyle(variant),
                    reducedMotion ? cursorWeb.caretStatic : cursorWeb.caretBlink,
                  ).className,
                )
                .style(colorStyle ?? {}),
            ),
        label &&
          h.div
            .key('label')
            .class(stylex.props(cursorStyles.labelRow).className)
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class(stylex.props(cursorStyles.dot).className)
                .style(colorStyle ?? {}),
              h.span.class(stylex.props(cursorStyles.label).className).children(label),
            ),
      );
  },
});

/** A card where an agent's text types itself out with a blinking caret and optional label. */
export const cursor = <M>(h: Html.H<M>, options: CursorOptions) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      text: options.text,
      variant: options.variant ?? 'default',
      speed: options.speed ?? CursorState.CURSOR_DEFAULT_SPEED,
      delay: options.delay ?? CursorState.CURSOR_DEFAULT_DELAY,
      loop: options.loop ?? false,
      reducedMotion: options.reducedMotion ?? prefersReducedMotion(),
      ...(options.label === undefined ? {} : { label: options.label }),
      ...(options.color === undefined ? {} : { color: options.color }),
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
