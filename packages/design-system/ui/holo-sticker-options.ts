export type HoloStickerOptions = {
  /** Tells two stickers in one view apart. */
  readonly key: string;
  /** The accessible name of the sticker. */
  readonly label?: string | undefined;
  /** Side of the sticker, in `--spacing` steps (4 px each). 32 by default. */
  readonly size?: number | undefined;
  /** Keep the sticker flat, whatever the pointer does. */
  readonly still?: boolean | undefined;
  readonly className?: string | undefined;
};
