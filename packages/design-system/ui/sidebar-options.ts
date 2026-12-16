import type { IconOptions } from '@repo/design-system/ui/options';

/** The class a caller adds to a sidebar part. */
export type SidebarClassOptions = { readonly className?: string | undefined };

export type SidebarOptions = SidebarClassOptions & {
  /** A rail of icons, 4rem wide, in place of the 16rem sidebar. */
  readonly collapsed?: boolean | undefined;
  /** A border on every side with rounded corners, for a sidebar that sits inside a page. */
  readonly framed?: boolean | undefined;
};

export type SidebarGroupOptions = SidebarClassOptions & {
  /** Sets the group apart from the one above it. */
  readonly spaced?: boolean | undefined;
};

export type SidebarItemOptions<M> = SidebarClassOptions & {
  readonly key?: string | undefined;
  /** Lucide icon shapes, drawn at 16 points. */
  readonly icon?: IconOptions['icon'] | undefined;
  /** The visible label, and the accessible name when the sidebar is collapsed. */
  readonly label: string;
  /** The label wraps onto more lines instead of ending in an ellipsis, for names that start the same. */
  readonly wrap?: boolean | undefined;
  readonly active?: boolean | undefined;
  readonly collapsed?: boolean | undefined;
  /**
   * The route it opens. Given, the item is a link, so it opens in a new tab and
   * can be shared; native gives it the link role. With `onPress` too, a plain
   * click sends `onPress` in place of the navigation, and a modified click
   * opens the tab.
   */
  readonly href?: string | undefined;
  readonly onPress?: M | undefined;
};
