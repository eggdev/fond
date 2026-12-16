import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as NavigationMenuState from '@repo/design-system/ui/navigation-menu-state';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

/**
 * The shared menu's messages, and one more: a press on a link. A native
 * handler sends one message, so the link's own press goes to the menu, which
 * closes and names the link; the owner then hears the press the link declared.
 */
const message = UiSchema.TaggedEnum({
  SetValue: { value: Schema.String },
  LinkPressed: { link: Schema.String },
});
const events = UiSchema.TaggedEnum({
  ValueChanged: { value: Schema.String },
  LinkPressed: { link: Schema.String },
});

const spec = { ...NavigationMenuState.navigationMenuSpec, message, events } as const;
type Update = Component.Update<
  typeof spec.model.Type,
  typeof message.Type,
  typeof events.Type,
  typeof spec.props.Type
>;

/**
 * The shared `SetValue`, over these messages: the open item is controlled
 * when `value` is given and local when it is not, and each change is told.
 */
const setValue = ($: Update, value: string) => {
  if (value === ($.props.value ?? $.model.value)) {
    return $;
  }
  return ($.props.value === undefined ? $.evolve({ value }) : $).emit(
    events.ValueChanged({ value }),
  );
};

/** The navigation menu's state on a touch screen: the shared one, with link presses. */
export const NavigationControl = Native.component(spec).make({
  init: ($) => ({ value: $.props.defaultValue ?? '' }),
  update: {
    SetValue: ($, { value }) => setValue($, value),
    LinkPressed: ($, { link }) => setValue($, '').emit(events.LinkPressed({ link })),
  },
  parts: (p, model) => ({
    value: p.props.value ?? model.value,
    /** A trigger or a sub menu row: a press sets the value to `target`. */
    trigger: p.part('view', (view, target: string, pressedStyle: Native.ViewStyle) =>
      Pressable({ view }, { onPress: message.SetValue({ value: target }), props: { pressedStyle } })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button'),
    ),
    link: p.part('view', (view, link: string, pressedStyle: Native.ViewStyle) =>
      Pressable({ view }, { onPress: message.LinkPressed({ link }), props: { pressedStyle } })
        .prop('accessible', true)
        .prop('accessibilityRole', 'link'),
    ),
    backdrop: p.part('view', (view) =>
      Pressable({ view }, { onPress: message.SetValue({ value: '' }) })
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', 'Close menu'),
    ),
    portal: p.part((builder) => builder.on('requestClose', message.SetValue({ value: '' }))),
  }),
});

export type Box<M> = ReturnType<ThemedH<M>['view']['attr']>;
