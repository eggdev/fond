import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import * as BudgetVariance from '@repo/design-system/fixtures/budget-variance';
import type { PeriodId } from '@repo/design-system/fixtures/budget-variance';
import type { BudgetTeam } from '@repo/design-system/ui/block-budget-variance-options';
import { blockBudgetVariance } from '@repo/design-system/ui/web/block-budget-variance';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const spend = GalleryAnalytics.loadSimulator('GalleryBlockBudgetVariance');
const periodOf = (value: string): PeriodId => (BudgetVariance.isPeriod(value) ? value : 'month');

const options = (teams: ReadonlyArray<BudgetTeam>, period: PeriodId) => ({
  title: 'Budget against actual',
  subtitle: `Fernhill operating spend, ${BudgetVariance.PERIOD_NAME[period]}`,
  totalLabel: 'Total operating spend',
  currency: 'USD',
  locale: 'en-US',
  teams,
  periods: BudgetVariance.PERIODS,
  period,
  empty: { title: 'No budgets yet', description: 'Set a budget for a team to compare its spend.' },
});

const Live = Html.component(spend.spec).make({
  ...spend.state,
  view: (h, model) => {
    const period = periodOf(model.data.view);
    return blockBudgetVariance(h, {
      key: 'budget-variance',
      ...options(BudgetVariance.teamsFor(period), period),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the spend. Try again.',
      onPeriodChange: (view) => spend.ask(GalleryAnalytics.LoadIntent.Changed({ view })),
      onRetry: () => spend.ask(GalleryAnalytics.LoadIntent.Retried()),
    });
  },
});

/** The block with spend that loads per period, then its loading, error (with a working retry) and empty states. */
export function galleryBlockBudgetVariance<M>(h: Html.H<M>) {
  return {
    'block-budget-variance': () =>
      blockStates(
        h,
        Live(h, { key: 'live', props: GalleryAnalytics.loadInitial('month') }),
        blockBudgetVariance(h, { key: 'loading', ...options([], 'month'), status: 'loading' }),
        Live(h, { key: 'error', props: GalleryAnalytics.loadInitial('month', 'error') }),
        blockBudgetVariance(h, { key: 'empty', ...options([], 'month') }),
      ),
  };
}
