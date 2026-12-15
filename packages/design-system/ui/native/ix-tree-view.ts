import { LayoutAnimation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxTreeNode, IxTreeViewOptions } from '@repo/design-system/ui/ix-tree-view-options';
import * as IxTreeViewState from '@repo/design-system/ui/ix-tree-view-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixTreeView as ixTreeViewStyles } from '@repo/design-system/ui/native/styles/ix-tree-view';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';
import { ChevronRight } from 'lucide';

const IxTreeViewControl = Native.component({
  ...IxTreeViewState.ixTreeSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => ({
    internalOpen: $.props.defaultExpanded ? [...$.props.defaultExpanded] : [],
    internalSel: $.props.defaultSelected ?? null,
    focusId: null,
    focusSeq: 0,
    focusIndex: 0,
  }),
  update: {
    Focused: ($) => $.model,
    Pressed: ($) => $.model,
    Clicked: ($, { id }) => {
      const openList = IxTreeViewState.currentIxTreeOpen($.props, $.model);
      const rows = IxTreeViewState.flattenIxTree($.props.nodes, new Set(openList));
      const row = rows.find((item) => item.node.id === id);
      const nextOpen = row?.branch ? IxTreeViewState.toggleIxTreeExpanded(openList, id) : undefined;
      const draft = $.evolve({
        ...($.props.selected === undefined ? { internalSel: id } : {}),
        ...(nextOpen !== undefined && $.props.expanded === undefined
          ? { internalOpen: nextOpen }
          : {}),
      }).emit(IxTreeViewState.ixTreeEvents.SelectedChanged({ selected: id }));
      if (nextOpen === undefined) {
        return draft;
      }
      const step = draft.emit(IxTreeViewState.ixTreeEvents.ExpandedChanged({ expanded: nextOpen }));
      return $.reads.theme.reducedMotion ? step : step.viewTransition([LayoutAnimation.spring]);
    },
  },
  parts: (p, model) => {
    const openList = IxTreeViewState.currentIxTreeOpen(p.props, model);
    return {
      openSet: new Set(openList),
      selectedId: IxTreeViewState.currentIxTreeSelected(p.props, model),
      item: p.part(
        'view',
        (view, id: string, label: string, selected: boolean, branch: boolean, open: boolean) =>
          Pressable({ view }, { onPress: IxTreeViewState.ixTreeMessage.Clicked({ id }) })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', label)
            .prop('accessibilityState', branch ? { selected, expanded: open } : { selected }),
      ),
    };
  },
});

export function ixTreeView<M>(h: ThemedH<M>, options: IxTreeViewOptions<M>) {
  const styles = ixTreeViewStyles(h.reads.theme);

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
      const renderNodes = (
        list: ReadonlyArray<IxTreeNode>,
      ): Exclude<View.Content<M>, View.Text>[] =>
        list.map((node) => {
          const children = node.children ?? [];
          const branch = children.length > 0;
          const open = branch && parts.openSet.has(node.id);
          const isSelected = parts.selectedId === node.id;

          return h.view.key(node.id).children(
            parts
              .item(h.view, node.id, node.label, isSelected, branch, open)
              .style({
                ...styles.item.view,
                ...(isSelected && styles.itemSelected.view),
              })
              .children(
                branch
                  ? h.view
                      .key('caret')
                      .style({
                        ...styles.caret.view,
                        transform: [{ rotate: open ? '90deg' : '0deg' }],
                      })
                      .children(
                        icon(h, {
                          icon: ChevronRight,
                          size: 12,
                          strokeWidth: 1.8,
                          color: h.reads.theme.fgMuted,
                        }),
                      )
                  : h.view.key('caret').style(styles.caret.view),
                h.text
                  .key('label')
                  .prop('numberOfLines', 1)
                  .style({
                    ...styles.label.text,
                    ...(isSelected && styles.labelSelected.text),
                  })
                  .children(node.label),
                node.meta !== undefined &&
                  h.text.key('meta').style(styles.meta.text).children(node.meta),
              ),
            branch &&
              open &&
              h.view.key('group').style(styles.group.view).children(renderNodes(children)),
          );
        });

      return h.view
        .prop('accessibilityLabel', options.label)
        .style(styles.root.view)
        .children(renderNodes(options.nodes));
    },
  });
}
