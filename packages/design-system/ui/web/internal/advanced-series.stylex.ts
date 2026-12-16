import * as stylex from '@stylexjs/stylex';

/*
 * Web only: the SVG plot's layout and the motion that stands in for the
 * source's springs. Native draws the plot with Fabric views and its own
 * animations, so none of this reaches `styles/`, whose generator runs every
 * file there for native. Every duration scales a speed token, so each one is
 * zero under reduced motion.
 */
const slow = 'var(--speed-slow)';
/** The source's 0.4 s ease-in-out fades. */
const fade = `calc(${slow} * 4 / 3)`;
const settle = 'cubic-bezier(0.22, 1, 0.36, 1)';
const reduced = '@media (prefers-reduced-motion: reduce)';

/** The series sweep in from the left over 1.1 s, as the source's reveal clip. */
const reveal = stylex.keyframes({
  from: { clipPath: 'inset(0 100% 0 0)' },
  to: { clipPath: 'inset(0 0 0 0)' },
});
const appear = stylex.keyframes({ from: { opacity: 0 } });
/** The tooltip panel grows from 85% beside the crosshair. */
const enterRight = stylex.keyframes({
  from: { opacity: 0, transform: 'translateX(calc(var(--spacing) * -5)) scale(0.85)' },
});
const enterLeft = stylex.keyframes({
  from: { opacity: 0, transform: 'translateX(calc(var(--spacing) * 5)) scale(0.85)' },
});
/** A dot's core grows from half its radius and its halo from the core's radius. */
const growCore = stylex.keyframes({ from: { transform: 'scale(0.5)' } });
const growHalo = stylex.keyframes({ from: { transform: 'scale(0.385)' } });

export const seriesMotion = stylex.create({
  plot: { aspectRatio: '2 / 1', touchAction: 'pan-y' },
  svg: { position: 'absolute', top: 0, left: 0, display: 'block', overflow: 'visible' },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    overflow: 'visible',
    pointerEvents: 'none',
  },
  hit: { cursor: 'crosshair' },
  reveal: {
    animationName: { default: reveal, [reduced]: 'none' },
    animationDuration: `calc(${slow} * 11 / 3)`,
    animationTimingFunction: 'cubic-bezier(0.85, 0, 0.15, 1)',
    animationFillMode: 'backwards',
  },
  dim: {
    transitionProperty: 'opacity',
    transitionDuration: fade,
    transitionTimingFunction: 'ease-in-out',
  },
  appear: {
    animationName: { default: appear, [reduced]: 'none' },
    animationDuration: fade,
    animationTimingFunction: 'ease-in-out',
  },
  follow: {
    transitionProperty: 'transform',
    transitionDuration: slow,
    transitionTimingFunction: settle,
  },
  tickText: {
    transitionProperty: 'opacity',
    transitionDuration: fade,
    transitionTimingFunction: 'ease-in-out',
  },
  boxFollow: {
    transitionProperty: 'left, right',
    transitionDuration: `calc(${slow} * 2)`,
    transitionTimingFunction: settle,
  },
  /** The source panel's `backdrop-blur-md`, which also gives its text its own layer. */
  blur: { backdropFilter: 'blur(calc(var(--spacing) * 3))' },
  enterRight: {
    transformOrigin: 'left top',
    animationName: { default: enterRight, [reduced]: 'none' },
    animationDuration: slow,
    animationTimingFunction: settle,
  },
  enterLeft: {
    transformOrigin: 'right top',
    animationName: { default: enterLeft, [reduced]: 'none' },
    animationDuration: slow,
    animationTimingFunction: settle,
  },
  pill: {
    transform: 'translateX(-50%)',
    transitionProperty: 'left',
    transitionDuration: slow,
    transitionTimingFunction: settle,
  },
  pillSizer: { display: 'block', visibility: 'hidden' },
  pillStack: {
    position: 'absolute',
    top: 0,
    left: '50%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  band: { transformBox: 'fill-box', transformOrigin: '0 0' },
  growCore: {
    transformBox: 'fill-box',
    transformOrigin: 'center',
    animationName: { default: growCore, [reduced]: 'none' },
    animationDuration: slow,
    animationTimingFunction: settle,
  },
  growHalo: {
    transformBox: 'fill-box',
    transformOrigin: 'center',
    animationName: { default: growHalo, [reduced]: 'none' },
    animationDuration: slow,
    animationTimingFunction: settle,
  },
});
