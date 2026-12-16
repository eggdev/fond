import * as MetricsDashboard from '@repo/design-system/fixtures/metrics-dashboard';

/** The days of a range of the sample dashboard. */
const daysOf = (range: string) =>
  MetricsDashboard.dashboardRanges.find((r) => r.value === range)?.days ?? 30;

/** What the gallery passes the metrics dashboard for a range: fixture figures and copy. */
export const dashboardOptions = (range: string, loaded = true) => ({
  title: 'Fernhill clinics',
  subtitle: MetricsDashboard.dashboardSubtitleFor(daysOf(range)),
  locale: 'en-US',
  metrics: loaded ? MetricsDashboard.dashboardMetricsFor(daysOf(range)) : [],
  splits: loaded ? MetricsDashboard.dashboardSplitsFor(daysOf(range)) : [],
  ranges: MetricsDashboard.dashboardRanges,
  range,
  downloadName: 'fernhill-figures',
  empty: { title: 'No figures yet', description: 'Figures show here once clinics take bookings.' },
});
