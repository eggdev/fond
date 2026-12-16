import { iconStack } from '@repo/design-system/ui/native/icon-stack';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { FileText, Upload } from 'lucide';

export function galleryIxIconStack<M>(h: ThemedH<M>) {
  return {
    'ix-icon-stack': () =>
      h.view
        .style({ flexDirection: 'row', alignItems: 'flex-end', gap: 64 })
        .children(
          iconStack(h, { icon: FileText, iconSize: 24 }),
          iconStack(h, { icon: Upload, iconSize: 20 }).style({ transform: [{ scale: 1.25 }] }),
          iconStack(h),
        ),
  };
}
