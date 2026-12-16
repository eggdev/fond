export type IxBannerState = 'open' | 'folded' | 'dismissed';

export type IxCollapsibleBannerOptions<M, Content = unknown> = {
  readonly key?: string | undefined;
  readonly title: Content;
  readonly description?: Content | undefined;
  readonly children?: Content | undefined;
  readonly action?: Content | undefined;
  readonly icon?: Content | undefined;
  readonly dismissible?: boolean | undefined;
  readonly state?: IxBannerState | undefined;
  readonly defaultState?: IxBannerState | undefined;
  readonly onStateChange?: ((state: IxBannerState) => M | undefined) | undefined;
  readonly onDismiss?: (() => M | undefined) | undefined;
  readonly dismissLabel?: string | undefined;
  readonly dismissedMessage?: string | undefined;
  readonly className?: string | undefined;
};
