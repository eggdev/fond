import {
  color,
  font,
  leading,
  radius,
  shadow,
  size,
  space,
  text,
  weight,
} from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixTabs = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    overflow: 'hidden',
    borderRadius: radius.surface,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
    boxShadow: shadow.card,
  },
  list: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'row',
    width: '100%',
    gap: space[1],
    paddingInline: space[1],
    paddingTop: space[1],
    backgroundColor: color.bg,
    borderStyle: 'solid',
    borderWidth: 0,
    borderBottomWidth: size.hairline,
    borderColor: color.line,
  },
  tab: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    height: space[8],
    paddingInline: space[3],
    borderTopLeftRadius: radius.control,
    borderTopRightRadius: radius.control,
    borderWidth: 0,
    backgroundColor: color.transparent,
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: leading.caption,
    fontWeight: weight.normal,
  },
  tabSelected: {
    color: color.fg,
    fontWeight: weight.medium,
  },
  tabIdle: {
    color: color.fgMuted,
  },
  tabDisabled: {
    opacity: 0.5,
  },
  tabLabel: {
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: leading.caption,
    fontWeight: weight.normal,
    color: color.fgMuted,
  },
  tabLabelSelected: {
    fontWeight: weight.medium,
    color: color.fg,
  },
  panel: {
    padding: space[4],
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: leading.caption,
    color: color.cardFg,
  },
});

/** @public */
export const ixTabsNative = {
  tabSelected: {
    backgroundColor: color.surface,
    borderBottomWidth: 2,
    borderBottomColor: color.accent,
  },
} as const;
