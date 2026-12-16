import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const iconStack = stylex.create({
  root: {
    position: 'relative',
    width: 'calc(var(--spacing) * 18)',
    height: 'calc(var(--spacing) * 20)',
    color: color.fg,
    flexShrink: 0,
  },
  svg: { display: 'block', width: '100%', height: '100%', overflow: 'visible' },
  shadow: { filter: 'blur(calc(var(--spacing) * 0.5))' },
  content: {
    position: 'absolute',
    top: '58%',
    left: '71%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: color.fgMuted,
    pointerEvents: 'none',
    transform: 'translate(-50%, -50%) skewY(-26deg) scaleX(.9)',
  },
});

/** @public */
export const iconStackNative = {
  svg: { display: null },
  shadow: { filter: null },
  content: { pointerEvents: null, transform: null },
} as const;
