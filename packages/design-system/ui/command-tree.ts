import type {
  CommandFilter,
  CommandGroupNode,
  CommandItemNode,
  CommandNode,
} from '@repo/design-system/ui/command-options';
import { Match } from 'effect';

// cmdk's bookkeeping over the tree a view declares: which nodes match a search,
// and the order of the nodes in the page. cmdk sorts by moving nodes (so the
// order stays as sorted when the search is cleared, and a node that comes back
// is put before the next node that is in the page).

const ROOT = 'root';
export const LIST = 'list';

export function isCommandNode(value: unknown): value is CommandNode {
  return (
    typeof value === 'object' &&
    value !== null &&
    'kind' in value &&
    'id' in value &&
    ['item', 'group', 'separator', 'empty'].includes(String(value.kind))
  );
}

export type Tree = {
  /** Nodes the view returns itself, outside the list. */
  readonly root: ReadonlyArray<CommandNode>;
  /** Nodes of the list, or `null` when the view has none. */
  readonly list: ReadonlyArray<CommandNode> | null;
};

type Flat = { readonly node: CommandNode; readonly container: string };

function flatten(tree: Tree): ReadonlyArray<Flat> {
  const out: Flat[] = [];
  const add = (nodes: ReadonlyArray<CommandNode>, container: string) => {
    for (const node of nodes) {
      out.push({ node, container });
      if (node.kind === 'group') {
        add(node.nodes, node.id);
      }
    }
  };
  add(tree.root, ROOT);
  if (tree.list !== null) {
    add(tree.list, LIST);
  }
  return out;
}

export type Resolved = {
  readonly search: string;
  readonly filtering: boolean;
  readonly scores: ReadonlyMap<string, number>;
  readonly groupsShown: ReadonlySet<string>;
  readonly count: number;
  readonly mounted: ReadonlySet<string>;
};

/** Whether a node is in the page: groups always, the rest by what the search leaves. */
function mountedNode(
  node: CommandNode,
  state: {
    readonly filtering: boolean;
    readonly search: string;
    readonly scores: ReadonlyMap<string, number>;
    readonly count: number;
  },
): boolean {
  return Match.value(node).pipe(
    Match.discriminatorsExhaustive('kind')({
      group: () => true,
      item: (n) => n.forceMount || !state.filtering || (state.scores.get(n.id) ?? 0) > 0,
      separator: (n) => n.alwaysRender || state.search === '',
      empty: () => state.count === 0,
    }),
  );
}

export function resolve(
  tree: Tree,
  search: string,
  shouldFilter: boolean,
  filter: CommandFilter,
): Resolved {
  const flat = flatten(tree);
  const filtering = search !== '' && shouldFilter;
  const scores = new Map<string, number>();
  let count = 0;
  for (const { node } of flat) {
    if (node.kind !== 'item') {
      continue;
    }
    if (filtering) {
      const score = node.value ? filter(node.value, search, node.keywords) : 0;
      scores.set(node.id, score);
      if (score > 0) {
        count += 1;
      }
    } else {
      count += 1;
    }
  }
  const matches = (child: CommandNode) => child.kind === 'item' && (scores.get(child.id) ?? 0) > 0;
  const groupsShown = new Set<string>();
  const mounted = new Set<string>();
  for (const { node } of flat) {
    if (mountedNode(node, { filtering, search, scores, count })) {
      mounted.add(node.id);
    }
    if (node.kind === 'group' && (!filtering || node.forceMount || node.nodes.some(matches))) {
      groupsShown.add(node.id);
    }
  }
  return { search, filtering, scores, groupsShown, count, mounted };
}

export function siblingsOf(tree: Tree, container: string): ReadonlyArray<CommandNode> {
  if (container === ROOT) {
    return tree.root;
  }
  if (container === LIST) {
    return tree.list ?? [];
  }
  for (const { node } of flatten(tree)) {
    if (node.kind === 'group' && node.id === container) {
      return node.nodes;
    }
  }
  return [];
}

function containersOf(tree: Tree): ReadonlyArray<string> {
  return [
    ROOT,
    ...(tree.list === null ? [] : [LIST]),
    ...flatten(tree)
      .filter(({ node }) => node.kind === 'group')
      .map(({ node }) => node.id),
  ];
}

/** The page order of the items in `dom`: the list, with each group's items in place. */
export function itemsInOrder(
  tree: Tree,
  dom: ReadonlyArray<string>,
  containers: ReadonlyArray<string> = [ROOT, LIST],
): ReadonlyArray<CommandItemNode> {
  const byId = new Map(flatten(tree).map(({ node }) => [node.id, node] as const));
  const out: CommandItemNode[] = [];
  const walk = (container: string) => {
    const ids = new Set(siblingsOf(tree, container).map((node) => node.id));
    for (const id of dom) {
      const node = ids.has(id) ? byId.get(id) : undefined;
      if (node?.kind === 'item') {
        out.push(node);
      } else if (node?.kind === 'group') {
        walk(node.id);
      }
    }
  };
  for (const container of containers) {
    if (container !== LIST || tree.list !== null) {
      walk(container);
    }
  }
  return out;
}

export function initialDom(tree: Tree, resolved: Resolved): ReadonlyArray<string> {
  const out: string[] = [];
  for (const container of containersOf(tree)) {
    for (const node of siblingsOf(tree, container)) {
      if (resolved.mounted.has(node.id)) {
        out.push(node.id);
      }
    }
  }
  return out;
}

function groupScore(group: CommandGroupNode, resolved: Resolved) {
  let max = 0;
  for (const child of group.nodes) {
    if (child.kind === 'item') {
      max = Math.max(max, resolved.scores.get(child.id) ?? 0);
    }
  }
  return max;
}

/**
 * The order of the nodes in the page after the search changes to `search`:
 * items move to the end of their parent by score, then the groups that match;
 * what no longer matches goes, and what comes back is put before the next
 * sibling that is in the page.
 */
export function nextDom(
  tree: Tree,
  previous: ReadonlyArray<string>,
  search: string,
  shouldFilter: boolean,
  filter: CommandFilter,
): ReadonlyArray<string> {
  const resolved = resolve(tree, search, shouldFilter, filter);
  let dom =
    previous.length > 0
      ? [...previous]
      : [...initialDom(tree, resolve(tree, '', shouldFilter, filter))];
  if (resolved.filtering && tree.list !== null) {
    const move = (id: string) => {
      dom = [...dom.filter((other) => other !== id), id];
    };
    const items = itemsInOrder(tree, dom)
      .filter((item) => !item.disabled)
      .map((item, index) => ({ item, index, score: resolved.scores.get(item.id) ?? 0 }))
      .toSorted((a, b) => b.score - a.score || a.index - b.index);
    for (const { item } of items) {
      move(item.id);
    }
    const groups = flatten(tree)
      .flatMap(({ node }) => (node.kind === 'group' ? [node] : []))
      .map((group, index) => ({ group, index, score: groupScore(group, resolved) }))
      .filter(({ score }) => score > 0)
      .toSorted((a, b) => b.score - a.score || a.index - b.index);
    for (const { group } of groups) {
      move(group.id);
    }
  }
  dom = dom.filter((id) => resolved.mounted.has(id));
  const existing = new Set(dom);
  for (const container of containersOf(tree)) {
    const siblings = siblingsOf(tree, container);
    for (const [position, node] of siblings.entries()) {
      if (!resolved.mounted.has(node.id) || existing.has(node.id)) {
        continue;
      }
      const anchor = siblings.slice(position + 1).find((later) => existing.has(later.id));
      if (anchor === undefined) {
        dom.push(node.id);
      } else {
        dom.splice(dom.indexOf(anchor.id), 0, node.id);
      }
    }
  }
  return dom;
}
