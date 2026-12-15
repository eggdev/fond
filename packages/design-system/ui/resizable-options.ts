import type { ResizableConstraints } from '@repo/design-system/ui/resizable-layout';

type ResizableDirection = 'horizontal' | 'vertical';

/** A panel: its sizes are percentages of the group. */
export type ResizablePanelOptions<M> = ResizableConstraints & {
  /** The panel's element id. Given, it is also part of the saved layout's key. */
  readonly id?: string | undefined;
  readonly className?: string | undefined;
  /** Where a panel that comes and goes belongs among the others; also part of a saved layout's key. */
  readonly order?: number | undefined;
  /** The element on the web, `div` by default. */
  readonly tagName?: 'div' | 'section' | 'aside' | 'article' | 'nav' | 'main' | undefined;
  /** A message when the panel's size changes, with the size and the last one reported. */
  readonly onResize?: ((size: number, prevSize: number | undefined) => M | undefined) | undefined;
  readonly onCollapse?: (() => M | undefined) | undefined;
  readonly onExpand?: (() => M | undefined) | undefined;
};

/** The separator between two panels. */
export type ResizableHandleOptions<M> = {
  readonly id?: string | undefined;
  /** A small grip in the middle of the separator. */
  readonly withHandle?: boolean | undefined;
  readonly className?: string | undefined;
  /** The separator's accessible name. Default "Resize". */
  readonly label?: string | undefined;
  readonly disabled?: boolean | undefined;
  /** How far from the separator a fine or coarse pointer still takes it, in pixels: 5 and 15 by default. */
  readonly hitAreaMargins?:
    | { readonly coarse?: number | undefined; readonly fine?: number | undefined }
    | undefined;
  /** A message when a drag starts (`true`) and ends (`false`). */
  readonly onDragging?: ((isDragging: boolean) => M | undefined) | undefined;
};

/** The parts a panel group hands to its view: panels and the handles between them, in order. */
export type ResizableGroupParts<M, Box> = {
  readonly panel: (options?: ResizablePanelOptions<M>) => Box;
  readonly handle: (options?: ResizableHandleOptions<M>) => Box;
};

/**
 * Asks the group to move a panel, as react-resizable-panels' imperative panel handle does.
 * A new `seq` runs it once; the group ignores a `seq` it has already run or mounted with.
 */
export type ResizableCommand = {
  readonly seq: number;
  /** The panel's `id`. */
  readonly panel: string;
  readonly action: 'collapse' | 'expand' | 'resize';
  /** The size for `resize`, or the min size `expand` opens to. */
  readonly size?: number | undefined;
};

export type ResizablePanelGroupOptions<M, Parts, Content> = {
  /** Tells two groups in one view apart. */
  readonly key?: string | undefined;
  readonly direction: ResizableDirection;
  readonly id?: string | undefined;
  readonly className?: string | undefined;
  /** The element on the web, `div` by default. */
  readonly tagName?: 'div' | 'section' | 'aside' | 'article' | 'nav' | 'main' | undefined;
  /** How far an arrow key moves a handle, in percent. 10 by default. */
  readonly keyboardResizeBy?: number | undefined;
  /** Saves the layout, and what a collapsed panel expands to, under `react-resizable-panels:<autoSaveId>`. */
  readonly autoSaveId?: string | undefined;
  /** A message with the layout whenever the group decides one, and once when the panels first lay out. */
  readonly onLayout?: ((layout: ReadonlyArray<number>) => M | undefined) | undefined;
  /** Collapse, expand or resize a panel. */
  readonly command?: ResizableCommand | undefined;
  /** The panels and handles, in order. */
  readonly view: (group: Parts) => Content;
};
