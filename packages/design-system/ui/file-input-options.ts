/** What the field needs of a file: web hands back the browser's `File`, native what the device picker returns. */
export type PickedFile = { readonly name: string; readonly size: number };

/**
 * The options of `FileInput`. Web and native take the same shape; `F` is the
 * file type each host reports (`File` on web).
 */
export type FileInputOptions<M, F extends PickedFile = PickedFile> = {
  /** Tells two inputs in one view apart. */
  readonly key?: string | undefined;
  /** Web: the `accept` attribute of the chooser, such as `".pdf"`. It also shows under the title. */
  readonly accept?: string | undefined;
  /** Several files join the list; otherwise a new choice replaces it. */
  readonly multiple?: boolean | undefined;
  /** The whole list after every change. */
  readonly onFileChange?: ((files: F[]) => M | undefined) | undefined;
  readonly disabled?: boolean | undefined;
  /** In bytes. Larger files are left out. */
  readonly maxSize?: number | undefined;
  readonly className?: string | undefined;
  /** Other attributes for the root element, such as `aria-label`. */
  readonly attrs?: Readonly<globalThis.Record<string, string>> | undefined;
  /**
   * Native only: opens the device's file picker and resolves with the chosen
   * files. Left out, native asks the `DeviceFilePicker` the application provides.
   */
  readonly pickFiles?: (() => Promise<ReadonlyArray<F>>) | undefined;
  /** The generic words, in English by default: the drop area's prompt (`Click to upload or drag and drop`, native `Tap to upload`). */
  readonly labels?: { readonly prompt?: string | undefined } | undefined;
};
