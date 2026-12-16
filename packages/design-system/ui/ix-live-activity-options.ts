export type IxActivityPhase = 'running' | 'success' | 'error';

export type IxActivityAction = {
  readonly label: string;
};

export type IxActivity = {
  readonly id: string;
  readonly title: string;
  readonly detail?: string | undefined;
  readonly progress?: number | null | undefined;
  readonly phase: IxActivityPhase;
  readonly action?: IxActivityAction | undefined;
};

export type IxActivityInput = {
  readonly title: string;
  readonly detail?: string | undefined;
  readonly progress?: number | null | undefined;
};

export type IxActivityHook = {
  readonly activity: IxActivity | null;
  readonly seq: number;
  readonly timer: number;
};

export type IxActivityLinger = {
  readonly ms: number;
  readonly timer: number;
};

export type IxLiveActivityOptions<M> = {
  readonly key?: string | undefined;
  readonly activity: IxActivity | null;
  readonly expanded?: boolean | undefined;
  readonly defaultExpanded?: boolean | undefined;
  readonly onExpandedChange?: ((expanded: boolean) => M | undefined) | undefined;
  readonly onDismiss?: (() => M | undefined) | undefined;
  readonly onAction?: (() => M | undefined) | undefined;
  readonly width?: number | undefined;
  readonly dismissLabel?: string | undefined;
  readonly label?: string | undefined;
  readonly className?: string | undefined;
};
