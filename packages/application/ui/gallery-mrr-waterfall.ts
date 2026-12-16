import * as MrrWaterfall from '@repo/design-system/fixtures/mrr-waterfall';

/** What the gallery passes the revenue bridge for a period: fixture moves and copy. */
export const waterfallOptions = (period: string, loaded = true) => {
  const data = MrrWaterfall.waterfallFor(period);
  return {
    title: 'Revenue bridge',
    subtitle: `Recurring revenue, ${data.periodName}`,
    periodName: data.periodName,
    start: loaded ? data.start : 0,
    accounts: loaded
      ? data.accounts
      : { new: [], upgrades: [], returned: [], downgrades: [], left: [] },
    currency: 'USD',
    locale: 'en-US',
    periods: MrrWaterfall.waterfallPeriods,
    period,
    empty: { title: 'No revenue yet', description: 'The bridge shows once accounts pay.' },
  };
};
