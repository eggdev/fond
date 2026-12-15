import * as BlockKanbanBoardData from '@repo/design-system/ui/block-kanban-board-data';
import type { KanbanCard } from '@repo/design-system/ui/block-kanban-board-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const LayoutSchema = Schema.Array(
  Schema.Struct({ id: Schema.String, ids: Schema.Array(Schema.String) }),
);
type Layout = typeof LayoutSchema.Type;

export const BlockKanbanBoardMessage = UiSchema.TaggedEnum({
  ColumnsChanged: { layout: LayoutSchema, urgent: Schema.NullOr(Schema.Boolean) },
  SwitchedMode: { mode: Schema.Literals(['status', 'lanes']) },
  Opened: { id: Schema.String },
  Closed: {},
  OpenedAdd: { status: Schema.String },
  ClosedAdd: {},
  EditedDraft: { value: Schema.String },
  Added: {},
});

export const blockKanbanBoardSpec = {
  name: 'DesignSystemBlockKanbanBoard',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    cards: Schema.Array(BlockKanbanBoardData.KanbanCardSchema),
    mode: Schema.Literals(['status', 'lanes']),
    openCard: Schema.NullOr(Schema.String),
    addIn: Schema.NullOr(Schema.String),
    draft: Schema.String,
    nextNumber: Schema.Number,
    notice: Schema.String,
  }),
  message: BlockKanbanBoardMessage,
} as const;

const definition = Component.define(blockKanbanBoardSpec);

export type BlockKanbanBoardModel = (typeof blockKanbanBoardSpec)['model']['Type'];

function applyLayout(
  cards: ReadonlyArray<KanbanCard>,
  layout: Layout,
  urgentFilter: boolean | null,
): ReadonlyArray<KanbanCard> {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const updated: KanbanCard[] = [];
  const seen = new Set<string>();
  for (const { id, ids } of layout) {
    for (const cardId of ids) {
      const card = byId.get(cardId);
      if (card !== undefined) {
        seen.add(cardId);
        updated.push({
          ...card,
          status: id,
          urgent: urgentFilter === null ? card.urgent : urgentFilter,
        });
      }
    }
  }
  const untouched = cards.filter((c) => !seen.has(c.id));
  return [...updated, ...untouched];
}

function overLimit(cards: ReadonlyArray<KanbanCard>): ReadonlyArray<string> {
  return BlockKanbanBoardData.KANBAN_COLUMNS.filter(
    (c) => c.limit !== undefined && cards.filter((x) => x.status === c.id).length > c.limit,
  ).map((c) => c.title);
}

const blockKanbanBoardStateRaw = {
  init: definition.init(() => ({
    cards: BlockKanbanBoardData.INITIAL_KANBAN_CARDS,
    mode: 'status' as const,
    openCard: null,
    addIn: null,
    draft: '',
    nextNumber: 224,
    notice: '',
  })),
  update: definition.update({
    ColumnsChanged: ($, { layout, urgent }) => {
      const next = applyLayout($.model.cards, layout, urgent);
      const over = overLimit(next);
      return over.length === 0
        ? $.evolve({ cards: next, notice: '' })
        : $.evolve({ notice: `${over[0]} is at its limit, so the card went back.` });
    },
    SwitchedMode: ($, { mode }) => $.evolve({ mode, addIn: null, draft: '' }),
    Opened: ($, { id }) => $.evolve({ openCard: id }),
    Closed: ($) => $.evolve({ openCard: null }),
    OpenedAdd: ($, { status }) => $.evolve({ addIn: status, draft: '' }),
    ClosedAdd: ($) => $.evolve({ addIn: null, draft: '' }),
    EditedDraft: ($, { value }) => $.evolve({ draft: value }),
    Added: ($) => {
      const title = $.model.draft.trim();
      if (title === '' || $.model.addIn === null) {
        return $.model;
      }
      const status = $.model.addIn;
      const column = BlockKanbanBoardData.KANBAN_COLUMNS.find((c) => c.id === status);
      if (
        column?.limit !== undefined &&
        $.model.cards.filter((c) => c.status === status).length >= column.limit
      ) {
        return $.evolve({ notice: `${column.title} is at its limit.` });
      }
      const card: KanbanCard = {
        id: `FH-${$.model.nextNumber}`,
        title,
        about: 'No description yet.',
        label: 'Patient app',
        due: 'Nov 30',
        done: 0,
        subtasks: 1,
        points: 1,
        owner: 'iv',
        status,
        urgent: false,
      };
      return $.evolve({
        cards: [...$.model.cards, card],
        nextNumber: $.model.nextNumber + 1,
        addIn: null,
        draft: '',
        notice: '',
      });
    },
  }),
};

export function blockKanbanBoardView(model: BlockKanbanBoardModel) {
  const opened = model.cards.find((c) => c.id === model.openCard);
  const statusCount = (status: string) => model.cards.filter((c) => c.status === status).length;
  return { opened, statusCount };
}

type BlockKanbanBoardStateUpdate = Component.Update<
  typeof blockKanbanBoardSpec.model.Type,
  typeof blockKanbanBoardSpec.message.Type,
  never,
  typeof blockKanbanBoardSpec.props.Type
>;

export const blockKanbanBoardState = {
  ...blockKanbanBoardStateRaw,
  update: ($: BlockKanbanBoardStateUpdate, message: typeof blockKanbanBoardSpec.message.Type) =>
    blockKanbanBoardStateRaw.update($, message),
};
