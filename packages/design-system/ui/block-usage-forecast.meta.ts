import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockUsageForecastMeta = {
  component: 'blockUsageForecast',
  whenNotToUse: [],
  aliases: ['usage meter', 'metered billing forecast', 'budget line chart'],
  example:
    "blockUsageForecast(h, { key: 'usage-forecast', title: 'Usage this billing period', currency: 'USD', meters: metersWith(model.data.budgets), empty: { title: 'Nothing metered yet' }, pendingBudget: savingMeter((match) => billing.pending(model, match)), onBudgetChange: (change) => billing.ask(BudgetIntent.BudgetChanged(change)) })",
} satisfies ComponentMeta;
