import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockIssueTrackerMeta = {
  component: 'blockIssueTracker',
  whenNotToUse: [],
  aliases: ['issue list', 'ticket table', 'bug list'],
  example:
    "blockIssueTracker(h, { key: 'issue-tracker', label: 'Cycle 24 issues', issues: model.data.empty ? [] : issueData.issues, emptyMessage: 'No issues in this cycle yet.', errorMessage: 'Could not load the issues. Check your connection and try again.', status: model.data.status, href: issueHref, emptyAction: { label: 'Create issue', onPress: sample.ask(Intent.Created()) }, onOpen: (id) => sample.ask(Intent.Opened({ id })), onRetry: sample.ask(Intent.Retried()) })",
} satisfies ComponentMeta;
