import * as Native from '@effect/ui-native/Native';
import * as GallerySidebar from '@repo/application/ui/gallery-sidebar';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeSidebar from '@repo/design-system/ui/native/sidebar';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

import { SidebarNavSample } from '@/src/gallery-sidebar-nav';

/** The sidebar is 240 points wide and its toggle sits beside it, wrapping below on a narrow screen. */
const layout = {
  flexDirection: 'row',
  flexWrap: 'wrap',
  alignItems: 'flex-start',
  gap: 24,
} as const;
const frame = { height: 420 } as const;
const Demo = Native.component({
  ...GallerySidebar.sidebarGallerySpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...GallerySidebar.sidebarGalleryState,
  view: (h, { collapsed, active }) => {
    const label = collapsed ? 'Expand' : 'Collapse';
    return h.view.style(layout).children(
      h.view.style(frame).children(
        NativeSidebar.sidebar(h, { collapsed, framed: true }).children(
          NativeSidebar.sidebarHeader(h).children(NativeSidebar.sidebarTitle(h).children('Acme')),
          NativeSidebar.sidebarContent(h).children(
            GallerySidebar.sidebarGalleryGroups.map((group, index) =>
              NativeSidebar.sidebarGroup(h, { spaced: index > 0 })
                .key(group.label)
                .children(
                  !collapsed && NativeSidebar.sidebarGroupLabel(h).children(group.label),
                  group.items.map((item) =>
                    NativeSidebar.sidebarItem(h, {
                      key: item.id,
                      icon: item.icon,
                      label: item.label,
                      active: active === item.id,
                      collapsed,
                      href: `#${item.id}`,
                      onPress: GallerySidebar.SidebarDemoMessage.ChoseItem({ id: item.id }),
                    }),
                  ),
                ),
            ),
          ),
          NativeSidebar.sidebarFooter(h).children(
            NativeSidebar.sidebarItem(h, {
              label: 'Account',
              icon: GallerySidebar.sidebarGalleryAccountIcon,
              collapsed,
            }),
          ),
        ),
      ),
      button(h, {
        variant: 'outline',
        size: 'sm',
        label,
        onPress: GallerySidebar.SidebarDemoMessage.ToggledCollapsed(),
      }),
    );
  },
});
export function gallerySidebar<M>(h: ThemedH<M>) {
  return {
    sidebar: () => Demo(h, { key: 'gallery-sidebar' }),
    'sidebar-nav': () => SidebarNavSample(h, {}),
  };
}
