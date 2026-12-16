import * as stylex from '@stylexjs/stylex';

const motion = '@media (prefers-reduced-motion: reduce)';
const hover = '@media (hover: hover)';
const ring = 'var(--shadow-ring)';

const press = {
  cursor: 'pointer',
  outlineStyle: 'none',
  transitionProperty: {
    default: 'background-color, color, border-color, opacity',
    [motion]: 'none',
  },
  transitionDuration: 'var(--speed-quick)',
  boxShadow: { default: null, ':focus-visible': ring },
} as const;

/** Web only: hover and focus, list and table resets, scrolling and the stack's ring. */
export const blockAiAnswerWeb = stylex.create({
  tight: { letterSpacing: '-0.025em' },
  field: {
    resize: 'none',
    boxShadow: { default: 'none', ':focus-visible': 'var(--shadow-field-focus)' },
  },
  starter: {
    ...press,
    backgroundColor: { default: null, ':hover': { default: null, [hover]: 'var(--press)' } },
  },
  related: {
    ...press,
    borderWidth: 0,
    backgroundColor: {
      default: 'transparent',
      ':hover': { default: null, [hover]: 'var(--press)' },
    },
  },
  stripToggle: {
    ...press,
    backgroundColor: {
      default: 'transparent',
      ':hover': { default: null, [hover]: 'var(--press)' },
      ':is([aria-expanded="true"])': 'var(--press)',
    },
  },
  turn: {
    transform: 'rotate(0deg)',
    transitionProperty: 'transform',
    transitionDuration: 'var(--speed-quick)',
  },
  open: { transform: 'rotate(180deg)' },
  stackRing: { boxShadow: '0 0 0 2px var(--surface)' },
  card: {
    transitionProperty: 'background-color, border-color',
    transitionDuration: 'var(--speed-quick)',
  },
  cardLit: { backgroundColor: 'color-mix(in oklab, var(--accent) 10%, transparent)' },
  decimal: {
    listStyleType: 'decimal',
    margin: 0,
    marginLeft: 'calc(var(--spacing) * 5)',
    padding: 0,
  },
  decimalItem: { display: 'list-item', paddingLeft: 'calc(var(--spacing) * 1.5)' },
  marker: { '::marker': { color: 'var(--fg-muted)' } },
  table: { width: '100%', borderCollapse: 'collapse', textAlign: 'left' },
  tr: {
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--line)',
    ':last-child': { borderBottomWidth: 0 },
  },
  trHead: { borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--line)' },
  th: { textAlign: 'left' },
  scrollX: { overflowX: 'auto' },
  list: { listStyleType: 'none' },
  linkField: {
    outlineStyle: 'none',
    borderColor: { default: null, ':focus-visible': 'var(--line-strong)' },
  },
  copy: {
    ...press,
    backgroundColor: {
      default: 'transparent',
      ':hover': { default: null, [hover]: 'var(--press)' },
    },
  },
  copyMuted: {
    color: { default: 'var(--fg-muted)', ':hover': { default: null, [hover]: 'var(--fg)' } },
  },
  contents: { display: 'contents' },
  menu: { width: 'calc(var(--spacing) * 44)' },
});
