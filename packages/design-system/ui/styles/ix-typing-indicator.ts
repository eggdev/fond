import { color, font, radius, space, text } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixTypingIndicator = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    minHeight: space[9],
  },
  bubble: {
    display: 'flex',
    flexDirection: 'row',
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
  },
  bubbleIdle: {
    opacity: 0,
  },
  bubbleSending: {
    opacity: 0.35,
  },
  dot: {
    borderRadius: radius.pill,
    backgroundColor: color.fgMuted,
  },
  dotDim: {
    opacity: 0.35,
  },
  dotPeak: {
    opacity: 1,
  },
  label: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: space[5],
  },
});
