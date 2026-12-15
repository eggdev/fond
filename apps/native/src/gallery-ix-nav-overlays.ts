import * as Native from '@effect/ui-native/Native';
import type { IxCommandItem } from '@repo/design-system/ui/ix-command-palette-options';
import type { IxContextMenuItem } from '@repo/design-system/ui/ix-context-menu-options';
import type { IxTabItem } from '@repo/design-system/ui/ix-tabs-options';
import { button } from '@repo/design-system/ui/native/button';
import { ixCommandPalette } from '@repo/design-system/ui/native/ix-command-palette';
import { ixContextMenu } from '@repo/design-system/ui/native/ix-context-menu';
import { ixTabs } from '@repo/design-system/ui/native/ix-tabs';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const commandItems: ReadonlyArray<IxCommandItem> = [
  {
    id: 'new-file',
    label: 'New file',
    hint: 'Create a file',
    keywords: 'create add',
    shortcut: ['Cmd', 'N'],
  },
  {
    id: 'open-file',
    label: 'Open file',
    hint: 'Browse the project',
    keywords: 'find',
    shortcut: ['Cmd', 'O'],
  },
  {
    id: 'save-all',
    label: 'Save all',
    hint: 'Write every change',
    shortcut: ['Cmd', 'S'],
  },
  {
    id: 'format-document',
    label: 'Format document',
    keywords: 'prettier lint',
    shortcut: ['Shift', 'Alt', 'F'],
  },
  {
    id: 'open-settings',
    label: 'Open settings',
    hint: 'Preferences',
    keywords: 'config preferences',
  },
];

const tabItems: ReadonlyArray<IxTabItem> = [
  { value: 'overview', label: 'Overview' },
  { value: 'activity', label: 'Activity' },
  { value: 'billing', label: 'Billing', disabled: true },
  { value: 'settings', label: 'Settings' },
];

const ContextMenuMessage = UiSchema.TaggedEnum({
  Selected: { id: Schema.String },
  Shared: {},
});

const ContextMenuDemo = Native.component({
  name: 'NativeIxContextMenuGalleryDemo',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ last: Schema.String, shared: Schema.Number }),
  message: ContextMenuMessage,
}).make({
  init: () => ({ last: 'none', shared: 0 }),
  update: {
    Selected: ($, { id }) => $.evolve({ last: id }),
    Shared: ($) => $.evolve({ shared: (n) => n + 1 }),
  },
  view: (h, model) => {
    const items: ReadonlyArray<IxContextMenuItem<typeof ContextMenuMessage.Type>> = [
      { id: 'open', label: 'Open', shortcut: 'Enter' },
      { id: 'rename', label: 'Rename', shortcut: 'F2' },
      { id: 'sep-1', type: 'separator' },
      { id: 'share', label: 'Share link', onSelect: () => ContextMenuMessage.Shared() },
      { id: 'archive', label: 'Archive', disabled: true },
      { id: 'sep-2', type: 'separator' },
      { id: 'delete', label: 'Delete', shortcut: 'Del' },
    ];
    return h.view.style({ flexDirection: 'column', gap: 16 }).children(
      ixContextMenu(h, {
        key: 'files',
        items,
        label: 'File actions',
        onSelect: (id) => ContextMenuMessage.Selected({ id }),
        children: h.view
          .style({
            padding: 20,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: h.reads.theme.line,
            backgroundColor: h.reads.theme.surface,
          })
          .children(
            h.text
              .style({ color: h.reads.theme.fgMuted })
              .children('Long-press anywhere in this area'),
          ),
      }),
      h.text
        .style({ color: h.reads.theme.fgMuted })
        .children(`last action ${model.last}, shared ${model.shared}`),
      ixContextMenu(h, {
        key: 'locked',
        items,
        label: 'Locked actions',
        disabled: true,
        children: h.view
          .style({
            padding: 12,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: h.reads.theme.line,
          })
          .children(h.text.style({ color: h.reads.theme.fgMuted }).children('Menu disabled here')),
      }),
    );
  },
});

const PaletteMessage = UiSchema.TaggedEnum({
  Opened: {},
  Closed: {},
  Ran: { id: Schema.String },
  RanFromLayer: { id: Schema.String },
});

const CommandPaletteDemo = Native.component({
  name: 'NativeIxCommandPaletteGalleryDemo',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ open: Schema.Boolean, last: Schema.String }),
  message: PaletteMessage,
}).make({
  init: () => ({ open: false, last: 'none' }),
  update: {
    Opened: ($) => $.evolve({ open: true }),
    Closed: ($) => $.evolve({ open: false }),
    Ran: ($, { id }) => $.evolve({ last: id }),
    RanFromLayer: ($, { id }) => $.evolve({ last: id, open: false }),
  },
  view: (h, model) =>
    h.view.style({ flexDirection: 'column', gap: 16 }).children(
      ixCommandPalette(h, {
        key: 'inline',
        items: commandItems,
        label: 'Command palette',
        onSelect: (item) => PaletteMessage.Ran({ id: item.id }),
      }),
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 12 }).children(
        button(h, {
          label: 'Open palette',
          variant: 'outline',
          onPress: PaletteMessage.Opened(),
        }),
        h.text.style({ color: h.reads.theme.fgMuted }).children(`last command ${model.last}`),
      ),
      ixCommandPalette(h, {
        key: 'layer',
        items: commandItems,
        open: model.open,
        label: 'Jump to command',
        placeholder: 'Jump to',
        onSelect: (item) => PaletteMessage.RanFromLayer({ id: item.id }),
        onDismiss: () => PaletteMessage.Closed(),
      }),
    ),
});

const TabsMessage = UiSchema.TaggedEnum({
  ChangedValue: { value: Schema.String },
});

const TabsDemo = Native.component({
  name: 'NativeIxTabsGalleryDemo',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ value: Schema.String }),
  message: TabsMessage,
}).make({
  init: () => ({ value: 'overview' }),
  update: {
    ChangedValue: ($, { value }) => $.evolve({ value }),
  },
  view: (h, model) =>
    h.view.style({ flexDirection: 'column', gap: 16 }).children(
      ixTabs(h, {
        key: 'account',
        items: tabItems,
        label: 'Account sections',
        defaultValue: 'overview',
        renderPanel: (v) => h.text.style({ color: h.reads.theme.fg }).children(`Panel for ${v}`),
      }),
      ixTabs(h, {
        key: 'manual',
        items: tabItems,
        label: 'Manual sections',
        activation: 'manual',
        value: model.value,
        onValueChange: (value) => TabsMessage.ChangedValue({ value }),
        renderPanel: (v) =>
          h.text.style({ color: h.reads.theme.fg }).children(`Manual panel for ${v}`),
      }),
      h.text.style({ color: h.reads.theme.fgMuted }).children(`Selected: ${model.value}`),
    ),
});

export function galleryIxNavOverlays<M>(h: ThemedH<M>) {
  return {
    'ix-context-menu': () => ContextMenuDemo(h, {}),
    'ix-command-palette': () => CommandPaletteDemo(h, {}),
    'ix-tabs': () => TabsDemo(h, {}),
  };
}
