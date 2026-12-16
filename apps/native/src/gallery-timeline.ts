import { icon } from '@repo/design-system/ui/native/icon';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { timeline } from '@repo/design-system/ui/native/timeline';
import { Check, Upload } from 'lucide';

export function galleryTimeline<M>(h: ThemedH<M>) {
  return {
    timeline: () =>
      h.view.style({ width: 420, maxWidth: '100%' }).children(
        timeline(h, {
          label: 'Order history',
          items: [
            {
              title: 'Order placed',
              date: '9:00 AM',
              description: 'Your order was received.',
              variant: 'success',
            },
            { title: 'Upload started', date: '9:12 AM', icon: icon(h, { icon: Upload, size: 14 }) },
            {
              title: 'Review needed',
              date: '9:40 AM',
              description: 'A field is missing.',
              variant: 'warning',
            },
            {
              title: 'Rejected',
              description: 'The file could not be read.',
              variant: 'destructive',
            },
            { title: 'Approved', date: 'Today', icon: icon(h, { icon: Check, size: 14 }) },
          ],
        }),
      ),
  };
}
