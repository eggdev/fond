import { simulator } from '@repo/application/ui/gallery-simulator';
import { usageMeters } from '@repo/design-system/fixtures/usage-forecast';
import type { UsageMeter } from '@repo/design-system/ui/block-usage-forecast-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** A budget saved: the meter and its new budget. */
export const BudgetIntent = UiSchema.TaggedEnum({
  BudgetChanged: { meter: Schema.String, budget: Schema.Number },
});

/**
 * The billing server of the usage forecast page: a budget change shows at
 * once, as the caller's optimistic edit, and the save takes 600 ms.
 */
export const budgetSimulator = (name: string) =>
  simulator({
    name,
    data: Schema.Struct({ budgets: Schema.Record(Schema.String, Schema.Number) }),
    intent: BudgetIntent,
    delayMs: 600,
    asked: (data, { meter, budget }) => ({ budgets: { ...data.budgets, [meter]: budget } }),
    answer: (data) => ({ data }),
  });

/** The meter whose budget the server is still saving, given the simulator's `pending`. */
export const savingMeter = (
  pending: (match: (intent: typeof BudgetIntent.Type) => boolean) => boolean,
): string | undefined => usageMeters.find((m) => pending((i) => i.meter === m.id))?.id;

/** The sample meters with the budgets the simulator holds. */
export const metersWith = (
  budgets: Readonly<globalThis.Record<string, number>>,
): ReadonlyArray<UsageMeter> =>
  usageMeters.map((m) => ({ ...m, budget: budgets[m.id] ?? m.budget }));

export const usageInitial = {
  initial: { budgets: Object.fromEntries(usageMeters.map((m) => [m.id, m.budget])) },
};

/** A save the billing server turned down, as the failed-save frame shows it. */
export const usageSaveFailed = {
  meter: 'reminders',
  message: 'Could not save the Reminders budget. It is still 8,000. Try again.',
};

/** The copy the gallery passes. */
export const usageCopy = {
  title: 'Usage this billing period',
  subtitle: 'Day 21 of 31, ends Nov 10',
  currency: 'USD',
  locale: 'en-US',
  empty: { title: 'Nothing metered yet', description: 'Usage shows here once a meter starts.' },
};
