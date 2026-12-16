import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockCohortRetentionMeta = {
  component: 'blockCohortRetention',
  whenNotToUse: [],
  aliases: ['cohort table', 'retention heatmap', 'retention curves'],
  example:
    "blockCohortRetention(h, { key: 'cohort-retention', title: 'Clinic retention', cohorts: cohortsFor(segment), segments: cohortSegments, segment, empty: { title: 'No signups yet' }, status: loadStatus(model.data.status), onSegmentChange: (view) => retention.ask(LoadIntent.Changed({ view })), onRetry: () => retention.ask(LoadIntent.Retried()) })",
} satisfies ComponentMeta;
