import * as stylex from '@stylexjs/stylex';

// Web only: a revealed line or word fades up, and the cursor blinks. Both stop when the
// system asks for reduced motion. Native reveals without motion.
const fadeUp = stylex.keyframes({
  from: { opacity: 0, transform: 'translateY(0.25rem)' },
  to: { opacity: 1, transform: 'translateY(0)' },
});
const blink = stylex.keyframes({ '0%, 49%': { opacity: 1 }, '50%, 100%': { opacity: 0 } });
const reduce = '@media (prefers-reduced-motion: reduce)';

export const streamingMotion = stylex.create({
  reveal: {
    animationName: { default: fadeUp, [reduce]: 'none' },
    animationDuration: 'var(--speed-quick)',
    animationTimingFunction: 'ease-out',
    animationFillMode: 'both',
  },
  cursor: {
    animationName: { default: blink, [reduce]: 'none' },
    animationDuration: '1s',
    animationTimingFunction: 'steps(1)',
    animationIterationCount: 'infinite',
  },
  prose: { display: 'block' },
  inline: { display: 'inline-block' },
  link: { textDecorationLine: 'none' },
});
