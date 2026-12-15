import * as Native from '@effect/ui-native/Native';
import type { CursorOptions, CursorVariant } from '@repo/design-system/ui/cursor-options';
import * as CursorState from '@repo/design-system/ui/cursor-state';
import { cursor as cursorStyles } from '@repo/design-system/ui/native/styles/cursor';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

function caretStyle(s: ReturnType<typeof cursorStyles>, variant: CursorVariant) {
  if (variant === 'block') {
    return s.caretBlock.view;
  }
  if (variant === 'underline') {
    return s.caretUnderline.view;
  }
  return s.caretDefault.view;
}

const Control = Native.component({
  name: 'Cursor',
  props: CursorState.CursorProps,
  model: CursorState.CursorModel,
  message: CursorState.CursorMessage,
  reads: Theme.nativeThemeReads,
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
  subscriptions: ({ model, props }) => [...CursorState.cursorSubscriptions(model, props)],
  view: (h, model) => {
    const s = cursorStyles(h.reads.theme);
    const { label, color, variant } = h.props;
    const text = CursorState.displayedCursorText(model, h.props);
    const showCard = CursorState.showCursorCard(model, h.props);
    const caretColor = color ?? h.reads.theme.accent;
    return h.view
      .prop('accessible', true)
      .prop('role', 'status')
      .prop('accessibilityLiveRegion', 'polite')
      .prop('accessibilityLabel', label ? `${label}: ${h.props.text}` : h.props.text)
      .style(s.root.view)
      .children(
        showCard &&
          h.view
            .key('card')
            .style(s.card.view)
            .children(
              h.text.style(s.text.text).children(text),
              h.view
                .prop('accessibilityElementsHidden', true)
                .prop('testID', `cursor-caret-${variant}`)
                .style({ ...caretStyle(s, variant), backgroundColor: caretColor }),
            ),
        Boolean(label) &&
          h.view
            .key('label')
            .style(s.labelRow.view)
            .children(
              h.view
                .prop('accessibilityElementsHidden', true)
                .style({ ...s.dot.view, backgroundColor: caretColor }),
              h.text.style(s.label.text).children(label),
            ),
      );
  },
});

/** A card where an agent's text types itself out with a caret and optional label. */
export const cursor = <M>(h: ThemedH<M>, options: CursorOptions) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      text: options.text,
      variant: options.variant ?? 'default',
      speed: options.speed ?? CursorState.CURSOR_DEFAULT_SPEED,
      delay: options.delay ?? CursorState.CURSOR_DEFAULT_DELAY,
      loop: options.loop ?? false,
      reducedMotion: options.reducedMotion ?? h.reads.theme.reducedMotion ?? false,
      ...(options.label === undefined ? {} : { label: options.label }),
      ...(options.color === undefined ? {} : { color: options.color }),
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
