import { Match } from 'effect';

/**
 * What a menu holds, as data: items, groups, a submenu. A menu is declared with
 * its nodes because the web kit needs every item up front, and the native sheet
 * draws the same list. The constructors are shared by the dropdown menu, the
 * context menu and the menubar, on both hosts.
 */
type ClassOption = { readonly className?: string | undefined };

/**
 * A menu node, for building menus outside the constructors.
 *
 * @public
 */
export type ItemNode<M> = {
  readonly kind: 'item';
  readonly value: string;
  readonly label: string;
  readonly shortcut: string | undefined;
  readonly disabled: boolean;
  readonly inset: boolean;
  readonly destructive: boolean;
  readonly className: string | undefined;
  readonly onSelect: (() => M | undefined) | undefined;
};
/**
 * A menu node, for building menus outside the constructors.
 *
 * @public
 */
export type CheckboxNode<M> = {
  readonly kind: 'checkbox';
  readonly value: string;
  readonly label: string;
  readonly shortcut: string | undefined;
  readonly checked: boolean;
  readonly disabled: boolean;
  readonly className: string | undefined;
  readonly onCheckedChange: ((checked: boolean) => M | undefined) | undefined;
};
export type RadioNode = {
  readonly kind: 'radio';
  readonly value: string;
  readonly label: string;
  readonly disabled: boolean;
  readonly className: string | undefined;
};
/**
 * A menu node, for building menus outside the constructors.
 *
 * @public
 */
export type RadioGroupNode<M> = {
  readonly kind: 'radioGroup';
  readonly value: string | undefined;
  readonly onValueChange: ((value: string) => M | undefined) | undefined;
  readonly nodes: ReadonlyArray<RadioNode>;
};
/**
 * A menu node, for building menus outside the constructors.
 *
 * @public
 */
export type LabelNode = {
  readonly kind: 'label';
  readonly label: string;
  readonly inset: boolean;
  readonly className: string | undefined;
};
/**
 * A menu node, for building menus outside the constructors.
 *
 * @public
 */
export type SeparatorNode = { readonly kind: 'separator'; readonly className: string | undefined };
/**
 * A menu node, for building menus outside the constructors.
 *
 * @public
 */
export type GroupNode<M> = { readonly kind: 'group'; readonly nodes: ReadonlyArray<MenuNode<M>> };
/**
 * A menu node, for building menus outside the constructors.
 *
 * @public
 */
export type SubNode<M> = {
  readonly kind: 'sub';
  readonly value: string;
  readonly label: string;
  readonly disabled: boolean;
  readonly inset: boolean;
  readonly triggerClassName: string | undefined;
  readonly contentClassName: string | undefined;
  readonly nodes: ReadonlyArray<MenuNode<M>>;
};

/** One entry of a menu: what `menuItem` and the other constructors return. */
export type MenuNode<M> =
  | ItemNode<M>
  | CheckboxNode<M>
  | RadioGroupNode<M>
  | LabelNode
  | SeparatorNode
  | GroupNode<M>
  | SubNode<M>;

export type MenuItemInit<M> = ClassOption & {
  readonly value: string;
  /** The text of the item. Left out, the item shows its `value`. */
  readonly label?: string | undefined;
  /** A keyboard hint drawn at the end of the item, such as `⌘R`. */
  readonly shortcut?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly inset?: boolean | undefined;
  readonly destructive?: boolean | undefined;
  readonly onSelect?: (() => M | undefined) | undefined;
};
export type MenuCheckboxInit<M> = ClassOption & {
  readonly value: string;
  readonly label?: string | undefined;
  readonly shortcut?: string | undefined;
  readonly checked: boolean;
  readonly disabled?: boolean | undefined;
  readonly onCheckedChange?: ((checked: boolean) => M | undefined) | undefined;
};
export type MenuRadioInit = ClassOption & {
  readonly value: string;
  readonly label?: string | undefined;
  readonly disabled?: boolean | undefined;
};
export type MenuRadioGroupInit<M> = {
  readonly value?: string | undefined;
  readonly onValueChange?: ((value: string) => M | undefined) | undefined;
};
export type MenuLabelInit = ClassOption & { readonly inset?: boolean | undefined };
export type MenuSubInit = {
  readonly value: string;
  /** The text of the submenu's trigger. Left out, it shows its `value`. */
  readonly label?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly inset?: boolean | undefined;
  readonly triggerClassName?: string | undefined;
  readonly contentClassName?: string | undefined;
};

export function menuItem<M>(init: MenuItemInit<NoInfer<M>>, label?: string): MenuNode<M> {
  return {
    kind: 'item',
    value: init.value,
    label: init.label ?? label ?? init.value,
    shortcut: init.shortcut,
    disabled: init.disabled === true,
    inset: init.inset === true,
    destructive: init.destructive === true,
    className: init.className,
    onSelect: init.onSelect,
  };
}

export function menuCheckboxItem<M>(
  init: MenuCheckboxInit<NoInfer<M>>,
  label?: string,
): MenuNode<M> {
  return {
    kind: 'checkbox',
    value: init.value,
    label: init.label ?? label ?? init.value,
    shortcut: init.shortcut,
    checked: init.checked,
    disabled: init.disabled === true,
    className: init.className,
    onCheckedChange: init.onCheckedChange,
  };
}

export function menuRadioItem(init: MenuRadioInit, label?: string): RadioNode {
  return {
    kind: 'radio',
    value: init.value,
    label: init.label ?? label ?? init.value,
    disabled: init.disabled === true,
    className: init.className,
  };
}

export function menuRadioGroup<M>(
  init: MenuRadioGroupInit<NoInfer<M>>,
  ...nodes: ReadonlyArray<RadioNode>
): MenuNode<M> {
  return { kind: 'radioGroup', value: init.value, onValueChange: init.onValueChange, nodes };
}

export function menuLabel<M>(init: MenuLabelInit, label: string): MenuNode<M> {
  return { kind: 'label', label, inset: init.inset === true, className: init.className };
}

export function menuSeparator<M>(init: ClassOption = {}): MenuNode<M> {
  return { kind: 'separator', className: init.className };
}

export function menuGroup<M>(...nodes: ReadonlyArray<MenuNode<NoInfer<M>>>): MenuNode<M> {
  return { kind: 'group', nodes };
}

export function menuSub<M>(
  init: MenuSubInit,
  ...nodes: ReadonlyArray<MenuNode<NoInfer<M>>>
): MenuNode<M> {
  return {
    kind: 'sub',
    value: init.value,
    label: init.label ?? init.value,
    disabled: init.disabled === true,
    inset: init.inset === true,
    triggerClassName: init.triggerClassName,
    contentClassName: init.contentClassName,
    nodes,
  };
}

/** What the web kit needs of one item: its value, its label, and whether it is checked. */
export type KitItem = {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
  readonly checked?: boolean;
};

/** Every pickable entry of the nodes, in the order they are drawn. */
export function itemsOf<M>(nodes: ReadonlyArray<MenuNode<M>>): ReadonlyArray<KitItem> {
  return nodes.flatMap((node): ReadonlyArray<KitItem> =>
    Match.value(node).pipe(
      Match.discriminatorsExhaustive('kind')({
        item: (n) => [
          { value: n.value, label: n.label, ...(n.disabled ? { disabled: true } : {}) },
        ],
        sub: (n) => [{ value: n.value, label: n.label, ...(n.disabled ? { disabled: true } : {}) }],
        checkbox: (n) => [
          {
            value: n.value,
            label: n.label,
            checked: n.checked,
            ...(n.disabled ? { disabled: true } : {}),
          },
        ],
        radioGroup: (n) =>
          n.nodes.map((radio) => ({
            value: radio.value,
            label: radio.label,
            checked: n.value === radio.value,
            ...(radio.disabled ? { disabled: true } : {}),
          })),
        group: (n) => itemsOf(n.nodes),
        label: () => [],
        separator: () => [],
      }),
    ),
  );
}

/** The handler of each item value, called with the new checked state for a checkbox item. */
export type MenuHandlers<M> = ReadonlyMap<string, (checked?: boolean) => M | undefined>;

/** Collects what each item does when it is picked, from the nodes and from every submenu. */
export function handlersOf<M>(nodes: ReadonlyArray<MenuNode<M>>): MenuHandlers<M> {
  const handlers = new Map<string, (checked?: boolean) => M | undefined>();
  const visit = (list: ReadonlyArray<MenuNode<M>>) => {
    for (const node of list) {
      if (node.kind === 'item' && node.onSelect !== undefined) {
        const { onSelect } = node;
        handlers.set(node.value, () => onSelect());
      } else if (node.kind === 'checkbox' && node.onCheckedChange !== undefined) {
        const { onCheckedChange } = node;
        handlers.set(node.value, (checked) => onCheckedChange(checked === true));
      } else if (node.kind === 'radioGroup' && node.onValueChange !== undefined) {
        const { onValueChange } = node;
        for (const radio of node.nodes) {
          handlers.set(radio.value, () => onValueChange(radio.value));
        }
      } else if (node.kind === 'group' || node.kind === 'sub') {
        visit(node.nodes);
      }
    }
  };
  visit(nodes);
  return handlers;
}

/** How a menu's content sits against its trigger. The web kit places it; a native sheet ignores it. */
export type MenuContentOptions = ClassOption & {
  readonly side?: 'top' | 'right' | 'bottom' | 'left' | 'inline-start' | 'inline-end' | undefined;
  readonly align?: 'start' | 'center' | 'end' | undefined;
  readonly sideOffset?: number | undefined;
  readonly alignOffset?: number | undefined;
  readonly collisionPadding?: number | undefined;
};

/** One menu of a menubar: its trigger and its content. */
export type MenubarMenuSpec<M> = MenuContentOptions & {
  readonly kind: 'menubarMenu';
  /** Tells the menus of one bar apart. */
  readonly value: string;
  /** What the trigger shows. */
  readonly trigger: string;
  readonly triggerClassName?: string | undefined;
  readonly nodes: ReadonlyArray<MenuNode<M>>;
};

export function menubarMenu<M>(
  init: Omit<MenubarMenuSpec<M>, 'kind' | 'nodes'>,
  ...nodes: ReadonlyArray<MenuNode<M>>
): MenubarMenuSpec<M> {
  return { ...init, kind: 'menubarMenu', nodes };
}
