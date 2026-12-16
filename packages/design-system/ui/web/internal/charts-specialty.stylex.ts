import * as stylex from '@stylexjs/stylex';

/*
 * Web only: the SVG surface, the pointer and focus affordances, and the fades of the specialty
 * charts. Native draws the same scenes with Fabric views, so none of this reaches `styles/`.
 * Every duration scales a speed token, so each one is zero under reduced motion.
 */
export const specialtyWeb = stylex.create({
  root: { maxWidth: '100%', touchAction: 'pan-y' },
  svg: { display: 'block', width: '100%', height: '100%', overflow: 'visible' },
  hit: {
    cursor: 'pointer',
    outlineStyle: 'none',
    ':focus-visible': {
      outlineWidth: 2,
      outlineStyle: 'solid',
      outlineColor: 'var(--focus)',
      outlineOffset: 2,
    },
  },
  fade: {
    transitionProperty: 'opacity, fill-opacity, stroke-width',
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'ease-out',
  },
  glow: { filter: 'drop-shadow(0 0 6px var(--accent))' },
  inert: { pointerEvents: 'none' },
  text: {
    fill: 'var(--fg-muted)',
    fontFamily: 'var(--font-sans)',
    fontSize: 12,
    userSelect: 'none',
  },
  strong: { fill: 'var(--fg)' },
  tip: { zIndex: 2, pointerEvents: 'none', whiteSpace: 'nowrap' },
  center: { pointerEvents: 'none' },
  hint: { marginTop: 8 },
});
