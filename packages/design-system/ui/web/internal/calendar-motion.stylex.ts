import * as stylex from '@stylexjs/stylex';

// react-day-picker 9's month animation (its `style.css`): the weeks slide a
// full width and the caption fades, over the slow speed. Web only: native
// changes the month without motion.

const slideInLeft = stylex.keyframes({
  '0%': { transform: 'translateX(-100%)' },
  '100%': { transform: 'translateX(0)' },
});
const slideInRight = stylex.keyframes({
  '0%': { transform: 'translateX(100%)' },
  '100%': { transform: 'translateX(0)' },
});
const slideOutLeft = stylex.keyframes({
  '0%': { transform: 'translateX(0)' },
  '100%': { transform: 'translateX(-100%)' },
});
const slideOutRight = stylex.keyframes({
  '0%': { transform: 'translateX(0)' },
  '100%': { transform: 'translateX(100%)' },
});
const fadeIn = stylex.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });
const fadeOut = stylex.keyframes({ from: { opacity: 1 }, to: { opacity: 0 } });

const reduced = '@media (prefers-reduced-motion: reduce)';

const timing = {
  animationDuration: { default: 'var(--speed-slow)', [reduced]: '0s' },
  animationTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
  animationFillMode: 'forwards',
} as const;

export const calendarMotion = stylex.create({
  slideInLeft: { ...timing, animationName: { default: slideInLeft, [reduced]: 'none' } },
  slideInRight: { ...timing, animationName: { default: slideInRight, [reduced]: 'none' } },
  slideOutLeft: { ...timing, animationName: { default: slideOutLeft, [reduced]: 'none' } },
  slideOutRight: { ...timing, animationName: { default: slideOutRight, [reduced]: 'none' } },
  fadeIn: { ...timing, animationName: { default: fadeIn, [reduced]: 'none' } },
  fadeOut: { ...timing, animationName: { default: fadeOut, [reduced]: 'none' } },
});
