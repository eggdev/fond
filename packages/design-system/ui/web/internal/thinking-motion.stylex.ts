import * as stylex from '@stylexjs/stylex';

const reduced = '@media (prefers-reduced-motion: reduce)';

const shine = stylex.keyframes({
  '0%, 18%': { backgroundPosition: '100% 0' },
  '82%, 100%': { backgroundPosition: '0% 0' },
});

const pulse = stylex.keyframes({
  '0%, 100%': { opacity: 0.55, transform: 'scale(0.92)' },
  '50%': { opacity: 1, transform: 'scale(1.06)' },
});

const wordIn = stylex.keyframes({
  from: { opacity: 0, transform: 'translateY(80%)' },
  to: { opacity: 1, transform: 'translateY(0)' },
});

const fadeIn = stylex.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

export const motion = stylex.create({
  shimmer: {
    backgroundImage:
      'linear-gradient(90deg, var(--fg-muted) 0%, var(--fg-muted) 30%, color-mix(in oklch, var(--fg-muted) 45%, transparent) 45%, color-mix(in oklch, var(--fg-muted) 45%, transparent) 55%, var(--fg-muted) 70%, var(--fg-muted) 100%)',
    backgroundSize: '300% 100%',
    backgroundClip: 'text',
    color: 'transparent',
    animationName: { default: shine, [reduced]: 'none' },
    animationDuration: '2.25s',
    animationTimingFunction: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
    animationIterationCount: 'infinite',
  },
  pulse: {
    animationName: { default: pulse, [reduced]: 'none' },
    animationDuration: '1.8s',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
  },
  wordTrack: {
    display: 'inline-grid',
    overflow: 'hidden',
  },
  wordSpacer: {
    gridColumnStart: 1,
    gridRowStart: 1,
    visibility: 'hidden',
  },
  wordSlot: {
    gridColumnStart: 1,
    gridRowStart: 1,
  },
  wordEnter: {
    animationName: { default: wordIn, [reduced]: 'none' },
    animationDuration: '240ms',
    animationTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
    animationFillMode: 'both',
  },
  reasoningRoot: {
    animationName: { default: fadeIn, [reduced]: 'none' },
    animationDuration: '280ms',
    animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
    animationFillMode: 'both',
  },
  waiting: {
    cursor: 'default',
  },
  labelMuted: {
    color: 'color-mix(in oklch, var(--fg-muted) 85%, transparent)',
    letterSpacing: '-0.005em',
  },
  labelVerb: {
    color: 'var(--fg-muted)',
  },
  chevron: {
    color: 'var(--fg-muted)',
    flexShrink: 0,
    transitionProperty: 'transform',
    transitionDuration: { default: '280ms', [reduced]: '0.01ms' },
    transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
    transform: 'rotate(180deg)',
  },
  chevronExpanded: {
    transform: 'rotate(0deg)',
  },
  viewport: {
    transitionProperty: 'height',
    transitionDuration: { default: '280ms', [reduced]: '0.01ms' },
    transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
  },
  stream: {
    transitionProperty: 'transform',
    transitionDuration: { default: '280ms', [reduced]: '0.01ms' },
    transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
    willChange: 'transform',
  },
  sentence: {
    height: 40,
    lineHeight: '20px',
    overflow: 'hidden',
    animationName: { default: fadeIn, [reduced]: 'none' },
    animationDuration: '280ms',
    animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
    animationFillMode: 'both',
  },
});
