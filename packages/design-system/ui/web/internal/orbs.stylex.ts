import * as stylex from '@stylexjs/stylex';

const reduce = '@media (prefers-reduced-motion: reduce)';

const orbWave = stylex.keyframes({
  '0%': { opacity: 0.14, transform: 'scale(1)' },
  '28%': { opacity: 1, transform: 'scale(1.18)' },
  '56%': { opacity: 0.14, transform: 'scale(1)' },
  '100%': { opacity: 0.14, transform: 'scale(1)' },
});

const orbComet = stylex.keyframes({
  '0%': { opacity: 1, transform: 'scale(1.2)' },
  '45%': { opacity: 0.14, transform: 'scale(1)' },
  '100%': { opacity: 0.14, transform: 'scale(1)' },
});

const orbFocus = stylex.keyframes({
  '0%, 100%': {
    opacity: 0.08,
    filter: 'blur(2px)',
    transform: 'translate(var(--orb-ox, 0px), var(--orb-oy, 0px)) scale(1.12)',
  },
  '14%, 24%': {
    opacity: 1,
    filter: 'blur(0px)',
    transform: 'translate(var(--orb-ox, 0px), var(--orb-oy, 0px)) scale(1)',
  },
  '40%': {
    opacity: 0.3,
    filter: 'blur(1.2px)',
    transform: 'translate(var(--orb-ox, 0px), var(--orb-oy, 0px)) scale(1.06)',
  },
});

const orbRevolve = stylex.keyframes({
  '0%': { opacity: 1, filter: 'blur(0px)', transform: 'rotate(0deg) translateY(6.5px) scale(1)' },
  '25%': {
    opacity: 0.55,
    filter: 'blur(1.3px)',
    transform: 'rotate(90deg) translateY(6.5px) scale(0.82)',
  },
  '50%': {
    opacity: 0.28,
    filter: 'blur(2.2px)',
    transform: 'rotate(180deg) translateY(6.5px) scale(0.66)',
  },
  '75%': {
    opacity: 0.55,
    filter: 'blur(1.3px)',
    transform: 'rotate(270deg) translateY(6.5px) scale(0.82)',
  },
  '100%': {
    opacity: 1,
    filter: 'blur(0px)',
    transform: 'rotate(360deg) translateY(6.5px) scale(1)',
  },
});

const orbBloom = stylex.keyframes({
  '0%': { opacity: 0, filter: 'blur(0px)', transform: 'scale(0.35)' },
  '12%, 24%': { opacity: 1, filter: 'blur(0px)', transform: 'scale(0.72)' },
  '45%': { opacity: 0.12, filter: 'blur(1.8px)', transform: 'scale(1.5)' },
  '65%, 100%': { opacity: 0, filter: 'blur(2.6px)', transform: 'scale(2.3)' },
});

const orbConverge = stylex.keyframes({
  '0%, 10%': { transform: 'translate(0px, -5px) scale(1)', filter: 'blur(0px)' },
  '22%': { transform: 'translate(2.15px, -1.25px) scale(0.72)', filter: 'blur(0.8px)' },
  '33%, 43%': { transform: 'translate(4.3px, 2.5px) scale(1)', filter: 'blur(0px)' },
  '55%': { transform: 'translate(0px, 2.5px) scale(0.72)', filter: 'blur(0.8px)' },
  '66%, 77%': { transform: 'translate(-4.3px, 2.5px) scale(1)', filter: 'blur(0px)' },
  '88%': { transform: 'translate(-2.15px, -1.25px) scale(0.72)', filter: 'blur(0.8px)' },
  '100%': { transform: 'translate(0px, -5px) scale(1)', filter: 'blur(0px)' },
});

const orbHandoff = stylex.keyframes({
  '0%': { opacity: 0, filter: 'blur(2.2px)', transform: 'translateX(-11px) scale(0.55)' },
  '24%, 52%': { opacity: 1, filter: 'blur(0px)', transform: 'translateX(0px) scale(1)' },
  '72%, 100%': { opacity: 0, filter: 'blur(2.2px)', transform: 'translateX(11px) scale(0.55)' },
});

const orbBreathe = stylex.keyframes({
  '0%, 100%': { opacity: 0.16, filter: 'blur(2px)', transform: 'scale(1.2)' },
  '50%': { opacity: 0.34, filter: 'blur(1.4px)', transform: 'scale(0.98)' },
});

const orbRingChase = stylex.keyframes({
  '0%, 12%': { opacity: 1 },
  '15%, 100%': { opacity: 0.22 },
});

const orbRingPulse = stylex.keyframes({
  '0%, 100%': { opacity: 0.18, transform: 'translate(var(--orb-rx), var(--orb-ry)) scale(0.7)' },
  '50%': { opacity: 1, transform: 'translate(var(--orb-rx), var(--orb-ry)) scale(1.15)' },
});

const orbRingComet = stylex.keyframes({
  '0%, 100%': { opacity: 0.08 },
  '14%': { opacity: 1 },
  '40%': { opacity: 0.45 },
  '65%': { opacity: 0.12 },
});

const orbRingStagger = stylex.keyframes({
  '0%, 100%': { opacity: 1 },
  '50%': { opacity: 0.15 },
});

const orbGlobeSpin = stylex.keyframes({
  '0%, 100%': { transform: 'translate(var(--g0x), var(--g0y))', opacity: 'var(--g0o)' },
  '12.5%': { transform: 'translate(var(--g1x), var(--g1y))', opacity: 'var(--g1o)' },
  '25%': { transform: 'translate(var(--g2x), var(--g2y))', opacity: 'var(--g2o)' },
  '37.5%': { transform: 'translate(var(--g3x), var(--g3y))', opacity: 'var(--g3o)' },
  '50%': { transform: 'translate(var(--g4x), var(--g4y))', opacity: 'var(--g4o)' },
  '62.5%': { transform: 'translate(var(--g5x), var(--g5y))', opacity: 'var(--g5o)' },
  '75%': { transform: 'translate(var(--g6x), var(--g6y))', opacity: 'var(--g6o)' },
  '87.5%': { transform: 'translate(var(--g7x), var(--g7y))', opacity: 'var(--g7o)' },
});

const orbMorph = stylex.keyframes({
  '0%, 5%': { transform: 'translate(var(--m-1))' },
  '25%, 30%': { transform: 'translate(var(--m-2))' },
  '50%, 55%': { transform: 'translate(var(--m-3))' },
  '75%, 80%': { transform: 'translate(var(--m-4))' },
  '100%': { transform: 'translate(var(--m-1))' },
});

const orbMorphScatter = stylex.keyframes({
  '0%, 12%': { transform: 'translate(var(--m-1))', opacity: 1 },
  '38%, 62%': { transform: 'translate(var(--m-2))', opacity: 0.55 },
  '88%, 100%': { transform: 'translate(var(--m-1))', opacity: 1 },
});

const orbMorphTwist = stylex.keyframes({
  from: { transform: 'scale(var(--orb-k, 1)) rotate(0deg)' },
  to: { transform: 'scale(var(--orb-k, 1)) rotate(360deg)' },
});

export const orbsWeb = stylex.create({
  inline: { display: 'inline-flex', verticalAlign: 'middle' },
  pillLabel: { whiteSpace: 'nowrap' },
  glyph: { display: 'block', contain: 'strict' },
  stage: {
    position: 'absolute',
    inset: 0,
    width: '28px',
    height: '28px',
    transformOrigin: '0 0',
    transform: 'scale(var(--orb-k, 1))',
  },
  latticeStage: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: '28px',
    height: '28px',
    transformOrigin: '0 0',
    transform: 'scale(var(--orb-k, 1)) translate(6.5px, 6.5px)',
  },
  cell: {
    position: 'absolute',
    width: '3px',
    height: '3px',
    borderRadius: '50%',
    backgroundColor: 'currentColor',
    opacity: 0.14,
  },
  cellMidReduced: { [reduce]: { opacity: 1 } },
  cellStill: { opacity: 0.07, animationName: 'none' },
  cellWave: {
    animationName: { default: orbWave, [reduce]: 'none' },
    animationDuration: '1.7s',
    animationTimingFunction: 'cubic-bezier(0.66, 0, 0.34, 1)',
    animationIterationCount: 'infinite',
    animationFillMode: 'both',
  },
  cellComet: {
    animationName: { default: orbComet, [reduce]: 'none' },
    animationDuration: '1.7s',
    animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
    animationIterationCount: 'infinite',
    animationFillMode: 'both',
  },
  shape: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: '7px',
    height: '7px',
    marginTop: '-3.5px',
    marginLeft: '-3.5px',
    borderRadius: '50%',
    backgroundColor: 'currentColor',
  },
  shapeSmall: { width: '6px', height: '6px', marginTop: '-3px', marginLeft: '-3px' },
  lensFocus: {
    animationName: { default: orbFocus, [reduce]: 'none' },
    animationDuration: '4s',
    animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
    animationIterationCount: 'infinite',
    animationFillMode: 'both',
  },
  lensRevolve: {
    animationName: { default: orbRevolve, [reduce]: 'none' },
    animationDuration: '3.3s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
    animationFillMode: 'both',
  },
  lensBloom: {
    animationName: { default: orbBloom, [reduce]: 'none' },
    animationDuration: '4.2s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
    animationFillMode: 'both',
  },
  lensConverge: {
    animationName: { default: orbConverge, [reduce]: 'none' },
    animationDuration: '3.6s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
    animationFillMode: 'both',
  },
  lensHandoff: {
    animationName: { default: orbHandoff, [reduce]: 'none' },
    animationDuration: '2.8s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
    animationFillMode: 'both',
  },
  lensBreathe: {
    animationName: { default: orbBreathe, [reduce]: 'none' },
    animationDuration: '3.6s',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
    animationFillMode: 'both',
  },
  ringDot: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: '3px',
    height: '3px',
    marginTop: '-1.5px',
    marginLeft: '-1.5px',
    borderRadius: '50%',
    backgroundColor: 'currentColor',
    transform: 'translate(var(--orb-rx), var(--orb-ry))',
  },
  ringChase: {
    opacity: 0.22,
    animationName: { default: orbRingChase, [reduce]: 'none' },
    animationDuration: '1.6s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
    animationFillMode: 'both',
  },
  ringPulse: {
    animationName: { default: orbRingPulse, [reduce]: 'none' },
    animationDuration: '2s',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
    animationFillMode: 'both',
  },
  ringComet: {
    animationName: { default: orbRingComet, [reduce]: 'none' },
    animationDuration: '1.8s',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
    animationFillMode: 'both',
  },
  ringStagger: {
    animationName: { default: orbRingStagger, [reduce]: 'none' },
    animationDuration: '1.6s',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
    animationFillMode: 'both',
  },
  helixDot: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: '2px',
    height: '2px',
    marginTop: '-1px',
    marginLeft: '-1px',
    borderRadius: '50%',
    backgroundColor: 'currentColor',
    transform: 'translate(var(--g0x), var(--g0y))',
    opacity: 'var(--g0o)',
    animationName: { default: orbGlobeSpin, [reduce]: 'none' },
    animationDuration: '4s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
    animationFillMode: 'both',
  },
  morphDot: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: '3px',
    height: '3px',
    marginTop: '-1.5px',
    marginLeft: '-1.5px',
    borderRadius: '50%',
    backgroundColor: 'currentColor',
    transform: 'translate(var(--m-1))',
    animationName: { default: orbMorph, [reduce]: 'none' },
    animationDuration: '4.8s',
    animationTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
    animationIterationCount: 'infinite',
    animationFillMode: 'both',
  },
  morphScatter: {
    animationName: { default: orbMorphScatter, [reduce]: 'none' },
    animationDuration: '2.8s',
  },
  morphTwist: {
    transformOrigin: '14px 14px',
    animationName: { default: orbMorphTwist, [reduce]: 'none' },
    animationDuration: '9.6s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
});
