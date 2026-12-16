import * as GalleryUptimeStatus from '@repo/application/ui/gallery-uptime-status';
import { blockUptimeStatus } from '@repo/design-system/ui/web/block-uptime-status';
import { button } from '@repo/design-system/ui/web/button';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const status = GalleryUptimeStatus.uptimeSimulator('GalleryBlockUptimeStatus');

/** The status page, and a gallery control that starts or ends a simulated outage in its data. */
const Live = Html.component(status.spec).make({
  ...status.state,
  view: (h, model) =>
    h.div.children(
      button(h, {
        label: model.data.simulating ? 'End simulation' : 'Simulate incident',
        variant: 'secondary',
        small: true,
        loading: status.pending(model, (i) => i._tag === 'Toggled'),
        onPress: status.ask(GalleryUptimeStatus.UptimeIntent.Toggled()),
      }),
      blockUptimeStatus(h, {
        key: `uptime-${String(model.data.simulating)}`,
        ...GalleryUptimeStatus.uptimeOptions(model.data.simulating, model.data.status === 'ready'),
        status: model.data.status === 'ready' ? 'ready' : 'loading',
      }),
    ),
});

/** The page fails to load; Retry loads it. */
const Failing = Html.component(status.spec).make({
  ...status.state,
  view: (h, model) =>
    blockUptimeStatus(h, {
      key: 'uptime-error',
      ...GalleryUptimeStatus.uptimeOptions(false, model.data.status === 'ready'),
      ...(model.data.status === 'error'
        ? {
            status: 'error' as const,
            errorMessage: 'Could not load the status. Try again.',
            onRetry: () => status.ask(GalleryUptimeStatus.UptimeIntent.Retried()),
          }
        : { status: model.data.status === 'ready' ? ('ready' as const) : ('loading' as const) }),
    }),
});

/** The status page with a simulated outage, then its loading, error and empty states. */
export function galleryBlockUptimeStatus<M>(h: Html.H<M>) {
  return {
    'block-uptime-status': () =>
      blockStates(
        h,
        Live(h, { key: 'live', props: GalleryUptimeStatus.uptimeInitial('ready') }),
        blockUptimeStatus(h, {
          key: 'loading',
          ...GalleryUptimeStatus.uptimeOptions(false, false),
          status: 'loading',
        }),
        Failing(h, { key: 'error', props: GalleryUptimeStatus.uptimeInitial('error') }),
        blockUptimeStatus(h, { key: 'empty', ...GalleryUptimeStatus.uptimeOptions(false, false) }),
      ),
  };
}
