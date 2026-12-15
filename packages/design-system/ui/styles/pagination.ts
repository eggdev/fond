import { color, font, size, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const pagination = stylex.create({
  root: { display: 'flex', width: '100%', justifyContent: 'center' },
  content: {
    display: 'flex',
    flexDirection: 'row',
    // Up to nine cells: on a phone the row wraps rather than run off the screen.
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: space[1],
    listStyle: 'none',
    margin: 0,
    padding: 0,
  },
  item: { display: 'flex', flexDirection: 'row', alignItems: 'center' },
  link: {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[1],
    minWidth: space[9],
    height: space[9],
    paddingInline: space[2],
    borderRadius: 'calc(var(--spacing) * 1.6)',
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontWeight: weight.medium,
    fontVariantNumeric: 'tabular-nums',
    color: {
      default: color.fgMuted,
      ':hover': { default: null, '@media (hover: hover)': color.fg },
    },
    backgroundColor: {
      default: 'transparent',
      ':hover': { default: null, '@media (hover: hover)': color.press },
    },
    textDecorationLine: 'none',
    outlineStyle: 'solid',
    outlineColor: { default: 'transparent', ':focus-visible': color.focus },
    outlineWidth: size.hairline,
    transitionProperty: 'background-color,color',
    transitionDuration: 'var(--speed-quick)',
    // On a touch screen, a hit area at least 44px each way that keeps the drawn size, as Button.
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
  sizeDefault: { paddingInline: space[4] },
  sizeSm: {
    minWidth: space[8],
    height: space[8],
    paddingInline: space[3],
    fontSize: space[3],
    lineHeight: space[4],
  },
  sizeLg: { minWidth: space[10], height: space[10], paddingInline: space[6] },
  sizeIcon: { width: space[9], minWidth: space[9], paddingInline: 0 },
  // A page number: at least the icon cell, and wider for a large number. The link's digits are tabular.
  sizePage: { minWidth: space[9], paddingInline: space[2] },
  sizeIconSmall: {
    width: space[8],
    minWidth: space[8],
    height: space[8],
    paddingInline: 0,
    fontSize: space[3],
    lineHeight: space[4],
  },
  active: {
    backgroundColor: {
      default: color.accent,
      ':hover': { default: null, '@media (hover: hover)': color.accent },
    },
    color: {
      default: color.onAccent,
      ':hover': { default: null, '@media (hover: hover)': color.onAccent },
    },
  },
  // Disabled: the disabled label, never opacity.
  disabled: { color: color.disabledFg, cursor: 'not-allowed', pointerEvents: 'none' },
  // The chevron side of Previous and Next takes less padding than the label side.
  previous: { paddingLeft: 'calc(var(--spacing) * 2.5)' },
  next: { paddingRight: 'calc(var(--spacing) * 2.5)' },
  summary: {
    textAlign: 'center',
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontVariantNumeric: 'tabular-nums',
    color: color.fgMuted,
  },
  ellipsis: {
    display: 'flex',
    width: space[9],
    height: space[9],
    alignItems: 'center',
    justifyContent: 'center',
    color: color.fgMuted,
  },
});

/** @public */
export const paginationNative = {
  content: { listStyle: null },
  link: { fontVariantNumeric: null, '::after': null },
  summary: { fontVariantNumeric: null },
  disabled: { pointerEvents: null },
} as const;
