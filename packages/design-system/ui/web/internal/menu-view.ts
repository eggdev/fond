import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import type { MenuContentOptions, MenuNode } from '@repo/design-system/ui/menu-nodes';
import type { IconShape } from '@repo/design-system/ui/options';
import { menuParts } from '@repo/design-system/ui/styles/menu-parts';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import * as MenuBehavior from '@repo/design-system/ui/web/internal/menu-behavior';
import { MenuControl } from '@repo/design-system/ui/web/internal/menu-control';
import type { MenuFamily } from '@repo/design-system/ui/web/internal/menu-family';
import { menuWeb } from '@repo/design-system/ui/web/internal/menu-motion.stylex';
import * as Popper from '@repo/design-system/ui/web/internal/popper';
import * as stylex from '@stylexjs/stylex';
import { Match } from 'effect';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

type Element<M, T extends 'div' | 'span' | 'button'> = ReturnType<Html.H<M>[T]['attr']>;
type ControlOptions<M> = Parameters<typeof MenuControl<M>>[1];
type ControlProps<M> = ControlOptions<M>['props'];
/** The kit menu's parts, as the control hands them to its view. */
export type KitParts<M> = Parameters<ControlOptions<M>['view']>[0];

/** The trigger a menu draws, from the parts of its kit menu. */
type TriggerOf<M> = (parts: KitParts<M>) => Element<M, 'button'> | Element<M, 'div'>;

export type MenuRenderOptions<M> = {
  readonly key?: string | undefined;
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined;
  readonly modal?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly content: MenuContentOptions;
  readonly nodes: ReadonlyArray<MenuNode<M>>;
  readonly trigger: TriggerOf<M>;
  /** A context menu opens at the pointer, so its trigger takes no arrow key. */
  readonly triggerKind: 'button' | 'context';
  readonly family: MenuFamily;
};

const stateOf = (open: boolean) => (open ? 'open' : 'closed');

/**
 * Draws one menu: its trigger and its content, with a nested menu for each
 * submenu. The element holding both has no box of its own.
 */
export function renderMenu<M>(h: Html.H<M>, options: MenuRenderOptions<M>) {
  const { family, nodes, content: position } = options;
  const handlers = MenuNodes.handlersOf(nodes);
  const scope = stylex.props(menuParts.scope).className;
  const isModal = options.modal !== false;

  const state = (config: {
    readonly key: string | undefined;
    readonly nodes: ReadonlyArray<MenuNode<M>>;
    readonly props: Omit<ControlProps<M>, 'items'>;
    readonly onOpenChange: ((open: boolean) => M | undefined) | undefined;
    readonly view: (parts: KitParts<M>) => ReturnType<ControlOptions<M>['view']>;
  }) =>
    MenuControl(h, {
      ...(config.key === undefined ? {} : { key: config.key }),
      props: { ...config.props, items: [...MenuNodes.itemsOf(config.nodes)] },
      onEmit: {
        OpenChanged: ({ open }) => config.onOpenChange?.(open),
        Picked: ({ value, checked }) => handlers.get(value)?.(checked),
      },
      view: config.view,
    });

  const icon = (marks: ReadonlyArray<IconShape>, size: number, className?: string) =>
    uiIcon(h, { icon: marks, size, strokeWidth: family.marks.strokeWidth, className });

  const rowMark = (indicator: Element<M, 'span'> | undefined, glyph: View.Content<M>) =>
    h.span
      .class(stylex.props(menuParts.mark).className)
      .children(indicator === undefined ? '' : indicator.children(glyph));

  const popupFor = (parts: KitParts<M>, nested: boolean, className: string | undefined) => {
    const view = { open: parts.open, side: parts.side, align: parts.align, nested };
    return parts.popup(h.div.class(family.popup(view), className)).attrs({
      'data-state': stateOf(parts.open),
      'data-side': Popper.physicalSide(parts.side),
      inert: undefined,
    });
  };

  const shortcutOf = (shortcut: string | undefined) =>
    shortcut === undefined ? undefined : h.span.class(family.shortcut).children(shortcut);

  const dot = () =>
    family.marks.dot === undefined
      ? h.span.class(stylex.props(menuParts.dot).className)
      : icon(family.marks.dot, 8);

  const renderNodes = (
    parts: KitParts<M>,
    list: ReadonlyArray<MenuNode<M>>,
  ): ReadonlyArray<View.Content<M>> =>
    list.flatMap((node, index): ReadonlyArray<View.Content<M>> =>
      Match.value(node).pipe(
        Match.discriminator('kind')('item', (item) => [
          parts
            .item({
              element: h.div.class(
                family.item({
                  marked: item.inset,
                  disabled: item.disabled,
                  destructive: item.destructive,
                }),
                item.className,
              ),
              value: item.value,
            })
            .children(item.label, shortcutOf(item.shortcut)),
        ]),
        Match.discriminator('kind')('checkbox', (checkbox) => [
          parts
            .checkboxItem({
              element: h.div.class(
                family.item({ marked: true, disabled: checkbox.disabled }),
                checkbox.className,
              ),
              value: checkbox.value,
              closeOnClick: true,
            })
            .children(
              rowMark(
                parts.checkboxItemIndicator({ element: h.span, value: checkbox.value }),
                icon(family.marks.check, 16),
              ),
              checkbox.label,
              shortcutOf(checkbox.shortcut),
            ),
        ]),
        Match.discriminator('kind')('radioGroup', (radioGroup) => [
          parts.radioGroup(h.div).children(
            ...radioGroup.nodes.map((radio) =>
              parts
                .radioItem({
                  element: h.div.class(
                    family.item({ marked: true, disabled: radio.disabled }),
                    radio.className,
                  ),
                  value: radio.value,
                  closeOnClick: true,
                })
                .children(
                  rowMark(parts.radioItemIndicator({ element: h.span, value: radio.value }), dot()),
                  radio.label,
                ),
            ),
          ),
        ]),
        Match.discriminator('kind')('label', (label) => [
          h.div.class(family.label(label.inset), label.className).children(label.label),
        ]),
        Match.discriminator('kind')('separator', (separator) => [
          parts.separator(h.div.class(family.separator, separator.className)),
        ]),
        Match.discriminator('kind')('group', (group) => [
          parts
            .group({ element: h.div, group: `group-${index}` })
            .children(...renderNodes(parts, group.nodes)),
        ]),
        Match.discriminator('kind')('sub', (submenu) => [
          state({
            key: `sub-${submenu.value}`,
            nodes: submenu.nodes,
            props: { positionMethod: 'fixed', collisionPadding: 0, parentItem: submenu.value },
            onOpenChange: undefined,
            view: (sub) =>
              h.div.class(scope).children(
                parts
                  .item({
                    element: sub.submenuTrigger(
                      h.div.class(
                        family.item({
                          marked: submenu.inset,
                          disabled: submenu.disabled,
                          open: sub.open,
                        }),
                        submenu.triggerClassName,
                      ),
                    ),
                    value: submenu.value,
                  })
                  .attr('data-state', stateOf(sub.open))
                  .children(
                    submenu.label,
                    icon(family.marks.chevron, 16, stylex.props(menuParts.chevron).className),
                  ),
                sub.mounted &&
                  h.div
                    .class(scope)
                    .children(
                      sub
                        .positioner(h.div.class(Popper.positionerClass()))
                        .children(
                          popupFor(sub, true, submenu.contentClassName).children(
                            ...renderNodes(sub, submenu.nodes),
                          ),
                        ),
                    ),
              ),
          }),
        ]),
        Match.orElse(() => []),
      ),
    );

  const mountedContent = (parts: KitParts<M>) => {
    const view = { open: parts.open, side: parts.side, align: parts.align, nested: false };
    const rows = renderNodes(parts, nodes);
    const popup = popupFor(parts, false, position.className).children(
      ...(family.spring ? [h.div.class(family.motion(view)).children(...rows)] : rows),
    );
    return h.div
      .class(scope)
      .onMount(MenuBehavior.menuSkipDisabled())
      .children(
        isModal && parts.backdrop(h.div.class(stylex.props(menuWeb.backdrop).className)),
        parts.positioner(h.div.class(Popper.positionerClass())).children(popup),
      );
  };

  const contentOf = (parts: KitParts<M>) => (parts.mounted ? mountedContent(parts) : undefined);

  return state({
    key: options.key,
    nodes,
    props: {
      positionMethod: 'fixed',
      collisionPadding: position.collisionPadding ?? 0,
      side: position.side,
      align: position.align ?? family.align,
      sideOffset: position.sideOffset ?? family.sideOffset,
      alignOffset: position.alignOffset ?? family.alignOffset,
      open: options.open,
      defaultOpen: options.defaultOpen,
      modal: options.modal,
      disabled: options.disabled,
      // Radix's menus stay put while the pointer rests: none opens on hover.
      loopFocus: false,
      exitMotion: family.spring,
    },
    onOpenChange: options.onOpenChange,
    view: (parts) => {
      const trigger = options.trigger(parts).attr('data-state', stateOf(parts.open));
      const root = h.div.class(scope);
      return (
        options.triggerKind === 'button' ? root.onMount(MenuBehavior.menuTriggerKeys()) : root
      ).children(trigger, contentOf(parts));
    },
  });
}
