import type { MenubarOptions } from '@repo/design-system/ui/menu-options';
import { renderMenuSheet } from '@repo/design-system/ui/native/internal/menu-sheet';
import { menubar as menubarStyles } from '@repo/design-system/ui/native/styles/menubar';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/**
 * A bar of menus. A press on one of its items opens that menu as a sheet over
 * a modal; there is no pointer to hover, so the menus open one at a time.
 */
export function menubar<M>(h: ThemedH<M>, options: MenubarOptions<M>) {
  return h.view
    .prop('accessibilityRole', 'menubar')
    .style(menubarStyles(h.reads.theme).bar.view)
    .children(
      ...options.menus.map((menu) =>
        renderMenuSheet(h, {
          key: `${options.key ?? 'menubar'}-${menu.value}`,
          nodes: menu.nodes,
          label: menu.trigger,
          trigger: 'bar',
        }),
      ),
    );
}
