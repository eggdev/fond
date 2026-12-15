import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { InputGroupOptions } from '@repo/design-system/ui/input-group-options';
import { inputGroup as inputGroupStyles } from '@repo/design-system/ui/native/styles/input-group';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Effect, Option, Schema } from 'effect';
import { Command, Component, Renderer, UiSchema } from 'effect/ui';

const Message = UiSchema.TaggedEnum({
  Focus: { id: Schema.String },
  Focused: { focused: Schema.Boolean },
});
const focus = Command.make('InputGroupFocus', { args: { id: Schema.String } }, ({ id }) =>
  Effect.gen(function* () {
    const lookup = yield* Renderer.Refs.use((refs) => refs.lookup(Native.ref(id)));
    if (Option.isSome(lookup)) {
      yield* Native.Host.useSync((host) => host.focus(lookup.value));
    }
    return Component.noop;
  }),
);
const Control = Native.component({
  name: 'DesignSystemInputGroup',
  props: Schema.Struct({ disabled: Schema.Boolean }),
  model: Schema.Struct({ focused: Schema.Boolean }),
  message: Message,
}).make({
  init: () => ({ focused: false }),
  update: {
    Focus: ($, { id }) => ($.props.disabled ? $.model : $.run(focus.make({ id }))),
    Focused: ($, { focused }) => $.evolve({ focused }),
  },
  parts: (p, m) => {
    const id = p.id('field');
    return {
      focused: m.focused,
      input: p.part('input', (b) =>
        b
          .ref(Native.ref(id))
          .on('focus', Message.Focused({ focused: true }))
          .on('blur', Message.Focused({ focused: false })),
      ),
      addon: p.part('view', (b) =>
        p.props.disabled ? b : Pressable({ view: b }, { onPress: Message.Focus({ id }) }),
      ),
    };
  },
});
type Contents<M, R> = string | number | Native.NoTextInput<M, R>;
export function inputGroup<M, R = never>(
  h: ThemedH<M>,
  options: InputGroupOptions<Contents<M, R>, ReturnType<ThemedH<M>['input']['attr']>>,
) {
  const s = inputGroupStyles(h.reads.theme);
  const size = options.size === 'sm' ? 'compact' : 'regular';
  return Control(h, {
    key:
      options.key ??
      options.attrs?.['id'] ??
      options.children.elementProps['accessibilityLabel']?.toString(),
    props: { disabled: options.disabled === true },
    view: (p) => {
      const addon = (side: 'leading' | 'trailing', content: Contents<M, R>) =>
        p
          .addon(h.view.style({ ...s.addon.view, ...s[side].view, ...s[size].view }))
          .children(
            typeof content === 'number' || typeof content === 'string'
              ? h.text.style(s.addon.text).children(String(content))
              : content,
          );
      return h.view
        .props(options.attrs ?? {})
        .style({
          ...s.frame.view,
          ...(options.size === 'sm' && s.small.view),
          ...(p.focused && s.focused.view),
          ...(options.error && s.error.view),
          ...(options.disabled && s.disabled.view),
        })
        .children(
          options.prefix !== undefined &&
            options.prefix !== null &&
            addon('leading', options.prefix),
          h.view.style(s.input.view).children(
            p
              .input(options.children)
              .prop(
                'editable',
                options.disabled ? false : options.children.elementProps['editable'] !== false,
              )
              .style({
                ...s.control.view,
                ...s.control.text,
                ...(options.disabled && s.disabled.text),
              }),
          ),
          options.suffix !== undefined &&
            options.suffix !== null &&
            addon('trailing', options.suffix),
        );
    },
  });
}
