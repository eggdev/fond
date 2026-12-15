import { Duration, Effect, Schema } from 'effect';
import { Command, UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

const TYPEAHEAD_DELAY_MS = 600;
const ITEM_HEIGHT = 32;
const SEPARATOR_HEIGHT = 9;
const MENU_PADDING = 5;
const MENU_BORDER = 1;
const VIEWPORT_MARGIN = 8;

export const ixContextMenuItemSchema = Schema.Struct({
  id: Schema.String,
  separator: Schema.Boolean,
  label: Schema.String,
  disabled: Schema.Boolean,
});

export type IxContextMenuItemData = typeof ixContextMenuItemSchema.Type;

export const ixContextMenuPlacementSchema = Schema.Struct({
  left: Schema.Number,
  top: Schema.Number,
  width: Schema.Number,
  maxHeight: Schema.Number,
});

export type IxContextMenuPlacement = typeof ixContextMenuPlacementSchema.Type;

export const ixContextMenuMessage = UiSchema.TaggedEnum({
  OpenRequested: {
    x: Schema.Number,
    y: Schema.Number,
    viewportWidth: Schema.Number,
    viewportHeight: Schema.Number,
    keyboard: Schema.Boolean,
  },
  CloseRequested: { restore: Schema.Boolean },
  KeyPressed: { key: Schema.String },
  Hovered: { index: Schema.Number },
  Selected: { index: Schema.Number },
  BufferCleared: { seq: Schema.Number },
});

export const ixContextMenuEvent = UiSchema.TaggedEnum({
  ItemSelected: { id: Schema.String },
  Selected: { id: Schema.String },
});

export const ixContextMenuSpec = {
  name: 'IxContextMenu',
  props: Schema.Struct({
    items: Schema.Array(ixContextMenuItemSchema),
    width: Schema.Number,
    disabled: Schema.Boolean,
  }),
  model: Schema.Struct({
    open: Schema.Boolean,
    active: Schema.Number,
    placement: Schema.NullOr(ixContextMenuPlacementSchema),
    buffer: Schema.String,
    bufferSeq: Schema.Number,
    triggerSeq: Schema.Number,
  }),
  message: ixContextMenuMessage,
  events: ixContextMenuEvent,
} as const;

type Update = Component.Update<
  typeof ixContextMenuSpec.model.Type,
  typeof ixContextMenuMessage.Type,
  typeof ixContextMenuEvent.Type,
  typeof ixContextMenuSpec.props.Type
>;

const clearTypeahead = Command.make(
  'IxContextMenuTypeaheadClear',
  { args: { seq: Schema.Number } },
  ({ seq }) =>
    Effect.sleep(Duration.millis(TYPEAHEAD_DELAY_MS)).pipe(
      Effect.as(ixContextMenuMessage.BufferCleared({ seq })),
    ),
);

function isSelectable(item: IxContextMenuItemData | undefined): boolean {
  return item !== undefined && !item.separator && !item.disabled;
}

export function stepContextMenuIndex(
  items: ReadonlyArray<IxContextMenuItemData>,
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
    if (isSelectable(items[index])) {
      return index;
    }
  }
  return -1;
}

export function edgeContextMenuIndex(
  items: ReadonlyArray<IxContextMenuItemData>,
  dir: 1 | -1,
): number {
  return stepContextMenuIndex(items, dir === 1 ? -1 : items.length, dir);
}

export function computeContextMenuPlacement(
  x: number,
  y: number,
  requestedWidth: number,
  items: ReadonlyArray<IxContextMenuItemData>,
  viewportWidth: number,
  viewportHeight: number,
): IxContextMenuPlacement {
  const safeW = Math.max(120, viewportWidth);
  const safeH = Math.max(120, viewportHeight);
  const width = Math.min(requestedWidth, safeW - VIEWPORT_MARGIN * 2);
  const contentHeight = items.reduce(
    (sum, item) => sum + (item.separator ? SEPARATOR_HEIGHT : ITEM_HEIGHT),
    MENU_PADDING * 2 + MENU_BORDER * 2,
  );
  const maxHeight = Math.max(ITEM_HEIGHT * 2, safeH - VIEWPORT_MARGIN * 2);
  const height = Math.min(contentHeight, maxHeight);
  const fitsRight = x + width <= safeW - VIEWPORT_MARGIN;
  const fitsBelow = y + height <= safeH - VIEWPORT_MARGIN;
  const rawLeft = fitsRight ? x : x - width;
  const rawTop = fitsBelow ? y : y - height;
  const left = Math.max(VIEWPORT_MARGIN, Math.min(rawLeft, safeW - width - VIEWPORT_MARGIN));
  const top = Math.max(VIEWPORT_MARGIN, Math.min(rawTop, safeH - height - VIEWPORT_MARGIN));
  return { left, top, width, maxHeight };
}

function closeMenu($: Pick<Update, 'model' | 'evolve'>, restore: boolean) {
  if (!$.model.open) {
    return $.model;
  }
  const draft = $.evolve({
    open: false,
    active: -1,
    buffer: '',
  });
  return restore ? draft.evolve({ triggerSeq: (n) => n + 1 }) : draft;
}

function chooseItem($: Update, index: number) {
  const item = $.props.items[index];
  if (!isSelectable(item) || item === undefined) {
    return $.model;
  }
  return closeMenu(
    $.emit(ixContextMenuEvent.ItemSelected({ id: item.id })).emit(
      ixContextMenuEvent.Selected({ id: item.id }),
    ),
    true,
  );
}

function applyTypeahead($: Update, char: string) {
  const { items } = $.props;
  const buffer = $.model.buffer + char.toLowerCase();
  const nextSeq = $.model.bufferSeq + 1;
  let draft = $.evolve({ buffer, bufferSeq: nextSeq }).run(clearTypeahead.make({ seq: nextSeq }));
  const count = items.length;
  if (count === 0) {
    return draft;
  }
  const from = $.model.active < 0 ? 0 : $.model.active;
  const start = buffer.length > 1 ? from : from + 1;
  for (let step = 0; step < count; step += 1) {
    const index = (start + step) % count;
    const item = items[index];
    if (isSelectable(item) && item !== undefined && item.label.toLowerCase().startsWith(buffer)) {
      draft = draft.evolve({ active: index });
      break;
    }
  }
  return draft;
}

export const ixContextMenuState = {
  init: (): typeof ixContextMenuSpec.model.Type => ({
    open: false,
    active: -1,
    placement: null,
    buffer: '',
    bufferSeq: 0,
    triggerSeq: 0,
  }),
  update: {
    OpenRequested: (
      $: Update,
      payload: {
        readonly x: number;
        readonly y: number;
        readonly viewportWidth: number;
        readonly viewportHeight: number;
        readonly keyboard: boolean;
      },
    ) => {
      if ($.props.disabled) {
        return $.model;
      }
      const placement = computeContextMenuPlacement(
        payload.x,
        payload.y,
        $.props.width,
        $.props.items,
        payload.viewportWidth,
        payload.viewportHeight,
      );
      return $.evolve({
        open: true,
        placement,
        buffer: '',
        active: payload.keyboard ? edgeContextMenuIndex($.props.items, 1) : -1,
      });
    },
    CloseRequested: ($: Update, { restore }: { readonly restore: boolean }) =>
      closeMenu($, restore),
    KeyPressed: ($: Update, { key }: { readonly key: string }) => {
      if (key === 'ArrowDown' || key === 'ArrowUp') {
        return $.evolve({
          active: stepContextMenuIndex($.props.items, $.model.active, key === 'ArrowDown' ? 1 : -1),
        });
      }
      if (key === 'Home' || key === 'End') {
        return $.evolve({
          active: edgeContextMenuIndex($.props.items, key === 'Home' ? 1 : -1),
        });
      }
      if (key === 'Enter' || key === ' ') {
        return chooseItem($, $.model.active);
      }
      if (key === 'Escape' || key === 'Tab') {
        return closeMenu($, true);
      }
      return applyTypeahead($, key);
    },
    Hovered: ($: Update, { index }: { readonly index: number }) => {
      if (!isSelectable($.props.items[index])) {
        return $.model.active === -1 ? $.model : $.evolve({ active: -1 });
      }
      return $.model.active === index ? $.model : $.evolve({ active: index });
    },
    Selected: ($: Update, { index }: { readonly index: number }) => chooseItem($, index),
    BufferCleared: ($: Update, { seq }: { readonly seq: number }) =>
      seq === $.model.bufferSeq ? $.evolve({ buffer: '' }) : $.model,
  },
};
