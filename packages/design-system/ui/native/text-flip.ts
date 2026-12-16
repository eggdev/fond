import { Animation } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { textEffects } from '@repo/design-system/ui/native/styles/text-effects';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { TextFlipOptions } from '@repo/design-system/ui/text-flip-options';
import * as TextFlipState from '@repo/design-system/ui/text-flip-state';
import type { FlipPhaseType } from '@repo/design-system/ui/text-flip-state';

/** The web curves: ease out into the slot, ease in on the way out. */
const easeOut = Animation.timing({
  duration: TextFlipState.FLIP_MOVE_MS,
  easing: (t) => 1 - (1 - t) ** 3,
});
const easeIn = Animation.timing({ duration: TextFlipState.FLIP_MOVE_MS, easing: (t) => t ** 3 });

/** Where the word is drawn in each phase, and how it gets there. */
const flipMotion = (phase: FlipPhaseType) => {
  if (phase === 'leaving') {
    return {
      target: { opacity: 0, transform: [{ translateY: TextFlipState.FLIP_OFFSET }] },
      curve: easeIn,
    };
  }
  if (phase === 'staged') {
    return {
      target: { opacity: 0, transform: [{ translateY: -TextFlipState.FLIP_OFFSET }] },
      curve: Animation.immediate,
    };
  }
  return { target: { opacity: 1, transform: [{ translateY: 0 }] }, curve: easeOut };
};

const Control = Native.component({
  name: 'TextFlip',
  props: TextFlipState.flipProps,
  model: TextFlipState.FlipModel,
  message: TextFlipState.FlipMessage,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => TextFlipState.flipInitial(),
  update: {
    Elapsed: ($, message) =>
      $.evolve(TextFlipState.flipAdvance($.model, $.props.words.length, message)),
  },
  subscriptions: ({ model, props }) => TextFlipState.flipSubscriptions(model, props),
  view: (h, model) => {
    const { prefix, words, className } = h.props;
    const s = textEffects(h.reads.theme);
    const { target, curve } = flipMotion(model.phase);
    const root = h.view
      .prop('accessible', true)
      .prop('accessibilityLabel', TextFlipState.flipSentence(prefix, words))
      .style(s.flip.view);
    return (className === undefined ? root : root.prop('className', className)).children(
      h.text
        .key('prefix')
        .prop('accessibilityElementsHidden', true)
        .style(s.flip.text)
        .children(prefix),
      h.view
        .key('word')
        .prop('accessibilityElementsHidden', true)
        .style(s.flipWord.view)
        .pipe(Animation.style(target, curve))
        .children(
          h.text
            .style({ ...s.flip.text, ...s.flipWord.text })
            .children(TextFlipState.flipWord(words, model.index)),
        ),
    );
  },
});

/** A fixed phrase followed by a word that flips through a list. */
export const textFlip = <M>(h: ThemedH<M>, options: TextFlipOptions) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      prefix: options.prefix,
      words: options.words,
      interval: options.interval ?? TextFlipState.FLIP_DEFAULT_INTERVAL_MS,
      reducedMotion: options.reducedMotion ?? h.reads.theme.reducedMotion ?? false,
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordClassName === undefined ? {} : { wordClassName: options.wordClassName }),
    },
  });
