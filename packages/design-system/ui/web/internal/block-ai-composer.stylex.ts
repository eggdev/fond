import * as stylex from '@stylexjs/stylex';

const motion = '@media (prefers-reduced-motion: reduce)';
const hover = '@media (hover: hover)';
const ring = 'var(--shadow-ring)';

const press = {
  cursor: 'pointer',
  outlineStyle: 'none',
  transitionProperty: { default: 'background-color, color', [motion]: 'none' },
  transitionDuration: 'var(--speed-quick)',
  boxShadow: { default: null, ':focus-visible': ring },
} as const;

/** Web only: the field that grows with its text, hover and focus states, the file input and the listbox. */
export const blockAiComposerWeb = stylex.create({
  field: {
    resize: 'none',
    fieldSizing: 'content',
    backgroundColor: 'var(--bg)',
    boxShadow: { default: 'none', ':focus-visible': 'var(--shadow-field-focus)' },
  },
  plain: { listStyleType: 'none' },
  tight: { letterSpacing: '-0.025em' },
  /** Hover on a control that is muted until hovered or pressed. */
  hoverBg: {
    ...press,
    backgroundColor: {
      default: null,
      ':hover': { default: null, [hover]: 'color-mix(in oklab, var(--press) 60%, transparent)' },
    },
  },
  solidHover: {
    ...press,
    backgroundColor: { default: null, ':hover': { default: null, [hover]: 'var(--press)' } },
  },
  muted: {
    color: { default: 'var(--fg-muted)', ':hover': { default: null, [hover]: 'var(--fg)' } },
  },
  ink: { color: 'var(--fg)' },
  pickerOpen: { backgroundColor: { default: null, ':is([data-state="open"])': 'var(--press)' } },
  label: {
    cursor: 'pointer',
    boxShadow: { default: null, ':focus-within': ring },
    transitionProperty: { default: 'background-color, color', [motion]: 'none' },
    transitionDuration: 'var(--speed-quick)',
    backgroundColor: { default: null, ':hover': { default: null, [hover]: 'var(--press)' } },
    color: { default: 'var(--fg-muted)', ':hover': { default: null, [hover]: 'var(--fg)' } },
  },
  file: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    opacity: 0,
    cursor: 'pointer',
  },
  pulse: { animation: { default: 'var(--animate-skeleton)', [motion]: 'none' } },
  menu: {
    position: 'absolute',
    insetInline: 0,
    top: '100%',
    zIndex: 20,
    marginTop: 'calc(var(--spacing) * 1)',
    boxShadow: 'var(--elevation-card)',
  },
  option: {
    ...press,
    borderWidth: 0,
    backgroundColor: {
      default: null,
      ':hover': { default: null, [hover]: 'color-mix(in oklab, var(--press) 60%, transparent)' },
    },
  },
  optionOn: { backgroundColor: 'var(--press)' },
  suggestion: {
    ...press,
    backgroundColor: { default: null, ':hover': { default: null, [hover]: 'var(--press)' } },
  },
  remove: {
    ...press,
    backgroundColor: { default: null, ':hover': { default: null, [hover]: 'var(--press)' } },
    color: { default: 'var(--fg-muted)', ':hover': { default: null, [hover]: 'var(--fg)' } },
  },
  chipName: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  replyBg: { backgroundColor: 'color-mix(in oklab, var(--bg) 50%, transparent)' },
});
