import type { BlockEmptyAction, BlockStatus } from '@repo/design-system/ui/block-labels';
import type { Priority } from '@repo/design-system/ui/block-priority-badges-options';
import { ChevronDown, ChevronUp, ChevronsUp, Equal } from 'lucide';

/** One issue row. The caller's words name the status, since every team's workflow differs. */
export type Issue = {
  /** The issue's key, such as `ENG-142`. Unique in the list. */
  readonly id: string;
  readonly title: string;
  /** The status as the team says it, such as `In review`. */
  readonly status: string;
  /** Done issues read struck through. */
  readonly done?: boolean | undefined;
  readonly priority: Priority;
  readonly assignee?: { readonly name: string; readonly initials: string } | undefined;
};

/** The generic words of the table, in English by default. `{name}` is filled in. */
export const blockIssueTrackerLabels = {
  urgent: 'Urgent priority',
  high: 'High priority',
  medium: 'Medium priority',
  low: 'Low priority',
  assignee: 'Assigned to {name}',
  unassigned: 'Unassigned',
  loading: 'Loading issues',
  error: 'The issues could not load. Try again.',
  errorNoRetry: 'The issues could not load. Check your connection, then open this page again.',
  retry: 'Try again',
};
export type BlockIssueTrackerLabels = {
  readonly [K in keyof typeof blockIssueTrackerLabels]: string;
};

/** The options of `BlockIssueTracker`. Web and native take the same shape. */
export type BlockIssueTrackerOptions<M> = {
  /** Tells two issue tables in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** The table's name for assistive technology, such as `Cycle 24 issues`. */
  readonly label: string;
  readonly issues: ReadonlyArray<Issue>;
  /** What the table says when `issues` is empty. */
  readonly emptyMessage: string;
  /** The empty state's one next action, such as `Create issue`. */
  readonly emptyAction?: BlockEmptyAction<M> | undefined;
  /** Default `ready`. `loading` draws skeleton rows, `error` the message with a retry. */
  readonly status?: BlockStatus | undefined;
  /** What went wrong and what to do, in the user's words. Default: `labels.error`, or `labels.errorNoRetry` with no `onRetry`. */
  readonly errorMessage?: string | undefined;
  readonly onRetry?: M | undefined;
  /** The user opened an issue. Without it the titles are plain text. */
  readonly onOpen?: ((id: string) => M) | undefined;
  /** Each issue's address. The title becomes a link that opens in a new tab; a plain click still sends `onOpen`. */
  readonly href?: ((id: string) => string) | undefined;
  readonly labels?: Partial<BlockIssueTrackerLabels> | undefined;
};

/** Each priority has a shape as well as a color, so it never reads by color alone. */
export const ISSUE_PRIORITY_ICON = {
  urgent: ChevronsUp,
  high: ChevronUp,
  medium: Equal,
  low: ChevronDown,
} as const;

/** The error title: the caller's message, else a default whose next step fits the retry on offer. */
export const issueErrorTitle = (
  options: { readonly errorMessage?: string | undefined; readonly onRetry?: unknown },
  l: BlockIssueTrackerLabels,
) => {
  if (options.errorMessage !== undefined && options.errorMessage !== '') {
    return options.errorMessage;
  }
  return options.onRetry === undefined ? l.errorNoRetry : l.error;
};
