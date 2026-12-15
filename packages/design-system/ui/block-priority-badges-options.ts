import type { BadgeVariant } from '@repo/design-system/ui/options';

/** Priority level for `BlockPriorityBadge`. */
export type Priority = 'urgent' | 'high' | 'medium' | 'low';

/** The levels from most to least pressing. */
export const PRIORITY_ORDER: ReadonlyArray<Priority> = ['urgent', 'high', 'medium', 'low'];

/** The names of the levels and of the row, in English by default. */
export const blockPriorityBadgesLabels = {
  urgent: 'Urgent',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
  list: 'Priorities',
};
export type BlockPriorityBadgesLabels = {
  readonly [K in keyof typeof blockPriorityBadgesLabels]: string;
};

/** Each level reads as a status role: urgent as a failure, high as at risk, medium as information. */
export const PRIORITY_VARIANT: Readonly<globalThis.Record<Priority, BadgeVariant>> = {
  urgent: 'destructive-light',
  high: 'warning-light',
  medium: 'secondary',
  low: 'outline',
};

/** Options for a single priority badge. */
export type BlockPriorityBadgeOptions = {
  readonly priority: Priority;
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly labels?: Partial<BlockPriorityBadgesLabels> | undefined;
};

/** Options for `BlockPriorityBadges`. Web and native take the same shape. */
export type BlockPriorityBadgesOptions = {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** The levels to show, in this order. Default: all four, most pressing first. */
  readonly priorities?: ReadonlyArray<Priority> | undefined;
  readonly labels?: Partial<BlockPriorityBadgesLabels> | undefined;
};
