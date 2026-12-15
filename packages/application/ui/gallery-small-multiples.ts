import * as SmallMultiples from '@repo/design-system/fixtures/small-multiples';

/** What the gallery passes the small multiples: fixture series and copy, or none while loading. */
export const smallMultiplesOptions = (loaded = true) => ({
  title: 'Bookings by clinic',
  subtitle: 'Weekly bookings, May 4 to Oct 26',
  locale: 'en-US',
  series: loaded ? SmallMultiples.clinicSeries : [],
  periods: loaded ? SmallMultiples.clinicWeeks : [],
  gridLabel: 'Weekly bookings at eight clinics',
  seriesLabel: 'Clinic',
  totalLabel: 'All clinics, scaled to fit',
  empty: {
    title: 'No bookings yet',
    description: 'Each clinic gets a chart once it takes bookings.',
  },
});
