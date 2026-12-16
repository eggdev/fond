import { simulator } from '@repo/application/ui/gallery-simulator';
import * as AccountHealth from '@repo/design-system/fixtures/account-health';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** What the account health block asks its server for. */
export const AccountIntent = UiSchema.TaggedEnum({
  PeriodChanged: { period: Schema.String },
  Rewrite: {},
  TaskAdded: {},
  Retried: {},
});

const AccountData = Schema.Struct({
  period: Schema.String,
  status: Schema.String,
  summary: Schema.Number,
  writing: Schema.Boolean,
  taskAdded: Schema.Boolean,
  addingTask: Schema.Boolean,
  taskTries: Schema.Number,
  taskError: Schema.String,
});
type AccountData = typeof AccountData.Type;

/**
 * The CRM of the account health page: a new period loads its signals for a
 * moment, a summary takes a second to write, and a task takes a moment to
 * save; the first save fails, so the page shows the failed state and its retry.
 */
export const accountSimulator = (name: string) =>
  simulator({
    name,
    data: AccountData,
    intent: AccountIntent,
    delayMs: (intent) => (intent._tag === 'Rewrite' ? 1100 : 700),
    asked: (data, intent) =>
      AccountIntent.match(intent, {
        PeriodChanged: ({ period }) => ({ ...data, period, status: 'loading' }),
        Rewrite: () => ({ ...data, writing: true }),
        TaskAdded: () => ({ ...data, addingTask: true, taskError: '' }),
        Retried: () => ({ ...data, status: 'loading' }),
      }),
    answer: (data, intent) => ({
      data: AccountIntent.match(intent, {
        PeriodChanged: () => ({ ...data, status: 'ready' }),
        Rewrite: () => ({
          ...data,
          writing: false,
          summary: (data.summary + 1) % AccountHealth.accountSummaries.length,
        }),
        TaskAdded: () =>
          data.taskTries === 0
            ? {
                ...data,
                addingTask: false,
                taskTries: 1,
                taskError: 'Could not add the task. Try again.',
              }
            : { ...data, addingTask: false, taskAdded: true },
        Retried: () => ({ ...data, status: 'ready' }),
      }),
    }),
  });

export const accountInitial = (status: 'ready' | 'error' = 'ready') => ({
  initial: {
    period: '30',
    status,
    summary: 0,
    writing: false,
    taskAdded: false,
    addingTask: false,
    taskTries: 0,
    taskError: '',
  },
});

/** The options the gallery passes for what the simulator holds; no signals while loading. */
export const accountOptions = (data: AccountData = accountInitial().initial) => {
  const loaded = data.status === 'ready';
  return {
    ...AccountHealth.accountHealthAccount,
    locale: 'en-US',
    periods: AccountHealth.accountHealthPeriods,
    period: data.period,
    scoreChange: AccountHealth.accountScoreChange(data.period),
    signals: loaded ? AccountHealth.accountSignalsFor(data.period) : [],
    summary: AccountHealth.accountSummaries[data.summary] ?? '',
    writing: data.writing,
    taskAdded: data.taskAdded,
    addingTask: data.addingTask,
    taskError: data.taskError,
    empty: { title: 'No signals yet', description: 'Signals show once the clinics start booking.' },
  };
};
