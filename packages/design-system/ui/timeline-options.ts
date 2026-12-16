import type { View } from 'effect/ui';

export type TimelineVariant = 'default' | 'success' | 'warning' | 'destructive';

export type TimelineItem<M, Content = View.Input<M>> = {
  readonly title: string;
  readonly description?: string | undefined;
  readonly date?: string | undefined;
  readonly icon?: Content | undefined;
  readonly variant?: TimelineVariant | undefined;
};

export type TimelineOptions<M, Content = View.Input<M>> = {
  readonly items: ReadonlyArray<TimelineItem<M, Content>>;
  /** The list's accessible name, such as "Order history". Default "Timeline". */
  readonly label?: string | undefined;
  readonly className?: string | undefined;
};
