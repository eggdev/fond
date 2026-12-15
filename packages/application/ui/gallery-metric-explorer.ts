import * as MetricExplorer from '@repo/design-system/fixtures/metric-explorer';

/** What the gallery passes the metric explorer: the sample year, or none while loading. */
export const explorerOptions = (loaded = true) => ({
  title: 'Compare two weeks',
  subtitle: 'Fernhill clinics, updated Oct 31',
  locale: 'en-US',
  metrics: loaded ? MetricExplorer.explorerMetrics : [],
  start: MetricExplorer.metricStart,
  ranges: MetricExplorer.metricRanges,
  defaultRange: '26',
  empty: { title: 'No weeks yet', description: 'Each week shows once the clinics start booking.' },
});
