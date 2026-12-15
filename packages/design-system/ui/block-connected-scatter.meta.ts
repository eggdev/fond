import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockConnectedScatterMeta = {
  component: 'blockConnectedScatter',
  whenNotToUse: [
    {
      when: 'One measure over time, with no second measure to trade it against.',
      why: 'A connected scatter only earns its path when both axes move; one measure reads faster as a line.',
      instead: 'A line chart or a KPI tile with a sparkline.',
    },
  ],
  aliases: ['payback scatter', 'cost against payback', 'unit economics', 'CAC payback'],
  example:
    "blockConnectedScatter(h, { key: 'connected-scatter', title: 'Cost of new clinics', channels: scatterChannels, target: scatterTarget, currency: 'USD', empty: { title: 'No clinics won yet' } })",
} satisfies ComponentMeta;
