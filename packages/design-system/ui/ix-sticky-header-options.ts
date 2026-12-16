export type IxStickyHeaderOptions<Content = unknown> = {
  readonly key: string;
  readonly title: string;
  readonly children: Content;
  readonly subtitle?: string | undefined;
  readonly leading?: Content | undefined;
  readonly actions?: Content | undefined;
  readonly expandedHeight?: number | undefined;
  readonly compactHeight?: number | undefined;
  readonly maxHeight?: number | undefined;
  readonly className?: string | undefined;
};
