import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockLineReplayMeta = {
  component: 'blockLineReplay',
  whenNotToUse: [
    {
      when: 'A live series that is still arriving, or one with no typical day to hold it against.',
      why: 'The replay is for walking back through a finished day against its usual shape.',
      instead: 'A line chart, or a KPI drilldown for a series against the period before.',
    },
  ],
  aliases: ['replay chart', 'day replay', 'today against typical', 'annotated line'],
  example:
    "blockLineReplay(h, { key: 'line-replay', title: 'Booking page, Thursday replay', chartLabel: 'People on the booking page today against a typical Thursday', start: replayStart, stepMinutes: 10, today: replayToday, typical: replayTypical, moments: replayMoments, empty: { title: 'No visits yet today' } })",
} satisfies ComponentMeta;
