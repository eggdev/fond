import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const layout = stylex.create({
  row: { display: 'flex', width: 320, maxWidth: '100%', alignItems: 'center', gap: 16 },
  lines: { display: 'flex', flexDirection: 'column', gap: 8 },
});
export function gallerySkeleton<M>(h: Html.H<M>) {
  return {
    skeleton: () =>
      h.div
        .class(stylex.props(layout.row).className)
        .children(
          skeleton(h, { height: 12, width: 12, round: true }),
          h.div
            .class(stylex.props(layout.lines).className)
            .children(skeleton(h, { height: 4, width: 62 }), skeleton(h, { height: 4, width: 50 })),
        ),
  };
}
