import type { TaskRowStatus } from '@repo/design-system/ui/task-rows-options';
import { Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';

/** TICKS[t] ms after tick t comes tick t + 1. */
export const ticks = [600, 900, 2400, 1400, 2400, 600];

export const TaskRowsMessage = UiSchema.TaggedEnum({
  Ticked: { from: Schema.Number },
  Retried: {},
  FilterToggled: {},
  Toggled: { key: Schema.String, open: Schema.Boolean },
});
export const TaskRowsModel = Schema.Struct({
  tick: Schema.Number,
  hideCompleted: Schema.Boolean,
  manualOpen: Schema.Record(Schema.String, Schema.Boolean),
});
export type TaskRowsModelType = typeof TaskRowsModel.Type;

export const taskRowsSubscriptions = (
  model: { readonly tick: number },
  props: { readonly tickMs?: number | undefined },
) => [
  model.tick < ticks.length - 1 &&
    Subscription.make('task-rows', [model.tick, props.tickMs ?? -1], ([from, ms]) =>
      Stream.fromEffect(Effect.sleep(ms < 0 ? (ticks[from] ?? 0) : ms)).pipe(
        Stream.as(TaskRowsMessage.Ticked({ from })),
      ),
    ),
];

export type RowSpec = {
  readonly key: string;
  readonly index: number;
  readonly label: string;
  readonly amount: string;
  readonly status: TaskRowStatus;
  readonly details: ReadonlyArray<{ readonly label: string; readonly meta: string }>;
};

/** The third row waits, fails once, then completes. */
export const rowSpecs = (tick: number): ReadonlyArray<RowSpec> => {
  let third: TaskRowStatus = 'completed';
  if (tick < 3) {
    third = 'pending';
  } else if (tick === 3) {
    third = 'failed';
  }
  return [
    {
      key: 'verify',
      index: 1,
      label: 'Verified vendor records',
      amount: '12 suppliers',
      status: 'completed',
      details: [
        { label: 'Matched tax and contact IDs', meta: '12/12' },
        { label: 'Flagged stale records', meta: '0' },
      ],
    },
    {
      key: 'index',
      index: 2,
      label: 'Build reorder task list',
      amount: '7 SKUs',
      status: 'running',
      details: [
        { label: 'Reading POS export', meta: '3 files' },
        { label: 'Scoring stockout risk', meta: '68%' },
      ],
    },
    {
      key: 'draft',
      index: 3,
      label: 'Draft supplier emails',
      amount: '2 messages',
      status: third,
      details: [
        { label: 'Cone supplier follow-up', meta: 'draft' },
        { label: 'Pistachio reorder note', meta: 'draft' },
      ],
    },
  ];
};

/** Visible rows for the current tick and completed-row filter. */
export const visibleRows = (model: TaskRowsModelType): ReadonlyArray<RowSpec> =>
  rowSpecs(model.tick).filter((row) => !model.hideCompleted || row.status !== 'completed');

/** A row the viewer toggled keeps that state; the second row opens by itself on tick 2. */
export const isRowOpen = (model: TaskRowsModelType, key: string) =>
  model.manualOpen[key] ?? (key === 'index' && model.tick === 2);

export const statusText: globalThis.Record<TaskRowStatus, string> = {
  pending: 'Pending',
  running: 'In progress',
  completed: 'Completed',
  failed: 'Failed',
};

export const taskRowsProps = Schema.Struct({
  variant: Schema.Literals(['Capsules', 'List']),
  tickMs: Schema.optional(Schema.Number),
  className: Schema.optional(Schema.String),
});

export const taskRowsPropValues = (options: {
  readonly variant?: 'Capsules' | 'List' | undefined;
  readonly tickMs?: number | undefined;
  readonly className?: string | undefined;
}) => ({
  variant: options.variant ?? 'Capsules',
  ...(options.tickMs === undefined ? {} : { tickMs: options.tickMs }),
  ...(options.className === undefined ? {} : { className: options.className }),
});
