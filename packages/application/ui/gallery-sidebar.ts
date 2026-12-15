import type { Update } from '@repo/application/ui/update';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';
import * as Icons from 'lucide';

export const SidebarDemoMessage = UiSchema.TaggedEnum({
  ToggledCollapsed: {},
  ChoseItem: { id: Schema.String },
});
export const sidebarGallerySpec = {
  name: 'GallerySidebar',
  model: Schema.Struct({ collapsed: Schema.Boolean, active: Schema.String }),
  message: SidebarDemoMessage,
} as const;
const def = Component.define(sidebarGallerySpec);
/** The demo starts expanded with Activity current; Collapse folds the sidebar to its icon rail. */
export const sidebarGalleryState = {
  init: () => ({ collapsed: false, active: 'activity' }),
  update: ($: Update<typeof def>, message: typeof SidebarDemoMessage.Type) =>
    message._tag === 'ToggledCollapsed'
      ? $.evolve({ collapsed: !$.model.collapsed })
      : $.evolve({ active: message.id }),
};

/** The groups of the demo sidebar, each a label over its items. */
export const sidebarGalleryGroups = [
  {
    label: 'Workspace',
    items: [
      { id: 'activity', label: 'Activity', icon: Icons.Activity },
      { id: 'calendar', label: 'Calendar', icon: Icons.Calendar },
      { id: 'search', label: 'Search', icon: Icons.Search },
    ],
  },
  {
    label: 'Library',
    items: [
      { id: 'documents', label: 'Documents', icon: Icons.FileText },
      { id: 'starred', label: 'Starred', icon: Icons.Star },
    ],
  },
] as const;
export const sidebarGalleryAccountIcon = Icons.Star;
