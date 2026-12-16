import type { SurfacePartOptions } from '@repo/design-system/ui/options';

/** cmdk's `filter`: a score from `0`, where `0` hides the item. */
export type CommandFilter = (
  value: string,
  search: string,
  keywords?: ReadonlyArray<string>,
) => number;

// `Content` is what an item holds and `Inline` what a heading or the empty
// state holds; the shared logic never looks inside, so it keeps `unknown`.
export type CommandItemNode<Content = unknown> = {
  readonly kind: 'item';
  readonly id: string;
  readonly value: string;
  readonly keywords: ReadonlyArray<string>;
  readonly disabled: boolean;
  readonly forceMount: boolean;
  readonly className: string | undefined;
  readonly children: ReadonlyArray<Content>;
};
export type CommandGroupNode<Content = unknown, Inline = Content> = {
  readonly kind: 'group';
  readonly id: string;
  readonly value: string;
  readonly heading: Inline | undefined;
  readonly forceMount: boolean;
  readonly className: string | undefined;
  readonly nodes: ReadonlyArray<CommandNode<Content, Inline>>;
};
export type CommandSeparatorNode = {
  readonly kind: 'separator';
  readonly id: string;
  readonly alwaysRender: boolean;
  readonly className: string | undefined;
};
export type CommandEmptyNode<Inline = unknown> = {
  readonly kind: 'empty';
  readonly id: string;
  readonly className: string | undefined;
  readonly children: ReadonlyArray<Inline>;
};

/** What `item`, `group`, `separator` and `empty` return: placed by `list` or by the view. */
export type CommandNode<Content = unknown, Inline = Content> =
  | CommandItemNode<Content>
  | CommandGroupNode<Content, Inline>
  | CommandSeparatorNode
  | CommandEmptyNode<Inline>;

export type CommandItemOptions<M> = SurfacePartOptions & {
  /** What is matched and reported: the text cmdk would take from the item when it has no `value`. */
  readonly value: string;
  readonly keywords?: ReadonlyArray<string> | undefined;
  readonly disabled?: boolean | undefined;
  readonly forceMount?: boolean | undefined;
  readonly onSelect?: ((value: string) => M | undefined) | undefined;
};
export type CommandGroupOptions<Inline = unknown> = SurfacePartOptions & {
  readonly heading?: Inline | undefined;
  readonly value?: string | undefined;
  readonly forceMount?: boolean | undefined;
};

/** The parts a command's `view` receives. `Input`, `List` and `Label` are the host's elements. */
export type CommandParts<M, Input, List, Label, Content, Inline = Content> = {
  /** The search text. */
  readonly search: string;
  /** The selected item's value, `''` when none is. */
  readonly value: string;
  /** The size an item's icon takes: larger inside a dialog. */
  readonly iconSize: number;
  /** `CommandInput`: the wrapper, the search icon and the input. */
  readonly input: (
    options?: SurfacePartOptions & { readonly placeholder?: string | undefined },
  ) => Input;
  /** The text of an item, drawn as the host draws item text. Chain its children. */
  readonly label: (options?: SurfacePartOptions) => Label;
  /** `CommandList`: the listbox around `nodes`. */
  readonly list: (
    options: SurfacePartOptions | undefined,
    ...nodes: ReadonlyArray<CommandNode<Content, Inline> | Content>
  ) => List;
  /** `CommandEmpty`: shown while nothing matches. */
  readonly empty: (
    options?: SurfacePartOptions,
    ...children: ReadonlyArray<Inline>
  ) => CommandNode<Content, Inline>;
  /** `CommandGroup`. */
  readonly group: (
    options: CommandGroupOptions<Inline>,
    ...nodes: ReadonlyArray<CommandNode<Content, Inline>>
  ) => CommandNode<Content, Inline>;
  /** `CommandItem`. */
  readonly item: (
    options: CommandItemOptions<M>,
    ...children: ReadonlyArray<Content>
  ) => CommandNode<Content, Inline>;
  /** `CommandSeparator`: hidden while there is a search. */
  readonly separator: (
    options?: SurfacePartOptions & { readonly alwaysRender?: boolean | undefined },
  ) => CommandNode<Content, Inline>;
};

/** `Out` is what a view returns around the nodes; `Content` and `Inline` are what the nodes hold. */
export type CommandOptions<M, Parts, Out, Content = Out, Inline = Content> = {
  /** Tells two commands in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** cmdk's `label`: the hidden label of the input. */
  readonly label?: string | undefined;
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly onValueChange?: ((value: string) => M | undefined) | undefined;
  readonly filter?: CommandFilter | undefined;
  readonly shouldFilter?: boolean | undefined;
  readonly loop?: boolean | undefined;
  readonly vimBindings?: boolean | undefined;
  readonly view: (
    command: Parts,
  ) => Out | CommandNode<Content, Inline> | ReadonlyArray<Out | CommandNode<Content, Inline>>;
};

export type CommandDialogOptions<M, Parts, Out, Content = Out, Inline = Content> = Omit<
  CommandOptions<M, Parts, Out, Content, Inline>,
  'className'
> & {
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined;
};

export type CommandShortcutOptions = SurfacePartOptions;

export type CommandSearchOptions<M> = {
  /** Tells two searches in one view apart. */
  readonly key?: string | undefined;
  /** What the search offers: the caller's own suggestions, the first five shown before any typing. */
  readonly suggestions: ReadonlyArray<string>;
  /** The visible name of the search box, such as `Search suppliers`, drawn above it. */
  readonly label: string;
  /** An example of what to type, such as `Acme Dairy`. None by default: the drawn label names the box. */
  readonly placeholder?: string | undefined;
  readonly onSelect?: ((suggestion: string) => M | undefined) | undefined;
  readonly className?: string | undefined;
  /** The generic words, in English by default. */
  readonly labels?:
    | {
        readonly clear?: string | undefined;
        readonly noResults?: string | undefined;
        readonly noResultsHint?: string | undefined;
        readonly suggestions?: string | undefined;
      }
    | undefined;
};
