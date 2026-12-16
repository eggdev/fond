import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockBudgetVarianceMeta = {
  component: 'blockBudgetVariance',
  whenNotToUse: [],
  aliases: ['budget vs actual', 'spend against budget', 'variance report'],
  example:
    "blockBudgetVariance(h, { title: 'Budget against actual', totalLabel: 'Total operating spend', currency: 'USD', teams: teamsFor(period), periods: PERIODS, period, status: loadStatus(model.data.status), empty: { title: 'No budgets yet' }, onPeriodChange: (view) => spend.ask(LoadIntent.Changed({ view })), onRetry: () => spend.ask(LoadIntent.Retried()) })",
} satisfies ComponentMeta;
