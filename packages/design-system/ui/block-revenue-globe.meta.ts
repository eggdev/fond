import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockRevenueGlobeMeta = {
  component: 'blockRevenueGlobe',
  whenNotToUse: [
    {
      when: 'Comparing places by size, or a reader who needs the exact figures first.',
      why: 'The globe shows where money comes from as the day goes; it hides half the world at once.',
      instead: 'A ranked bar list of cities, or the choropleth explorer for regions.',
    },
  ],
  aliases: ['payments globe', 'live revenue map', 'where payments come from', 'world map'],
  example:
    "blockRevenueGlobe(h, { key: 'revenue-globe', title: 'Payments arriving in Larkfield', regions: globeRegions, cities: globeCities, payments: globePayments, headOffice: globeHeadOffice, now: globeNow, currency: 'USD', empty: { title: 'No payments yet today' } })",
} satisfies ComponentMeta;
