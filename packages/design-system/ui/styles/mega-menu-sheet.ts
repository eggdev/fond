import { color, font, size, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/**
 * The native mega menu: a bar of triggers and, beneath it in the page, the
 * open trigger's panel with its columns stacked as sections. Only native
 * reads it; the web menu has its own style file.
 */
export const megaMenuSheet = stylex.create({
  root: { display: 'flex', flexDirection: 'column', width: '100%', gap: space[2] },
  bar: {
    display: 'flex',
    gap: 'calc(var(--spacing) * 0.5)',
    padding: 'calc(var(--spacing) * 1.5)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: 'calc(var(--spacing) * 3)',
    backgroundColor: color.bg,
  },
  trigger: {
    display: 'flex',
    flexGrow: 1,
    flexBasis: 0,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: size.control,
    paddingInline: space[4],
    paddingBlock: 'calc(var(--spacing) * 2.5)',
    borderRadius: space[2],
    backgroundColor: { default: color.transparent, ':active': color.hover },
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontWeight: weight.medium,
    color: color.fgMuted,
  },
  active: { backgroundColor: color.hover, color: color.fg },
  chevron: { marginLeft: 'calc(var(--spacing) * 1.5)' },
  panel: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[5],
    padding: space[6],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: 'calc(var(--spacing) * 3)',
    backgroundColor: color.surfaceRaised,
  },
  column: { display: 'flex', flexDirection: 'column' },
  title: {
    paddingInline: 'calc(var(--spacing) * 2.5)',
    paddingBottom: space[3],
    fontFamily: font.sans,
    fontSize: space[3],
    lineHeight: space[4],
    fontWeight: weight.semibold,
    textTransform: 'uppercase',
    letterSpacing: 'calc(var(--spacing) * 0.18)',
    color: color.fgMuted,
  },
  link: {
    paddingInline: 'calc(var(--spacing) * 2.5)',
    paddingBlock: space[2],
    borderRadius: 'calc(var(--spacing) * 1.5)',
    backgroundColor: { default: color.transparent, ':active': color.hover },
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    color: color.fg,
  },
});
