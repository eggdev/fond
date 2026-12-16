import type { MenubarOptions } from '@repo/design-system/ui/menu-options';
import { menubar as menubarStyles } from '@repo/design-system/ui/styles/menubar';
import * as MenuFamily from '@repo/design-system/ui/web/internal/menu-family';
import { renderMenu } from '@repo/design-system/ui/web/internal/menu-view';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Menubar as KitMenubar } from 'effect/ui/kit';

/**
 * A bar of menus. One trigger is in the Tab order; Left and Right move between
 * the triggers, and in an open menu they open the next and the previous menu.
 * Hovering a trigger opens its menu once one is open. The menus are not modal
 * and close at once.
 */
export function menubar<M>(h: Html.H<M>, options: MenubarOptions<M>) {
  const { key, className, menus, ...defaults } = options;
  return KitMenubar(h, {
    ...(key === undefined ? {} : { key }),
    props: { modal: false },
    view: (bar) =>
      bar.root(h.div.class(stylex.props(menubarStyles.bar).className, className)).children(
        ...menus.map(({ kind: _kind, value, trigger, triggerClassName, nodes, ...own }) =>
          renderMenu(h, {
            key: `${key ?? 'menubar'}-${value}`,
            modal: false,
            content: {
              className: own.className,
              side: own.side ?? defaults.side,
              align: own.align ?? defaults.align,
              sideOffset: own.sideOffset ?? defaults.sideOffset,
              alignOffset: own.alignOffset ?? defaults.alignOffset,
              collisionPadding: own.collisionPadding ?? defaults.collisionPadding,
            },
            nodes,
            trigger: (parts) =>
              parts.trigger({
                element: h.button
                  .attr('type', 'button')
                  .class(
                    stylex.props(menubarStyles.trigger, parts.open && menubarStyles.open).className,
                    triggerClassName,
                  )
                  .children(trigger),
              }),
            triggerKind: 'button',
            family: MenuFamily.menubarFamily,
          }),
        ),
      ),
  });
}
