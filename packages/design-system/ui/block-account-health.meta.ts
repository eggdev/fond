import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockAccountHealthMeta = {
  component: 'blockAccountHealth',
  whenNotToUse: [
    {
      when: 'Comparing many accounts at once.',
      why: 'The block gives one account a whole card; a list of them buries the comparison.',
      instead: 'A table of accounts with a score column and a status badge.',
    },
  ],
  aliases: ['customer health', 'account score', 'churn risk', 'renewal risk'],
  example:
    "blockAccountHealth(h, { key: 'account-health', title: 'Calder and Wren Physiotherapy', score: 58, scoreChange: -4, renewal: { date: '2026-12-12', daysLeft: 42, termDays: 365 }, signals: accountSignalsFor('30'), periods: accountHealthPeriods, summary: accountSummaries[0], nextStep: 'Call Tomas by Nov 14', empty: { title: 'No signals yet' } })",
} satisfies ComponentMeta;
