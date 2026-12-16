import { simulator } from '@repo/application/ui/gallery-simulator';
import type { BlockStatus } from '@repo/design-system/ui/block-analytics';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/**
 * The server of an analytics block's gallery page: the block asks for a new
 * range, period or metric (or retries after an error), the figures load for a
 * moment, then arrive. The page reads `view` and passes the fixture figures of
 * it, so the block itself keeps no data of its own.
 */
export const LoadIntent = UiSchema.TaggedEnum({ Changed: { view: Schema.String }, Retried: {} });

const LoadData = Schema.Struct({ view: Schema.String, status: Schema.String });

export const loadSimulator = (name: string, delayMs = 700) =>
  simulator({
    name,
    data: LoadData,
    intent: LoadIntent,
    delayMs,
    asked: (data, intent) =>
      LoadIntent.match(intent, {
        Changed: ({ view }) => ({ view, status: 'loading' }),
        Retried: () => ({ ...data, status: 'loading' }),
      }),
    answer: (data) => ({ data: { ...data, status: 'ready' } }),
  });

/** The block status that the simulator's data holds. */
export const loadStatus = (value: string): BlockStatus =>
  value === 'loading' || value === 'error' ? value : 'ready';

/** The initial data of a page: ready on `view`, or failed, for the error frame. */
export const loadInitial = (view: string, status: 'ready' | 'error' = 'ready') => ({
  initial: { view, status },
});
