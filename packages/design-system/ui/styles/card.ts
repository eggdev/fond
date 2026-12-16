import { color, font, radius, shadow, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const card = stylex.create({
  root: {
    backgroundColor: color.surface,
    color: color.cardFg,
    borderColor: color.line,
    borderWidth: 1,
    borderStyle: 'solid',
    borderRadius: radius.control,
    boxShadow: shadow.card,
  },
  header: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'calc(var(--spacing) * 1.5)',
    padding: space[6],
  },
  title: {
    color: color.cardFg,
    fontFamily: font.sans,
    fontSize: space[6],
    fontWeight: weight.semibold,
    lineHeight: space[6],
    letterSpacing: 'var(--tracking-card-title)',
  },
  description: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
  },
  content: { paddingInline: space[6], paddingBottom: space[6] },
  footer: {
    display: 'flex',
    alignItems: 'center',
    paddingInline: space[6],
    paddingBottom: space[6],
  },
  row: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingInline: space[3],
    paddingBlock: 'calc(var(--spacing) * 2.5)',
  },
  flat: { boxShadow: 'none' },
  compact: { padding: space[3] },
  contentCompact: {
    paddingInline: 'calc(var(--spacing) * 2.5)',
    paddingBottom: 'calc(var(--spacing) * 2.5)',
    paddingTop: space[2],
  },
});
