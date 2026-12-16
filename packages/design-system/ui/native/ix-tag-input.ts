import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxTagInputOptions } from '@repo/design-system/ui/ix-tag-input-options';
import * as IxTagInputState from '@repo/design-system/ui/ix-tag-input-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixTagInput as ixTagInputStyles } from '@repo/design-system/ui/native/styles/ix-tag-input';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Effect, Option } from 'effect';
import { Command, Component, Renderer } from 'effect/ui';
import { X } from 'lucide';

const inputRef = Native.ref('IxTagInputEntry');

const focusInput = Command.make('IxTagInput.focus', {}, () =>
  Effect.gen(function* () {
    const found = yield* Renderer.Refs.use((refs) => refs.lookup(inputRef));
    if (Option.isSome(found)) {
      yield* Native.Host.useSync((host) => host.focus(found.value));
    }
    return Component.noop;
  }),
);

const Control = Native.component({
  ...IxTagInputState.ixTagSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: IxTagInputState.ixTagState.init,
  update: {
    Typed: IxTagInputState.ixTagState.update,
    Key: IxTagInputState.ixTagState.update,
    Pasted: IxTagInputState.ixTagState.update,
    Blurred: IxTagInputState.ixTagState.update,
    Focused: IxTagInputState.ixTagState.update,
    Added: IxTagInputState.ixTagState.update,
    Removed: ($, message) => {
      const next = IxTagInputState.ixTagState.update($, message);
      if (!message.refocus) {
        return next;
      }
      return 'run' in next ? next.run(focusInput.make()) : $.set(next).run(focusInput.make());
    },
    RejectExpired: IxTagInputState.ixTagState.update,
    FlashExpired: IxTagInputState.ixTagState.update,
  },
  view: (h, model) => {
    const { label, placeholder, hint, separators, max } = h.props;
    const styles = ixTagInputStyles(h.reads.theme);
    const tags = IxTagInputState.currentIxTags(h.props, model);
    const armedIndex = IxTagInputState.armedIxTagIndex(model, tags);
    const rejectionText = IxTagInputState.ixTagRejectionMessage(model.rejection, max);
    const showRejection = model.rejection?.visible === true && rejectionText.length > 0;
    const splitter = IxTagInputState.ixTagSplitter(separators);
    const seen = new Map<string, number>();

    return h.view.style(styles.root.view).children(
      label !== undefined && h.text.style(styles.label.text).children(label),
      Pressable(h, { onPress: IxTagInputState.ixTagMessage.Focused() })
        .prop('accessible', false)
        .style({
          ...styles.list.view,
          ...(model.focused ? styles.listFocused.view : undefined),
        })
        .children(
          tags.map((tag, index) => {
            const count = seen.get(tag) ?? 0;
            seen.set(tag, count + 1);
            const chipKey = count === 0 ? tag : `${tag}#${count}`;
            const lit = armedIndex === index || model.flashed === tag;
            return h.view
              .key(chipKey)
              .style({
                ...styles.chip.view,
                ...(lit ? styles.chipLit.view : undefined),
              })
              .children(
                h.text
                  .style({
                    ...styles.chipText.text,
                    ...(lit ? styles.chipTextLit.text : undefined),
                  })
                  .children(tag),
                Pressable(h, {
                  onPress: IxTagInputState.ixTagMessage.Removed({ index, refocus: true }),
                  props: { hitSlop: 5 },
                })
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', `Remove ${tag}`)
                  .style(styles.remove.view)
                  .children(
                    icon(h, {
                      icon: X,
                      size: 12,
                      strokeWidth: 1.75,
                      color: lit ? h.reads.theme.onAccent : h.reads.theme.fgMuted,
                    }),
                  ),
              );
          }),
          h.view
            .key('field')
            .style(styles.entryWrap.view)
            .children(
              h.input
                .ref(inputRef)
                .value(model.draft)
                .prop('placeholder', placeholder)
                .prop('placeholderTextColor', h.reads.theme.fgMuted)
                .prop('accessibilityLabel', label ?? 'Tags')
                .prop('accessibilityHint', hint)
                .prop('autoCapitalize', 'none')
                .prop('autoCorrect', false)
                .prop('returnKeyType', 'done')
                .prop('submitBehavior', 'submit')
                .style({ ...styles.input.view, ...styles.input.text, padding: 0 })
                .on('focus', IxTagInputState.ixTagMessage.Focused())
                .on('blur', IxTagInputState.ixTagMessage.Blurred())
                .on('input', ({ value }) => {
                  if (splitter.test(value)) {
                    return IxTagInputState.ixTagMessage.Added({ raws: value.split(splitter) });
                  }
                  return IxTagInputState.ixTagMessage.Typed({ value });
                })
                .on('submit', ({ value }) => IxTagInputState.ixTagMessage.Added({ raws: [value] }))
                .on('keyPress', ({ key }) =>
                  key === 'Backspace' && model.draft === ''
                    ? IxTagInputState.ixTagMessage.Key({
                        key: 'Backspace',
                        repeat: false,
                        start: 0,
                        end: 0,
                      })
                    : undefined,
                ),
            ),
        ),
      h.view
        .style(styles.foot.view)
        .children(
          h.text
            .style(showRejection ? styles.message.text : styles.hint.text)
            .children(showRejection ? rejectionText : hint),
          max !== undefined && h.text.style(styles.count.text).children(`${tags.length} / ${max}`),
        ),
      h.text
        .prop('accessibilityLiveRegion', 'polite')
        .style({ opacity: 0, height: 0 })
        .children(model.announcement),
    );
  },
});

export function ixTagInput<M>(h: ThemedH<M>, options: IxTagInputOptions<M> = {}) {
  const uid = h.id('ix-tag-input', options.key ?? 'default');
  return Control(h, IxTagInputState.ixTagBindings(uid, options));
}
