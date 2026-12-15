import * as Native from '@effect/ui-native/Native';
import { textEffects } from '@repo/design-system/ui/native/styles/text-effects';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { ScrambleTextOptions } from '@repo/design-system/ui/scramble-text-options';
import * as ScrambleTextState from '@repo/design-system/ui/scramble-text-state';

const Control = Native.component({
  name: 'ScrambleText',
  props: ScrambleTextState.scrambleProps,
  model: ScrambleTextState.ScrambleModel,
  message: ScrambleTextState.ScrambleMessage,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => ScrambleTextState.scrambleStart($.props.text),
  update: {
    Restarted: ($, { text }) => $.evolve(ScrambleTextState.scrambleStart(text)),
    Stepped: ($, { text, from }) =>
      $.evolve(ScrambleTextState.scrambleAdvance($.model, text, from)),
  },
  subscriptions: ({ model, props }) => ScrambleTextState.scrambleSubscriptions(model, props),
  view: (h, model) => {
    const s = textEffects(h.reads.theme);
    const node = h.text
      .style(s.scramble.text)
      .prop('accessibilityLabel', h.props.text)
      .prop('accessibilityLiveRegion', 'polite');
    return (
      h.props.className === undefined ? node : node.prop('className', h.props.className)
    ).children(ScrambleTextState.scrambleShown(model, h.props.text, h.props.reducedMotion));
  },
});

/** Text that resolves out of noise, one character at a time, on mount and whenever `text` changes. */
export const scrambleText = <M>(h: ThemedH<M>, options: ScrambleTextOptions) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      text: options.text,
      reducedMotion: options.reducedMotion ?? h.reads.theme.reducedMotion ?? false,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
