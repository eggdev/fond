export type FileDiffRow = {
  readonly old: number | null;
  readonly cur: number | null;
  readonly type: 'ctx' | 'del' | 'add';
  readonly text: string;
};

export type FileDiffMode = 'unified' | 'split';

/** The view's generic words, in English by default. `{number}` is filled in. */
export type FileDiffLabels = {
  readonly unified: string;
  readonly split: string;
  readonly before: string;
  readonly after: string;
  /** The line list's accessible name, in each view. */
  readonly lines: string;
  readonly linesSplit: string;
  /** The accessible name of a blank line. */
  readonly line: string;
};

export const fileDiffLabels: FileDiffLabels = {
  unified: 'Unified',
  split: 'Split',
  before: 'Before',
  after: 'After',
  lines: 'Diff lines',
  linesSplit: 'Diff lines, before and after',
  line: 'Line {number}',
};

/** One file's changes, in a unified or a side-by-side view. */
export type FileDiffOptions<M = never> = {
  readonly key?: string | undefined;
  /** The file's path, such as `src/auth.ts`. */
  readonly file: string;
  readonly rows: ReadonlyArray<FileDiffRow>;
  readonly defaultMode?: FileDiffMode | undefined;
  /** A line was selected (its index in the view), or `undefined` when cleared. */
  readonly onLineSelect?: ((index: number | undefined) => M | undefined) | undefined;
  readonly labels?: Partial<FileDiffLabels> | undefined;
  readonly className?: string | undefined;
};

export const diffStats = (rows: ReadonlyArray<FileDiffRow>) => ({
  added: rows.filter((row) => row.type === 'add').length,
  removed: rows.filter((row) => row.type === 'del').length,
});
export const diffSign = (type: FileDiffRow['type']) => ({ add: '+', del: '-', ctx: '' })[type];
