import { iconStack } from '@repo/design-system/ui/web/icon-stack';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { FileText, Upload } from 'lucide';

const layout = stylex.create({
  row: { display: 'flex', alignItems: 'flex-end', gap: '64px' },
  enlarged: { transform: 'scale(1.25)' },
});
export function galleryIxIconStack<M>(h: Html.H<M>) {
  return {
    'ix-icon-stack': () =>
      h.div.class(stylex.props(layout.row).className).children(
        iconStack(h, { icon: FileText, iconSize: 24 }),
        iconStack(h, {
          className: stylex.props(layout.enlarged).className,
          icon: Upload,
          iconSize: 20,
        }),
        iconStack(h),
      ),
  };
}
