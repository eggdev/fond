import * as stylex from '@stylexjs/stylex';

const slow = 'var(--speed-slow)';
const reduced = '@media (prefers-reduced-motion: reduce)';

const pulse = stylex.keyframes({
  '0%': { opacity: 0.45 },
  '50%': { opacity: 0.9 },
  '100%': { opacity: 0.45 },
});

const sweep = stylex.keyframes({
  '0%': { transform: 'translateX(-100%)' },
  '100%': { transform: 'translateX(200%)' },
});

/** Web-only layout, focus outline, and reduced-motion-safe animations for overlay charts. */
export const overlayMotion = stylex.create({
  aspect2: { aspectRatio: '2 / 1', touchAction: 'pan-y' },
  aspect3: { aspectRatio: '3 / 1', touchAction: 'pan-y' },
  aspect5: { aspectRatio: '5 / 1', touchAction: 'pan-y' },
  svg: {
    display: 'block',
    width: '100%',
    height: '100%',
    overflow: 'visible',
  },
  focusable: {
    outline: 'none',
    ':focus-visible': {
      boxShadow: '0 0 0 2px var(--focus)',
    },
  },
  hit: { cursor: 'crosshair' },
  brushHit: { cursor: 'ew-resize' },
  valueCenter: { transform: 'translateX(-50%)' },
  yCenter: { transform: 'translateY(-50%)' },
  pulse: {
    animationName: { default: pulse, [reduced]: 'none' },
    animationDuration: { default: `calc(${slow} * 5)`, [reduced]: '0s' },
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
  },
  sweepTrack: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    pointerEvents: 'none',
  },
  sweepBeam: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: '45%',
    backgroundImage:
      'linear-gradient(90deg, transparent 0%, color-mix(in oklch, var(--fg) 14%, transparent) 50%, transparent 100%)',
    animationName: { default: sweep, [reduced]: 'none' },
    animationDuration: { default: `calc(${slow} * 5)`, [reduced]: '0s' },
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
  },
  fadeOpacity: {
    transitionProperty: 'opacity',
    transitionDuration: slow,
    transitionTimingFunction: 'ease-out',
  },
});
