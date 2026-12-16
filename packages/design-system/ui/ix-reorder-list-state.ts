import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export function moveReorderItem<T>(list: ReadonlyArray<T>, from: number, to: number): T[] {
  if (from < 0 || from >= list.length || to < 0 || to >= list.length || from === to) {
    return [...list];
  }
  const next = [...list];
  const [taken] = next.splice(from, 1);
  if (taken !== undefined) {
    next.splice(to, 0, taken);
  }
  return next;
}

export const ixReorderListMessage = UiSchema.TaggedEnum({
  Grab: { id: Schema.String },
  Drop: { id: Schema.String },
  Cancel: {},
  Step: {
    id: Schema.String,
    delta: Schema.Number,
    commit: Schema.optional(Schema.Boolean),
  },
  DragStarted: { id: Schema.String },
  DragEnded: { id: Schema.String },
  Swapped: { ids: Schema.Array(Schema.String) },
});

export type IxReorderListMessage = typeof ixReorderListMessage.Type;

export const ixReorderListEvents = UiSchema.TaggedEnum({
  Reordered: { ids: Schema.Array(Schema.String) },
  Committed: { ids: Schema.Array(Schema.String) },
});

export const ixReorderListSpec = {
  name: 'IxReorderList',
  props: Schema.Struct({
    ids: Schema.Array(Schema.String),
    labels: Schema.Array(Schema.String),
    disabled: Schema.Boolean,
  }),
  model: Schema.Struct({
    grabbed: Schema.NullOr(Schema.String),
    dragging: Schema.NullOr(Schema.String),
    snapshot: Schema.NullOr(Schema.Array(Schema.String)),
    spoken: Schema.String,
  }),
  message: ixReorderListMessage,
  events: ixReorderListEvents,
} as const;

export function reorderLabelFor(
  ids: ReadonlyArray<string>,
  labels: ReadonlyArray<string>,
  id: string,
): string {
  const index = ids.indexOf(id);
  return index === -1 ? id : (labels[index] ?? id);
}

export function arraysEqual(a: ReadonlyArray<string>, b: ReadonlyArray<string>): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}
