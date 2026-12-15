import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const hover = { default: null, '@media (hover: hover)': color.hover } as const;
const focusRing = { default: null, ':focus-visible': 'var(--shadow-ring)' } as const;
const reduced = '@media (prefers-reduced-motion: reduce)';

/** The web-only half of the workspace views: hover, focus, motion, stacking and scrolling. */
export const workspaceViewsWeb = stylex.create({
  anchor: { position: 'relative' },
  popup: { position: 'absolute', top: '100%', left: 0, zIndex: 20 },
  control: {
    cursor: 'pointer',
    outlineStyle: 'none',
    backgroundColor: { default: null, ':hover': hover },
    boxShadow: focusRing,
    transitionProperty: 'background-color, color, border-color, box-shadow',
    transitionDuration: { default: 'var(--speed-quick)', [reduced]: '0s' },
  },
  segmentFocus: { position: 'relative', zIndex: { default: null, ':focus-visible': 1 } },
  field: {
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
    color: { default: color.fg, '::placeholder': color.fgMuted },
  },
  rowList: { maxHeight: 'calc(var(--spacing) * 64)', overflowY: 'auto' },
  rowButton: {
    width: '100%',
    cursor: 'pointer',
    textAlign: 'left',
    outlineStyle: 'none',
    backgroundColor: { default: null, ':hover': hover },
    boxShadow: focusRing,
    transitionProperty: 'background-color, box-shadow',
    transitionDuration: { default: 'var(--speed-quick)', [reduced]: '0s' },
  },
  boardScroll: { overflowX: 'auto' },
  tabular: { fontVariantNumeric: 'tabular-nums' },
  clip: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
});
