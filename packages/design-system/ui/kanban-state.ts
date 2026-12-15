import type { KanbanColumn, KanbanLabels, KanbanMove } from '@repo/design-system/ui/kanban-options';
import { fillLabel } from '@repo/design-system/ui/labels';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

export const kanbanLayoutColumnSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  itemIds: Schema.Array(Schema.String),
  disabled: Schema.Boolean,
});

export type KanbanLayoutColumn = typeof kanbanLayoutColumnSchema.Type;

export const kanbanMoveSchema = Schema.Struct({
  itemId: Schema.String,
  fromColumnId: Schema.String,
  toColumnId: Schema.String,
  fromIndex: Schema.Number,
  toIndex: Schema.Number,
});

export const kanbanMessage = UiSchema.TaggedEnum({
  Grab: { itemId: Schema.String },
  Drop: {},
  Cancel: {},
  DragStart: { itemId: Schema.String },
  DragOver: { columnId: Schema.NullOr(Schema.String) },
  DragEnd: {},
  MoveCard: {
    itemId: Schema.String,
    toColumnId: Schema.String,
    toIndex: Schema.optional(Schema.Number),
  },
  /** The keys move the held card on the board's draft; the drop saves it. */
  StepCard: { itemId: Schema.String, direction: Schema.Literals(['up', 'down', 'left', 'right']) },
});

export type KanbanMessage = typeof kanbanMessage.Type;

export const kanbanEvents = UiSchema.TaggedEnum({
  Moved: { columns: Schema.Array(kanbanLayoutColumnSchema), move: kanbanMoveSchema },
});

/** What the live region last said, as data; the view words it with the labels. */
const announcementSchema = Schema.NullOr(
  Schema.Struct({
    kind: Schema.Literals(['grabbed', 'dropped', 'moved', 'cancelled']),
    itemId: Schema.String,
    columnId: Schema.String,
    position: Schema.Number,
  }),
);

export type KanbanAnnouncement = typeof announcementSchema.Type;

export const kanbanSpec = {
  name: 'Kanban',
  props: Schema.Struct({
    columns: Schema.Array(kanbanLayoutColumnSchema),
    disabled: Schema.Boolean,
    /** Cards with a write in flight, which cannot move. */
    pending: Schema.Array(Schema.String),
  }),
  model: Schema.Struct({
    grabbedId: Schema.NullOr(Schema.String),
    draggingId: Schema.NullOr(Schema.String),
    overColumnId: Schema.NullOr(Schema.String),
    /** The board as the keys arrange it while a card is held, before the drop saves it. */
    draft: Schema.NullOr(Schema.Array(kanbanLayoutColumnSchema)),
    announcement: announcementSchema,
  }),
  message: kanbanMessage,
  events: kanbanEvents,
} as const;

export type KanbanLayout = ReadonlyArray<KanbanLayoutColumn>;

export function findKanbanItem(layout: KanbanLayout, itemId: string) {
  for (let colIndex = 0; colIndex < layout.length; colIndex++) {
    const col = layout[colIndex];
    if (!col) {
      continue;
    }
    const itemIndex = col.itemIds.indexOf(itemId);
    if (itemIndex !== -1) {
      return { colIndex, column: col, itemIndex };
    }
  }
  return null;
}

export function moveKanbanItemTo(
  layout: KanbanLayout,
  itemId: string,
  toColumnId: string,
  toIndex?: number,
): { readonly layout: KanbanLayout; readonly info: KanbanMove } | null {
  const source = findKanbanItem(layout, itemId);
  if (!source || source.column.disabled) {
    return null;
  }
  const targetColIndex = layout.findIndex((col) => col.id === toColumnId);
  const targetCol = layout[targetColIndex];
  if (!targetCol || targetCol.disabled) {
    return null;
  }

  const next = layout.map((col) => ({ ...col, itemIds: [...col.itemIds] }));
  const fromIds = next[source.colIndex]?.itemIds;
  const toIds = next[targetColIndex]?.itemIds;
  if (!fromIds || !toIds) {
    return null;
  }

  fromIds.splice(source.itemIndex, 1);
  const clampedIndex =
    toIndex === undefined ? toIds.length : Math.max(0, Math.min(toIds.length, toIndex));

  if (source.column.id === toColumnId && clampedIndex === source.itemIndex) {
    return null;
  }

  toIds.splice(clampedIndex, 0, itemId);
  return {
    layout: next,
    info: {
      itemId,
      fromColumnId: source.column.id,
      toColumnId,
      fromIndex: source.itemIndex,
      toIndex: clampedIndex,
    },
  };
}

export function stepKanbanItem(
  layout: KanbanLayout,
  itemId: string,
  direction: 'up' | 'down' | 'left' | 'right',
): { readonly layout: KanbanLayout; readonly info: KanbanMove } | null {
  const source = findKanbanItem(layout, itemId);
  if (!source || source.column.disabled) {
    return null;
  }
  if (direction === 'up' || direction === 'down') {
    const delta = direction === 'up' ? -1 : 1;
    const nextIndex = source.itemIndex + delta;
    if (nextIndex < 0 || nextIndex >= source.column.itemIds.length) {
      return null;
    }
    return moveKanbanItemTo(layout, itemId, source.column.id, nextIndex);
  }
  const colDelta = direction === 'left' ? -1 : 1;
  let nextColIndex = source.colIndex + colDelta;
  while (nextColIndex >= 0 && nextColIndex < layout.length) {
    const candidate = layout[nextColIndex];
    if (candidate && !candidate.disabled) {
      const targetIndex = Math.min(source.itemIndex, candidate.itemIds.length);
      return moveKanbanItemTo(layout, itemId, candidate.id, targetIndex);
    }
    nextColIndex += colDelta;
  }
  return null;
}

export function applyKanbanLayout<T>(
  columns: ReadonlyArray<KanbanColumn<T>>,
  layout: KanbanLayout,
  getItemId: (item: T) => string,
): ReadonlyArray<KanbanColumn<T>> {
  const byId = new Map<string, T>();
  for (const col of columns) {
    for (const item of col.items) {
      byId.set(getItemId(item), item);
    }
  }
  const colById = new Map(columns.map((col) => [col.id, col] as const));
  return layout.map((entry) => {
    const original = colById.get(entry.id);
    const items: T[] = [];
    for (const id of entry.itemIds) {
      const found = byId.get(id);
      if (found !== undefined) {
        items.push(found);
      }
    }
    return {
      id: entry.id,
      title: original?.title ?? entry.title,
      disabled: original?.disabled ?? entry.disabled,
      items,
    };
  });
}

export function adjacentKanbanColumn(
  layout: KanbanLayout,
  columnId: string,
  delta: -1 | 1,
): KanbanLayoutColumn | null {
  const index = layout.findIndex((col) => col.id === columnId);
  if (index === -1) {
    return null;
  }
  let cursor = index + delta;
  while (cursor >= 0 && cursor < layout.length) {
    const col = layout[cursor];
    if (col && !col.disabled) {
      return col;
    }
    cursor += delta;
  }
  return null;
}

type Model = typeof kanbanSpec.model.Type;
type Props = typeof kanbanSpec.props.Type;
type Update = Component.Update<Model, KanbanMessage, typeof kanbanEvents.Type, Props>;

const movable = (props: Props, itemId: string) =>
  !props.disabled && !props.pending.includes(itemId);

const announced = (kind: 'moved' | 'dropped', info: KanbanMove) => ({
  kind,
  itemId: info.itemId,
  columnId: info.toColumnId,
  position: info.toIndex + 1,
});

const moved = (
  $: Update,
  result: { readonly layout: KanbanLayout; readonly info: KanbanMove } | null,
  kind: 'moved' | 'dropped' = 'moved',
) =>
  result === null
    ? $.model
    : $.evolve({ grabbedId: null, draft: null, announcement: announced(kind, result.info) }).emit(
        kanbanEvents.Moved({ columns: result.layout, move: result.info }),
      );

const announceAt = (
  kind: 'grabbed' | 'dropped' | 'cancelled',
  layout: KanbanLayout,
  itemId: string | null,
): KanbanAnnouncement => {
  const found = itemId === null ? null : findKanbanItem(layout, itemId);
  return found === null || itemId === null
    ? null
    : { kind, itemId, columnId: found.column.id, position: found.itemIndex + 1 };
};

type Payload<Tag extends KanbanMessage['_tag']> = Omit<
  Extract<KanbanMessage, { _tag: Tag }>,
  '_tag'
>;

/** The board's state, shared by the web and native hosts. */
export const kanbanState = {
  init: (): Model => ({
    grabbedId: null,
    draggingId: null,
    overColumnId: null,
    draft: null,
    announcement: null,
  }),
  update: {
    Grab: ($: Update, { itemId }: Payload<'Grab'>) =>
      !movable($.props, itemId) || findKanbanItem($.props.columns, itemId) === null
        ? $.model
        : $.evolve({
            grabbedId: itemId,
            draft: $.props.columns,
            announcement: announceAt('grabbed', $.props.columns, itemId),
          }),
    Drop: ($: Update) => {
      // One move from where the card was picked up to where the keys left it.
      const { grabbedId, draft } = $.model;
      const to = grabbedId === null || draft === null ? null : findKanbanItem(draft, grabbedId);
      const result =
        grabbedId === null || to === null || !movable($.props, grabbedId)
          ? null
          : moveKanbanItemTo($.props.columns, grabbedId, to.column.id, to.itemIndex);
      return result === null
        ? $.evolve({
            grabbedId: null,
            draft: null,
            announcement: announceAt('dropped', $.props.columns, grabbedId),
          })
        : moved($, result, 'dropped');
    },
    // Nothing was saved while the card was held, so a cancel only drops the draft.
    Cancel: ($: Update) =>
      $.evolve({
        grabbedId: null,
        draft: null,
        announcement: announceAt('cancelled', $.props.columns, $.model.grabbedId),
      }),
    DragStart: ($: Update, { itemId }: Payload<'DragStart'>) =>
      movable($.props, itemId) ? $.evolve({ draggingId: itemId }) : $.model,
    DragOver: ($: Update, { columnId }: Payload<'DragOver'>) =>
      $.evolve({ overColumnId: columnId }),
    DragEnd: ($: Update) => $.evolve({ draggingId: null, overColumnId: null }),
    MoveCard: ($: Update, { itemId, toColumnId, toIndex }: Payload<'MoveCard'>) =>
      movable($.props, itemId)
        ? moved($, moveKanbanItemTo($.props.columns, itemId, toColumnId, toIndex))
        : $.model,
    StepCard: ($: Update, { itemId, direction }: Payload<'StepCard'>) => {
      const { grabbedId, draft } = $.model;
      const result =
        grabbedId !== itemId || draft === null ? null : stepKanbanItem(draft, itemId, direction);
      return result === null
        ? $.model
        : $.evolve({ draft: result.layout, announcement: announced('moved', result.info) });
    },
  },
};

/** The board's order as ids, which the component compares and moves. */
export const kanbanLayout = <T>(
  columns: ReadonlyArray<KanbanColumn<T>>,
  getItemId: (item: T) => string,
): KanbanLayout =>
  columns.map((column) => ({
    id: column.id,
    title: column.title,
    itemIds: column.items.map(getItemId),
    disabled: column.disabled === true,
  }));

/**
 * What the live region says about the last grab, drop, move or cancel. A move
 * is only said once the caller's columns show it, so a declined move says nothing.
 */
export function kanbanAnnouncementText(
  announcement: KanbanAnnouncement,
  labels: KanbanLabels,
  layout: KanbanLayout,
  nameOf: (id: string) => string,
) {
  const at = announcement === null ? null : findKanbanItem(layout, announcement.itemId);
  if (
    announcement === null ||
    at === null ||
    at.column.id !== announcement.columnId ||
    at.itemIndex + 1 !== announcement.position
  ) {
    return '';
  }
  const column = layout.find((c) => c.id === announcement.columnId)?.title ?? announcement.columnId;
  return fillLabel(labels[announcement.kind], {
    item: nameOf(announcement.itemId),
    column,
    position: announcement.position,
  });
}
