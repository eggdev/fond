export type IxLoadMoreStatus = 'idle' | 'loading' | 'error' | 'end';

export type IxLoadMoreLabels = Partial<globalThis.Record<IxLoadMoreStatus, string>>;

export type IxLoadMoreOptions<M> = {
  readonly key: string;
  readonly status: IxLoadMoreStatus;
  readonly onLoad: (manual: boolean) => M | undefined;
  readonly onSentinelLeave?: (() => M | undefined) | undefined;
  readonly auto?: boolean | undefined;
  readonly rootId?: string | undefined;
  readonly rootMargin?: string | undefined;
  readonly labels?: IxLoadMoreLabels | undefined;
  readonly className?: string | undefined;
};
