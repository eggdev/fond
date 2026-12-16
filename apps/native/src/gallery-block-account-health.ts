import * as Native from '@effect/ui-native/Native';
import * as GalleryAccountHealth from '@repo/application/ui/gallery-account-health';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockAccountHealth } from '@repo/design-system/ui/native/block-account-health';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const crm = GalleryAccountHealth.accountSimulator('NativeGalleryBlockAccountHealth');

/** The account against its simulated CRM: periods load, summaries rewrite, a task saves. */
const Live = Native.component({ ...crm.spec, reads: Theme.nativeThemeReads }).make({
  ...crm.state,
  view: (h, model) =>
    blockAccountHealth(h, {
      key: 'account-health',
      ...GalleryAccountHealth.accountOptions(model.data),
      status: GalleryAnalytics.loadStatus(model.data.status),
      errorMessage: 'Could not load the signals. Try again.',
      onPeriodChange: (period) =>
        crm.ask(GalleryAccountHealth.AccountIntent.PeriodChanged({ period })),
      onRewrite: () => crm.ask(GalleryAccountHealth.AccountIntent.Rewrite()),
      onAddTask: () => crm.ask(GalleryAccountHealth.AccountIntent.TaskAdded()),
      onRetry: () => crm.ask(GalleryAccountHealth.AccountIntent.Retried()),
    }),
});

/** The account with live signals, then its loading, error and empty states. */
export function galleryBlockAccountHealth<M>(h: ThemedH<M>) {
  return {
    'block-account-health': () =>
      h.view.style({ gap: NativeTokens.nativeMetrics.spacing * 6 }).children(
        Live(h, { key: 'live', props: GalleryAccountHealth.accountInitial() }),
        blockAccountHealth(h, {
          key: 'loading',
          ...GalleryAccountHealth.accountOptions(),
          signals: [],
          status: 'loading',
        }),
        Live(h, { key: 'error', props: GalleryAccountHealth.accountInitial('error') }),
        blockAccountHealth(h, {
          key: 'empty',
          ...GalleryAccountHealth.accountOptions(),
          signals: [],
        }),
      ),
  };
}
