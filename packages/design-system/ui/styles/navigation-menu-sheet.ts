import { color, font, size, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/**
 * The native navigation menu: a bar of triggers whose panels open in a modal,
 * and the rows a panel draws. Only native reads it; the web menu has its own
 * style file. Triggers keep the web look but reach the control height, since
 * a touch target is at least 44 points.
 */
export const navigationMenuSheet = stylex.create({
  bar: { display: 'flex', alignItems: 'center', gap: space[1] },
  vertical: { flexDirection: 'column', alignItems: 'flex-start' },
  trigger: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: size.control,
    borderRadius: 'calc(var(--spacing) * 1.5)',
    paddingInline: space[4],
    paddingBlock: space[2],
    backgroundColor: { default: color.bg, ':active': color.hover },
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontWeight: weight.medium,
    color: color.fg,
  },
  open: { backgroundColor: color.hover },
  chevron: { marginLeft: space[1], marginTop: 'calc(var(--spacing) * 0.25)' },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: color.scrim,
  },
  modal: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space[4],
  },
  popup: {
    width: '100%',
    maxWidth: 'calc(var(--spacing) * 125)',
    overflow: 'hidden',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: 'calc(var(--spacing) * 1.5)',
    backgroundColor: color.surfaceRaised,
    color: color.fg,
    fontFamily: font.sans,
  },
  /** A sub menu inside a panel: a column of rows, each opening its panel beneath it. */
  subList: { display: 'flex', flexDirection: 'column', gap: space[1] },
  subRow: { justifyContent: 'space-between', backgroundColor: color.transparent },
  subPanel: { paddingLeft: space[3], paddingBlock: space[1] },
  /** A panel's column of rows. */
  panel: { display: 'flex', flexDirection: 'column', gap: space[3], padding: space[4] },
  panelTight: { gap: space[2], padding: space[3] },
  /** A row in a panel: a title over a muted line. */
  item: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[1],
    padding: space[3],
    borderRadius: 'calc(var(--spacing) * 1.5)',
    backgroundColor: { default: color.transparent, ':active': color.hover },
  },
  itemTitle: {
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: 'calc(var(--spacing) * 3.5)',
    fontWeight: weight.medium,
    color: color.fg,
  },
  itemText: {
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: 'calc(var(--spacing) * 4.8125)',
    color: color.fgMuted,
  },
  /** The featured link: a filled box with its title and line at the bottom. */
  featured: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    padding: space[6],
    borderRadius: 'calc(var(--spacing) * 1.5)',
    backgroundColor: { default: color.surface, ':active': color.hover },
  },
  featuredTitle: {
    marginTop: space[4],
    marginBottom: space[2],
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 4.5)',
    lineHeight: space[7],
    fontWeight: weight.medium,
    color: color.fg,
  },
  featuredText: {
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: 'calc(var(--spacing) * 4.375)',
    color: color.fgMuted,
  },
});
