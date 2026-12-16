import { color, radius, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const codeBlock = stylex.create({
  root: {
    position: 'relative',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.surface,
    backgroundColor: color.surface,
  },
  header: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: space[3],
    borderBottomWidth: 1,
    borderColor: color.line,
  },
  pre: {
    margin: 0,
    padding: space[4],
    overflow: 'scroll',
    color: color.fg,
    fontFamily: 'monospace',
    fontSize: space[3],
  },
  line: { display: 'flex', flexDirection: 'row' },
  number: { width: space[8], marginRight: space[3], color: color.fgMuted, textAlign: 'right' },
});
