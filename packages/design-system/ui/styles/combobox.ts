import { color, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const combobox = stylex.create({
  trigger: { width: 'calc(var(--spacing) * 50)', justifyContent: 'space-between' },
  // A disabled trigger: the disabled fill and label of every disabled control, never opacity.
  disabled: { backgroundColor: color.disabled, color: color.disabledFg, cursor: 'not-allowed' },
  positioner: { zIndex: 50 },
  box: {
    width: 'calc(var(--spacing) * 50)',
    overflow: 'hidden',
    padding: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: 'var(--radius-control)',
    backgroundColor: color.surface,
    color: color.fg,
    boxShadow: 'var(--elevation-raised)',
    outlineStyle: 'none',
  },
  searchRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    paddingInline: space[3],
    borderBottomStyle: 'solid',
    borderBottomWidth: 1,
    borderColor: color.line,
  },
  search: {
    width: '100%',
    height: space[11],
    backgroundColor: color.transparent,
    color: color.fg,
    paddingBlock: space[3],
    borderWidth: 0,
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
  },
  glyph: { display: 'flex', flexShrink: 0, marginRight: space[2], opacity: 0.5 },
  check: { display: 'flex', marginRight: space[2], flexShrink: 0 },
  hidden: { opacity: 0 },
  group: { padding: space[1] },
  choice: {
    width: '100%',
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 0,
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
    borderRadius: 'calc(var(--spacing) * 0.75)',
    paddingInline: space[2],
    paddingBlock: 'calc(var(--spacing) * 1.5)',
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    color: color.fg,
    backgroundColor: {
      default: color.transparent,
      ':hover': { default: null, '@media (hover: hover)': color.hover },
      ':focus-visible': color.hover,
    },
  },
});
/** @public */
export const comboboxNative = { searchRow: { borderBottomStyle: null } } as const;
