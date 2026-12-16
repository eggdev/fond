import * as stylex from '@stylexjs/stylex';

const motion = '@media (prefers-reduced-motion: reduce)';
const hover = '@media (hover: hover)';
const ring = 'var(--shadow-ring)';

const press = {
  cursor: 'pointer',
  outlineStyle: 'none',
  transitionProperty: { default: 'background-color, color, opacity', [motion]: 'none' },
  transitionDuration: 'var(--speed-quick)',
  boxShadow: { default: null, ':focus-visible': ring },
} as const;

/** Web only: hover and focus states, list resets, the stack's ring, scrolling and the pulse. */
export const blockReplyWeb = stylex.create({
  plain: { listStyleType: 'none' },
  decimal: {
    listStyleType: 'decimal',
    margin: 0,
    marginLeft: 'calc(var(--spacing) * 5)',
    padding: 0,
  },
  decimalItem: { display: 'list-item', paddingLeft: 'calc(var(--spacing) * 1.5)' },
  marker: { '::marker': { color: 'var(--fg-muted)' } },
  tight: { letterSpacing: '-0.02em' },
  scrollX: { overflowX: 'auto' },
  pulse: { animation: { default: 'var(--animate-skeleton)', [motion]: 'none' } },
  stackRing: { boxShadow: '0 0 0 2px var(--surface)' },
  turn: {
    transform: 'rotate(0deg)',
    transitionProperty: 'transform',
    transitionDuration: 'var(--speed-quick)',
  },
  open: { transform: 'rotate(180deg)' },
  closed: { transform: 'rotate(-90deg)' },
  citeButton: {
    ...press,
    verticalAlign: 'baseline',
    transform: 'translateY(-0.45em)',
    backgroundColor: { default: null, ':hover': { default: null, [hover]: 'var(--press)' } },
    color: { default: 'var(--fg-muted)', ':hover': { default: null, [hover]: 'var(--fg)' } },
  },
  hover: {
    ...press,
    backgroundColor: { default: null, ':hover': { default: null, [hover]: 'var(--press)' } },
  },
  /** Muted until hovered. A later style that sets `color` replaces the earlier one, so the color is chosen here. */
  muted: {
    color: { default: 'var(--fg-muted)', ':hover': { default: null, [hover]: 'var(--fg)' } },
  },
  ink: { color: 'var(--fg)' },
  code: { lineHeight: 1.65 },
  hoverOpen: { ':is([aria-expanded="true"])': { backgroundColor: 'var(--press)' } },
  hoverIcon: {
    ...press,
    backgroundColor: { default: null, ':hover': { default: null, [hover]: 'var(--press)' } },
    pointerEvents: { default: null, ':disabled': 'none' },
    opacity: { default: null, ':disabled': 0.4 },
  },
  tabular: { fontVariantNumeric: 'tabular-nums' },
  clip: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  sendOn: {
    ...press,
    borderWidth: 0,
    boxShadow: { default: null, ':focus-visible': ring },
    backgroundColor: {
      default: 'var(--accent)',
      ':hover': { default: null, [hover]: 'var(--accent-hover)' },
      ':disabled': 'color-mix(in oklab, var(--accent) 35%, transparent)',
    },
    color: {
      default: 'var(--on-accent)',
      ':disabled': 'color-mix(in oklab, var(--on-accent) 60%, transparent)',
    },
    cursor: { default: 'pointer', ':disabled': 'not-allowed' },
  },
  sendStop: {
    ...press,
    borderWidth: 0,
    backgroundColor: {
      default: 'var(--press)',
      ':hover': { default: null, [hover]: 'var(--hover)' },
    },
    color: { default: 'var(--fg-muted)', ':hover': { default: null, [hover]: 'var(--fg)' } },
  },
});
