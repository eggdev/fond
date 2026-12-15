import * as stylex from '@stylexjs/stylex';

/** Web only: the code keeps its spaces and scrolls sideways, and the line numbers stay out of a selection. */
export const aicssCodeBlockWeb = stylex.create({
  number: { userSelect: 'none' },
  code: { whiteSpace: 'pre', overflowX: 'auto' },
});
