import * as GalleryNotification from '@repo/application/ui/gallery-notification';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { notification } from '@repo/design-system/ui/web/notification';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Activity, Check } from 'lucide';

const layout = stylex.create({
  root: { display: 'flex', width: 420, maxWidth: '100%', flexDirection: 'column', gap: 12 },
});
function renderNotification<M>(
  h: Html.H<M>,
  dismiss: (id: string) => M,
  dismissed: ReadonlyArray<string>,
) {
  const show = (id: string) => !dismissed.includes(id);
  return h.div.attr('class', stylex.props(layout.root).className).children(
    show('payment') &&
      notification(h, {
        title: 'Payment received',
        description: 'Your rent for March was processed.',
        variant: 'success',
        icon: icon(h, { icon: Check, size: 16 }),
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
        icon: icon(h, { icon: Activity, size: 16 }),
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

const Demo = Html.component(GalleryNotification.notificationDemoSpec).make({
  init: () => ({ dismissed: [] }),
  update: { Dismiss: ($, { id }) => $.evolve({ dismissed: [...$.model.dismissed, id] }) },
  view: (h, m) =>
    renderNotification(
      h,
      (id) => GalleryNotification.notificationDemoMessage.Dismiss({ id }),
      m.dismissed,
    ),
});
export function galleryNotification<M>(h: Html.H<M>) {
  return { notification: () => Demo(h, {}) };
}
