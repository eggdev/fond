import { color, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const blink = stylex.keyframes({ '0%, 100%': { opacity: 1 }, '50%': { opacity: 0 } });

/** Web only: the caret is solid while text streams and blinks once the stream is done. */
export const aicssStreamingTextWeb = stylex.create({
  caret: {
    display: 'inline-block',
    width: space[2],
    height: '1.05em',
    marginInlineStart: space[1],
    verticalAlign: 'text-bottom',
    backgroundColor: color.fg,
    animationName: { default: blink, '@media (prefers-reduced-motion: reduce)': 'none' },
    animationDuration: '1s',
    animationTimingFunction: 'step-end',
    animationIterationCount: 'infinite',
  },
  steady: { animationName: 'none', opacity: 1 },
});
