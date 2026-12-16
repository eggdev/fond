/** A literal option value. */
type Literal = string | number | boolean;

/**
 * The metadata of one design-system component. It lives next to the component
 * as `<name>.meta.ts`, or next to its host folders when `web/` and `native/`
 * share one module name. The lint rules and `tools/check-design-system.ts` read
 * it as data, so every value is a literal: no imports, calls or spreads.
 * See docs/contributing/architecture/styling.md#component-metadata.
 */
export type ComponentMeta = {
  /** The exported name, such as `Button`. Other exports of the module without a meta of their own share the first meta of the file. */
  readonly component: string;
  /** Each case where an agent reaches for this component and should not, with the reason and the component to use instead. */
  readonly whenNotToUse: ReadonlyArray<{
    readonly when: string;
    readonly why: string;
    readonly instead: string;
  }>;
  /** Numbers the validator checks at each call site. */
  readonly limits?: {
    /** The most characters of a literal label: the `label` option or a literal child. */
    readonly maxLabelChars?: number;
    /**
     * The most calls in one file whose option `prop` is `value`, or one of its
     * values. `or` counts other options the same, such as a synonym prop:
     * `{ prop: 'variant', value: ['primary', 'default'], or: [{ prop: 'primary', value: true }], max: 1 }`.
     */
    readonly maxPerView?: {
      readonly prop: string;
      readonly value: Literal | ReadonlyArray<Literal>;
      readonly or?: ReadonlyArray<{
        readonly prop: string;
        readonly value: Literal | ReadonlyArray<Literal>;
      }>;
      readonly max: number;
    };
  };
  /** Other words an agent may use for it, such as `CTA`. */
  readonly aliases?: ReadonlyArray<string>;
  /**
   * The raw elements it replaces in product code: a lowercase web element such
   * as `button` (written `h.button` or `<button>`), or a capitalized native
   * element such as `Pressable`.
   */
  readonly replaces?: ReadonlyArray<string>;
  /** The canonical call, copied from a call site that follows the rules. */
  readonly example: string;
  /**
   * Classes a caller may add beyond layout, as utility patterns with `*`, such
   * as `h-*`. Layout (margin, width, flex and grid placement, `hidden`) is
   * always allowed.
   */
  readonly allowedClasses?: ReadonlyArray<string>;
  /** Style keys a caller may set beyond layout, such as `height`. */
  readonly allowedStyles?: ReadonlyArray<string>;
};
