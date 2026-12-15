import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

export const gooeyOptionSchema = Schema.Struct({ value: Schema.String, label: Schema.String });

export const gooeyMessage = UiSchema.TaggedEnum({
  TriggerClicked: {},
  TriggerKey: { key: Schema.String },
  MenuKey: { key: Schema.String },
  Hovered: { index: Schema.Number },
  Picked: { index: Schema.Number },
  Closed: { restore: Schema.Boolean },
});

export const gooeyEvent = UiSchema.TaggedEnum({ ValueChanged: { value: Schema.String } });

export const gooeySpec = {
  name: 'GooeyDropdown',
  props: Schema.Struct({
    uid: Schema.String,
    options: Schema.Array(gooeyOptionSchema),
    value: Schema.optional(Schema.String),
    defaultValue: Schema.String,
    label: Schema.String,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    open: Schema.Boolean,
    internal: Schema.String,
    active: Schema.Number,
    triggerSeq: Schema.Number,
  }),
  message: gooeyMessage,
  events: gooeyEvent,
} as const;

type Update = Component.Update<
  typeof gooeySpec.model.Type,
  typeof gooeyMessage.Type,
  typeof gooeyEvent.Type,
  typeof gooeySpec.props.Type
>;

/** The chosen value: the parent's when it passes one, else the dropdown's own. */
export const gooeyValue = (props: typeof gooeySpec.props.Type, internal: string) =>
  props.value ?? internal;

export const gooeySelectedIndex = (props: typeof gooeySpec.props.Type, internal: string) =>
  Math.max(
    0,
    props.options.findIndex((option) => option.value === gooeyValue(props, internal)),
  );

/** Row height, padding and border, in the `px` the blob geometry is drawn in. */
export const gooeyGeometry = { trigger: 44, gap: 4, row: 44, inset: 5 } as const;

/** The menu's height for `count` rows, so the blob can match it. */
export const gooeyMenuHeight = (count: number) =>
  count * gooeyGeometry.row + gooeyGeometry.inset * 2;

function openMenu($: Update, from: 'selected' | 'first' | 'last') {
  if ($.props.options.length === 0) {
    return $.model;
  }
  let active = gooeySelectedIndex($.props, $.model.internal);
  if (from === 'first') {
    active = 0;
  } else if (from === 'last') {
    active = $.props.options.length - 1;
  }
  return $.evolve({ open: true, active });
}

function closeMenu($: Update, restore: boolean) {
  if (!$.model.open) {
    return $.model;
  }
  const closed = $.evolve({ open: false, active: -1 });
  return restore ? closed.evolve({ triggerSeq: (n) => n + 1 }) : closed;
}

function pickOption($: Update, index: number) {
  const option = $.props.options[index];
  if (option === undefined) {
    return $.model;
  }
  const changed = option.value !== gooeyValue($.props, $.model.internal);
  const closed = $.evolve({
    open: false,
    active: -1,
    triggerSeq: (n) => n + 1,
    ...($.props.value === undefined ? { internal: option.value } : {}),
  });
  return changed ? closed.emit(gooeyEvent.ValueChanged({ value: option.value })) : closed;
}

function jumpTo($: Update, char: string) {
  const count = $.props.options.length;
  const wanted = char.toLowerCase();
  for (let step = 1; step <= count; step += 1) {
    const index = ($.model.active + step + count) % count;
    if ($.props.options[index]?.label.toLowerCase().startsWith(wanted)) {
      return $.evolve({ active: index });
    }
  }
  return $.model;
}

export const gooeyState = {
  init: ($: { readonly props: typeof gooeySpec.props.Type }) => ({
    open: false,
    internal: $.props.defaultValue || $.props.options[0]?.value || '',
    active: -1,
    triggerSeq: 0,
  }),
  update: {
    TriggerClicked: ($: Update) => ($.model.open ? closeMenu($, true) : openMenu($, 'selected')),
    TriggerKey: ($: Update, { key }: { readonly key: string }) =>
      $.model.open ? $.model : openMenu($, key === 'ArrowUp' ? 'last' : 'first'),
    MenuKey: ($: Update, { key }: { readonly key: string }) => {
      const last = $.props.options.length - 1;
      if (key === 'ArrowDown' || key === 'ArrowUp') {
        const step = key === 'ArrowDown' ? 1 : -1;
        return $.evolve({ active: ($.model.active + step + last + 1) % (last + 1) || 0 });
      }
      if (key === 'Home' || key === 'End') {
        return $.evolve({ active: key === 'Home' ? 0 : Math.max(0, last) });
      }
      if (key === 'Enter' || key === ' ') {
        return pickOption($, $.model.active);
      }
      if (key === 'Escape' || key === 'Tab') {
        return closeMenu($, true);
      }
      return jumpTo($, key);
    },
    Hovered: ($: Update, { index }: { readonly index: number }) =>
      $.model.active === index ? $.model : $.evolve({ active: index }),
    Picked: ($: Update, { index }: { readonly index: number }) => pickOption($, index),
    Closed: ($: Update, { restore }: { readonly restore: boolean }) => closeMenu($, restore),
  },
};
