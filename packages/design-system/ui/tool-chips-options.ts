export type ToolIcon = 'think' | 'write' | 'run' | 'read';
export type ToolChipKind = 'call' | 'edit' | 'read';
export type ToolChipStatus = 'running' | 'done' | 'failed';

export type ToolDetailLine = {
  readonly text: string;
  readonly tone?: 'add' | undefined;
};

export type ToolRow = {
  readonly icon: ToolIcon;
  readonly label: string;
  readonly chip: string;
  readonly mono?: boolean | undefined;
  readonly detailMono?: boolean | undefined;
  readonly detail: ReadonlyArray<ToolDetailLine>;
};

export type ToolDiff = {
  readonly file: string;
  readonly add: number;
  readonly del: number;
};

export type ToolChipsOptions = {
  /** Tells two in one view apart. */
  readonly key?: string | undefined;
  readonly summary?: string | undefined;
  readonly rows?: ReadonlyArray<ToolRow> | undefined;
  readonly diffs?: ReadonlyArray<ToolDiff> | undefined;
  /** Left out, the rows arrive one by one. `false` shows every step at once. */
  readonly autoplay?: boolean | undefined;
  readonly className?: string | undefined;
};

export type ToolChipOptions = {
  readonly label: string;
  readonly kind?: ToolChipKind | undefined;
  readonly meta?: string | undefined;
  readonly status?: ToolChipStatus | undefined;
  readonly className?: string | undefined;
};
