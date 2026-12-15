export type SlideToUnlockOptions<M> = {
  /** Tells two controls in one view apart. */
  readonly key: string;
  /** The label on the track, and the handle's accessible name. */
  readonly label?: string | undefined;
  /** Shown on the track once unlocked. */
  readonly unlockedLabel?: string | undefined;
  /** Controlled: `true` locks it, so the handle goes back, and `false` unlocks it. */
  readonly locked?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly onUnlock?: (() => M | undefined) | undefined;
  readonly onReset?: (() => M | undefined) | undefined;
  readonly className?: string | undefined;
};
