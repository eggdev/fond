import type { IconShape } from '@repo/design-system/ui/options';

export type StatCardChange = {
  readonly value: string | number;
  readonly trend: 'up' | 'down' | 'neutral';
};

/** The words a screen reader hears for a trend, so it is not told by color alone. */
export type StatCardLabels = {
  readonly up: string;
  readonly down: string;
  readonly neutral: string;
  readonly loading: string;
  /** Shown in place of the value when it could not load, unless `errorMessage` says why. */
  readonly error: string;
  readonly retry: string;
};

export const statCardLabels: StatCardLabels = {
  up: 'Up',
  down: 'Down',
  neutral: 'No change',
  loading: 'Loading',
  error: 'This value could not load. Check your connection.',
  retry: 'Retry',
};

export type StatCardOptions<M = never> = {
  readonly label: string;
  /** A number prints in `locale`; a string prints as given. */
  readonly value: string | number;
  readonly change?: StatCardChange | undefined;
  readonly icon?: ReadonlyArray<IconShape> | undefined;
  readonly description?: string | undefined;
  /** `loading` draws a placeholder for the value, so the card keeps its size; `error` shows `errorMessage` and Retry, never a stale or zero value. */
  readonly status?: 'ready' | 'loading' | 'error' | undefined;
  /** Why the value could not load. Default: `labels.error`. */
  readonly errorMessage?: string | undefined;
  /** Draws Retry in the error state. Left out, the error has no button. */
  readonly onRetry?: (() => M) | undefined;
  /** A BCP 47 tag for numbers, such as `"de-DE"`. Default: the runtime's locale. */
  readonly locale?: string | undefined;
  readonly labels?: Partial<StatCardLabels> | undefined;
  readonly className?: string | undefined;
};

/** A value as the card prints it. */
export const statCardValue = (value: string | number, locale: string | undefined) =>
  typeof value === 'number' ? new Intl.NumberFormat(locale).format(value) : value;
