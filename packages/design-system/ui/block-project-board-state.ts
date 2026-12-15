import * as BlockProjectBoardData from '@repo/design-system/ui/block-project-board-data';
import type { BoardTask } from '@repo/design-system/ui/block-project-board-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockProjectBoardMessage = UiSchema.TaggedEnum({
  Moved: { id: Schema.String, dir: Schema.Number },
  Filtered: { value: Schema.String },
  OpenedAdd: {},
  ClosedAdd: {},
  EditedDraft: { value: Schema.String },
  Added: {},
});

export const blockProjectBoardSpec = {
  name: 'DesignSystemBlockProjectBoard',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    tasks: Schema.Array(BlockProjectBoardData.BoardTaskSchema),
    filter: Schema.String,
    adding: Schema.Boolean,
    draft: Schema.String,
    nextId: Schema.Number,
    announcement: Schema.String,
    seq: Schema.Number,
    focus: Schema.NullOr(Schema.Struct({ id: Schema.String, dir: Schema.Number })),
  }),
  message: BlockProjectBoardMessage,
} as const;

const definition = Component.define(blockProjectBoardSpec);

export type BlockProjectBoardModel = (typeof blockProjectBoardSpec)['model']['Type'];

const blockProjectBoardStateRaw = {
  init: definition.init(() => ({
    tasks: BlockProjectBoardData.INITIAL_TASKS,
    filter: 'all',
    adding: false,
    draft: '',
    nextId: 9,
    announcement: '',
    seq: 0,
    focus: null,
  })),
  update: definition.update({
    Moved: ($, { id, dir }) => {
      const task = $.model.tasks.find((t) => t.id === id);
      if (task === undefined) {
        return $.model;
      }
      const stage = task.stage + dir;
      if (stage < 0 || stage >= BlockProjectBoardData.STAGES.length) {
        return $.model;
      }
      return $.evolve({
        tasks: $.model.tasks.map((t) => (t.id === id ? { ...t, stage } : t)),
        announcement: `Moved "${task.title}" to ${BlockProjectBoardData.STAGES[stage]}.`,
        seq: $.model.seq + 1,
        focus: { id, dir },
      });
    },
    Filtered: ($, { value }) => $.evolve({ filter: value }),
    OpenedAdd: ($) => $.evolve({ adding: true }),
    ClosedAdd: ($) => $.evolve({ adding: false, draft: '' }),
    EditedDraft: ($, { value }) => $.evolve({ draft: value }),
    Added: ($) => {
      const title = $.model.draft.trim();
      if (title === '') {
        return $.model;
      }
      const task: BoardTask = {
        id: `n${$.model.nextId}`,
        title,
        tag: 'Booking',
        date: 'Nov 27',
        owner: BlockProjectBoardData.ME,
        comments: 0,
        points: 1,
        stage: 0,
      };
      return $.evolve({
        tasks: [task, ...$.model.tasks],
        nextId: $.model.nextId + 1,
        draft: '',
        announcement: `Added "${title}" to Planned.`,
      });
    },
  }),
};

export function blockProjectBoardView(model: BlockProjectBoardModel) {
  const total = model.tasks.reduce((sum, t) => sum + t.points, 0);
  const done = model.tasks
    .filter((t) => t.stage === BlockProjectBoardData.STAGES.length - 1)
    .reduce((sum, t) => sum + t.points, 0);
  const fraction = total === 0 ? 0 : done / total;
  const visible =
    model.filter === 'mine'
      ? model.tasks.filter((t) => t.owner === BlockProjectBoardData.ME)
      : model.tasks;
  return { total, done, fraction, visible };
}

type BlockProjectBoardStateUpdate = Component.Update<
  typeof blockProjectBoardSpec.model.Type,
  typeof blockProjectBoardSpec.message.Type,
  never,
  typeof blockProjectBoardSpec.props.Type
>;

export const blockProjectBoardState = {
  ...blockProjectBoardStateRaw,
  update: ($: BlockProjectBoardStateUpdate, message: typeof blockProjectBoardSpec.message.Type) =>
    blockProjectBoardStateRaw.update($, message),
};
