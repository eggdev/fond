import { color, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** The layout the stroke-trace marks share on web and native. Their motion is web-only and lives in web/internal/svg-traces.stylex. */
export const svgTraces = stylex.create({
  signature: {
    width: '100%',
    color: color.fg,
  },
  hello: {
    width: '100%',
    height: space[14],
    color: color.fg,
  },
  loader: {
    alignItems: 'center',
    justifyContent: 'center',
    color: color.accentText,
  },
});
