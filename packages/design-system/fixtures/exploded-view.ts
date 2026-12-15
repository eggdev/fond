import type {
  ExplodedLayer,
  ExplodedScreen,
  ExplodedStep,
} from '@repo/design-system/ui/block-exploded-view-options';

/** Sample takings screen for BlockExplodedView, for the gallery, the tests and the journeys. */
export const explodedScreen: ExplodedScreen = {
  clock: '09:41',
  place: 'Harbour Street',
  periods: ['Week', 'Month'],
  totalLabel: 'Takings this week',
  total: 4820,
  bars: [
    { label: 'M', value: 920 },
    { label: 'T', value: 840 },
    { label: 'W', value: 610 },
    { label: 'T', value: 780 },
    { label: 'F', value: 700 },
    { label: 'S', value: 560 },
    { label: 'S', value: 410 },
  ],
  items: [
    { id: 'hale', who: 'M. Hale', what: 'Physio follow-up', amount: 45 },
    { id: 'osei', who: 'R. Osei', what: 'First consult', amount: 70 },
    { id: 'lund', who: 'J. Lund', what: 'Sports massage', amount: 55 },
  ],
  notice: 'Deposit of $30 received from A. Mistry',
};

export const explodedSteps: ReadonlyArray<ExplodedStep> = [
  { label: 'Screen', text: 'The takings screen a clinic owner opens each morning.' },
  { label: 'Tilt', text: 'The screen tips back so its depth shows.' },
  { label: 'Spread', text: 'Five layers pull apart, each with its own job.' },
  { label: 'Takings', text: 'The total sits above the surface, with its week and month switch.' },
  { label: 'Chart', text: 'The chart gives each day a bar, so a slow day stands out.' },
  { label: 'Payments', text: 'Recent payments and the live notice sit nearest the eye.' },
  { label: 'Together', text: 'The layers close and the screen stands up again.' },
];

export const explodedLayers: ReadonlyArray<ExplodedLayer> = [
  { name: 'Surface', blurb: "The background, the status bar and the clinic's name." },
  {
    name: 'Weekly takings',
    blurb: "This week's takings, $4,820, with a switch between week and month.",
  },
  { name: 'Day by day', blurb: "A bar chart of each day's takings, highest on Monday." },
  {
    name: 'Recent payments',
    blurb: 'The last three card payments with the patient and the visit.',
  },
  { name: 'Live notice', blurb: 'A notice that a deposit just arrived.' },
];
