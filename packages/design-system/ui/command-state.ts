import type { CommandStops } from '@repo/design-system/ui/command-navigation';
import type {
  CommandFilter,
  CommandGroupNode,
  CommandItemNode,
  CommandNode,
} from '@repo/design-system/ui/command-options';
import { commandScore } from '@repo/design-system/ui/command-score';
import type { Resolved, Tree } from '@repo/design-system/ui/command-tree';
import * as CommandTree from '@repo/design-system/ui/command-tree';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

export const commandMessage = UiSchema.TaggedEnum({
  Searched: { search: Schema.String, dom: Schema.Array(Schema.String) },
  Highlighted: { value: Schema.String },
  Chosen: { value: Schema.String },
});
const commandEvents = UiSchema.TaggedEnum({
  ValueChanged: { value: Schema.String },
  Selected: { value: Schema.String },
});

export const commandSpec = {
  name: 'DesignSystemCommand',
  props: Schema.Struct({
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    search: Schema.String,
    value: Schema.NullOr(Schema.String),
    dom: Schema.Array(Schema.String),
  }),
  message: commandMessage,
  events: commandEvents,
} as const;

export const commandState = {
  init: ($: { readonly props: typeof commandSpec.props.Type }): typeof commandSpec.model.Type => ({
    search: '',
    value: $.props.defaultValue ?? null,
    dom: [],
  }),
  update: (
    $: Component.Update<
      typeof commandSpec.model.Type,
      typeof commandMessage.Type,
      typeof commandEvents.Type,
      typeof commandSpec.props.Type
    >,
    m: typeof commandMessage.Type,
  ) => {
    if (m._tag === 'Searched') {
      return $.evolve({ search: m.search, dom: m.dom, value: null });
    }
    const moved =
      $.model.value === m.value
        ? $.evolve({})
        : $.evolve({ value: m.value }).emit(commandEvents.ValueChanged({ value: m.value }));
    return m._tag === 'Chosen' ? moved.emit(commandEvents.Selected({ value: m.value })) : moved;
  },
};

/** What a command's parts read: the model and the host's ids. */
export type CommandStore = {
  readonly search: string;
  readonly value: string | null;
  readonly dom: ReadonlyArray<string>;
  readonly baseId: string;
};

export type CommandConfig<M> = {
  readonly filter: CommandFilter | undefined;
  readonly shouldFilter: boolean;
  readonly selects: Map<string, (value: string) => M | undefined>;
};

const defaultFilter: CommandFilter = commandScore;

const slug = (value: string) => value.replaceAll(/\s+/gu, '_');

/** The page a pass resolves to: what is mounted, in which order, and what is selected. */
export type Layout = {
  readonly resolved: Resolved;
  readonly dom: ReadonlyArray<string>;
  readonly selectedValue: string;
  readonly stops: CommandStops;
  readonly itemId: (node: CommandItemNode) => string;
  readonly selectedId: string | undefined;
  /** `nodes` in page order, those the search leaves in the page only. */
  readonly rendered: <N extends CommandNode>(nodes: ReadonlyArray<N>) => ReadonlyArray<N>;
  /** `nodes` in page order, mounted or not. */
  readonly ordered: <N extends CommandNode>(nodes: ReadonlyArray<N>) => ReadonlyArray<N>;
};

const enabled = (nodes: ReadonlyArray<CommandItemNode>) => nodes.filter((item) => !item.disabled);

/** The value that stays selected: the one named, or cmdk's first enabled item once a list holds items. */
function selectionOf(
  explicit: string | null,
  items: ReadonlyArray<CommandItemNode>,
  hasList: boolean,
) {
  if (explicit !== null && explicit !== '' && items.some((item) => item.value === explicit)) {
    return explicit;
  }
  return hasList ? (items.find((item) => !item.disabled)?.value ?? '') : '';
}

function layoutOf<M>(known: Tree, store: CommandStore, config: CommandConfig<M>): Layout {
  const filter = config.filter ?? defaultFilter;
  const resolved = CommandTree.resolve(known, store.search, config.shouldFilter, filter);
  const stored =
    store.dom.length > 0
      ? store.dom
      : CommandTree.initialDom(known, CommandTree.resolve(known, '', config.shouldFilter, filter));
  // A node the stored order lacks (a view that changed) goes last.
  const missing = [...resolved.mounted].filter((id) => !stored.includes(id));
  const dom = [...stored.filter((id) => resolved.mounted.has(id)), ...missing];
  const items = CommandTree.itemsInOrder(known, dom);
  const selectedValue = selectionOf(store.value, items, known.list !== null);
  const selectedItem =
    selectedValue === '' ? undefined : items.find((item) => item.value === selectedValue);
  const itemId = (node: CommandItemNode) => `${store.baseId}-item-${slug(node.value)}`;
  const ordered = <N extends CommandNode>(nodes: ReadonlyArray<N>) => {
    const ids = new Map(nodes.map((node) => [node.id, node] as const));
    return dom.flatMap((id) => {
      const node = ids.get(id);
      return node === undefined ? [] : [node];
    });
  };
  const listItems = enabled(CommandTree.itemsInOrder(known, dom, [CommandTree.LIST]));
  const groups = ordered(CommandTree.siblingsOf(known, CommandTree.LIST))
    .filter((node): node is CommandGroupNode => node.kind === 'group')
    .map((group) => ({
      id: group.id,
      items: enabled(CommandTree.itemsInOrder(known, dom, [group.id])),
    }));
  return {
    resolved,
    dom,
    selectedValue,
    stops: { items: listItems, groups },
    itemId,
    selectedId: selectedItem === undefined ? undefined : itemId(selectedItem),
    ordered,
    rendered: (nodes) => ordered(nodes).filter((node) => resolved.mounted.has(node.id)),
  };
}

/** The constructors of the nodes a view declares. */
function nodeFactory<M, Content, Inline>(selects: CommandConfig<M>['selects']) {
  let counter = 0;
  const next = (kind: string) => `${kind}-${counter++}`;
  type Node = CommandNode<Content, Inline>;
  return {
    empty: (
      options: { readonly className?: string | undefined } = {},
      ...children: ReadonlyArray<Inline>
    ): Node => ({
      kind: 'empty',
      id: next('empty'),
      className: options.className,
      children,
    }),
    group: (
      options: {
        readonly className?: string | undefined;
        readonly heading?: Inline | undefined;
        readonly value?: string | undefined;
        readonly forceMount?: boolean | undefined;
      },
      ...nodes: ReadonlyArray<Node>
    ): Node => ({
      kind: 'group',
      id: next('group'),
      value: options.value ?? (typeof options.heading === 'string' ? options.heading.trim() : ''),
      heading: options.heading,
      forceMount: options.forceMount === true,
      className: options.className,
      nodes,
    }),
    item: (
      options: {
        readonly className?: string | undefined;
        readonly value: string;
        readonly keywords?: ReadonlyArray<string> | undefined;
        readonly disabled?: boolean | undefined;
        readonly forceMount?: boolean | undefined;
        readonly onSelect?: ((value: string) => M | undefined) | undefined;
      },
      ...children: ReadonlyArray<Content>
    ): Node => {
      if (options.onSelect !== undefined) {
        selects.set(options.value, options.onSelect);
      }
      return {
        kind: 'item',
        id: next('item'),
        value: options.value,
        keywords: options.keywords ?? [],
        disabled: options.disabled === true,
        forceMount: options.forceMount === true,
        className: options.className,
        children,
      };
    },
    separator: (
      options: {
        readonly className?: string | undefined;
        readonly alwaysRender?: boolean | undefined;
      } = {},
    ): Node => ({
      kind: 'separator',
      id: next('separator'),
      alwaysRender: options.alwaysRender === true,
      className: options.className,
    }),
  };
}

/**
 * One pass over a command's view. The first pass has no `known` tree and
 * learns it (the input names the selected item before the list declares the
 * items); the second renders from it.
 */
export function commandPass<M, Content, Inline = Content>(
  store: CommandStore,
  config: CommandConfig<M>,
  known?: Tree,
) {
  let listed: ReadonlyArray<CommandNode> | null = null;
  return {
    nodes: nodeFactory<M, Content, Inline>(config.selects),
    layout: known === undefined ? undefined : layoutOf(known, store, config),
    /** Records the nodes `list` was given. */
    listed: (nodes: ReadonlyArray<CommandNode>) => {
      listed = nodes;
    },
    tree: (): Tree => ({ root: known?.root ?? [], list: known?.list ?? listed }),
    /** The order of the nodes after the search changes to `search`. */
    compute: (search: string) =>
      CommandTree.nextDom(
        known ?? { root: [], list: null },
        store.dom,
        search,
        config.shouldFilter,
        config.filter ?? defaultFilter,
      ),
  };
}

function isList<T>(value: T | ReadonlyArray<T>): value is ReadonlyArray<T> {
  return globalThis.Array.isArray(value);
}

/**
 * A command's children. The view runs twice: the first time to learn the tree,
 * the second to render it. Nodes the view returns outside `list` render where
 * the first of them stands. `layout` is that of the second pass.
 */
export function commandChildren<Parts, Out, Content, Inline>(
  make: (known?: Tree) => {
    readonly pass: { readonly tree: () => Tree; readonly layout: Layout | undefined };
    readonly parts: Parts;
    readonly render: (nodes: ReadonlyArray<CommandNode<Content, Inline>>) => ReadonlyArray<Out>;
  },
  view: (
    parts: Parts,
  ) => Out | CommandNode<Content, Inline> | ReadonlyArray<Out | CommandNode<Content, Inline>>,
) {
  type Piece = Out | CommandNode<Content, Inline>;
  const isNode = (piece: Piece): piece is CommandNode<Content, Inline> =>
    CommandTree.isCommandNode(piece);
  const piecesOf = (parts: Parts): ReadonlyArray<Piece> => {
    const result = view(parts);
    return isList<Piece>(result) ? result : [result];
  };
  const first = make();
  const learned = piecesOf(first.parts).filter(isNode);
  const second = make({ root: learned, list: first.pass.tree().list });
  const out = piecesOf(second.parts);
  const rendered = second.render(out.filter(isNode));
  let placed = false;
  const children: Out[] = [];
  for (const child of out) {
    if (!isNode(child)) {
      children.push(child);
    } else if (!placed) {
      placed = true;
      children.push(...rendered);
    }
  }
  return { layout: second.pass.layout, children };
}
