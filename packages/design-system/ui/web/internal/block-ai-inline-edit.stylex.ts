import * as stylex from '@stylexjs/stylex';

const motion = '@media (prefers-reduced-motion: reduce)';
const hover = '@media (hover: hover)';

/** Web only: clone-wrapped sentence marks, the focus ring of the document and the hover of the styles list. */
export const blockAiInlineEditWeb = stylex.create({
  plain: { listStyleType: 'none' },
  sentence: { boxDecorationBreak: 'clone', cursor: 'text' },
  underline: { textDecorationThickness: 2, textUnderlineOffset: 4 },
  doc: {
    outlineStyle: 'none',
    boxShadow: {
      default: null,
      ':focus-visible': '0 0 0 4px var(--surface), 0 0 0 6px var(--focus)',
    },
  },
  field: {
    boxShadow: { default: 'none', ':focus-visible': 'var(--shadow-field-focus)' },
    backgroundColor: 'var(--bg)',
  },
  fieldCard: {
    boxShadow: {
      default: '0 0 0 2px color-mix(in oklab, var(--accent) 40%, transparent)',
      ':focus-visible': '0 0 0 2px color-mix(in oklab, var(--accent) 40%, transparent)',
    },
    backgroundColor: 'var(--surface)',
  },
  styleButton: {
    cursor: 'pointer',
    outlineStyle: 'none',
    transitionProperty: { default: 'background-color', [motion]: 'none' },
    transitionDuration: 'var(--speed-quick)',
    backgroundColor: {
      default: 'transparent',
      ':hover': { default: null, [hover]: 'var(--hover)' },
      ':focus-visible': 'var(--hover)',
    },
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
  },
  iconInk: { color: 'var(--fg-muted)' },
  tabular: { fontVariantNumeric: 'tabular-nums' },
});
