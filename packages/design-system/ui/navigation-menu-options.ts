/** Which way a navigation menu lays out its triggers, and so which keys move focus. */
export type NavigationMenuOrientation = 'horizontal' | 'vertical';
export type NavigationMenuDirection = 'ltr' | 'rtl';

/**
 * A link in a navigation menu: in the list or in a panel. `trigger` draws it
 * like a trigger; `plain` leaves the drawing to `className`. A press on one in
 * a panel closes the menu.
 */
export type NavigationMenuLinkOptions<M> = {
  readonly href?: string | undefined;
  /** The link to the page being shown. */
  readonly active?: boolean | undefined;
  readonly look?: 'trigger' | 'plain' | undefined;
  readonly className?: string | undefined;
  readonly onPress?: M | undefined;
};

/**
 * What a panel's content draws with. `link` makes a link that closes the menu
 * when pressed; `sub` is a menu inside the panel, whose links close this one.
 */
export type NavigationMenuParts<M, Link, Content> = {
  /** The open item's value, `''` when none is. */
  readonly value: string;
  readonly link: (options?: NavigationMenuLinkOptions<M>) => Link;
  readonly sub: (options: NavigationMenuSubOptions<M, Link, Content>) => Content;
};

/** A trigger with a panel, or a plain link. */
export type NavigationMenuItemSpec<M, Link, Content> =
  | {
      readonly kind: 'panel';
      readonly value: string;
      readonly label: string;
      /** The class of the panel's box. */
      readonly className?: string | undefined;
      readonly content: (parts: NavigationMenuParts<M, Link, Content>) => Content;
    }
  | {
      readonly kind: 'link';
      readonly value: string;
      readonly content: (parts: NavigationMenuParts<M, Link, Content>) => Content;
    };

type MenuShared<M, Link, Content> = {
  /** Tells two menus in one view apart. */
  readonly key?: string | undefined;
  readonly items: ReadonlyArray<NavigationMenuItemSpec<M, Link, Content>>;
  readonly orientation?: NavigationMenuOrientation | undefined;
  /** The reading direction; a sub menu repeats the root's. */
  readonly dir?: NavigationMenuDirection | undefined;
  /** Controlled: the open item's value, `''` when none is. */
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly onValueChange?: ((value: string) => M | undefined) | undefined;
  /** `manual`: hovering does not open an item. */
  readonly activationMode?: 'automatic' | 'manual' | undefined;
  /** Draws a pointer under the open trigger. */
  readonly indicator?: boolean | undefined;
  readonly className?: string | undefined;
  readonly listClassName?: string | undefined;
};

export type NavigationMenuOptions<M, Link, Content> = MenuShared<M, Link, Content> & {
  /** Milliseconds the pointer rests on a trigger before its panel opens, 200 by default. */
  readonly delayDuration?: number | undefined;
  readonly viewportClassName?: string | undefined;
};

export type NavigationMenuSubOptions<M, Link, Content> = MenuShared<M, Link, Content> & {
  /** `false` lets a press on the open item's trigger close it. */
  readonly disableToggle?: boolean | undefined;
};
