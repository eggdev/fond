import type { PickedFile } from '@repo/design-system/ui/file-input-options';

/** What the zone needs of a file: web hands back the browser's `File`, native what the device picker returns. */
export type MagneticDropFile = PickedFile & { readonly type?: string | undefined };

/**
 * The options of `MagneticDropZone`. Web and native take the same shape; `F`
 * is the file type each host reports (`File` on web).
 */
export type MagneticDropZoneOptions<M = never, F extends MagneticDropFile = MagneticDropFile> = {
  /** Tells two zones in one view apart; unique across the page. */
  readonly key?: string | undefined;
  /** The `accept` list, such as `image/*,.pdf,.zip` (the default). */
  readonly accept?: string | undefined;
  /** In bytes. Default 20 MB. */
  readonly maxSize?: number | undefined;
  /** Several files join the list; otherwise a new choice replaces it. Default true. */
  readonly multiple?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly title?: string | undefined;
  readonly hint?: string | undefined;
  /** The accepted files after every drop, choice or removal. */
  readonly onFilesChange?: ((files: F[]) => M | undefined) | undefined;
  readonly className?: string | undefined;
  /**
   * Native only: opens the device's file picker and resolves with the chosen
   * files. Left out, native asks the `DeviceFilePicker` the application provides.
   */
  readonly pickFiles?: (() => Promise<ReadonlyArray<F>>) | undefined;
};
