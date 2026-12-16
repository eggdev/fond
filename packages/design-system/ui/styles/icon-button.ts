import { color, font, radius, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const round = 'calc(var(--spacing) * 2.5)';
export const iconButton = stylex.create({
  base: {
    position: 'relative',
    display: 'inline-flex',
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: font.sans,
    fontWeight: weight.medium,
    outlineStyle: 'solid',
    outlineColor: { default: 'transparent', ':focus-visible': color.focus },
    outlineWidth: 'calc(var(--spacing) * 0.5)',
    transitionProperty: 'background-color,color,opacity,scale',
    transitionDuration: 'var(--speed-quick)',
    scale: { default: null, ':active': '.96' },
    opacity: 1,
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
  xs: { width: space[7], height: space[7], borderRadius: space[2], fontSize: space[3] },
  sm: {
    width: space[8],
    height: space[8],
    borderRadius: space[2],
    fontSize: 'calc(var(--spacing) * 3.5)',
  },
  defaultSize: {
    width: space[9],
    height: space[9],
    borderRadius: round,
    fontSize: 'calc(var(--spacing) * 3.5)',
  },
  lg: { width: space[10], height: space[10], borderRadius: round, fontSize: space[4] },
  xl: { width: space[11], height: space[11], borderRadius: space[3], fontSize: space[4] },
  // Disabled: the disabled fill and glyph, never opacity.
  disabled: { backgroundColor: color.disabled, color: color.disabledFg, pointerEvents: 'none' },
  circle: { borderRadius: radius.pill },
  default: {
    backgroundColor: {
      default: color.accent,
      ':hover': { '@media (hover: hover)': color.accentHover },
    },
    color: color.onAccent,
  },
  secondary: {
    backgroundColor: { default: color.press, ':hover': { '@media (hover: hover)': color.hover } },
    color: color.fg,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  ghost: {
    backgroundColor: { default: 'transparent', ':hover': { '@media (hover: hover)': color.press } },
    color: { default: color.fgMuted, ':hover': { '@media (hover: hover)': color.fg } },
  },
  destructive: {
    backgroundColor: {
      default: color.danger,
      ':hover': { '@media (hover: hover)': 'var(--icon-button-danger-hover)' },
    },
    color: color.cardFg,
  },
  outline: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: { default: color.bg, ':hover': { '@media (hover: hover)': color.press } },
    color: color.fg,
  },
});

/** @public */
export const iconButtonNative = {
  base: { scale: null, '::after': null },
  disabled: { pointerEvents: null },
} as const;
