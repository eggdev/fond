import * as JourneyFlow from '@repo/design-system/fixtures/journey-flow';

/** What the gallery passes the journey flow: the sample funnel and its copy, or none while loading. */
export const journeyFlowOptions = (loaded = true) => ({
  title: 'Booking journey',
  subtitle: 'Oct 2 to Oct 31',
  locale: 'en-US',
  channels: loaded ? JourneyFlow.journeyChannels : [],
  steps: JourneyFlow.journeySteps,
  diagramLabel: 'Booking journey by channel',
  labels: { conversion: 'Attendance rate' },
  empty: { title: 'No visits yet', description: 'Each booking step fills in as people book.' },
});
