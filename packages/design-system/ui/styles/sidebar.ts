import { color, font, radius, size, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const hairline = {
  borderStyle: 'solid',
  borderTopWidth: 0,
  borderRightWidth: 0,
  borderBottomWidth: 0,
  borderLeftWidth: 0,
  borderColor: color.line,
} as const;

export const sidebar = stylex.create({
  root: {
    ...hairline,
    display: 'flex',
    flexDirection: 'column',
    width: 'calc(var(--spacing) * 60)',
    height: '100%',
    borderRightWidth: size.hairline,
    backgroundColor: color.bg,
    transitionProperty: 'width',
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  collapsed: { width: space[16] },
  framed: {
    borderTopWidth: size.hairline,
    borderBottomWidth: size.hairline,
    borderLeftWidth: size.hairline,
    borderRadius: radius.control,
  },
  header: {
    ...hairline,
    display: 'flex',
    alignItems: 'center',
    height: space[14],
    paddingInline: space[4],
    borderBottomWidth: size.hairline,
  },
  title: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontWeight: weight.semibold,
    color: color.fg,
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    gap: space[1],
    overflowY: 'auto',
    padding: space[2],
  },
  footer: { ...hairline, padding: space[2], borderTopWidth: size.hairline },
  group: { display: 'flex', flexDirection: 'column', gap: 'calc(var(--spacing) * 0.5)' },
  groupSpaced: { marginTop: space[3] },
  groupLabel: {
    marginBottom: space[1],
    paddingInline: 'calc(var(--spacing) * 2.5)',
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3)',
    lineHeight: 'calc(var(--spacing) * 4)',
    fontWeight: weight.medium,
    letterSpacing: 'var(--tracking-sidebar-label)',
    textTransform: 'uppercase',
    color: color.groupLabel,
  },
  item: {
    display: 'flex',
    alignItems: 'center',
    gap: 'calc(var(--spacing) * 2.5)',
    width: '100%',
    paddingInline: 'calc(var(--spacing) * 2.5)',
    paddingBlock: space[2],
    // A 44px row on a touch screen, so a thumb never opens the next destination.
    minHeight: { default: null, '@media (pointer: coarse)': 'var(--spacing-control)' },
    borderRadius: radius.control,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontWeight: weight.medium,
    textAlign: 'left',
    outlineStyle: 'solid',
    outlineColor: { default: 'transparent', ':focus-visible': color.focus },
    outlineWidth: 'calc(var(--spacing) * 0.5)',
    transitionProperty: 'background-color,color',
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  itemIdle: {
    backgroundColor: {
      default: 'transparent',
      ':hover': { '@media (hover: hover)': color.press },
      ':active': color.press,
    },
    color: {
      default: color.fgMuted,
      ':hover': { '@media (hover: hover)': color.fg },
    },
  },
  itemActive: { backgroundColor: 'var(--sidebar-tint)', color: color.accentText },
  itemCollapsed: { justifyContent: 'center', paddingInline: space[2] },
  itemIcon: { display: 'flex', flexShrink: 0 },
  itemLabel: {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  itemLabelWrap: { overflow: 'visible', textOverflow: 'clip', whiteSpace: 'normal' },
});

/**
 * Native draws no hover or width tween, and a native text clips with its line count.
 * The active item's wash is a tint of the accent in the view, since the palette holds no such role.
 * @public
 */
export const sidebarNative = {
  title: { textOverflow: null, whiteSpace: null },
  content: { overflowY: null },
  itemActive: { backgroundColor: null },
  itemLabel: { textOverflow: null, whiteSpace: null, overflow: null },
  itemLabelWrap: { textOverflow: null, whiteSpace: null, overflow: null },
} as const;
