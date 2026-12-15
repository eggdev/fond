import type {
  MenuContentOptions,
  MenubarMenuSpec,
  MenuNode,
} from '@repo/design-system/ui/menu-nodes';

/**
 * The options of a dropdown menu. `Trigger` is what the host draws as the
 * trigger: an element builder on the web, a label for a native press target.
 */
export type DropdownMenuOptions<M, Trigger> = MenuContentOptions & {
  /** Tells two menus in one view apart. */
  readonly key?: string | undefined;
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined;
  readonly modal?: boolean | undefined;
  readonly trigger: Trigger;
  readonly nodes: ReadonlyArray<MenuNode<M>>;
};

/** The options of a context menu: the trigger is an area that opens the menu at the pointer. */
export type ContextMenuOptions<M, Trigger> = DropdownMenuOptions<M, Trigger> & {
  readonly disabled?: boolean | undefined;
};

export type MenubarOptions<M> = Omit<MenuContentOptions, 'className'> & {
  readonly key?: string | undefined;
  /** The class of the bar. */
  readonly className?: string | undefined;
  readonly menus: ReadonlyArray<MenubarMenuSpec<M>>;
};

/** What a native trigger shows: a labelled press target. */
export type NativeMenuTrigger = {
  readonly label: string;
  readonly variant?: 'primary' | 'outline' | 'secondary' | 'ghost' | undefined;
};
