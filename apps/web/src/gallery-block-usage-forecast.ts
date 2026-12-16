import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import * as GalleryUsageForecast from '@repo/application/ui/gallery-usage-forecast';
import { blockUsageForecast } from '@repo/design-system/ui/web/block-usage-forecast';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const billing = GalleryUsageForecast.budgetSimulator('GalleryBlockUsageForecast');

const Live = Html.component(billing.spec).make({
  ...billing.state,
  view: (h, model) =>
    blockUsageForecast(h, {
      key: 'usage-forecast',
      ...GalleryUsageForecast.usageCopy,
      meters: GalleryUsageForecast.metersWith(model.data.budgets),
      pendingBudget: GalleryUsageForecast.savingMeter((match) => billing.pending(model, match)),
      onBudgetChange: (change) =>
        billing.ask(GalleryUsageForecast.BudgetIntent.BudgetChanged(change)),
    }),
});

const meters = GalleryAnalytics.loadSimulator('GalleryBlockUsageForecastLoad');

/** The meters failed to report; Retry loads them. */
const Failing = Html.component(meters.spec).make({
  ...meters.state,
  view: (h, model) =>
    blockUsageForecast(h, {
      key: 'usage-forecast',
      ...GalleryUsageForecast.usageCopy,
      meters: model.data.status === 'ready' ? GalleryUsageForecast.metersWith({}) : [],
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load usage. Usage is still counted. Try again.',
      onRetry: () => meters.ask(GalleryAnalytics.LoadIntent.Retried()),
    }),
});

/** The forecast with budgets that save through the simulator, then its loading, error, empty and failed-save states. */
export function galleryBlockUsageForecast<M>(h: Html.H<M>) {
  return {
    'block-usage-forecast': () =>
      blockStates(
        h,
        Live(h, { key: 'live', props: GalleryUsageForecast.usageInitial }),
        blockUsageForecast(h, {
          key: 'loading',
          ...GalleryUsageForecast.usageCopy,
          meters: [],
          status: 'loading',
        }),
        Failing(h, { key: 'error', props: GalleryAnalytics.loadInitial('meters', 'error') }),
        blockUsageForecast(h, { key: 'empty', ...GalleryUsageForecast.usageCopy, meters: [] }),
        blockUsageForecast(h, {
          key: 'save-failed',
          ...GalleryUsageForecast.usageCopy,
          meters: GalleryUsageForecast.metersWith(
            GalleryUsageForecast.usageInitial.initial.budgets,
          ),
          budgetError: GalleryUsageForecast.usageSaveFailed,
        }),
      ),
  };
}
