import type { IconOptions } from '@repo/design-system/ui/options';

/** One destination in a bottom tab bar. */
export type TabBarItem<M> = {
  /** Stable identifier shared with desktop navigation and route state. */
  readonly key: string;
  /** Short visible label drawn under the icon and spoken to assistive tech. */
  readonly label: string;
  /** Lucide icon shapes, drawn at 20 points. */
  readonly icon: IconOptions['icon'];
  /** Whether this destination matches the current route. */
  readonly active: boolean;
  /**
   * Route path for web navigation. When provided, web renders a real `<a href>`
   * link so modified clicks open a new tab; plain clicks dispatch `onPress`.
   */
  readonly href?: string | undefined;
  /** Message dispatched on tap or plain click. */
  readonly onPress?: M | undefined;
};

/** Options for the mobile/native bottom `tabBar` component. */
export type TabBarOptions<M> = {
  /** Accessible name of the navigation landmark. Defaults to `Primary navigation`. */
  readonly label?: string | undefined;
  /** Ordered destinations to display in the bar. */
  readonly items: ReadonlyArray<TabBarItem<M>>;
  /** Layout classes on web (for example `desktop:hidden` or shell placement). */
  readonly className?: string | undefined;
};
