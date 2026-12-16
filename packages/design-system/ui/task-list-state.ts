import { Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';

export const defaultTasks: ReadonlyArray<string> = [
  'Scaffold the project structure',
  'Build the component registry',
  'Implement entitlement gating',
  'Wire up Stripe checkout',
  'Polish the landing page',
];
export const defaultStartDelayMs = 700;
export const defaultStepMs = 2250;

export const TaskListMessage = UiSchema.TaggedEnum({
  Toggled: {},
  Advanced: { current: Schema.Number },
});
/** `current` is -1 before the list starts, the index of the task in progress, then the count when all are done. */
export const TaskListModel = Schema.Struct({ collapsed: Schema.Boolean, current: Schema.Number });

export type TaskStatus = 'pending' | 'active' | 'done';
export type HeadKind = 'idle' | 'running' | 'done';

type Schedule = { readonly count: number; readonly startDelayMs: number; readonly stepMs: number };

/** One timer per step: it restarts each time `current` changes and stops once every task is done. */
export const taskListSubscriptions = (model: { readonly current: number }, props: Schedule) => [
  model.current < props.count &&
    Subscription.make(
      'task-list',
      [model.current, props.startDelayMs, props.stepMs],
      ([from, start, step]) =>
        Stream.fromEffect(Effect.sleep(from < 0 ? start : step)).pipe(
          Stream.as(TaskListMessage.Advanced({ current: from + 1 })),
        ),
    ),
];

export const taskStatus = (index: number, current: number, count: number): TaskStatus => {
  if (current >= 0 && index < current) {
    return 'done';
  }
  return current >= 0 && index === current && current < count ? 'active' : 'pending';
};

export const headKind = (current: number, count: number): HeadKind => {
  if (current >= count) {
    return 'done';
  }
  return current >= 0 ? 'running' : 'idle';
};

export const progressLabel = (current: number, count: number) =>
  `${Math.min(Math.max(current, 0), count)}/${count}`;

export const progressPercent = (current: number, count: number) =>
  count === 0 ? 100 : Math.round((Math.min(Math.max(current, 0), count) / count) * 100);

export const statusLabel: globalThis.Record<TaskStatus, string> = {
  pending: 'Pending',
  active: 'In progress',
  done: 'Done',
};

export const taskListProps = Schema.Struct({
  tasks: Schema.Array(Schema.String),
  startDelayMs: Schema.Number,
  stepMs: Schema.Number,
  className: Schema.optional(Schema.String),
});

export const taskListPropValues = (options: {
  readonly tasks?: ReadonlyArray<string> | undefined;
  readonly startDelayMs?: number | undefined;
  readonly stepMs?: number | undefined;
  readonly className?: string | undefined;
}) => ({
  tasks: options.tasks ?? defaultTasks,
  startDelayMs: options.startDelayMs ?? defaultStartDelayMs,
  stepMs: options.stepMs ?? defaultStepMs,
  ...(options.className === undefined ? {} : { className: options.className }),
});
