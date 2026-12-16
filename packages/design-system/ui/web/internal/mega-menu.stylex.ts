import { color, font, leading, shadow, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/*
 * Web only: the mega menu as the source draws it. Its motion (springs and a
 * tween) is driven by `mega-menu-motion.ts`, which writes opacity and
 * transform; the native menu has none and reads `styles/mega-menu-sheet.ts`.
 */
const half = 'calc(var(--spacing) * 0.5)';
const one = 'calc(var(--spacing) * 1.5)';
const two = 'calc(var(--spacing) * 2.5)';
const small = 'calc(var(--spacing) * 3.5)';

export const megaMenuStyle = stylex.create({
  frame: { display: 'flex', justifyContent: 'center', alignItems: 'flex-start', width: '100%' },
  root: { position: 'relative', width: '100%', paddingBottom: space[2] },
  bar: {
    position: 'relative',
    display: 'flex',
    gap: half,
    padding: one,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: space[3],
    backgroundColor: color.bg,
  },
  /** The pill under the active trigger: `mega-menu-motion.ts` sizes it and slides it. */
  indicator: {
    position: 'absolute',
    top: space[2],
    bottom: space[2],
    left: 0,
    borderRadius: space[2],
    backgroundColor: color.surface,
    pointerEvents: 'none',
    willChange: 'transform',
  },
  trigger: {
    position: 'relative',
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: '0%',
    paddingBlock: two,
    paddingInline: space[4],
    borderWidth: 0,
    backgroundColor: color.transparent,
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: small,
    lineHeight: leading.body,
    fontWeight: weight.medium,
    cursor: 'pointer',
    transitionProperty: 'color',
    transitionDuration: 'var(--speed-regular)',
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineColor: color.focus,
    outlineWidth: half,
  },
  active: { color: color.fg },
  label: { position: 'relative', zIndex: 1, display: 'inline-flex', alignItems: 'center' },
  chevron: { display: 'inline-flex', marginLeft: one },
  panel: {
    position: 'absolute',
    zIndex: 50,
    top: '100%',
    left: 0,
    right: 0,
    overflow: 'hidden',
    padding: space[6],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: space[3],
    backgroundColor: color.surface,
    color: color.fg,
    boxShadow: shadow.raised,
    transformOrigin: 'top center',
    willChange: 'transform, opacity',
  },
  layer: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: space[5],
    willChange: 'transform, opacity',
  },
  /** A layer on its way out is taken out of the flow, at the place it had in the panel. */
  layerOut: {
    position: 'absolute',
    top: space[6],
    left: space[6],
    right: space[6],
    pointerEvents: 'none',
  },
  column: {},
  title: {
    paddingBlock: 0,
    paddingInline: two,
    paddingBottom: space[3],
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: space[3],
    lineHeight: leading.body,
    fontWeight: weight.semibold,
    letterSpacing: 'calc(var(--spacing) * 0.18)',
    textTransform: 'uppercase',
  },
  link: {
    display: 'block',
    boxSizing: 'border-box',
    width: '100%',
    paddingBlock: space[2],
    paddingInline: two,
    borderWidth: 0,
    borderRadius: one,
    backgroundColor: {
      default: color.transparent,
      ':hover': { default: null, '@media (hover: hover)': color.surface },
    },
    color: color.fg,
    fontFamily: font.sans,
    fontSize: small,
    lineHeight: leading.body,
    textAlign: 'start',
    cursor: 'pointer',
    transitionProperty: 'background-color',
    transitionDuration: 'var(--speed-fade-out)',
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineColor: color.focus,
    outlineWidth: half,
  },
});
