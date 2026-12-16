import {
  color,
  font,
  leading,
  radius,
  space,
  text,
  weight,
} from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const button = stylex.create({
  base: {
    display: 'inline-flex',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
    whiteSpace: 'nowrap',
    borderRadius: radius.control,
    fontFamily: font.sans,
    fontSize: text.label,
    lineHeight: leading.label,
    fontWeight: weight.medium,
    outlineStyle: 'solid',
    outlineColor: { default: 'transparent', ':focus-visible': color.focus },
    outlineWidth: 'calc(var(--spacing) * 0.5)',
    transitionProperty: 'background-color,color,box-shadow,scale,filter',
    transitionDuration: 'var(--speed-quick)',
    scale: { default: null, ':active': '.98' },
    filter: { default: null, ':active': 'brightness(0.95)' },
    // On a touch screen, a hit area at least 44px each way that keeps the drawn size.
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
  regular: { height: space[9], paddingInline: space[4] },
  sm: {
    height: space[8],
    paddingInline: space[3],
    fontSize: text.caption,
    lineHeight: leading.caption,
  },
  lg: { height: space[10], paddingInline: space[6] },
  icon: { height: space[9], width: space[9] },
  iconSmall: { height: space[8], width: space[8] },
  primary: {
    backgroundColor: {
      default: color.accent,
      ':hover': { '@media (hover: hover)': 'var(--button-primary-hover)' },
    },
    color: color.onAccent,
    boxShadow: {
      default: 'var(--shadow-button-primary)',
      ':hover': { '@media (hover: hover)': 'var(--shadow-button-primary-hover)' },
    },
  },
  secondary: {
    backgroundColor: { default: color.press, ':hover': { '@media (hover: hover)': color.hover } },
    color: 'var(--secondary-fg)',
    borderWidth: 1,
    borderColor: color.line,
    borderStyle: 'solid',
    boxShadow: {
      default: 'var(--shadow-button-secondary)',
      ':hover': { '@media (hover: hover)': 'var(--shadow-button-secondary-hover)' },
    },
  },
  outline: {
    backgroundColor: { default: 'transparent', ':hover': { '@media (hover: hover)': color.press } },
    color: color.fg,
    borderStyle: 'solid',
    borderWidth: 1,
    borderColor: color.line,
  },
  ghost: {
    backgroundColor: { default: 'transparent', ':hover': { '@media (hover: hover)': color.press } },
    color: { default: color.fgMuted, ':hover': { '@media (hover: hover)': color.fg } },
  },
  destructive: {
    backgroundColor: {
      default: color.danger,
      ':hover': { '@media (hover: hover)': 'var(--button-danger-hover)' },
    },
    color: color.cardFg,
    boxShadow: 'var(--shadow-button-destructive)',
  },
  link: {
    backgroundColor: 'transparent',
    color: color.accentText,
    textUnderlineOffset: space[1],
    textDecorationLine: { default: 'none', ':hover': { '@media (hover: hover)': 'underline' } },
  },
  // A disabled control: the disabled fill and label (5.12:1), never opacity, which drops the
  // label under WCAG AA. Every disabled control reads these two roles.
  disabled: {
    backgroundColor: color.disabled,
    borderColor: color.line,
    color: color.disabledFg,
    boxShadow: 'none',
    cursor: 'not-allowed',
  },
  // The text variants keep no fill when disabled.
  disabledBare: { backgroundColor: 'transparent', textDecorationLine: 'none' },
  // A loading button keeps its look and says it is busy.
  busy: { cursor: 'progress' },
  // A success is a status: no press, so no pointer.
  resting: { cursor: 'default' },
  // A failed result: the error color on the border, where the variant draws one, and on the icon.
  errorBorder: { borderColor: color.errorFg },
  errorIcon: { color: color.errorFg },
});
/**
 * Pressable owns native touch feedback. Web renders its underline offset and pressed transform.
 * @public
 */
export const buttonNative = {
  base: { whiteSpace: null, scale: null, filter: null, '::after': null },
  regular: { height: null, minHeight: space[10] },
  sm: { height: null, minHeight: space[9] },
  lg: { height: null, minHeight: space[11] },
  link: { textUnderlineOffset: null },
} as const;
