export type IxLightboxItem = {
  readonly src: string;
  readonly alt: string;
  readonly caption?: string | undefined;
  readonly width?: number | undefined;
  readonly height?: number | undefined;
};

export type IxLightboxOptions<Message> = {
  readonly key?: string | undefined;
  readonly open: boolean;
  readonly onClose: () => Message | undefined;
  readonly src?: string | undefined;
  readonly alt?: string | undefined;
  readonly caption?: string | undefined;
  readonly width?: number | undefined;
  readonly height?: number | undefined;
  readonly items?: ReadonlyArray<IxLightboxItem> | undefined;
  readonly index?: number | undefined;
  readonly defaultIndex?: number | undefined;
  readonly onIndexChange?: ((index: number) => Message | undefined) | undefined;
  readonly loop?: boolean | undefined;
  readonly maxScale?: number | undefined;
  readonly origin?: string | undefined;
  readonly closeLabel?: string | undefined;
  readonly prevLabel?: string | undefined;
  readonly nextLabel?: string | undefined;
  readonly className?: string | undefined;
};
