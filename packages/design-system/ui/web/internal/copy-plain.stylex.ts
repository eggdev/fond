import { color, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** The web `plain` copy button: a 28 px square with no border that fills on hover. */
export const copyPlain = stylex.create({
  button: {
    position: 'relative',
    display: 'inline-flex',
    flexShrink: 0,
    width: space[7],
    height: space[7],
    padding: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0,
    borderRadius: 'calc(var(--spacing) * 1.6)',
    backgroundColor: {
      default: color.transparent,
      ':hover': { default: null, '@media (hover: hover)': color.press },
    },
    color: {
      default: color.fgMuted,
      ':hover': { default: null, '@media (hover: hover)': color.fg },
    },
    outlineStyle: 'none',
    boxShadow: { default: 'none', ':focus-visible': 'var(--shadow-ring)' },
    cursor: 'pointer',
    transitionProperty: 'background-color,color',
    transitionDuration: 'var(--speed-quick)',
    '::after': {
      content: { default: null, '@media (pointer: coarse)': '""' },
      position: 'absolute',
      left: '50%',
      top: '50%',
      width: 'max(100%, var(--spacing-control))',
      height: 'max(100%, var(--spacing-control))',
      translate: '-50% -50%',
    },
  },
});
