import { color, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const tick = 'calc(var(--spacing) * 0.375)';
const bar = 'calc(var(--spacing) * 0.75)';

/** Web only: the gutter divider, the left accent bars and the monospace code columns. */
export const fileDiffWeb = stylex.create({
  body: { position: 'relative' },
  gutter: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: space[16],
    width: 1,
    backgroundColor: color.line,
    zIndex: 1,
    pointerEvents: 'none',
  },
  row: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns:
      'calc(var(--spacing) * 8) calc(var(--spacing) * 8) calc(var(--spacing) * 4.5) 1fr',
    alignItems: 'stretch',
  },
  halfRow: { position: 'relative', display: 'flex', alignItems: 'center' },
  selectable: { cursor: 'pointer' },
  button: { borderWidth: 0, cursor: 'pointer' },
  code: { whiteSpace: 'pre' },
  plain: { userSelect: 'none' },
  addBar: {
    '::before': {
      content: '""',
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      width: bar,
      backgroundColor: color.successFg,
    },
  },
  delBar: {
    '::before': {
      content: '""',
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      width: bar,
      backgroundImage: `repeating-linear-gradient(45deg, var(--error-fg) 0, var(--error-fg) ${tick}, transparent ${tick}, transparent ${bar})`,
    },
  },
});
