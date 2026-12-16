import * as stylex from '@stylexjs/stylex';

const reduce = '@media (prefers-reduced-motion: reduce)';

const blink = stylex.keyframes({
  '0%, 49%': { opacity: 1 },
  '50%, 100%': { opacity: 0 },
});

const enter = stylex.keyframes({
  from: { opacity: 0, transform: 'scale(0.96)' },
  to: { opacity: 1, transform: 'scale(1)' },
});

export const cursorWeb = stylex.create({
  inline: { display: 'inline-flex' },
  card: {
    boxShadow: 'var(--elevation-card)',
    animationName: { default: enter, [reduce]: 'none' },
    animationDuration: 'var(--speed-quick)',
    animationTimingFunction: 'var(--ease-out)',
    animationFillMode: 'both',
  },
  caretBlink: {
    display: 'inline-block',
    verticalAlign: 'middle',
    animationName: { default: blink, [reduce]: 'none' },
    animationDuration: '1.2s',
    animationTimingFunction: 'steps(1)',
    animationIterationCount: 'infinite',
  },
  caretStatic: {
    display: 'inline-block',
    verticalAlign: 'middle',
  },
});
