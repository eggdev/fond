import type { IxTreeNode, IxTreeViewOptions } from '@repo/design-system/ui/ix-tree-view-options';
import * as IxTreeViewState from '@repo/design-system/ui/ix-tree-view-state';
import { ixTreeView as ixTreeViewStyles } from '@repo/design-system/ui/styles/ix-tree-view';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixDataWeb } from '@repo/design-system/ui/web/internal/ix-data.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ChevronRight } from 'lucide';

const focusTreeRow = Mount.make(
  'IxTreeViewFocusRow',
  { args: { seq: Schema.Number, index: Schema.Number } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      let { seq } = args;
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.seq === seq) {
            return;
          }
          ({ seq } = next);
          node.querySelectorAll<HTMLElement>('[role="treeitem"]')[next.index]?.focus();
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);

const IxTreeViewControl = Html.component(IxTreeViewState.ixTreeSpec).make({
  init: ($) => ({
    internalOpen: $.props.defaultExpanded ? [...$.props.defaultExpanded] : [],
    internalSel: $.props.defaultSelected ?? null,
    focusId: null,
    focusSeq: 0,
    focusIndex: 0,
  }),
  update: {
    Focused: ($, { id }) => ($.model.focusId === id ? $.model : $.evolve({ focusId: id })),
    Clicked: ($, { id }) => {
      const openList = IxTreeViewState.currentIxTreeOpen($.props, $.model);
      const rows = IxTreeViewState.flattenIxTree($.props.nodes, new Set(openList));
      const at = rows.findIndex((row) => row.node.id === id);
      const row = rows[at];
      const nextOpen = row?.branch ? IxTreeViewState.toggleIxTreeExpanded(openList, id) : undefined;
      let draft = $.evolve({
        ...($.props.selected === undefined ? { internalSel: id } : {}),
        focusId: id,
        focusSeq: (n) => n + 1,
        focusIndex: Math.max(0, at),
        ...(nextOpen !== undefined && $.props.expanded === undefined
          ? { internalOpen: nextOpen }
          : {}),
      }).emit(IxTreeViewState.ixTreeEvents.SelectedChanged({ selected: id }));
      if (nextOpen !== undefined) {
        draft = draft.emit(IxTreeViewState.ixTreeEvents.ExpandedChanged({ expanded: nextOpen }));
      }
      return draft;
    },
    Pressed: ($, { id, key }) => {
      const openList = IxTreeViewState.currentIxTreeOpen($.props, $.model);
      const rows = IxTreeViewState.flattenIxTree($.props.nodes, new Set(openList));
      const action = IxTreeViewState.resolveIxTreeKey(rows, id, key);
      if (action === undefined) {
        return $.model;
      }
      if (action._tag === 'Focus') {
        return $.evolve({
          focusId: action.id,
          focusSeq: (n) => n + 1,
          focusIndex: action.index,
        });
      }
      if (action._tag === 'Toggle') {
        const nextOpen = IxTreeViewState.toggleIxTreeExpanded(openList, action.id);
        const draft = $.props.expanded === undefined ? $.evolve({ internalOpen: nextOpen }) : $;
        return draft.emit(IxTreeViewState.ixTreeEvents.ExpandedChanged({ expanded: nextOpen }));
      }
      const nextOpen = action.toggle
        ? IxTreeViewState.toggleIxTreeExpanded(openList, action.id)
        : undefined;
      let draft = $.evolve({
        ...($.props.selected === undefined ? { internalSel: action.id } : {}),
        ...(nextOpen !== undefined && $.props.expanded === undefined
          ? { internalOpen: nextOpen }
          : {}),
      }).emit(IxTreeViewState.ixTreeEvents.SelectedChanged({ selected: action.id }));
      if (nextOpen !== undefined) {
        draft = draft.emit(IxTreeViewState.ixTreeEvents.ExpandedChanged({ expanded: nextOpen }));
      }
      return draft;
    },
  },
  parts: (p, model) => {
    const openList = IxTreeViewState.currentIxTreeOpen(p.props, model);
    const openSet = new Set(openList);
    const selectedId = IxTreeViewState.currentIxTreeSelected(p.props, model);
    const rows = IxTreeViewState.flattenIxTree(p.props.nodes, openSet);
    return {
      openSet,
      selectedId,
      rows,
      visibleFocusId: IxTreeViewState.visibleIxTreeFocusId(rows, model.focusId, selectedId),
      hintId: p.id('hint'),
      tree: p.part('ul', (ul) =>
        ul.onMount(focusTreeRow({ seq: model.focusSeq, index: model.focusIndex })),
      ),
      item: p.part('div', (div, id: string, at: number) =>
        div
          .on('focus', IxTreeViewState.ixTreeMessage.Focused({ id }))
          .on('click', IxTreeViewState.ixTreeMessage.Clicked({ id }))
          .on(
            'keydown',
            ({ key, meta, ctrl }) =>
              at >= 0 &&
              (IxTreeViewState.ixTreeHandledKeys.has(key) ||
                IxTreeViewState.ixTreeTypeahead(rows, at, key, meta, ctrl) !== undefined)
                ? IxTreeViewState.ixTreeMessage.Pressed({ id, key })
                : undefined,
            { preventDefault: true },
          ),
      ),
    };
  },
});

export function ixTreeView<M>(h: Html.H<M>, options: IxTreeViewOptions<M>) {
  return IxTreeViewControl(h, {
    key: options.key,
    props: {
      nodes: options.nodes,
      ...(options.expanded === undefined ? {} : { expanded: [...options.expanded] }),
      ...(options.defaultExpanded === undefined
        ? {}
        : { defaultExpanded: [...options.defaultExpanded] }),
      ...(options.selected === undefined ? {} : { selected: options.selected }),
      ...(options.defaultSelected === undefined
        ? {}
        : { defaultSelected: options.defaultSelected }),
    },
    onEmit: {
      ExpandedChanged: ({ expanded }) => options.onExpandedChange?.(expanded),
      SelectedChanged: ({ selected }) => options.onSelectedChange?.(selected),
    },
    view: (parts) => {
      const renderNodes = (list: ReadonlyArray<IxTreeNode>, level: number): View.Content<M>[] =>
        list.map((node, index) => {
          const children = node.children ?? [];
          const branch = children.length > 0;
          const open = branch && parts.openSet.has(node.id);
          const isSelected = parts.selectedId === node.id;
          const at = parts.rows.findIndex((row) => row.node.id === node.id);

          const expandedAttr = branch ? (`${open}` as const) : undefined;

          return h.li
            .key(node.id)
            .attrs({ role: 'none' })
            .children(
              parts
                .item(
                  h.div
                    .key('item')
                    .attrs({
                      role: 'treeitem',
                      'aria-level': String(level),
                      'aria-posinset': String(index + 1),
                      'aria-setsize': String(list.length),
                      'aria-expanded': expandedAttr,
                      'aria-selected': isSelected ? 'true' : 'false',
                      'aria-describedby': parts.hintId,
                      tabindex: parts.visibleFocusId === node.id ? '0' : '-1',
                    })
                    .class(
                      stylex.props(
                        ixTreeViewStyles.item,
                        ixDataWeb.treeItem,
                        isSelected && ixTreeViewStyles.itemSelected,
                        isSelected && ixDataWeb.treeItemSelected,
                      ).className,
                    ),
                  node.id,
                  at,
                )
                .children(
                  branch
                    ? h.span
                        .key('caret')
                        .attrs({ 'aria-hidden': 'true' })
                        .class(
                          stylex.props(
                            ixTreeViewStyles.caret,
                            ixDataWeb.caretMotion,
                            open && ixDataWeb.caretOpen,
                          ).className,
                        )
                        .children(icon(h, { icon: ChevronRight, size: 12, strokeWidth: 1.8 }))
                    : h.span.key('caret').class(stylex.props(ixTreeViewStyles.caret).className),
                  h.span
                    .key('label')
                    .class(
                      stylex.props(
                        ixTreeViewStyles.label,
                        ixDataWeb.truncate,
                        isSelected && ixTreeViewStyles.labelSelected,
                      ).className,
                    )
                    .children(node.label),
                  node.meta !== undefined &&
                    h.span
                      .key('meta')
                      .class(stylex.props(ixTreeViewStyles.meta, ixDataWeb.tabular).className)
                      .children(node.meta),
                ),
              branch &&
                open &&
                h.ul
                  .key('group')
                  .attrs({ role: 'group' })
                  .class(
                    stylex.props(ixTreeViewStyles.list, ixDataWeb.treeList, ixTreeViewStyles.group)
                      .className,
                  )
                  .children(renderNodes(children, level + 1)),
            );
        });

      return h.div
        .class(
          stylex.props(ixTreeViewStyles.root, ixDataWeb.cardShadow).className,
          options.className,
        )
        .children(
          parts
            .tree(
              h.ul
                .attrs({ role: 'tree', 'aria-label': options.label })
                .class(stylex.props(ixTreeViewStyles.list, ixDataWeb.treeList).className),
            )
            .children(renderNodes(options.nodes, 1)),
          h.span
            .id(parts.hintId)
            .class(stylex.props(ixDataWeb.srOnly).className)
            .children(
              'Use the arrow keys to move. Right expands a folder, left collapses it or climbs to its parent. Home and End jump to the ends, and typing a letter jumps to the next name starting with it.',
            ),
        );
    },
  });
}
