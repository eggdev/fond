import {
  color,
  font,
  leading,
  radius,
  size,
  space,
  text,
  weight,
} from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const blockIssueTrackerWeb = stylex.create({
  root: { minWidth: 0 },
  table: {
    fontSize: text.caption,
  },
  row: {
    borderWidth: 0,
    backgroundColor: {
      default: 'transparent',
      ':hover': 'transparent',
    },
  },
  keyCell: {
    width: space[16],
    whiteSpace: 'nowrap',
    paddingBlock: space[2],
    paddingInlineStart: space[2],
    paddingInlineEnd: 0,
  },
  keyWrap: {
    display: 'flex',
    alignItems: 'center',
    gap: space[2],
  },
  priority: { display: 'inline-flex', flexShrink: 0 },
  urgent: { color: color.errorFg },
  high: { color: color.warningFg },
  medium: { color: color.infoFg },
  low: { color: color.fgMuted },
  keyText: {
    fontFamily: font.mono,
    fontSize: text.caption,
    color: color.fgMuted,
  },
  titleCell: {
    paddingBlock: space[1],
    paddingInline: space[2],
  },
  // The whole cell opens the issue, so the target stays 44px tall.
  open: {
    display: 'flex',
    alignItems: 'center',
    width: '100%',
    minHeight: size.control,
    padding: 0,
    borderWidth: 0,
    borderRadius: radius.control,
    backgroundColor: 'transparent',
    textAlign: 'start',
    color: {
      default: color.fg,
      ':hover': { default: null, '@media (hover: hover)': color.accentText },
    },
  },
  title: {
    fontSize: text.caption,
    lineHeight: leading.caption,
    overflowWrap: 'anywhere',
  },
  titleDone: {
    color: color.fgMuted,
    textDecorationLine: 'line-through',
  },
  // A long or translated status wraps at its spaces inside the cap, so the title keeps its room.
  statusCell: {
    minWidth: space[12],
    maxWidth: 'calc(var(--spacing) * 24)',
    overflowWrap: 'break-word',
    paddingBlock: space[2],
    paddingInlineEnd: space[2],
    textAlign: 'end',
    fontSize: text.caption,
    color: color.fgMuted,
  },
  avatarCell: {
    width: space[8],
    paddingBlock: space[2],
    paddingInlineStart: space[2],
    paddingInlineEnd: space[2],
  },
  avatarRoot: {
    width: space[6],
    height: space[6],
  },
  avatarFallback: {
    backgroundColor: color.accent,
    fontSize: 'calc(var(--spacing) * 2.5)',
    fontWeight: weight.semibold,
    color: color.onAccent,
  },
  skeletonKey: { width: space[12], height: space[3] },
  skeletonTitle: { width: '100%', height: space[3] },
});
