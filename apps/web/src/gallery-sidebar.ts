import * as GallerySidebar from '@repo/application/ui/gallery-sidebar';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import * as WebSidebar from '@repo/design-system/ui/web/sidebar';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronLeft, ChevronRight } from 'lucide';

import { SidebarNavSample } from '@/src/gallery-sidebar-nav';

const layout = stylex.create({
  demo: { display: 'flex', alignItems: 'flex-start', gap: 24, height: 420 },
  nav: { width: 240 },
});
const Demo = Html.component(GallerySidebar.sidebarGallerySpec).make({
  ...GallerySidebar.sidebarGalleryState,
  view: (h, { collapsed, active }) =>
    h.div.class(stylex.props(layout.demo).className).children(
      WebSidebar.sidebar(h, { collapsed, framed: true }).children(
        WebSidebar.sidebarHeader(h).children(WebSidebar.sidebarTitle(h).children('Acme')),
        WebSidebar.sidebarContent(h).children(
          GallerySidebar.sidebarGalleryGroups.map((group, index) =>
            WebSidebar.sidebarGroup(h, { spaced: index > 0 })
              .key(group.label)
              .children(
                !collapsed && WebSidebar.sidebarGroupLabel(h).children(group.label),
                group.items.map((item) =>
                  WebSidebar.sidebarItem(h, {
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
        WebSidebar.sidebarFooter(h).children(
          WebSidebar.sidebarItem(h, {
            label: 'Account',
            icon: GallerySidebar.sidebarGalleryAccountIcon,
            collapsed,
          }),
        ),
      ),
      button(h, {
        variant: 'outline',
        size: 'sm',
        onPress: GallerySidebar.SidebarDemoMessage.ToggledCollapsed(),
      }).children(
        icon(h, { icon: collapsed ? ChevronRight : ChevronLeft, size: 16 }),
        collapsed ? 'Expand' : 'Collapse',
      ),
    ),
});
export function gallerySidebar<M>(h: Html.H<M>) {
  return {
    sidebar: () => Demo(h, { key: 'gallery-sidebar' }),
    'sidebar-nav': () =>
      h.div.class(stylex.props(layout.nav).className).children(SidebarNavSample(h, {})),
  };
}
