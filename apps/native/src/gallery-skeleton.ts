import { skeleton } from '@repo/design-system/ui/native/skeleton';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function gallerySkeleton<M>(h: ThemedH<M>) {
  return {
    skeleton: () =>
      h.view
        .style({ width: 320, flexDirection: 'row', alignItems: 'center', gap: 16 })
        .children(
          skeleton(h, { height: 12, width: 12, round: true }),
          h.view
            .style({ gap: 8 })
            .children(skeleton(h, { height: 4, width: 62 }), skeleton(h, { height: 4, width: 50 })),
        ),
  };
}
