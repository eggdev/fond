import { icon } from '@repo/design-system/ui/native/icon';
import { iconTile } from '@repo/design-system/ui/native/icon-tile';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Search, Star } from 'lucide';

const variants = ['outline', 'elevated', 'soft', 'solid', 'frame'] as const;
const sizes = ['xs', 'sm', 'default', 'lg', 'xl'] as const;
const glyph = { xs: 14, sm: 16, default: 18, lg: 22, xl: 28 } as const;
const glyphColor = <M>(h: ThemedH<M>, variant: (typeof variants)[number]) => {
  if (variant === 'solid') {
    return h.reads.theme.onAccent;
  }
  return variant === 'soft' ? h.reads.theme.accent : h.reads.theme.fg;
};
export function galleryIxIconTile<M>(h: ThemedH<M>) {
  return {
    'ix-icon-tile': () =>
      h.view.style({ flexDirection: 'column', gap: 24 }).children(
        ...variants.map((variant) =>
          h.view
            .key(variant)
            .style({ flexDirection: 'row', alignItems: 'center', gap: 16 })
            .children(
              ...sizes.map((size) =>
                iconTile(h, { variant, size })
                  .key(size)
                  .children(
                    icon(h, {
                      icon: Star,
                      size: glyph[size],
                      color: glyphColor(h, variant),
                    }),
                  ),
              ),
              iconTile(h, { variant, radius: 'full' })
                .key('full')
                .children(icon(h, { icon: Search, size: 18, color: glyphColor(h, variant) })),
              iconTile(h, { variant, color: h.reads.theme.danger })
                .key('tinted')
                .children(icon(h, { icon: Star, size: 18, color: h.reads.theme.danger })),
            ),
        ),
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', gap: 16 })
          .children(
            iconTile(h, { variant: 'soft', size: 'lg' }).children(
              icon(h, { icon: Search, size: 22, color: h.reads.theme.accent }),
            ),
          ),
      ),
  };
}
