import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockMetricExplorerMeta = {
  component: 'blockMetricExplorer',
  whenNotToUse: [
    {
      when: 'Comparing a period against the one before it as a whole.',
      why: 'The explorer compares one week against another; a period comparison reads better as totals.',
      instead: 'A KPI drilldown, which sets a range against the period before.',
    },
  ],
  aliases: ['week comparison', 'pin and compare', 'weekly trend', 'metric explorer'],
  example:
    "blockMetricExplorer(h, { key: 'metric-explorer', title: 'Compare two weeks', metrics: explorerMetrics, start: metricStart, ranges: metricRanges, empty: { title: 'No weeks yet' } })",
} satisfies ComponentMeta;
