import * as CohortRetention from '@repo/design-system/fixtures/cohort-retention';

/** What the gallery passes the cohort retention for a segment: fixture cohorts and clinic copy. */
export const cohortOptions = (segment: string, loaded = true) => ({
  title: 'Clinic retention',
  subtitle: 'Signups, Feb to Oct 2026',
  locale: 'en-US',
  cohorts: loaded ? CohortRetention.cohortsFor(segment) : [],
  segments: CohortRetention.cohortSegments,
  segment,
  labels: {
    segment: 'Clinics',
    size: 'Clinics',
    cohortColumn: 'Signed up',
    retained: 'Still booking',
    ofSize: '{kept} of {size} clinics',
    cohortTitle: '{cohort} signups',
    headline: '{cohort} signups hold best: {pct} still book after three months.',
    cellLabel: '{cohort} signups, month {month}: {pct} still booking, {kept} of {size} clinics',
    gridLabel: '{segment} clinics still booking, by signup month and months since signup',
    curvesHelp:
      'Retention curves, one per signup month. Arrow keys move between months and curves.',
    monthsSince: 'Months since signup',
  },
  empty: { title: 'No signups yet', description: 'Each month of signups gets a row here.' },
});
