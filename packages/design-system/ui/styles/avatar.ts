import { color, font, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const avatar = stylex.create({
  root: {
    position: 'relative',
    display: 'flex',
    width: space[10],
    height: space[10],
    flexShrink: 0,
    overflow: 'hidden',
    borderRadius: 'var(--radius-pill)',
  },
  image: { width: '100%', height: '100%', aspectRatio: '1', objectFit: 'cover' },
  fallback: {
    display: 'flex',
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 'var(--radius-pill)',
    backgroundColor: color.press,
    color: color.fg,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontWeight: weight.medium,
  },
});

/** @public */
export const avatarNative = { image: { objectFit: null } } as const;
