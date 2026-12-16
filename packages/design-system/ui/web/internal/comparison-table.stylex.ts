import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** Web only: a wide grid scrolls sideways, and the table keeps its rounded border. */
export const comparisonTableWeb = stylex.create({
  scroll: { width: '100%', overflowX: 'auto' },
  table: { borderCollapse: 'separate', borderSpacing: 0 },
  /** A row's hairline: a `tr` border does not paint in a separate-border table, so its cells draw it. */
  divided: { borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: color.line },
});
