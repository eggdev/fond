import type { IxCommandItem } from '@repo/design-system/ui/ix-command-palette-options';
import type { IxContextMenuItem } from '@repo/design-system/ui/ix-context-menu-options';
import type { IxTabItem } from '@repo/design-system/ui/ix-tabs-options';
import { color, leading, radius, space, text } from '@repo/design-system/ui/tokens.stylex';
import { button } from '@repo/design-system/ui/web/button';
import { ixCommandPalette } from '@repo/design-system/ui/web/ix-command-palette';
import { ixContextMenu } from '@repo/design-system/ui/web/ix-context-menu';
import { ixTabs } from '@repo/design-system/ui/web/ix-tabs';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  stack: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[4],
    maxWidth: 'calc(var(--spacing) * 130)',
  },
  row: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space[3],
  },
  contextArea: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 'calc(var(--spacing) * 36)',
    borderRadius: radius.surface,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: color.line,
    backgroundColor: color.surface,
    color: color.fgMuted,
    fontSize: text.caption,
    lineHeight: leading.caption,
  },
  lockedArea: {
    padding: space[3],
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    color: color.fgMuted,
    fontSize: text.caption,
    lineHeight: leading.caption,
  },
  muted: {
    margin: 0,
    fontSize: text.caption,
    lineHeight: leading.caption,
    color: color.fgMuted,
  },
});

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
    id: 'toggle-sidebar',
    label: 'Toggle sidebar',
    hint: 'Show or hide the tree',
    keywords: 'panel',
  },
  {
    id: 'format-document',
    label: 'Format document',
    keywords: 'prettier lint',
    shortcut: ['Shift', 'Alt', 'F'],
  },
  {
    id: 'rename-symbol',
    label: 'Rename symbol',
    keywords: 'refactor',
    shortcut: ['F2'],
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

const ContextMenuDemo = Html.component({
  name: 'IxContextMenuGalleryDemo',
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
      { id: 'duplicate', label: 'Duplicate', shortcut: 'Cmd D' },
      { id: 'sep-1', type: 'separator' },
      { id: 'share', label: 'Share link', onSelect: () => ContextMenuMessage.Shared() },
      { id: 'archive', label: 'Archive', disabled: true },
      { id: 'sep-2', type: 'separator' },
      { id: 'delete', label: 'Delete', shortcut: 'Del' },
    ];
    return h.div.class(stylex.props(layout.stack).className).children(
      ixContextMenu(h, {
        key: 'files',
        items,
        label: 'File actions',
        onSelect: (id) => ContextMenuMessage.Selected({ id }),
        className: stylex.props(layout.contextArea).className,
        children: h.text('Right-click anywhere in this area'),
      }),
      h.p
        .class(stylex.props(layout.muted).className)
        .children(`last action ${model.last}, shared ${model.shared}`),
      ixContextMenu(h, {
        key: 'locked',
        items,
        label: 'Locked actions',
        disabled: true,
        className: stylex.props(layout.lockedArea).className,
        children: h.text('Menu disabled here'),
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

const CommandPaletteDemo = Html.component({
  name: 'IxCommandPaletteGalleryDemo',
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
    h.div.class(stylex.props(layout.stack).className).children(
      ixCommandPalette(h, {
        key: 'inline',
        items: commandItems,
        label: 'Command palette',
        onSelect: (item) => PaletteMessage.Ran({ id: item.id }),
      }),
      h.div.class(stylex.props(layout.row).className).children(
        button(h, {
          label: 'Open palette',
          variant: 'outline',
          onPress: PaletteMessage.Opened(),
        }),
        h.p.class(stylex.props(layout.muted).className).children(`last command ${model.last}`),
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

const TabsDemo = Html.component({
  name: 'IxTabsGalleryDemo',
  model: Schema.Struct({ value: Schema.String }),
  message: TabsMessage,
}).make({
  init: () => ({ value: 'overview' }),
  update: {
    ChangedValue: ($, { value }) => $.evolve({ value }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(layout.stack).className).children(
      ixTabs(h, {
        key: 'account',
        items: tabItems,
        label: 'Account sections',
        defaultValue: 'overview',
        renderPanel: (v) => h.div.children(`Panel for ${v}`),
      }),
      ixTabs(h, {
        key: 'manual',
        items: tabItems,
        label: 'Manual sections',
        activation: 'manual',
        value: model.value,
        onValueChange: (value) => TabsMessage.ChangedValue({ value }),
        renderPanel: (v) => h.div.children(`Manual panel for ${v}`),
      }),
      h.p.class(stylex.props(layout.muted).className).children(`Selected: ${model.value}`),
    ),
});

export function galleryIxNavOverlays<M>(h: Html.H<M>) {
  return {
    'ix-context-menu': () => ContextMenuDemo(h, {}),
    'ix-command-palette': () => CommandPaletteDemo(h, {}),
    'ix-tabs': () => TabsDemo(h, {}),
  };
}
