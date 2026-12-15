import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { TagInputOptions } from '@repo/design-system/ui/field-options';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeInput } from '@repo/design-system/ui/native/internal/specialty-input';
import { specialty } from '@repo/design-system/ui/native/styles/specialty-input';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as SpecialtyInput from '@repo/design-system/ui/specialty-input';
import { Effect, Option } from 'effect';
import { Command, Component, Renderer } from 'effect/ui';
import { X } from 'lucide';

const inputRef = Native.ref('TagInputEntry');
const focus = Command.make('TagInput.focus', {}, () =>
  Effect.gen(function* () {
    const found = yield* Renderer.Refs.use((refs) => refs.lookup(inputRef));
    if (Option.isSome(found)) {
      yield* Native.Host.useSync((host) => host.focus(found.value));
    }
    return Component.noop;
  }),
);

const Control = Native.component({ ...SpecialtyInput.tagSpec, reads: Theme.nativeThemeReads }).make(
  {
    init: SpecialtyInput.tagState.init,
    update: {
      Focus: ($) => $.run(focus.make()),
      Typed: SpecialtyInput.tagState.update,
      Add: SpecialtyInput.tagState.update,
      Remove: SpecialtyInput.tagState.update,
      RemoveLast: SpecialtyInput.tagState.update,
    },
    view: (h, model) => {
      const { value, maxTags, placeholder, disabled, attrs } = h.props;
      const style = specialty(h.reads.theme);
      const editable = !disabled && (maxTags === undefined || value.length < maxTags);
      return Pressable(h, {
        props: { disabled: !editable },
        onPress: SpecialtyInput.tagMessage.Focus(),
      })
        .prop('accessible', false)
        .style({ ...style.shell.view, ...style.tagBox.view, ...(disabled && style.disabled.view) })
        .children(
          value.map((tag) =>
            h.view
              .key(tag)
              .style(style.chip.view)
              .children(
                h.text.style(style.chip.text).children(tag),
                !disabled &&
                  Pressable(h, {
                    onPress: SpecialtyInput.tagMessage.Remove({ tag }),
                    props: { hitSlop: 5 },
                  })
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', `Remove ${tag}`)
                    .children(icon(h, { icon: X, size: 12, color: h.reads.theme.accentText })),
              ),
          ),
          nativeInput(h, attrs)
            .ref(inputRef)
            .value(model.input)
            .prop('editable', editable)
            .prop('accessibilityState', { disabled: !editable })
            .prop('placeholder', value.length ? undefined : placeholder)
            .prop('placeholderTextColor', style.plain.placeholderTextColor)
            .prop('submitBehavior', 'submit')
            .prop('returnKeyType', 'done')
            .style({ ...style.plain.view, ...style.plain.text, ...style.tagEntry.view, padding: 0 })
            .on('input', ({ value: input }) =>
              input.endsWith(',')
                ? SpecialtyInput.tagMessage.Add({ input: input.slice(0, -1) })
                : SpecialtyInput.tagMessage.Typed({ input }),
            )
            .on('submit', ({ value: input }) => SpecialtyInput.tagMessage.Add({ input }))
            .on('blur', SpecialtyInput.tagMessage.Add({}))
            .on('keyPress', ({ key }) =>
              key === 'Backspace' && !model.input
                ? SpecialtyInput.tagMessage.RemoveLast()
                : undefined,
            ),
        );
    },
  },
);
export function tagInput<M>(h: ThemedH<M>, options: TagInputOptions<M> = {}) {
  return Control(h, SpecialtyInput.tagBindings(options));
}
