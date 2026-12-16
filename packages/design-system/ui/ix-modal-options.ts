export type IxModalOptions<Message, Content = unknown> = {
  readonly key?: string | undefined;
  readonly open: boolean;
  readonly onClose: () => Message | undefined;
  readonly title: string;
  readonly description?: string | undefined;
  readonly showClose?: boolean | undefined;
  readonly closeLabel?: string | undefined;
  readonly closeOnEscape?: boolean | undefined;
  readonly closeOnBackdrop?: boolean | undefined;
  readonly lockScroll?: boolean | undefined;
  readonly initialFocus?: string | undefined;
  readonly maxWidth?: number | undefined;
  readonly maxHeight?: number | string | undefined;
  readonly footer?: Content | undefined;
  readonly children?: Content | undefined;
  readonly className?: string | undefined;
};
