import {
  color,
  font,
  radius,
  shadow,
  space,
  tracking,
  weight,
} from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const badge = stylex.create({
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    fontFamily: font.sans,
    fontWeight: weight.medium,
    outlineStyle: 'none',
    transitionProperty: 'color, background-color, border-color',
    transitionDuration: 'var(--speed-quick)',
    boxShadow: { default: null, ':focus': shadow.focus },
  },
  sm: {
    height: space[4],
    gap: space[1],
    paddingInline: 'calc(var(--spacing) * 1.5)',
    fontSize: 'calc(var(--spacing) * 2.5)',
    textTransform: 'uppercase',
    letterSpacing: tracking.badgeSmall,
  },
  regular: {
    height: space[5],
    gap: 'calc(var(--spacing) * 1.5)',
    paddingInline: space[2],
    fontSize: space[3],
    lineHeight: space[4],
  },
  lg: {
    height: space[6],
    gap: 'calc(var(--spacing) * 1.5)',
    paddingInline: 'calc(var(--spacing) * 2.5)',
    fontSize: space[3],
    lineHeight: space[4],
  },
  neutral: {
    backgroundColor: color.press,
    color: color.fg,
    borderColor: color.line,
    borderStyle: 'solid',
    borderWidth: 1,
  },
  primary: { backgroundColor: color.accent, color: color.onAccent },
  destructive: { backgroundColor: color.danger, color: color.cardFg },
  info: { backgroundColor: color.infoTint, color: color.infoFg },
  error: { backgroundColor: color.errorTint, color: color.errorFg },
  success: { backgroundColor: color.successFill, color: color.onAccent },
  successLight: { backgroundColor: color.successTint, color: color.successFg },
  warning: { backgroundColor: color.warningFill, color: color.onAccent },
  warningLight: { backgroundColor: color.warningTint, color: color.warningFg },
  outline: {
    borderColor: color.line,
    borderStyle: 'solid',
    borderWidth: 1,
    color: color.fg,
    backgroundColor: color.transparent,
  },
  // The dot takes the badge's text color, so it follows the variant.
  dot: {
    flexShrink: 0,
    width: 'calc(var(--spacing) * 1.5)',
    height: 'calc(var(--spacing) * 1.5)',
    borderRadius: radius.pill,
    backgroundColor: 'currentcolor',
  },
});

/** @public */
export const badgeNative = {
  dot: { backgroundColor: null },
} as const;
