import { icon } from '@repo/design-system/ui/web/icon';
import { iconButton } from '@repo/design-system/ui/web/icon-button';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Plus, X } from 'lucide';

const layout = stylex.create({
  column: { display: 'flex', flexDirection: 'column', gap: '16px' },
  row: { display: 'flex', alignItems: 'center', gap: '12px' },
});
const variants = ['default', 'secondary', 'outline', 'ghost', 'destructive'] as const;
const sizes = ['xs', 'sm', 'default', 'lg', 'xl'] as const;
export function galleryIconButton<M>(h: Html.H<M>) {
  return {
    'icon-button': () =>
      h.div.class(stylex.props(layout.column).className).children(
        ...variants.map((variant) =>
          h.div
            .key(variant)
            .class(stylex.props(layout.row).className)
            .children(
              ...sizes.map((size) =>
                iconButton(h, { variant, size })
                  .key(size)
                  .attr('aria-label', `${variant} ${size}`)
                  .children(icon(h, { icon: Plus, size: 16 })),
              ),
            ),
        ),
        h.div.class(stylex.props(layout.row).className).children(
          iconButton(h, { variant: 'outline', corners: 'circle' })
            .attr('aria-label', 'Close')
            .children(icon(h, { icon: X, size: 16 })),
          iconButton(h, { variant: 'secondary', corners: 'circle', size: 'lg' })
            .attr('aria-label', 'Add')
            .children(icon(h, { icon: Plus, size: 20 })),
          iconButton(h, { variant: 'default', element: h.a.attr('href', '#add') })
            .attr('aria-label', 'Add link')
            .children(icon(h, { icon: Plus, size: 16 })),
          iconButton(h, { variant: 'ghost', disabled: true })
            .attr('aria-label', 'Disabled')
            .children(icon(h, { icon: X, size: 16 })),
        ),
      ),
  };
}
