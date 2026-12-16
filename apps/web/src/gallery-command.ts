import * as GalleryCommandSearch from '@repo/application/ui/gallery-command-search';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCommand from '@repo/design-system/ui/web/command';
import { commandSearch } from '@repo/design-system/ui/web/command-search';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Calculator, Calendar, CreditCard, Settings, Smile, User } from 'lucide';

const view = stylex.create({
  column: { display: 'flex', flexDirection: 'column', gap: 24, width: 450 },
  frame: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--line)',
    borderRadius: 8,
    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 10%), 0 2px 4px -2px rgb(0 0 0 / 10%)',
  },
  icon: { marginRight: 8 },
  picked: { fontSize: 14, lineHeight: '20px', color: 'var(--fg-muted)' },
  fit: { width: 'fit-content' },
  row: { display: 'flex', alignItems: 'flex-start', gap: 40 },
});
const Message = UiSchema.TaggedEnum({
  Picked: { value: Schema.String },
  Chose: { value: Schema.String },
  SetOpen: { open: Schema.Boolean },
});
const Demo = Html.component({
  name: 'CommandGallery',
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
    const row = (size: number, icon: typeof Calendar, label: string, shortcut?: string) => [
      uiIcon(h, { icon, size, className: stylex.props(view.icon).className }),
      h.span.children(label),
      ...(shortcut === undefined ? [] : [WebCommand.commandShortcut(h).children(shortcut)]),
    ];
    return h.div.class(stylex.props(view.column).className).children(
      WebCommand.command(h, {
        key: 'inline',
        className: stylex.props(view.frame).className,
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
      h.p.class(stylex.props(view.picked).className).children(`Picked: ${model.picked}`),
      button(h, { variant: 'outline', className: stylex.props(view.fit).className })
        .on('click', Message.SetOpen({ open: true }))
        .children('Open command palette'),
      WebCommand.commandDialog(h, {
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
export function galleryCommand<M>(h: Html.H<M>) {
  return {
    command: () => Demo(h, { key: 'gallery-command' }),
    'command-search': () =>
      h.div
        .class(stylex.props(view.row).className)
        .children(
          commandSearch(h, { key: 'default', ...GalleryCommandSearch.commandSearchSample }),
          commandSearch(h, { key: 'custom', ...GalleryCommandSearch.commandSearchTasks }),
        ),
  };
}
