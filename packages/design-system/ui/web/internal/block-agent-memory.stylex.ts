import { weight } from '@repo/design-system/ui/tokens.stylex';
import { noteRowMarker } from '@repo/design-system/ui/web/internal/block-agent-memory-marker.stylex';
import * as stylex from '@stylexjs/stylex';

const reduced = '@media (prefers-reduced-motion: reduce)';
const hover = '@media (hover: hover)';

/** What only the web draws for the memory block: hover, the focus ring, reveal on hover and motion. */
export const blockAgentMemoryWeb = stylex.create({
  title: { letterSpacing: '-0.025em' },
  bar: {
    transitionProperty: { default: 'width', [reduced]: 'none' },
    transitionDuration: 'var(--speed-slow)',
  },
  toggle: { cursor: 'pointer' },
  press: {
    cursor: 'pointer',
    outlineStyle: 'none',
    backgroundColor: {
      default: null,
      ':hover': { default: null, [hover]: 'color-mix(in oklab, var(--press) 60%, transparent)' },
    },
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
    transitionProperty: 'background-color, color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  filterOn: {
    backgroundColor: {
      default: 'var(--press)',
      ':hover': { default: null, [hover]: 'color-mix(in oklab, var(--press) 60%, transparent)' },
    },
  },
  suggestion: { cursor: 'pointer' },
  iconButton: {
    cursor: 'pointer',
    outlineStyle: 'none',
    backgroundColor: { default: null, ':hover': { default: null, [hover]: 'var(--press)' } },
    color: { default: null, ':hover': { default: null, [hover]: 'var(--fg)' } },
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
    transitionProperty: 'background-color, color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  /** Hidden until the row is hovered or holds focus. */
  reveal: {
    opacity: {
      default: 0,
      '@media (hover: none)': 1,
      [stylex.when.ancestor(':hover', noteRowMarker)]: 1,
      [stylex.when.ancestor(':focus-within', noteRowMarker)]: 1,
    },
    transitionProperty: { default: 'opacity', [reduced]: 'none' },
    transitionDuration: 'var(--speed-quick)',
  },
  list: { overflowY: 'auto', overscrollBehavior: 'contain' },
  medium: { fontWeight: weight.medium },
  normal: { fontWeight: weight.normal },
  small: { fontSize: 'calc(var(--spacing) * 3)', lineHeight: 'calc(var(--spacing) * 4)' },
  menu: { width: 'calc(var(--spacing) * 40)' },
  block: { display: 'block' },
  clip: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  noMargin: { margin: 0 },
});
