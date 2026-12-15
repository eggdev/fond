import * as GalleryAccountHealth from '@repo/application/ui/gallery-account-health';
import * as GalleryAnalytics from '@repo/application/ui/gallery-analytics';
import { blockAccountHealth } from '@repo/design-system/ui/web/block-account-health';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const crm = GalleryAccountHealth.accountSimulator('GalleryBlockAccountHealth');

/** The account against its simulated CRM: periods load, summaries rewrite, a task saves. */
const Live = Html.component(crm.spec).make({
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
export function galleryBlockAccountHealth<M>(h: Html.H<M>) {
  return {
    'block-account-health': () =>
      blockStates(
        h,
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
