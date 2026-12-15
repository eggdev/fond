/** When the scrollbars show, as Radix's `type`. */
export type ScrollAreaType = 'hover' | 'scroll' | 'auto' | 'always';

/** A style the root takes: web gets a class, native a style object (numbers are points). */
export type ScrollAreaStyle = Readonly<globalThis.Record<string, string | number>>;

/**
 * The scroll area's options on both hosts. The web draws Radix's scroll area
 * (its thumb, `type` and drag); native scrolls with the system's own
 * indicators, so `type`, `scrollHideDelay` and `dir` only apply on the web.
 */
export type ScrollAreaOptions<Style = ScrollAreaStyle> = {
  readonly orientation?: 'vertical' | 'horizontal' | 'both' | undefined;
  /** Web: classes for the root, merged with `relative overflow-hidden`. */
  readonly className?: string | undefined;
  /** Native: the root's style, such as its size, border and radius. */
  readonly style?: Style | undefined;
  /** Web: classes for the viewport. */
  readonly viewportClassName?: string | undefined;
  /** Web: reserves room for the scrollbar. */
  readonly scrollbarGutter?: boolean | undefined;
  /** Web: without it the bars stay mounted without overflow (Radix's `forceMount`). */
  readonly scrollbarOverflowOnly?: boolean | undefined;
  /** Web: fades the content out at the top and bottom edge. */
  readonly scrollFade?: boolean | undefined;
  /** Web: when the scrollbars show. `"hover"` by default. */
  readonly type?: ScrollAreaType | undefined;
  /** Web: milliseconds after the pointer leaves, or scrolling ends, before the bars hide. 600 by default. */
  readonly scrollHideDelay?: number | undefined;
  readonly dir?: 'ltr' | 'rtl' | undefined;
};
