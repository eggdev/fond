import { color, size } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const separator = stylex.create({
  base: { flexShrink: 0, backgroundColor: color.line },
  horizontal: { height: size.hairline, width: '100%' },
  vertical: { height: '100%', width: size.hairline },
});
