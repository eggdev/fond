import type { DataSlot } from '@repo/design-system/ui/block-colors';
import { Schema } from 'effect';

/**
 * What the analytics blocks share: the state of their data, the words of the
 * states, the empty copy, a series' categorical slot and the formatters that
 * print figures in the caller's locale. See
 * docs/contributing/architecture/component-contract.md.
 */

/** Whether a block's data is in, on its way, or failed to load. */
export type BlockStatus = 'ready' | 'loading' | 'error';
export const blockStatusSchema = Schema.Literals(['ready', 'loading', 'error']);

/** The domain copy a block shows when its data is in but holds nothing. */
export type BlockEmpty = { readonly title: string; readonly description?: string | undefined };
export const blockEmptySchema = Schema.Struct({
  title: Schema.String,
  description: Schema.optional(Schema.String),
});

/** The words of the loading and error states, with English defaults. */
export type BlockStatusLabels = {
  /** The retry button of the error state. */
  readonly retry: string;
  /** What a screen reader says while the data loads. */
  readonly loading: string;
  /** The error text when the caller passes no `errorMessage`. */
  readonly error: string;
};
export const blockStatusLabels: BlockStatusLabels = {
  retry: 'Retry',
  loading: 'Loading',
  error: 'These figures did not load. Try again.',
};

/** The state props every analytics block takes, as its spec holds them. */
export const blockStatusProps = {
  status: blockStatusSchema,
  errorMessage: Schema.String,
  canRetry: Schema.Boolean,
  empty: blockEmptySchema,
  locale: Schema.optional(Schema.String),
  /** The caller's label overrides; the view lays them over the block's defaults. */
  labels: Schema.Record(Schema.String, Schema.String),
} as const;

/** The state options every analytics block takes. */
export type BlockStatusOptions<M> = {
  /** What the block says when its data holds nothing. */
  readonly empty: BlockEmpty;
  /** A BCP 47 tag for numbers and dates, such as `en-GB`. Left out, the host's locale. */
  readonly locale?: string | undefined;
} & (
  | {
      /** `loading` shows the shape of the content. Defaults to `ready`. */
      readonly status?: 'ready' | 'loading' | undefined;
      readonly errorMessage?: string | undefined;
      readonly onRetry?: (() => M | undefined) | undefined;
    }
  | {
      /** An error always offers a way out: it shows `errorMessage` and a Retry that sends `onRetry`. */
      readonly status: 'error';
      readonly errorMessage?: string | undefined;
      readonly onRetry: () => M | undefined;
    }
);

/** The spec props of the state options and the caller's label overrides. */
export const statusProps = <M>(
  options: BlockStatusOptions<M> & {
    readonly labels?: Readonly<globalThis.Record<string, string | undefined>> | undefined;
  },
) => ({
  status: options.status ?? 'ready',
  errorMessage: options.errorMessage ?? '',
  canRetry: options.onRetry !== undefined,
  empty: options.empty,
  ...(options.locale === undefined ? {} : { locale: options.locale }),
  labels: Object.fromEntries(
    Object.entries(options.labels ?? {}).filter(
      (entry): entry is [string, string] => entry[1] !== undefined,
    ),
  ),
});

/** A block's labels: its English defaults with the caller's overrides laid over them. */
export const withLabels = <L extends object>(
  defaults: L,
  set: Readonly<globalThis.Record<string, string>>,
): L => ({
  ...defaults,
  ...set,
});

/** A label template with its `{name}` slots filled: `fill('{noun} passed', { noun: 'Forms' })`. */
export const fill = (template: string, values: Readonly<globalThis.Record<string, string>>) =>
  template.replaceAll(/\{(\w+)\}/gu, (whole, name: string) => values[name] ?? whole);

/** The categorical slot of the nth series: data-1 for the first, wrapping after nine. */
const slots: ReadonlyArray<DataSlot> = [1, 2, 3, 4, 5, 6, 7, 8, 9];
export const slotAt = (index: number): DataSlot => slots[((index % 9) + 9) % 9] ?? 1;

/** `$840`, `$757.6K`, `$1.49M`: money in short form, in the locale and currency given. */
export const compactMoney = (locale: string | undefined, currency: string) => {
  const at = (digits: number) =>
    new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      notation: 'compact',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  const millions = at(2);
  const thousands = at(1);
  const units = at(0);
  return (n: number) => {
    const a = Math.abs(n);
    if (a >= 1_000_000) {
      return millions.format(n);
    }
    return a >= 1000 ? thousands.format(n) : units.format(n);
  };
};

/** `12.5%`: a share in percent, with one decimal. */
export const percent = (locale: string | undefined, digits = 1) => {
  const format = new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return (pct: number) => format.format(pct / 100);
};

/** `1,240`: a count, grouped in the locale given. */
export const count = (locale: string | undefined, digits = 0) => {
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: digits });
  return (n: number) => format.format(n);
};
