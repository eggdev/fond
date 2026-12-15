import type {
  JourneyChannel,
  JourneyStep,
} from '@repo/design-system/ui/block-journey-flow-options';

/** Sample booking funnel for BlockJourneyFlow, for the gallery, the tests and the journeys. */
export const journeyChannels: ReadonlyArray<JourneyChannel> = [
  { id: 'search', name: 'Search', counts: [4200, 2800, 2200, 1900, 1722] },
  { id: 'ads', name: 'Ads', counts: [2600, 1356, 960, 800, 624] },
  { id: 'referral', name: 'Referral', counts: [1200, 920, 806, 798, 684] },
];

export const journeySteps: ReadonlyArray<JourneyStep> = [
  { id: 'visited', name: 'Visited', verb: 'visited' },
  {
    id: 'picked',
    name: 'Picked a time',
    verb: 'picked a time',
    drop: {
      id: 'nopick',
      name: 'No time picked',
      lead: 'Left before picking a time',
      place: 'picking a time',
    },
  },
  {
    id: 'details',
    name: 'Gave details',
    verb: 'gave details',
    drop: {
      id: 'nodetails',
      name: 'No details',
      lead: 'Left at the details form',
      place: 'the details form',
    },
  },
  {
    id: 'confirmed',
    name: 'Confirmed',
    verb: 'confirmed',
    drop: { id: 'noconfirm', name: 'Not confirmed', lead: 'Did not confirm', place: 'confirming' },
  },
  {
    id: 'attended',
    name: 'Attended',
    verb: 'attended',
    drop: { id: 'noattend', name: 'Did not attend', lead: 'Did not attend', place: 'attending' },
  },
];
