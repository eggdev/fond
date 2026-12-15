import type { IxTabItem } from '@repo/design-system/ui/ix-tabs-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

export const ixTabItemSchema = Schema.Struct({
  value: Schema.String,
  label: Schema.String,
  disabled: Schema.optional(Schema.Boolean),
});

export const ixTabsMessage = UiSchema.TaggedEnum({
  Selected: { index: Schema.Number },
  PressedKey: { index: Schema.Number, key: Schema.String },
});

export const ixTabsEvent = UiSchema.TaggedEnum({
  ValueChanged: { value: Schema.String },
});

export const ixTabsSpec = {
  name: 'IxTabs',
  props: Schema.Struct({
    items: Schema.Array(ixTabItemSchema),
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
    activation: Schema.Literals(['automatic', 'manual']),
  }),
  model: Schema.Struct({
    internal: Schema.String,
    direction: Schema.Number,
    focusedIndex: Schema.Number,
    focusSeq: Schema.Number,
  }),
  message: ixTabsMessage,
  events: ixTabsEvent,
} as const;

type Update = Component.Update<
  typeof ixTabsSpec.model.Type,
  typeof ixTabsMessage.Type,
  typeof ixTabsEvent.Type,
  typeof ixTabsSpec.props.Type
>;

export function stepTabIndex(items: ReadonlyArray<IxTabItem>, from: number, dir: 1 | -1): number {
  const count = items.length;
  if (count === 0) {
    return -1;
  }
  let index = Math.max(0, from);
  for (let step = 0; step < count; step += 1) {
    index = (index + dir + count) % count;
    if (!items[index]?.disabled) {
      return index;
    }
  }
  return from;
}

export function edgeTabIndex(items: ReadonlyArray<IxTabItem>, dir: 1 | -1): number {
  const count = items.length;
  if (dir > 0) {
    for (let i = 0; i < count; i += 1) {
      if (!items[i]?.disabled) {
        return i;
      }
    }
  } else {
    for (let i = count - 1; i >= 0; i -= 1) {
      if (!items[i]?.disabled) {
        return i;
      }
    }
  }
  return 0;
}

function selectValue($: Update, nextValue: string, targetIndex: number, moveFocus: boolean) {
  const currentValue = $.props.value ?? $.model.internal;
  const fromIndex = $.props.items.findIndex((item) => item.value === currentValue);
  const direction = targetIndex < fromIndex ? -1 : 1;
  const base = $.evolve({
    direction,
    focusedIndex: targetIndex,
    ...(moveFocus ? { focusSeq: (n) => n + 1 } : {}),
  });
  if (nextValue === currentValue) {
    return base;
  }
  const updated = $.props.value === undefined ? base.evolve({ internal: nextValue }) : base;
  return updated.emit(ixTabsEvent.ValueChanged({ value: nextValue }));
}

export const ixTabsState = {
  init: ($: { readonly props: typeof ixTabsSpec.props.Type }) => {
    const initial =
      $.props.defaultValue ??
      $.props.items.find((item) => !item.disabled)?.value ??
      $.props.items[0]?.value ??
      '';
    const initialIndex = Math.max(
      0,
      $.props.items.findIndex((item) => item.value === initial),
    );
    return {
      internal: initial,
      direction: 1,
      focusedIndex: initialIndex,
      focusSeq: 0,
    };
  },
  update: {
    Selected: ($: Update, { index }: { readonly index: number }) => {
      const item = $.props.items[index];
      if (item === undefined || item.disabled === true) {
        return $.model;
      }
      return selectValue($, item.value, index, false);
    },
    PressedKey: ($: Update, { index, key }: { readonly index: number; readonly key: string }) => {
      const { items } = $.props;
      if (key === 'Enter' || key === ' ') {
        const item = items[index];
        if (item === undefined || item.disabled === true) {
          return $.model;
        }
        return selectValue($, item.value, index, false);
      }
      let target = -1;
      if (key === 'ArrowRight' || key === 'ArrowLeft') {
        target = stepTabIndex(items, index, key === 'ArrowRight' ? 1 : -1);
      } else if (key === 'Home' || key === 'End') {
        target = edgeTabIndex(items, key === 'Home' ? 1 : -1);
      } else {
        return $.model;
      }
      const item = items[target];
      if (item === undefined || item.disabled === true) {
        return $.model;
      }
      if ($.props.activation === 'automatic') {
        return selectValue($, item.value, target, true);
      }
      return $.evolve({
        focusedIndex: target,
        focusSeq: (n) => n + 1,
      });
    },
  },
};
