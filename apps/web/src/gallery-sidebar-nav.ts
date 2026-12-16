import * as GallerySidebarNav from '@repo/application/ui/gallery-sidebar-nav';
import { sidebarNav } from '@repo/design-system/ui/web/sidebar-nav';
import { Html } from 'effect/ui/html';

/** The SidebarNav sample: the gallery owns the destination and answers New task with one more task. */
export const SidebarNavSample = Html.component(GallerySidebarNav.sidebarNavSampleSpec).make({
  ...GallerySidebarNav.sidebarNavSampleState,
  view: (h, model) =>
    sidebarNav(h, {
      key: 'gallery-sidebar-nav',
      workspace: GallerySidebarNav.sidebarNavWorkspace(model),
      onWorkspace: () => GallerySidebarNav.sidebarNavSampleMessage.SwitchedWorkspace(),
      sections: GallerySidebarNav.sidebarNavSections(model),
      active: model.active,
      onNavigate: (key) => GallerySidebarNav.sidebarNavSampleMessage.Went({ key }),
      onAdd: (key) => GallerySidebarNav.sidebarNavSampleMessage.Added({ key }),
      action: { label: 'New task', onPress: GallerySidebarNav.sidebarNavSampleMessage.AddedTask() },
    }),
});
