import type { CommandNode, CommandParts } from '@repo/design-system/ui/command-options';
import type { CommandConfig, CommandStore } from '@repo/design-system/ui/command-state';
import * as CommandState from '@repo/design-system/ui/command-state';
import type { Tree } from '@repo/design-system/ui/command-tree';
import * as CommandTree from '@repo/design-system/ui/command-tree';
import { command as styles } from '@repo/design-system/ui/styles/command';
import { icon } from '@repo/design-system/ui/web/icon';
import { commandReveal } from '@repo/design-system/ui/web/internal/command-reveal';
import * as stylex from '@stylexjs/stylex';
import { Match } from 'effect';
import type { Component, View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Search } from 'lucide';

type RootArgs = {
  readonly key: (payload: Html.KeyPayload) => typeof CommandState.commandMessage.Type | undefined;
  readonly value: string;
  readonly search: string;
};
export const Control = Html.component(CommandState.commandSpec).make({
  ...CommandState.commandState,
  parts: (p, model) => ({
    search: model.search,
    value: p.props.value ?? model.value,
    dom: model.dom,
    baseId: p.id('cmdk'),
    root: p.part('div', (b, args: RootArgs) =>
      b
        .on('keydown', args.key, { preventDefault: true })
        .onMount(commandReveal({ value: args.value, search: args.search })),
    ),
    input: p.part('input', (b, compute: (search: string) => ReadonlyArray<string>) =>
      b.on('input', ({ value }) =>
        CommandState.commandMessage.Searched({ search: value, dom: compute(value) }),
      ),
    ),
    item: p.part('div', (b, value: string, disabled: boolean) =>
      disabled
        ? b
        : b
            .on('pointermove', CommandState.commandMessage.Highlighted({ value }))
            .on('click', CommandState.commandMessage.Chosen({ value })),
    ),
  }),
});
export type Parts = Component.Headless.Parts<typeof Control>;
type Div<M> = ReturnType<Html.H<M>['div']['attr']>;
type Span<M> = ReturnType<Html.H<M>['span']['attr']>;
/** What a builder's `children` takes: elements and text. */
export type WebChild<M> = View.Content<M> | string | false | null | undefined;
export type WebCommandParts<M> = CommandParts<M, Div<M>, Div<M>, Span<M>, WebChild<M>>;
type WebNode<M> = CommandNode<WebChild<M>>;

/** The page a command's parts read from. */
const storeOf = (parts: Parts): CommandStore => ({
  search: parts.search,
  value: parts.value,
  dom: parts.dom,
  baseId: parts.baseId,
});

type Group<M> = Extract<WebNode<M>, { readonly kind: 'group' }>;

/**
 * One pass of a command's view: the parts the caller's `view` gets, and how
 * the nodes it declares render.
 */
export function commandPart<M>(
  h: Html.H<M>,
  parts: Parts,
  config: CommandConfig<M>,
  dialog: boolean,
) {
  return (known: Tree | undefined) => {
    const pass = CommandState.commandPass<M, WebChild<M>>(storeOf(parts), config, known);
    const { layout } = pass;
    const selected = layout?.selectedValue ?? '';
    const renderGroup = (
      node: Group<M>,
      afterShown: boolean,
      inner: ReadonlyArray<View.Content<M>>,
    ) => {
      const headingId = `${parts.baseId}-group-${node.id}-heading`;
      const shown = layout?.resolved.groupsShown.has(node.id) ?? false;
      const titled =
        node.heading !== undefined &&
        node.heading !== null &&
        node.heading !== false &&
        node.heading !== '';
      return h.div
        .key(node.id)
        .class(
          stylex.props(styles.group, dialog && styles.groupDialog, afterShown && styles.groupAfter)
            .className,
          node.className,
        )
        .attrs({ role: 'presentation', 'data-value': node.value, hidden: shown ? undefined : '' })
        .children(
          titled &&
            h.div
              .class(stylex.props(styles.heading).className)
              .attrs({ 'aria-hidden': 'true', id: headingId })
              .children(node.heading),
          h.div
            .attrs({ role: 'group', 'aria-labelledby': titled ? headingId : undefined })
            .children(...inner),
        );
    };
    const renderNode = (node: WebNode<M>): View.Content<M> | null =>
      Match.value(node).pipe(
        Match.discriminator('kind')('item', (item) => {
          const active = item.value === selected;
          return parts
            .item(
              h.div
                .key(item.id)
                .class(
                  stylex.props(
                    styles.item,
                    dialog && styles.itemDialog,
                    active && styles.selected,
                    item.disabled && styles.disabled,
                  ).className,
                  item.className,
                )
                .attrs({
                  id: layout?.itemId(item),
                  role: 'option',
                  'aria-disabled': item.disabled ? 'true' : 'false',
                  'aria-selected': active ? 'true' : 'false',
                  'data-disabled': String(item.disabled),
                  'data-selected': String(active),
                  'data-value': item.value,
                }),
              item.value,
              item.disabled,
            )
            .children(...item.children);
        }),
        Match.discriminator('kind')('separator', (separator) =>
          h.div
            .key(separator.id)
            .class(stylex.props(styles.separator).className, separator.className)
            .attr('aria-hidden', 'true'),
        ),
        Match.discriminator('kind')('empty', (empty) =>
          h.div
            .key(empty.id)
            .class(stylex.props(styles.empty).className, empty.className)
            .attr('role', 'presentation')
            .children(...empty.children),
        ),
        Match.orElse(() => null),
      );
    const renderNodes = (nodes: ReadonlyArray<WebNode<M>>): View.Content<M>[] => {
      if (layout === undefined) {
        return [];
      }
      let afterShown = false;
      const out: View.Content<M>[] = [];
      for (const node of layout.rendered(nodes)) {
        if (node.kind === 'group') {
          out.push(renderGroup(node, dialog && afterShown, renderNodes(node.nodes)));
          afterShown ||= layout.resolved.groupsShown.has(node.id);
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
    const c: WebCommandParts<M> = {
      search: parts.search,
      value: selected,
      iconSize,
      input: (options = {}) =>
        h.div.class(stylex.props(styles.inputRow).className).children(
          icon(h, {
            icon: Search,
            size: iconSize,
            className: stylex.props(styles.glyph).className,
          }),
          parts.input(
            h.input
              .class(
                stylex.props(styles.input, dialog && styles.inputDialog).className,
                options.className,
              )
              .attrs({
                id: `${parts.baseId}-input`,
                type: 'text',
                role: 'combobox',
                autocomplete: 'off',
                autocorrect: 'off',
                spellcheck: 'false',
                placeholder: options.placeholder,
                'aria-autocomplete': 'list',
                'aria-expanded': 'true',
                'aria-controls': `${parts.baseId}-list`,
                'aria-labelledby': `${parts.baseId}-label`,
                'aria-activedescendant': layout?.selectedId,
              })
              .value(parts.search),
            pass.compute,
          ),
        ),
      list: (options = {}, ...children) => {
        const own = children.filter((child): child is WebNode<M> =>
          CommandTree.isCommandNode(child),
        );
        pass.listed(own);
        return h.div
          .class(stylex.props(styles.list).className, options.className)
          .attrs({
            id: `${parts.baseId}-list`,
            role: 'listbox',
            tabindex: '-1',
            'aria-label': 'Suggestions',
            'aria-activedescendant': layout?.selectedId,
          })
          .children(
            ...children.filter((child): child is WebChild<M> => !CommandTree.isCommandNode(child)),
            ...renderNodes(own),
          );
      },
      label: (options = {}) =>
        h.span.class(stylex.props(styles.label).className, options.className),
      empty: pass.nodes.empty,
      group: pass.nodes.group,
      item: pass.nodes.item,
      separator: pass.nodes.separator,
    };
    return { pass, parts: c, render: renderNodes };
  };
}
