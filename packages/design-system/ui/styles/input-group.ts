import { color, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const inputGroup = stylex.create({
  frame: {
    display: 'flex',
    flexDirection: 'row',
    width: '100%',
    alignItems: 'stretch',
    overflow: 'hidden',
    borderRadius: 'calc(var(--spacing) * 2.5)',
    borderStyle: 'solid',
    borderWidth: 1,
    borderColor: {
      default: color.line,
      ':hover': { default: null, '@media (hover: hover)': 'var(--select-hover-border)' },
      ':focus-within': color.fg,
    },
    backgroundColor: color.bg,
    boxShadow: {
      default: 'var(--shadow-input-group)',
      ':focus-within': 'var(--shadow-input-group-focus)',
    },
    transitionProperty: 'border-color,box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  focused: { borderColor: color.fg },
  small: { borderRadius: space[2] },
  error: {
    borderColor: color.danger,
    boxShadow: {
      default: 'var(--shadow-input-group)',
      ':focus-within': 'var(--shadow-input-group-error)',
    },
  },
  // Disabled: the disabled fill and label, never opacity.
  disabled: { backgroundColor: color.disabled, color: color.disabledFg, cursor: 'not-allowed' },
  input: { display: 'flex', flex: 1, minWidth: 0 },
  control: {
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    width: '100%',
    height: '100%',
    borderWidth: 0,
    borderRadius: 0,
    backgroundColor: color.transparent,
    boxShadow: { default: 'none', ':focus-visible': 'none' },
    outlineStyle: 'none',
  },
  inputDisabled: { cursor: 'not-allowed' },
  addon: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    paddingInline: space[3],
    borderColor: color.line,
    backgroundColor: color.press,
    color: color.fgMuted,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    userSelect: 'none',
  },
  leading: { borderRightWidth: 1, borderRightStyle: 'solid' },
  trailing: { borderLeftWidth: 1, borderLeftStyle: 'solid' },
  regular: { height: space[10] },
  compact: { height: space[9] },
});
/** @public */
export const inputGroupNative = {
  frame: { borderColor: { default: 'var(--line)', ':focus': 'var(--fg)' }, boxShadow: null },
  error: { boxShadow: null },
  leading: { borderRightStyle: null },
  trailing: { borderLeftStyle: null },
} as const;
