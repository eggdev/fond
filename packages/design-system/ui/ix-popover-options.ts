export type IxPopoverSide = 'top' | 'right' | 'bottom' | 'left';
export type IxPopoverAlign = 'start' | 'center' | 'end';

export type IxPopoverOptions<M, Content> = {
  /** Tells two popovers in one view apart. */
  readonly key?: string | undefined;
  readonly trigger: Content;
  /** Accessible name for the trigger when `trigger` is not plain text. */
  readonly triggerLabel?: string | undefined;
  readonly children?: Content | undefined;
  /** Accessible name for the popover dialog. */
  readonly label: string;
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined;
  readonly side?: IxPopoverSide | undefined;
  readonly align?: IxPopoverAlign | undefined;
  readonly offset?: number | undefined;
  readonly padding?: number | undefined;
  readonly arrowSize?: number | undefined;
  /** CSS selector of the element that bounds the popover on web. */
  readonly boundary?: string | undefined;
  readonly triggerClassName?: string | undefined;
  readonly className?: string | undefined;
};
