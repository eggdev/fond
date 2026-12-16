import { color, size } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/**
 * Web only: the hover, focus and pressed states of the block chrome, the
 * screen-reader text and the small layout rules native has no word for.
 */
export const blockChromeWeb = stylex.create({
  nowrap: { whiteSpace: 'nowrap' },
  relative: { position: 'relative' },
  interactive: {
    cursor: 'pointer',
    outlineStyle: 'none',
    transitionProperty: {
      default: 'background-color, color, border-color, opacity',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
    // The 2px keyboard ring sits on a 2px bg gap, so it reads on every surface.
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring-offset)' },
  },
  hoverFill: {
    backgroundColor: {
      default: null,
      ':hover': { default: null, '@media (hover: hover)': color.hover },
    },
  },
  hoverInk: {
    color: { default: null, ':hover': { default: null, '@media (hover: hover)': color.fg } },
  },
  disabled: { cursor: 'not-allowed', pointerEvents: 'none' },
  srOnly: {
    position: 'absolute',
    width: size.hairline,
    height: size.hairline,
    margin: `calc(${size.hairline} * -1)`,
    padding: 0,
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
    borderWidth: 0,
  },
  tabular: { fontVariantNumeric: 'tabular-nums' },
  truncate: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  noScrollbar: { scrollbarWidth: 'none' },
  buttonReset: {
    margin: 0,
    appearance: 'none',
    font: 'inherit',
  },
});
