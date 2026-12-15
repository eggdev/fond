import { simulator } from '@repo/application/ui/gallery-simulator';
import { sampleIssues } from '@repo/design-system/fixtures/issue-tracker';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** What the issue tracker sample asks its stand-in server: open an issue, load the list again, or start one. */
export const IssueIntent = UiSchema.TaggedEnum({
  Opened: { id: Schema.String },
  Retried: {},
  Created: {},
});

const IssueData = Schema.Struct({
  status: Schema.Literals(['ready', 'loading', 'error']),
  opened: Schema.String,
  /** The cycle has no issues yet, until the user creates one. */
  empty: Schema.Boolean,
});

/** Opening shows which issue opened at once; a retry or a new issue loads for 700 ms, then the list arrives. */
export const issueSample = simulator({
  name: 'GalleryBlockIssueTracker',
  data: IssueData,
  intent: IssueIntent,
  delayMs: 700,
  asked: (data, intent) =>
    IssueIntent.match(intent, {
      Opened: ({ id }) => ({ ...data, opened: id }),
      Retried: () => ({ ...data, status: 'loading' as const }),
      Created: () => ({ ...data, status: 'loading' as const }),
    }),
  answer: (data) => ({ data: { ...data, status: 'ready' as const, empty: false } }),
});

export const issueInitial = (status: 'ready' | 'error' = 'ready', empty = false) => ({
  initial: { status, opened: '', empty },
});

/** Each issue's address in the gallery: a plain click opens it in place, a modified one in a new tab. */
export const issueHref = (id: string) => `#issue-${id}`;

export const issueData = {
  label: 'Cycle 24 issues',
  issues: sampleIssues,
  emptyMessage: 'No issues in this cycle yet.',
  errorMessage: 'Could not load the issues. Check your connection and try again.',
};
