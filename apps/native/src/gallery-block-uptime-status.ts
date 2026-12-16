import * as Native from '@effect/ui-native/Native';
import * as GalleryUptimeStatus from '@repo/application/ui/gallery-uptime-status';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { blockUptimeStatus } from '@repo/design-system/ui/native/block-uptime-status';
import { button } from '@repo/design-system/ui/native/button';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const status = GalleryUptimeStatus.uptimeSimulator('NativeGalleryBlockUptimeStatus');

/** The status page, and a gallery control that starts or ends a simulated outage in its data. */
const Live = Native.component({ ...status.spec, reads: Theme.nativeThemeReads }).make({
  ...status.state,
  view: (h, model) =>
    h.view.style({ gap: NativeTokens.nativeMetrics.spacing * 3 }).children(
      button(h, {
        label: model.data.simulating ? 'End simulation' : 'Simulate incident',
        variant: 'secondary',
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
const Failing = Native.component({ ...status.spec, reads: Theme.nativeThemeReads }).make({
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
export function galleryBlockUptimeStatus<M>(h: ThemedH<M>) {
  return {
    'block-uptime-status': () =>
      h.view.style({ gap: NativeTokens.nativeMetrics.spacing * 6 }).children(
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
