export type IxLikeBurstCommit = (liked: boolean, signal: AbortSignal) => Promise<unknown>;

export type IxLikeBurstOptions<M> = {
  readonly key: string;
  readonly initialLiked?: boolean | undefined;
  readonly initialCount?: number | undefined;
  readonly onCommit?: IxLikeBurstCommit | undefined;
  readonly onError?: ((cause: unknown) => void) | undefined;
  readonly onToggle?: ((liked: boolean) => M | undefined) | undefined;
  readonly settle?: number | undefined;
  readonly label?: string | undefined;
  readonly activeLabel?: string | undefined;
  readonly format?: ((value: number) => string) | undefined;
  readonly disabled?: boolean | undefined;
  readonly className?: string | undefined;
};
