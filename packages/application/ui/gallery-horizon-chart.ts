import * as HorizonChart from '@repo/design-system/fixtures/horizon-chart';

/** What the gallery passes the horizon chart: fixture series and copy, or none while loading. */
export const horizonOptions = (loaded = true) => ({
  title: 'Bookings by appointment type',
  subtitle: 'Each day against its own average',
  locale: 'en-US',
  series: loaded ? HorizonChart.horizonSeries : [],
  start: HorizonChart.horizonStart,
  unit: 'bookings',
  seriesLabel: 'Type',
  gridLabel: 'Daily bookings for twelve appointment types',
  empty: { title: 'No bookings yet', description: 'Each appointment type gets a strip here.' },
});
