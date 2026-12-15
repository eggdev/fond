import type { Update } from '@repo/application/ui/update';
import { sidebarNavIcons } from '@repo/design-system/ui/sidebar-nav-icons';
import type { SidebarNavSection } from '@repo/design-system/ui/sidebar-nav-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

/** The gallery's ice-cream workspaces: the switcher moves between them on both hosts. */
const sidebarNavWorkspaces = [
  { name: 'Creamery Ops', detail: 'Production workspace' },
  { name: 'Gelato Lab', detail: 'Test kitchen' },
] as const;

export const sidebarNavSampleMessage = UiSchema.TaggedEnum({
  Went: { key: Schema.String },
  AddedTask: {},
  Added: { key: Schema.String },
  SwitchedWorkspace: {},
});
export const sidebarNavSampleSpec = {
  name: 'GallerySidebarNav',
  model: Schema.Struct({
    active: Schema.String,
    tasks: Schema.Number,
    suppliers: Schema.Number,
    workspace: Schema.Number,
  }),
  message: sidebarNavSampleMessage,
} as const;
type Model = typeof sidebarNavSampleSpec.model.Type;

const definition = Component.define(sidebarNavSampleSpec);
const update = definition.update({
  Went: ($, { key }) => $.evolve({ active: key }),
  AddedTask: ($) => $.evolve({ active: 'tasks', tasks: $.model.tasks + 1 }),
  // The quick-add answers with one more supplier, so a press shows on the row.
  Added: ($, { key }) =>
    key === 'spaces' ? $.evolve({ suppliers: $.model.suppliers + 1 }) : $.model,
  SwitchedWorkspace: ($) =>
    $.evolve({ workspace: ($.model.workspace + 1) % sidebarNavWorkspaces.length }),
});

export const sidebarNavSampleState = {
  init: (): Model => ({ active: 'tasks', tasks: 4, suppliers: 12, workspace: 0 }),
  update: ($: Update<typeof definition>, message: typeof sidebarNavSampleMessage.Type) =>
    update($, message),
};

/** The workspace the sample's header names. */
export const sidebarNavWorkspace = (model: Model) =>
  sidebarNavWorkspaces[model.workspace] ?? sidebarNavWorkspaces[0];

/** The sections the sample draws, with the live task count. */
export const sidebarNavSections = (model: Model): ReadonlyArray<SidebarNavSection> => [
  {
    label: 'Workspace',
    items: [
      { key: 'activity', label: 'Home', icon: sidebarNavIcons.activity },
      { key: 'tasks', label: 'Agent tasks', icon: sidebarNavIcons.tasks, count: model.tasks },
      { key: 'dashboard', label: 'Inbox', icon: sidebarNavIcons.dashboard },
    ],
  },
  {
    label: 'Objects',
    items: [
      {
        key: 'spaces',
        label: 'Suppliers',
        icon: sidebarNavIcons.spaces,
        count: model.suppliers,
        addLabel: 'Add supplier',
      },
      { key: 'analytics', label: 'Inventory', icon: sidebarNavIcons.analytics },
    ],
  },
];
