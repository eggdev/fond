import type { IconShape } from '@repo/design-system/ui/options';

/** One destination of the nav. */
export type SidebarNavEntry = {
  readonly key: string;
  readonly label: string;
  /** A Lucide icon, or a glyph of `sidebarNavIcons`. */
  readonly icon: ReadonlyArray<IconShape>;
  /** A count badge, such as the open tasks. It pops when it changes. */
  readonly count?: number | undefined;
  /** The spoken name of a quick-add control, shown while the item is hovered or current; a press sends `onAdd(key)`. */
  readonly addLabel?: string | undefined;
  /** Where the destination lives. The item draws as a link a user can open in a new tab; a plain click still sends `onNavigate`. */
  readonly href?: string | undefined;
};

/** A titled group of destinations. */
export type SidebarNavSection = {
  readonly label: string;
  readonly items: ReadonlyArray<SidebarNavEntry>;
};

/**
 * A compact app navigation: the workspace switcher, a quick search, one
 * primary action and the sections of destinations. The caller owns the
 * destinations and answers each event.
 */
export type SidebarNavOptions<M> = {
  /** Tells two navs in one view apart. */
  readonly key?: string | undefined;
  readonly sections: ReadonlyArray<SidebarNavSection>;
  /** The current destination. Controlled; leave it out to keep it inside, from `defaultActive`. */
  readonly active?: string | undefined;
  readonly defaultActive?: string | undefined;
  readonly onNavigate?: ((key: string) => M | undefined) | undefined;
  readonly onAdd?: ((key: string) => M | undefined) | undefined;
  /** The workspace the header names. With `onWorkspace` it is a switcher, and a press sends it; without, it is a plain heading. */
  readonly workspace: { readonly name: string; readonly detail?: string | undefined };
  readonly onWorkspace?: (() => M | undefined) | undefined;
  /** The search text. Controlled; leave it out to keep it inside. */
  readonly query?: string | undefined;
  readonly onSearch?: ((query: string) => M | undefined) | undefined;
  /** The one primary action under the search, such as `New task`. */
  readonly action?: { readonly label: string; readonly onPress: M } | undefined;
  readonly className?: string | undefined;
  /** The generic words, in English by default: `Quick search` and `Workspace navigation`. */
  readonly labels?:
    | { readonly search?: string | undefined; readonly nav?: string | undefined }
    | undefined;
};
