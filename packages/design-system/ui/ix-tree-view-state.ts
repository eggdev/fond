import type { IxTreeNode } from '@repo/design-system/ui/ix-tree-view-options';
import { Match, Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export type IxTreeRow = {
  readonly node: IxTreeNode;
  readonly level: number;
  readonly parentId: string | null;
  readonly posinset: number;
  readonly setsize: number;
  readonly branch: boolean;
  readonly open: boolean;
};

export const ixTreeNodeSchema: Schema.Codec<IxTreeNode> = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  meta: Schema.optional(Schema.String),
  children: Schema.optional(Schema.Array(Schema.suspend(() => ixTreeNodeSchema))),
});

export const ixTreeMessage = UiSchema.TaggedEnum({
  Clicked: { id: Schema.String },
  Pressed: { id: Schema.String, key: Schema.String },
  Focused: { id: Schema.String },
});

export const ixTreeEvents = UiSchema.TaggedEnum({
  ExpandedChanged: { expanded: Schema.Array(Schema.String) },
  SelectedChanged: { selected: Schema.String },
});

export const ixTreeSpec = {
  name: 'IxTreeView',
  props: Schema.Struct({
    nodes: Schema.Array(ixTreeNodeSchema),
    expanded: Schema.optional(Schema.Array(Schema.String)),
    defaultExpanded: Schema.optional(Schema.Array(Schema.String)),
    selected: Schema.optional(Schema.NullOr(Schema.String)),
    defaultSelected: Schema.optional(Schema.NullOr(Schema.String)),
  }),
  model: Schema.Struct({
    internalOpen: Schema.Array(Schema.String),
    internalSel: Schema.NullOr(Schema.String),
    focusId: Schema.NullOr(Schema.String),
    focusSeq: Schema.Number,
    focusIndex: Schema.Number,
  }),
  message: ixTreeMessage,
  events: ixTreeEvents,
} as const;

export type IxTreeProps = typeof ixTreeSpec.props.Type;
export type IxTreeModel = typeof ixTreeSpec.model.Type;

export const ixTreeHandledKeys = new Set([
  'ArrowDown',
  'ArrowUp',
  'ArrowRight',
  'ArrowLeft',
  'Home',
  'End',
  'Enter',
  ' ',
]);

export function flattenIxTree(
  nodes: ReadonlyArray<IxTreeNode>,
  openSet: ReadonlySet<string>,
  level = 1,
  parentId: string | null = null,
  out: IxTreeRow[] = [],
): IxTreeRow[] {
  for (const [index, node] of nodes.entries()) {
    const children = node.children ?? [];
    const branch = children.length > 0;
    const open = branch && openSet.has(node.id);
    out.push({
      node,
      level,
      parentId,
      posinset: index + 1,
      setsize: nodes.length,
      branch,
      open,
    });
    if (open) {
      flattenIxTree(children, openSet, level + 1, node.id, out);
    }
  }
  return out;
}

export function ixTreeTypeahead(
  rows: ReadonlyArray<IxTreeRow>,
  at: number,
  key: string,
  meta: boolean,
  ctrl: boolean,
): IxTreeRow | undefined {
  if (key.length !== 1 || meta || ctrl) {
    return undefined;
  }
  const letter = key.toLowerCase();
  if (letter === ' ') {
    return undefined;
  }
  for (let step = 1; step <= rows.length; step += 1) {
    const candidate = rows[(at + step) % rows.length];
    if (candidate?.node.label.toLowerCase().startsWith(letter)) {
      return candidate;
    }
  }
  return undefined;
}

export function currentIxTreeOpen(props: IxTreeProps, model: IxTreeModel): ReadonlyArray<string> {
  return props.expanded ?? model.internalOpen;
}

export function currentIxTreeSelected(props: IxTreeProps, model: IxTreeModel): string | null {
  return props.selected === undefined ? model.internalSel : props.selected;
}

export function toggleIxTreeExpanded(openList: ReadonlyArray<string>, id: string): string[] {
  return openList.includes(id) ? openList.filter((item) => item !== id) : [...openList, id];
}

export function visibleIxTreeFocusId(
  rows: ReadonlyArray<IxTreeRow>,
  focusId: string | null,
  selectedId: string | null,
): string | null {
  if (focusId !== null && rows.some((row) => row.node.id === focusId)) {
    return focusId;
  }
  return rows.find((row) => row.node.id === selectedId)?.node.id ?? rows[0]?.node.id ?? null;
}

export type IxTreeKeyAction =
  | { readonly _tag: 'Focus'; readonly id: string; readonly index: number }
  | { readonly _tag: 'Toggle'; readonly id: string }
  | { readonly _tag: 'Activate'; readonly id: string; readonly toggle: boolean };

const focusAction = (targetId: string, index: number): IxTreeKeyAction => ({
  _tag: 'Focus',
  id: targetId,
  index,
});

export function resolveIxTreeKey(
  rows: ReadonlyArray<IxTreeRow>,
  id: string,
  key: string,
): IxTreeKeyAction | undefined {
  const at = rows.findIndex((row) => row.node.id === id);
  const row = rows[at];
  if (row === undefined) {
    return undefined;
  }
  const toggleAction = (): IxTreeKeyAction => ({ _tag: 'Toggle', id });
  const activateAction = (toggle: boolean): IxTreeKeyAction => ({
    _tag: 'Activate',
    id,
    toggle,
  });
  const focusAt = (index: number): IxTreeKeyAction | undefined => {
    const target = rows[index];
    return target === undefined ? undefined : focusAction(target.node.id, index);
  };
  return Match.value(key).pipe(
    Match.when('ArrowDown', () => focusAt(at + 1)),
    Match.when('ArrowUp', () => focusAt(at - 1)),
    Match.when('ArrowRight', () => {
      if (row.branch && !row.open) {
        return toggleAction();
      }
      return row.open ? focusAt(at + 1) : undefined;
    }),
    Match.when('ArrowLeft', () => {
      if (row.open) {
        return toggleAction();
      }
      const { parentId } = row;
      if (parentId === null) {
        return;
      }
      const parentIndex = rows.findIndex((item) => item.node.id === parentId);
      return parentIndex === -1 ? undefined : focusAction(parentId, parentIndex);
    }),
    Match.when('Home', () => focusAt(0)),
    Match.when('End', () => focusAt(rows.length - 1)),
    Match.whenOr('Enter', ' ', () => activateAction(row.branch)),
    Match.orElse(() => {
      const found = ixTreeTypeahead(rows, at, key, false, false);
      const index =
        found === undefined ? -1 : rows.findIndex((item) => item.node.id === found.node.id);
      return found === undefined || index === -1 ? undefined : focusAction(found.node.id, index);
    }),
  );
}
