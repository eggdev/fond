export type CopyButtonOptions<M = never> = {
  readonly key?: string;
  readonly value: string;
  readonly timeout?: number;
  readonly disabled?: boolean;
  readonly label?: string;
  readonly className?: string;
  /**
   * `inline` sits in the right edge of a field, without border or fill. `plain` is a small square
   * with no border that fills on hover. Native always draws its own control.
   */
  readonly variant?: 'bordered' | 'inline' | 'plain';
  readonly onClick?: () => M | undefined;
  readonly attrs?: Readonly<globalThis.Record<string, string>>;
  readonly writeText?: (value: string) => Promise<unknown>;
  /** The words spoken and shown after a copy or failure, in English by default: `Copied` and `Copy failed`. */
  readonly labels?:
    | { readonly copied?: string | undefined; readonly failed?: string | undefined }
    | undefined;
};
export type InputCopyOptions = {
  readonly key: string;
  readonly writeText?: (value: string) => Promise<unknown>;
  readonly value: string;
  /** The visible label above the field, such as `API key`, which names it too. */
  readonly label: string;
  /** The generic words, in English by default: `Copy to clipboard` and `Copied`. */
  readonly labels?:
    | { readonly copy?: string | undefined; readonly copied?: string | undefined }
    | undefined;
  readonly id?: string;
  readonly copiedTimeoutMs?: number;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly attrs?: Readonly<globalThis.Record<string, string>>;
};
