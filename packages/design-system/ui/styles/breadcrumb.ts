import { color, font, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const breadcrumb = stylex.create({
  list: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: {
      default: 'calc(var(--spacing) * 1.5)',
      '@media (min-width: 640px)': 'calc(var(--spacing) * 2.5)',
    },
    overflowWrap: 'break-word',
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    color: color.fgMuted,
    fontFamily: font.sans,
  },
  item: {
    display: 'inline-flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 'calc(var(--spacing) * 1.5)',
  },
  link: {
    // A 44px tall hit area that keeps the breadcrumb's own height.
    paddingBlock: space[3],
    marginBlock: 'calc(var(--spacing) * -3)',
    color: {
      default: color.fgMuted,
      ':hover': { default: null, '@media (hover: hover)': color.fg },
    },
    transitionProperty: 'color',
    transitionDuration: 'var(--speed-fade-out)',
  },
  page: { fontWeight: weight.medium, color: color.fg },
  ellipsis: {
    display: 'flex',
    width: space[9],
    height: space[9],
    alignItems: 'center',
    justifyContent: 'center',
  },
  separator: { display: 'flex', alignItems: 'center' },
});
/** @public */
export const breadcrumbNative = {
  list: { overflowWrap: null, gap: 'calc(var(--spacing) * 1.5)' },
  item: { display: 'flex' },
  link: { transitionProperty: null, transitionDuration: null },
} as const;
