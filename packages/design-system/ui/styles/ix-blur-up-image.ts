import { color, radius } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixBlurUpImage = stylex.create({
  root: {
    position: 'relative',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: color.press,
  },
  radiusSm: {
    borderRadius: 'calc(var(--spacing) * 1.5)',
  },
  radiusMd: {
    borderRadius: radius.control,
  },
  radiusLg: {
    borderRadius: radius.surface,
  },
  radiusXl: {
    borderRadius: 'calc(var(--spacing) * 3.5)',
  },
  layer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  errorOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surface,
    color: color.fgMuted,
  },
});
