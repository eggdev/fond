import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockMrrWaterfallMeta = {
  component: 'blockMrrWaterfall',
  whenNotToUse: [],
  aliases: ['revenue bridge', 'mrr waterfall', 'waterfall chart'],
  example:
    "blockMrrWaterfall(h, { key: 'mrr-waterfall', title: 'Revenue bridge', periodName, start, accounts, currency: 'USD', periods: waterfallPeriods, period, empty: { title: 'No revenue yet' }, status: loadStatus(model.data.status), onPeriodChange: (view) => revenue.ask(LoadIntent.Changed({ view })), onRetry: () => revenue.ask(LoadIntent.Retried()) })",
} satisfies ComponentMeta;
