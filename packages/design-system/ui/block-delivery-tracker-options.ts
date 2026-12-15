/** The options of `BlockDeliveryTracker`. Web and native take the same shape. */
export type BlockDeliveryTrackerOptions = {
  /** Tells two trackers in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
};
