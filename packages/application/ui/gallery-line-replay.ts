import * as LineReplay from '@repo/design-system/fixtures/line-replay';

/** What the gallery passes the line replay: the sample Thursday and its booking page wording, or none while loading. */
export const replayOptions = (loaded = true) => ({
  title: 'Booking page, Thursday replay',
  subtitle: 'People on the page every ten minutes, against a typical Thursday',
  chartLabel: 'People on the booking page today against a typical Thursday, in ten minute steps',
  locale: 'en-GB',
  start: LineReplay.replayStart,
  stepMinutes: 10,
  today: loaded ? LineReplay.replayToday : [],
  typical: loaded ? LineReplay.replayTypical : [],
  moments: loaded ? LineReplay.replayMoments : [],
  labels: {
    now: 'On the page',
    status: '{time}, {now} on the page against {base} on a typical day.',
    stoppedAt: 'Stopped at {time}, {moment}. {now} on the page against {base} on a typical day.',
  },
  empty: { title: 'No visits yet today', description: 'The line draws as people open the page.' },
});
