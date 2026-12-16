import * as Native from '@effect/ui-native/Native';
import * as GallerySidebarNav from '@repo/application/ui/gallery-sidebar-nav';
import { sidebarNav } from '@repo/design-system/ui/native/sidebar-nav';
import * as Theme from '@repo/design-system/ui/native/theme';

/** The SidebarNav sample: the gallery owns the destination and answers New task with one more task. */
export const SidebarNavSample = Native.component({
  ...GallerySidebarNav.sidebarNavSampleSpec,
  reads: Theme.nativeThemeReads,
}).make({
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
