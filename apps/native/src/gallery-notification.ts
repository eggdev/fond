import * as Native from '@effect/ui-native/Native';
import * as GalleryNotification from '@repo/application/ui/gallery-notification';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { notification } from '@repo/design-system/ui/native/notification';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Activity, Check } from 'lucide';

function renderNotification<M>(
  h: ThemedH<M>,
  dismiss: (id: string) => M,
  dismissed: ReadonlyArray<string>,
) {
  const show = (id: string) => !dismissed.includes(id);
  return h.view.style({ width: '100%', maxWidth: 420, gap: 12 }).children(
    show('payment') &&
      notification(h, {
        title: 'Payment received',
        description: 'Your rent for March was processed.',
        variant: 'success',
        icon: icon(h, { icon: Check, size: 16, color: h.reads.theme.fgMuted }),
        unread: true,
        action: button(h, { label: 'View receipt', variant: 'outline', small: true }),
        onDismiss: () => dismiss('payment'),
      }),
    show('maintenance') &&
      notification(h, {
        title: 'Maintenance scheduled',
        description: 'A technician will visit on Tuesday between 9 and 11.',
        onDismiss: () => dismiss('maintenance'),
      }),
    show('lease') &&
      notification(h, {
        title: 'Lease renewal due',
        description: 'Review the terms before the 30th.',
        variant: 'warning',
        icon: icon(h, { icon: Activity, size: 16, color: h.reads.theme.fgMuted }),
        onDismiss: () => dismiss('lease'),
      }),
    show('sync') &&
      notification(h, {
        title: 'Failed to sync',
        description: 'Try again from settings.',
        variant: 'destructive',
        onDismiss: () => dismiss('sync'),
      }),
  );
}

const Demo = Native.component({
  ...GalleryNotification.notificationDemoSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ dismissed: [] }),
  update: { Dismiss: ($, { id }) => $.evolve({ dismissed: [...$.model.dismissed, id] }) },
  view: (h, m) =>
    renderNotification(
      h,
      (id) => GalleryNotification.notificationDemoMessage.Dismiss({ id }),
      m.dismissed,
    ),
});
export function galleryNotification<M>(h: ThemedH<M>) {
  return { notification: () => Demo(h, {}) };
}
