import { simulator } from '@repo/application/ui/gallery-simulator';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** What a failed block asks its stand-in server: load again. */
const RetryIntent = UiSchema.TaggedEnum({ Retried: {} });

const RetryData = Schema.Struct({ status: Schema.Literals(['ready', 'loading', 'error']) });

/**
 * A block whose data failed to load: Try again shows the loading state, and
 * the server answers with the data 600 ms later. Name it once for each page.
 */
export const retrySample = (name: string) =>
  simulator({
    name,
    data: RetryData,
    intent: RetryIntent,
    delayMs: 600,
    asked: () => ({ status: 'loading' as const }),
    answer: () => ({ data: { status: 'ready' as const } }),
  });

export const retryInitial = { initial: { status: 'error' as const } };

/**
 * The state options of the failed block: the error with its message and a
 * retry, then the loading state, then the data.
 */
export const retryState = (
  sample: ReturnType<typeof retrySample>,
  model: { readonly data: typeof RetryData.Type },
  errorMessage: string,
) =>
  model.data.status === 'error'
    ? { status: 'error' as const, errorMessage, onRetry: () => sample.ask(RetryIntent.Retried()) }
    : { status: model.data.status };
