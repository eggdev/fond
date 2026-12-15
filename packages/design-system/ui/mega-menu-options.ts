export type MegaMenuColumn = {
  readonly title: string;
  readonly items: ReadonlyArray<string>;
};

export type MegaMenuItem = {
  readonly id: string;
  readonly label: string;
  readonly columns: ReadonlyArray<MegaMenuColumn>;
};

/**
 * A bar of triggers that open a panel of columns. On the web hovering a
 * trigger opens its panel; on native a press does.
 */
export type MegaMenuOptions = {
  /** Tells two menus in one view apart. */
  readonly key?: string | undefined;
  readonly items: ReadonlyArray<MegaMenuItem>;
  /** The name of the navigation landmark. Default `Main menu`. */
  readonly label?: string | undefined;
};
