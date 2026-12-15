import * as RevenueExplorer from '@repo/design-system/fixtures/revenue-explorer';

/** What the gallery passes the revenue explorer: the sample two years, or none while loading. */
export const revenueOptions = (loaded = true) => ({
  title: 'Recurring revenue',
  locale: 'en-US',
  currency: 'USD',
  startingMrr: RevenueExplorer.revenueStartingMrr,
  months: loaded ? RevenueExplorer.revenueMonths : [],
  empty: { title: 'No revenue yet', description: 'Months show once the first plan is billed.' },
});
