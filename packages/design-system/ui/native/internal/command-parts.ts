import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { CommandNode, CommandParts } from '@repo/design-system/ui/command-options';
import type { CommandConfig, CommandStore } from '@repo/design-system/ui/command-state';
import * as CommandState from '@repo/design-system/ui/command-state';
import type { Tree } from '@repo/design-system/ui/command-tree';
import * as CommandTree from '@repo/design-system/ui/command-tree';
import { icon } from '@repo/design-system/ui/native/icon';
import { command } from '@repo/design-system/ui/native/styles/command';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Match } from 'effect';
import type { Component, View } from 'effect/ui';
import { Search } from 'lucide';

export const Control = Native.component({
  ...CommandState.commandSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...CommandState.commandState,
  parts: (p, model) => ({
    search: model.search,
    value: p.props.value ?? model.value,
    dom: model.dom,
    baseId: p.id('cmdk'),
    input: p.part('input', (b, compute: (search: string) => ReadonlyArray<string>) =>
      b.on('input', ({ value }) =>
        CommandState.commandMessage.Searched({ search: value, dom: compute(value) }),
      ),
    ),
    item: p.part('view', (b, value: string, disabled: boolean) =>
      disabled
        ? b
        : Pressable({ view: b }, { onPress: CommandState.commandMessage.Chosen({ value }) }),
    ),
  }),
});
export type Parts = Component.Headless.Parts<typeof Control>;
type Box<M> = ReturnType<ThemedH<M>['view']['attr']>;
type Text<M> = ReturnType<ThemedH<M>['text']['attr']>;
type Scroll<M> = ReturnType<ThemedH<M>['scroll']['attr']>;
/** What a text builder's `children` takes: elements and text. */
export type NativeInline<M> = View.Content<M> | string | false | null | undefined;
export type NativeCommandParts<M> = CommandParts<
  M,
  Box<M>,
  Scroll<M>,
  Text<M>,
  Native.NoTextInput<M>,
  NativeInline<M>
>;

const storeOf = (parts: Parts): CommandStore => ({
  search: parts.search,
  value: parts.value,
  dom: parts.dom,
  baseId: parts.baseId,
});

type NativeNode<M> = CommandNode<Native.NoTextInput<M>, NativeInline<M>>;
type Group<M> = Extract<NativeNode<M>, { readonly kind: 'group' }>;

/**
 * One pass of a command's view: the parts the caller's `view` gets, and how
 * the nodes it declares render. A press selects an item; there is no pointer
 * to highlight with, so the highlight follows the last selection.
 */
export function commandPart<M>(
  h: ThemedH<M>,
  parts: Parts,
  config: CommandConfig<M>,
  dialog: boolean,
) {
  const s = command(h.reads.theme);
  return (known: Tree | undefined) => {
    const pass = CommandState.commandPass<M, Native.NoTextInput<M>, NativeInline<M>>(
      storeOf(parts),
      config,
      known,
    );
    const { layout } = pass;
    const selected = layout?.selectedValue ?? '';
    const renderGroup = (
      node: Group<M>,
      afterShown: boolean,
      inner: ReadonlyArray<Native.NoTextInput<M>>,
    ) => {
      const titled =
        node.heading !== undefined &&
        node.heading !== null &&
        node.heading !== false &&
        node.heading !== '';
      return h.view
        .key(node.id)
        .style({
          ...s.group.view,
          ...(dialog && s.groupDialog.view),
          ...(afterShown && s.groupAfter.view),
        })
        .children(
          titled &&
            h.text
              .prop('accessibilityRole', 'header')
              .style({ ...s.heading.view, ...s.heading.text })
              .children(node.heading),
          ...inner,
        );
    };
    const renderNode = (node: NativeNode<M>): Native.NoTextInput<M> | null =>
      Match.value(node).pipe(
        Match.discriminator('kind')('item', (item) => {
          const active = item.value === selected;
          return parts
            .item(
              h.view
                .key(item.id)
                .prop('accessible', true)
                .prop('accessibilityRole', 'menuitem')
                .prop('accessibilityState', { selected: active, disabled: item.disabled })
                .style({
                  ...s.item.view,
                  ...(dialog && s.itemDialog.view),
                  ...(active && s.selected.view),
                  ...(item.disabled && s.disabled.view),
                }),
              item.value,
              item.disabled,
            )
            .children(...item.children);
        }),
        Match.discriminator('kind')('separator', (separator) =>
          h.view.key(separator.id).style(s.separator.view),
        ),
        Match.discriminator('kind')('empty', (empty) =>
          h.text
            .key(empty.id)
            .style({ ...s.empty.view, ...s.empty.text })
            .children(...empty.children),
        ),
        Match.orElse(() => null),
      );
    const renderNodes = (nodes: ReadonlyArray<NativeNode<M>>): Native.NoTextInput<M>[] => {
      if (layout === undefined) {
        return [];
      }
      let afterShown = false;
      const out: Native.NoTextInput<M>[] = [];
      for (const node of layout.rendered(nodes)) {
        if (node.kind === 'group') {
          const shown = layout.resolved.groupsShown.has(node.id);
          if (shown) {
            out.push(renderGroup(node, dialog && afterShown, renderNodes(node.nodes)));
          }
          afterShown ||= shown;
        } else {
          const rendered = renderNode(node);
          if (rendered !== null) {
            out.push(rendered);
          }
        }
      }
      return out;
    };
    const iconSize = dialog ? 20 : 16;
    const c: NativeCommandParts<M> = {
      search: parts.search,
      value: selected,
      iconSize,
      input: (options = {}) =>
        h.view.style(s.inputRow.view).children(
          h.view
            .prop('accessibilityElementsHidden', true)
            .style(s.glyph.view)
            .children(icon(h, { icon: Search, size: iconSize })),
          parts.input(
            h.input
              .prop('placeholder', options.placeholder)
              .prop('placeholderTextColor', s.input.placeholderTextColor)
              .prop('accessibilityLabel', options.placeholder ?? 'Search')
              .prop('autoCorrect', false)
              .prop('autoCapitalize', 'none')
              .prop('returnKeyType', 'search')
              .style({ ...s.input.view, ...s.input.text, ...(dialog && s.inputDialog.view) })
              .value(parts.search),
            pass.compute,
          ),
        ),
      list: (_options, ...children) => {
        const own = children.filter((child): child is NativeNode<M> =>
          CommandTree.isCommandNode(child),
        );
        pass.listed(own);
        return h.scroll
          .prop('keyboardShouldPersistTaps', 'handled')
          .prop('accessibilityRole', 'list')
          .style(s.list.view)
          .children(
            ...children.filter(
              (child): child is Native.NoTextInput<M> => !CommandTree.isCommandNode(child),
            ),
            ...renderNodes(own),
          );
      },
      label: () => h.text.style({ ...s.label.view, ...s.label.text }),
      empty: pass.nodes.empty,
      group: pass.nodes.group,
      item: pass.nodes.item,
      separator: pass.nodes.separator,
    };
    return { pass, parts: c, render: renderNodes };
  };
}
