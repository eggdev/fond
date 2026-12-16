import * as ConnectedScatter from '@repo/design-system/fixtures/connected-scatter';

/** What the gallery passes the connected scatter: the sample channels and the clinic wording, or none while loading. */
export const scatterOptions = (loaded = true) => ({
  title: 'Cost of new clinics',
  subtitle: 'Target: under $1,500, back in 12 months',
  locale: 'en-US',
  currency: 'USD',
  channels: loaded ? ConnectedScatter.scatterChannels : [],
  target: ConnectedScatter.scatterTarget,
  labels: {
    cost: 'Cost per clinic',
    won: 'Clinics won',
    summary:
      '{period}, {channel}: {cost} to win a clinic, earned back in {months} months at {gross} a month.',
  },
  empty: { title: 'No clinics won yet', description: 'Each month shows once a channel wins one.' },
});
