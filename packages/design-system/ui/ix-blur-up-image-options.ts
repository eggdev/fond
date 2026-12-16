export type IxBlurUpStatus = 'loading' | 'ready' | 'error';

export type IxBlurUpRadius = 5 | 6 | 9 | 11 | 14;

export type IxBlurUpImageOptions<M> = {
  readonly key?: string | undefined;
  readonly src?: string | undefined;
  readonly alt: string;
  readonly width: number;
  readonly height: number;
  readonly placeholder?: string | undefined;
  readonly color?: string | undefined;
  readonly blur?: number | undefined;
  readonly radius?: IxBlurUpRadius | undefined;
  readonly srcSet?: string | undefined;
  readonly sizes?: string | undefined;
  readonly loading?: 'lazy' | 'eager' | undefined;
  readonly fetchPriority?: 'high' | 'low' | 'auto' | undefined;
  readonly onReady?: (() => M | undefined) | undefined;
  readonly onError?: (() => M | undefined) | undefined;
  readonly className?: string | undefined;
};
