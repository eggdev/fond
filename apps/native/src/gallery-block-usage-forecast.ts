import * as Native from '@effect/ui-native/Native';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import * as GalleryUsageForecast from '@repo/application/ui/gallery-usage-forecast';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockUsageForecast } from '@repo/design-system/ui/native/block-usage-forecast';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const billing = GalleryUsageForecast.budgetSimulator('NativeGalleryBlockUsageForecast');

const Live = Native.component({ ...billing.spec, reads: Theme.nativeThemeReads }).make({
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

const meters = GalleryAnalytics.loadSimulator('NativeGalleryBlockUsageForecastLoad');

/** The meters failed to report; Retry loads them. */
const Failing = Native.component({ ...meters.spec, reads: Theme.nativeThemeReads }).make({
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
export function galleryBlockUsageForecast<M>(h: ThemedH<M>) {
  return {
    'block-usage-forecast': () =>
      h.view.style({ gap: NativeTokens.nativeMetrics.spacing * 6 }).children(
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
