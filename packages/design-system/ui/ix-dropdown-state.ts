import type { IxDropdownItem } from '@repo/design-system/ui/ix-dropdown-options';
import { Duration, Effect, Schema } from 'effect';
import { Command, UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

const TYPEAHEAD_DELAY_MS = 600;

export const ixDropdownItemSchema = Schema.Struct({
  value: Schema.String,
  label: Schema.String,
  hint: Schema.optional(Schema.String),
  disabled: Schema.optional(Schema.Boolean),
});

export const ixDropdownMessage = UiSchema.TaggedEnum({
  TriggerClicked: {},
  TriggerKey: { key: Schema.String },
  ListKey: { key: Schema.String },
  Hovered: { index: Schema.Number },
  Selected: { index: Schema.Number },
  CloseRequested: { restore: Schema.Boolean },
  BufferCleared: { seq: Schema.Number },
  Scrolled: {},
});

export const ixDropdownEvent = UiSchema.TaggedEnum({
  ValueChanged: { value: Schema.String },
});

export const ixDropdownSpec = {
  name: 'IxDropdown',
  props: Schema.Struct({
    items: Schema.Array(ixDropdownItemSchema),
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
    disabled: Schema.Boolean,
  }),
  model: Schema.Struct({
    internal: Schema.NullOr(Schema.String),
    open: Schema.Boolean,
    active: Schema.Number,
    viaKey: Schema.Boolean,
    buffer: Schema.String,
    bufferSeq: Schema.Number,
    triggerSeq: Schema.Number,
  }),
  message: ixDropdownMessage,
  events: ixDropdownEvent,
} as const;

type Update = Component.Update<
  typeof ixDropdownSpec.model.Type,
  typeof ixDropdownMessage.Type,
  typeof ixDropdownEvent.Type,
  typeof ixDropdownSpec.props.Type
>;

const clearTypeahead = Command.make(
  'IxDropdownTypeaheadClear',
  { args: { seq: Schema.Number } },
  ({ seq }) =>
    Effect.sleep(Duration.millis(TYPEAHEAD_DELAY_MS)).pipe(
      Effect.as(ixDropdownMessage.BufferCleared({ seq })),
    ),
);

export function stepDropdownIndex(
  items: ReadonlyArray<IxDropdownItem>,
  from: number,
  dir: 1 | -1,
): number {
  const count = items.length;
  if (count === 0) {
    return -1;
  }
  let index = from;
  for (let step = 0; step < count; step += 1) {
    index = (index + dir + count) % count;
    if (!items[index]?.disabled) {
      return index;
    }
  }
  return from;
}

export function edgeDropdownIndex(items: ReadonlyArray<IxDropdownItem>, dir: 1 | -1): number {
  return stepDropdownIndex(items, dir === 1 ? -1 : items.length, dir);
}

function selectedIndexOf($: Update): number {
  const selected = $.props.value === undefined ? $.model.internal : $.props.value;
  return $.props.items.findIndex((item) => item.value === selected);
}

function openMenu($: Update, index?: number) {
  if ($.props.disabled || $.props.items.length === 0) {
    return $.model;
  }
  const selectedIndex = selectedIndexOf($);
  const usable = selectedIndex >= 0 && !$.props.items[selectedIndex]?.disabled;
  return $.evolve({
    viaKey: true,
    active: index ?? (usable ? selectedIndex : edgeDropdownIndex($.props.items, 1)),
    open: true,
  });
}

function closeMenu($: Pick<Update, 'model' | 'evolve'>, restore: boolean) {
  if (!$.model.open) {
    return $.model;
  }
  const draft = $.evolve({ buffer: '', open: false, active: -1, viaKey: false });
  return restore ? draft.evolve({ triggerSeq: (n) => n + 1 }) : draft;
}

function selectOption($: Update, index: number) {
  const item = $.props.items[index];
  if (item === undefined || item.disabled) {
    return $.model;
  }
  const draft = $.props.value === undefined ? $.evolve({ internal: item.value }) : $;
  return closeMenu(draft.emit(ixDropdownEvent.ValueChanged({ value: item.value })), true);
}

function applyTypeahead($: Update, char: string) {
  const { items } = $.props;
  const buffer = $.model.buffer + char.toLowerCase();
  const nextSeq = $.model.bufferSeq + 1;
  let draft = $.evolve({ buffer, bufferSeq: nextSeq }).run(clearTypeahead.make({ seq: nextSeq }));
  const count = items.length;
  const from = $.model.active < 0 ? 0 : $.model.active;
  const start = buffer.length > 1 ? from : from + 1;
  for (let step = 0; step < count; step += 1) {
    const index = (start + step) % count;
    const item = items[index];
    if (item && !item.disabled && item.label.toLowerCase().startsWith(buffer)) {
      draft = draft.evolve({ viaKey: true, active: index });
      break;
    }
  }
  return draft;
}

export const ixDropdownState = {
  init: ($: { readonly props: typeof ixDropdownSpec.props.Type }) => ({
    internal: $.props.defaultValue ?? null,
    open: false,
    active: -1,
    viaKey: false,
    buffer: '',
    bufferSeq: 0,
    triggerSeq: 0,
  }),
  update: {
    TriggerClicked: ($: Update) => ($.model.open ? closeMenu($, true) : openMenu($)),
    TriggerKey: ($: Update, { key }: { readonly key: string }) =>
      key === 'ArrowUp' ? openMenu($, edgeDropdownIndex($.props.items, -1)) : openMenu($),
    ListKey: ($: Update, { key }: { readonly key: string }) => {
      if (key === 'ArrowDown' || key === 'ArrowUp') {
        return $.evolve({
          viaKey: true,
          active: stepDropdownIndex($.props.items, $.model.active, key === 'ArrowDown' ? 1 : -1),
        });
      }
      if (key === 'Home' || key === 'End') {
        return $.evolve({
          viaKey: true,
          active: edgeDropdownIndex($.props.items, key === 'Home' ? 1 : -1),
        });
      }
      if (key === 'Enter' || key === ' ') {
        return selectOption($, $.model.active);
      }
      if (key === 'Escape' || key === 'Tab') {
        return closeMenu($, true);
      }
      return applyTypeahead($, key);
    },
    Hovered: ($: Update, { index }: { readonly index: number }) => {
      if ($.props.items[index]?.disabled) {
        return $.model;
      }
      if ($.model.active === index && !$.model.viaKey) {
        return $.model;
      }
      return $.evolve({ viaKey: false, active: index });
    },
    Selected: ($: Update, { index }: { readonly index: number }) => selectOption($, index),
    CloseRequested: ($: Update, { restore }: { readonly restore: boolean }) =>
      closeMenu($, restore),
    BufferCleared: ($: Update, { seq }: { readonly seq: number }) =>
      seq === $.model.bufferSeq ? $.evolve({ buffer: '' }) : $.model,
    Scrolled: ($: Update) => ($.model.viaKey ? $.evolve({ viaKey: false }) : $.model),
  },
};
