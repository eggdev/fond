# Boards

Source of truth: [kanban-options.ts](../../packages/design-system/ui/kanban-options.ts), [kanban-state.ts](../../packages/design-system/ui/kanban-state.ts) and [pipeline-board-options.ts](../../packages/design-system/ui/pipeline-board-options.ts).

## Choose the board

```text
Do cards move between named columns, such as a status or a stage?
 ├── Leads or deals with a name, a detail and an age, with a list view and a filter -> PipelineBoard
 └── Cards of any shape, drawn by the caller -> Kanban
Is it rows that compare values?
 └── Yes -> DataTable (see lists and tables)
```

## Kanban

A board of columns of cards. The caller owns the columns and stores each move.

- `label` is required and names the board for a screen reader, such as the project it tracks.
- `columns` holds `{ id, title, items, disabled? }`. `getItemId`, `getItemLabel` and `renderItem` read each card. `getItemLabel` is the card's spoken name.
- `onMove(move, columns)` reports one move: `move` names the card, its column and index before and after, and `columns` is the board with the move applied. Store `columns`, or send `move` to the server. A card moved from the keyboard reports one move, on the drop.
- Without `onMove` the board is read-only: no grip, no move buttons, and cards stay focusable for reading.
- `status: 'loading'` draws skeleton columns. `status: 'error'` shows `errorMessage` with Retry when `onRetry` is passed.
- `pending` lists the ids of cards whose move waits for the server. Each shows a Saving spinner and cannot move again until the answer arrives.
- `labels` holds the generic words, in English by default: the empty column, Retry, the keyboard hint and the screen-reader announcements.
- `disabled` locks the whole board. A column's `disabled` locks only that column.

Cards drag with a pointer. From the keyboard, the arrow keys walk the cards, and Space or Enter picks one up. Then the arrow keys move it, Space or Enter drops it and Escape puts it back.
Each card also has buttons that move it one column left or right. On a phone they are the main way to move a card.

```ts
// Correct: from apps/web/src/gallery-ix-lists.ts, with the card body shortened.
kanban(h, {
  key: 'gallery-kanban',
  label: 'Sprint tasks',
  columns: model.columns,
  getItemId: (task) => task.id,
  getItemLabel: (task) => task.title,
  renderItem: (task: Task) => taskRow(h, task),
  onMove: (_move, next) => KanbanDemoMessage.ColumnsChanged({ columns: next }),
});

// Incorrect: columns of div cards with a hand-made drag. No keyboard path, no announcements.
h.div.class('flex gap-3').children(columns.map((column) => h.div.children(column.items.map(card))));
```

Never show a move as saved before the server answers. Put the card's id in `pending` until it does, and on a refusal pass the old columns back.

## PipelineBoard

A titled sales board of `stages` and `cards`, with a Kanban view, a List view and a filter. Each card is `{ id, stage, name, detail?, age?, note? }`.

- `onMove(move)` reports `{ id, from, to, index }`. `applyPipelineMove(cards, move)` is the usual answer. Without `onMove` the board is read-only.
- `status`, `errorMessage`, `onRetry`, `pending` and `labels` work as on Kanban. `defaultView` picks the first view, and `onViewChange` reports a switch.

```ts
// Correct: from apps/web/src/gallery-pipeline-board.ts
pipelineBoard(h, {
  key,
  title: 'Sales pipeline',
  stages: samplePipelineStages,
  cards: model.cards,
  onMove: (move: PipelineMove) => PipelineDemoMessage.Moved({ move }),
});
```
