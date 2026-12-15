import { color, font, radius, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** Web only: the container the grid answers to, the quantity field's focus ring, the drawer panel and the fill's transition. */
export const blockCartDrawerWeb = stylex.create({
  root: { containerType: 'inline-size' },
  inner: { minHeight: 'calc(var(--spacing) * 136)' },
  productsGrid: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(1, minmax(0, 1fr))',
      '@container (min-width: 28rem)': 'repeat(2, minmax(0, 1fr))',
      '@container (min-width: 48rem)': 'repeat(4, minmax(0, 1fr))',
    },
  },
  productCard: { minWidth: 0 },
  artSvg: { display: 'block', height: 'calc(var(--spacing) * 24)', width: '100%' },
  artThumbSvg: {
    display: 'block',
    height: 'calc(var(--spacing) * 10)',
    width: 'calc(var(--spacing) * 12)',
  },
  productNote: { textWrap: 'balance' },
  tabular: { fontVariantNumeric: 'tabular-nums' },
  qtyVal: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 'calc(var(--spacing) * 1.6)',
    outlineStyle: 'none',
    cursor: 'default',
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
  },
  promoInput: { flexGrow: 1, flexShrink: 1, minWidth: 0, backgroundColor: color.bg },
  promoChipRemove: {
    display: 'grid',
    placeItems: 'center',
    width: space[5],
    height: space[5],
    borderRadius: radius.pill,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    cursor: 'pointer',
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
  },
  checkoutDisabled: { opacity: 0.5 },
  cartScroll: { overflowY: 'auto', overscrollBehavior: 'contain' },
  linesList: { listStyleType: 'none' },
  progressFill: {
    display: 'block',
    transformOrigin: 'left',
    transitionProperty: {
      default: 'transform',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-slow)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  totalsList: { fontFamily: font.sans },
});
