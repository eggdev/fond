import { color, font, radius, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixAccordion = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
  },
  row: {
    display: 'flex',
    flexDirection: 'column',
  },
  rowDivided: {
    borderTopWidth: 1,
    borderStyle: 'solid',
    borderTopColor: color.line,
  },
  header: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    width: '100%',
    paddingInline: 'calc(var(--spacing) * 3.5)',
    paddingBlock: space[3],
    backgroundColor: color.transparent,
    borderWidth: 0,
    textAlign: 'left',
  },
  title: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
    fontWeight: weight.medium,
    lineHeight: space[5],
  },
  titleOpen: {
    color: color.fg,
  },
  meta: {
    flexShrink: 0,
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: space[3],
    lineHeight: space[4],
  },
  chevron: {
    flexShrink: 0,
    color: color.fgMuted,
  },
  panel: {
    borderTopWidth: 1,
    borderStyle: 'solid',
    borderTopColor: color.line,
    backgroundColor: color.press,
  },
  panelContent: {
    paddingInline: 'calc(var(--spacing) * 3.5)',
    paddingTop: space[3],
    paddingBottom: 'calc(var(--spacing) * 3.5)',
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: space[5],
  },
});
