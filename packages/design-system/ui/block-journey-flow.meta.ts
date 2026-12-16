import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockJourneyFlowMeta = {
  component: 'blockJourneyFlow',
  whenNotToUse: [
    {
      when: 'The funnel has one source and nothing to split it by.',
      why: 'A flow of one band reads slower than a list of its steps.',
      instead: 'A bar list or KPI row of each step and its drop.',
    },
  ],
  aliases: ['sankey', 'funnel flow', 'conversion journey', 'drop-off'],
  example:
    "blockJourneyFlow(h, { key: 'journey-flow', title: 'Booking journey', channels: journeyChannels, steps: journeySteps, diagramLabel: 'Booking journey by channel', empty: { title: 'No visits yet' } })",
} satisfies ComponentMeta;
