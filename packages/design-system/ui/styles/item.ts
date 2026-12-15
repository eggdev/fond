import {
  color,
  font,
  leading,
  size,
  space,
  text,
  weight,
} from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const item = stylex.create({
  root: {
    display: 'flex',
    alignItems: 'center',
    gap: space[3],
    width: '100%',
    paddingInline: space[4],
    paddingBlock: space[3],
    textAlign: 'start',
    color: color.fg,
    fontFamily: font.sans,
  },
  interactive: {
    cursor: 'pointer',
    borderRadius: 'calc(var(--spacing) * 2.5)',
    // A 2px ring with a 2px offset, as every control draws. The focus tint alone
    // is too close to the surface for a keyboard user to see.
    outlineStyle: 'solid',
    outlineWidth: 'calc(var(--spacing) * 0.5)',
    outlineOffset: 'calc(var(--spacing) * 0.5)',
    outlineColor: { default: 'transparent', ':focus-visible': color.focus },
    backgroundColor: {
      default: null,
      ':hover': { default: null, '@media (hover: hover)': 'var(--item-hover)' },
      ':focus-visible': 'var(--item-focus)',
      ':active': color.press,
    },
    transitionProperty: 'background-color',
    transitionDuration: 'var(--speed-quick)',
  },
  // Disabled: the disabled label, never opacity.
  disabled: { pointerEvents: 'none', color: color.disabledFg },
  divider: { borderBottomWidth: size.hairline, borderBottomColor: color.line },
  leading: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    width: space[9],
    height: space[9],
    borderRadius: 'calc(var(--spacing) * 2.5)',
    backgroundColor: color.press,
    color: color.fgMuted,
  },
  text: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    gap: 'calc(var(--spacing) * 0.5)',
    minWidth: 0,
  },
  title: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    color: color.fg,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    fontWeight: weight.medium,
    lineHeight: 'calc(var(--spacing) * 4.8125)',
  },
  titleWrap: { overflow: 'visible', textOverflow: 'clip', whiteSpace: 'normal' },
  subtitle: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    color: color.fgMuted,
    fontFamily: font.sans,
    // The caption role: the smallest text the product shows.
    fontSize: text.caption,
    lineHeight: leading.caption,
  },
  trailing: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: space[2],
    color: color.fgMuted,
  },
  list: { display: 'flex', flexDirection: 'column' },
});

/**
 * Hover and focus tints, the text ellipsis and the cursor are web only. A native item
 * presses to the `press` color through its Pressable.
 * @public
 */
export const itemNative = {
  interactive: { backgroundColor: null },
  disabled: { pointerEvents: null },
  title: { overflow: null, textOverflow: null, whiteSpace: null },
  titleWrap: { overflow: null, textOverflow: null, whiteSpace: null },
  subtitle: { overflow: null, textOverflow: null, whiteSpace: null },
} as const;
