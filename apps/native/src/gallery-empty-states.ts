import * as Gallery from '@repo/application/ui/gallery';
import { button } from '@repo/design-system/ui/native/button';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import { icon } from '@repo/design-system/ui/native/icon';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** An empty list with a first step, a bare empty list, and a list that failed to load. */
export function emptyStates<M>(h: ThemedH<M>, press: M) {
  return [
    emptyState(h, {
      title: 'No files yet',
      icon: icon(h, {
        icon: Gallery.galleryIcons.emptyState,
        size: 24,
        color: h.reads.theme.fgMuted,
      }),
      description: 'Upload a file to get started.',
      action: button(h, { label: 'Upload', small: true, onPress: press }),
    }),
    emptyState(h, { title: 'Nothing here', description: 'This list has no items.' }),
    emptyState(h, {
      tone: 'error',
      headingLevel: 3,
      title: 'Files did not load',
      icon: icon(h, { icon: Gallery.galleryIcons.error, size: 24, color: h.reads.theme.errorFg }),
      description: 'The connection dropped. Your files are safe.',
      action: button(h, { label: 'Retry', variant: 'outline', small: true, onPress: press }),
    }),
  ];
}
