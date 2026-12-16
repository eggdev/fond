import { icon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/icon-button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Plus, X } from 'lucide';

const variants = ['default', 'secondary', 'outline', 'ghost', 'destructive'] as const;
const sizes = ['xs', 'sm', 'default', 'lg', 'xl'] as const;
export function galleryIconButton<M>(h: ThemedH<M>) {
  return {
    'icon-button': () =>
      h.view.style({ gap: 16 }).children(
        ...variants.map((variant) =>
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 12 }).children(
            ...sizes.map((size) =>
              iconButton(h, { variant, size })
                .prop('accessibilityLabel', `${variant} ${size}`)
                .children(icon(h, { icon: Plus, size: 16 })),
            ),
          ),
        ),
        h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 12 }).children(
          iconButton(h, { variant: 'outline', corners: 'circle' })
            .prop('accessibilityLabel', 'Close')
            .children(icon(h, { icon: X, size: 16 })),
          iconButton(h, { variant: 'secondary', corners: 'circle', size: 'lg' })
            .prop('accessibilityLabel', 'Add')
            .children(icon(h, { icon: Plus, size: 16 })),
          iconButton(h, { variant: 'default', href: '#add' })
            .prop('accessibilityLabel', 'Add link')
            .children(icon(h, { icon: Plus, size: 16, color: h.reads.theme.onAccent })),
          iconButton(h, { variant: 'ghost', disabled: true })
            .prop('accessibilityLabel', 'Disabled')
            .children(icon(h, { icon: X, size: 16 })),
        ),
      ),
  };
}
