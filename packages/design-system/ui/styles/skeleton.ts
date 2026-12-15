import { color, radius } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const skeleton = stylex.create({
  root: {
    borderRadius: 'calc(var(--spacing) * 1.5)',
    // The hover fill reads on bg, surface and surface-raised alike. A tint that
    // is mostly transparent, such as panel-tint, vanishes on a card.
    backgroundColor: color.hover,
    animation: 'var(--animate-skeleton)',
  },
  round: { borderRadius: radius.pill },
});

/** @public */
export const skeletonNative = { root: { animation: null } } as const;
