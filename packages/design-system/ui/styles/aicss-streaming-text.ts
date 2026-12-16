import { color, font, leading, space, text } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const aicssStreamingText = stylex.create({
  prose: {
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.body,
    lineHeight: leading.body,
  },
  caret: { width: space[2], height: space[4], backgroundColor: color.fg },
});
