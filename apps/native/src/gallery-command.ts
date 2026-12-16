import * as Native from '@effect/ui-native/Native';
import * as GalleryCommandSearch from '@repo/application/ui/gallery-command-search';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCommand from '@repo/design-system/ui/native/command';
import { commandSearch } from '@repo/design-system/ui/native/command-search';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Calculator, Calendar, CreditCard, Settings, Smile, User } from 'lucide';

const Message = UiSchema.TaggedEnum({
  Picked: { value: Schema.String },
  Chose: { value: Schema.String },
  SetOpen: { open: Schema.Boolean },
});
const Demo = Native.component({
  name: 'CommandGallery',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ open: Schema.Boolean, picked: Schema.String }),
  message: Message,
}).make({
  init: () => ({ open: false, picked: 'none' }),
  update: {
    Picked: ($, { value }) => $.evolve({ picked: value }),
    Chose: ($, { value }) => $.evolve({ picked: value, open: false }),
    SetOpen: ($, { open }) => $.evolve({ open }),
  },
  view: (h, model) => {
    const { theme } = h.reads;
    const row = (size: number, icon: typeof Calendar, label: string, shortcut?: string) => [
      h.view.style({ marginRight: 8 }).children(uiIcon(h, { icon, size })),
      h.text.style({ color: theme.fg }).children(label),
      ...(shortcut === undefined ? [] : [NativeCommand.commandShortcut(h).children(shortcut)]),
    ];
    return h.view.style({ gap: 24, width: '100%', maxWidth: 450, padding: 16 }).children(
      h.view
        .style({
          borderWidth: 1,
          borderColor: theme.line,
          borderRadius: 8,
          overflow: 'hidden',
        })
        .children(
          NativeCommand.command(h, {
            key: 'inline',
            view: (c) => [
              c.input({ placeholder: 'Type a command or search...' }),
              c.list(
                {},
                c.empty({}, 'No results found.'),
                c.group(
                  { heading: 'Suggestions' },
                  c.item(
                    { value: 'Calendar', onSelect: (value) => Message.Picked({ value }) },
                    ...row(c.iconSize, Calendar, 'Calendar'),
                  ),
                  c.item(
                    { value: 'Search Emoji', onSelect: (value) => Message.Picked({ value }) },
                    ...row(c.iconSize, Smile, 'Search Emoji'),
                  ),
                  c.item(
                    { value: 'Calculator', disabled: true },
                    ...row(c.iconSize, Calculator, 'Calculator'),
                  ),
                ),
                c.separator(),
                c.group(
                  { heading: 'Settings' },
                  ...(
                    [
                      ['Profile⌘P', User, 'Profile', '⌘P'],
                      ['Billing⌘B', CreditCard, 'Billing', '⌘B'],
                      ['Settings⌘S', Settings, 'Settings', '⌘S'],
                    ] as const
                  ).map(([value, icon, label, shortcut]) =>
                    c.item(
                      { value, onSelect: (picked) => Message.Picked({ value: picked }) },
                      ...row(c.iconSize, icon, label, shortcut),
                    ),
                  ),
                ),
              ),
            ],
          }),
        ),
      h.text
        .style({ color: theme.fgMuted, fontSize: 14, lineHeight: 20 })
        .children(`Picked: ${model.picked}`),
      h.view.style({ alignSelf: 'flex-start' }).children(
        button(h, {
          label: 'Open command palette',
          variant: 'outline',
          onPress: Message.SetOpen({ open: true }),
        }),
      ),
      NativeCommand.commandDialog(h, {
        key: 'palette',
        open: model.open,
        onOpenChange: (open) => Message.SetOpen({ open }),
        view: (c) => [
          c.input({ placeholder: 'Type a command or search...' }),
          c.list(
            {},
            c.empty({}, 'No results found.'),
            c.group(
              { heading: 'Suggestions' },
              c.item(
                { value: 'Calendar', onSelect: (value) => Message.Chose({ value }) },
                ...row(c.iconSize, Calendar, 'Calendar'),
              ),
              c.item(
                { value: 'Search Emoji', onSelect: (value) => Message.Chose({ value }) },
                ...row(c.iconSize, Smile, 'Search Emoji'),
              ),
            ),
            c.separator(),
            c.group(
              { heading: 'Settings' },
              c.item(
                { value: 'Profile⌘P', onSelect: (value) => Message.Chose({ value }) },
                ...row(c.iconSize, User, 'Profile', '⌘P'),
              ),
            ),
          ),
        ],
      }),
    );
  },
});
export function galleryCommand<M>(h: ThemedH<M>) {
  return {
    command: () => Demo(h, { key: 'gallery-command' }),
    'command-search': () =>
      h.view
        .style({ gap: 24, padding: 16, alignItems: 'center' })
        .children(
          commandSearch(h, { key: 'default', ...GalleryCommandSearch.commandSearchSample }),
          commandSearch(h, { key: 'custom', ...GalleryCommandSearch.commandSearchTasks }),
        ),
  };
}
