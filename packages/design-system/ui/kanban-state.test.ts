import { expect, test } from 'bun:test';

import { kanbanLabels } from '@repo/design-system/ui/kanban-options';
import * as KanbanState from '@repo/design-system/ui/kanban-state';

const layout = [
  { id: 'todo', title: 'To do', itemIds: ['a', 'b'], disabled: false },
  { id: 'done', title: 'Done', itemIds: ['c'], disabled: false },
];
const nameOf = (id: string) => id.toUpperCase();
const moved = (columnId: string, position: number) =>
  ({ kind: 'moved', itemId: 'a', columnId, position }) as const;

test('a move is announced only once the columns show it', () => {
  const step = KanbanState.stepKanbanItem(layout, 'a', 'down');
  expect(step?.info).toEqual({
    itemId: 'a',
    fromColumnId: 'todo',
    toColumnId: 'todo',
    fromIndex: 0,
    toIndex: 1,
  });
  // The caller declined the step inside the column: the card is still first.
  expect(KanbanState.kanbanAnnouncementText(moved('todo', 2), kanbanLabels, layout, nameOf)).toBe(
    '',
  );
  // The caller stored it.
  expect(
    KanbanState.kanbanAnnouncementText(moved('todo', 2), kanbanLabels, step?.layout ?? [], nameOf),
  ).toBe('A moved to To do, position 2.');
  // A declined move to another column says nothing either.
  expect(KanbanState.kanbanAnnouncementText(moved('done', 2), kanbanLabels, layout, nameOf)).toBe(
    '',
  );
  const across = KanbanState.moveKanbanItemTo(layout, 'a', 'done');
  expect(
    KanbanState.kanbanAnnouncementText(
      moved('done', 2),
      kanbanLabels,
      across?.layout ?? [],
      nameOf,
    ),
  ).toBe('A moved to Done, position 2.');
});

test('a disabled column takes no card', () => {
  const locked = layout.map((c) => (c.id === 'done' ? { ...c, disabled: true } : c));
  expect(KanbanState.moveKanbanItemTo(locked, 'a', 'done')).toBeNull();
  expect(KanbanState.stepKanbanItem(locked, 'a', 'right')).toBeNull();
});

type Model = ReturnType<typeof KanbanState.kanbanState.init>;
type Step = { readonly model: Model; readonly events: ReadonlyArray<unknown> };

/** A stand-in for the component's `$`: `evolve` merges, `emit` records the event. */
const run = (model: Model, pending: ReadonlyArray<string> = []) => {
  const step = (next: Model, events: ReadonlyArray<unknown> = []) => ({
    model: next,
    events,
    emit: (event: unknown) => step(next, [...events, event]),
  });
  return {
    model,
    props: { columns: layout, disabled: false, pending },
    evolve: (patch: Partial<Model>) => step({ ...model, ...patch }),
  } as never;
};
const after = (result: unknown, model: Model): Step =>
  typeof result === 'object' && result !== null && 'events' in result
    ? (result as Step)
    : { model, events: [] };

test('a held card moves on a draft and reports one move, on the drop', () => {
  const start = KanbanState.kanbanState.init();
  const held = after(KanbanState.kanbanState.update.Grab(run(start), { itemId: 'a' }), start).model;
  const right = after(
    KanbanState.kanbanState.update.StepCard(run(held), { itemId: 'a', direction: 'right' }),
    held,
  );
  expect(right.events).toEqual([]);
  expect(right.model.draft?.[1]?.itemIds).toEqual(['a', 'c']);
  const down = after(
    KanbanState.kanbanState.update.StepCard(run(right.model), { itemId: 'a', direction: 'down' }),
    right.model,
  );
  expect(down.events).toEqual([]);
  const dropped = after(KanbanState.kanbanState.update.Drop(run(down.model)), down.model);
  expect(dropped.model.draft).toBeNull();
  expect(dropped.events).toHaveLength(1);
  expect(dropped.events[0]).toMatchObject({
    move: { itemId: 'a', fromColumnId: 'todo', toColumnId: 'done', fromIndex: 0, toIndex: 1 },
  });
});

test('Escape drops the draft without a move, and a pending card cannot be picked up', () => {
  const start = KanbanState.kanbanState.init();
  const held = after(KanbanState.kanbanState.update.Grab(run(start), { itemId: 'a' }), start).model;
  const stepped = after(
    KanbanState.kanbanState.update.StepCard(run(held), { itemId: 'a', direction: 'right' }),
    held,
  ).model;
  const cancelled = after(KanbanState.kanbanState.update.Cancel(run(stepped)), stepped);
  expect(cancelled.events).toEqual([]);
  expect(cancelled.model.draft).toBeNull();
  expect(cancelled.model.announcement).toEqual({
    kind: 'cancelled',
    itemId: 'a',
    columnId: 'todo',
    position: 1,
  });
  expect(KanbanState.kanbanState.update.Grab(run(start, ['a']), { itemId: 'a' })).toBe(start);
});
