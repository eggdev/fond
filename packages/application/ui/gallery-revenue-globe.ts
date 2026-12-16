import * as RevenueGlobe from '@repo/design-system/fixtures/revenue-globe';

/** What the gallery passes the revenue globe: the sample day of payments, or none while loading. */
export const globeOptions = (loaded = true) => ({
  title: 'Payments arriving in Larkfield',
  subtitle: '22 cities settle to one head office. Wednesday 11 November.',
  locale: 'en-GB',
  currency: 'USD',
  regions: RevenueGlobe.globeRegions,
  cities: loaded ? RevenueGlobe.globeCities : [],
  payments: loaded ? RevenueGlobe.globePayments : [],
  headOffice: RevenueGlobe.globeHeadOffice,
  now: RevenueGlobe.globeNow,
  labels: {
    globeHelp: 'Globe of payments to Larkfield. Arrows spin it, Escape clears the chosen city.',
  },
  empty: { title: 'No payments yet today', description: 'Cities light up as payments arrive.' },
});
