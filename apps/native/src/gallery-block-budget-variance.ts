import * as Native from '@effect/ui-native/Native';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import * as BudgetVariance from '@repo/design-system/fixtures/budget-variance';
import type { PeriodId } from '@repo/design-system/fixtures/budget-variance';
import type { BudgetTeam } from '@repo/design-system/ui/block-budget-variance-options';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockBudgetVariance } from '@repo/design-system/ui/native/block-budget-variance';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const spend = GalleryAnalytics.loadSimulator('NativeGalleryBlockBudgetVariance');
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

const Live = Native.component({ ...spend.spec, reads: Theme.nativeThemeReads }).make({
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
export function galleryBlockBudgetVariance<M>(h: ThemedH<M>) {
  return {
    'block-budget-variance': () =>
      h.view
        .style({ gap: NativeTokens.nativeMetrics.spacing * 6 })
        .children(
          Live(h, { key: 'live', props: GalleryAnalytics.loadInitial('month') }),
          blockBudgetVariance(h, { key: 'loading', ...options([], 'month'), status: 'loading' }),
          Live(h, { key: 'error', props: GalleryAnalytics.loadInitial('month', 'error') }),
          blockBudgetVariance(h, { key: 'empty', ...options([], 'month') }),
        ),
  };
}
