import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import { button } from '@repo/design-system/ui/web/button';
import { contextMenu } from '@repo/design-system/ui/web/context-menu';
import { dropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { menubar } from '@repo/design-system/ui/web/menubar';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const view = stylex.create({
  dropdown: { display: 'flex', height: 560, alignItems: 'flex-start', gap: 32 },
  context: { display: 'flex', height: 420, alignItems: 'flex-start', gap: 32 },
  menubar: { height: 360 },
  keys: { height: 320 },
  area: {
    display: 'flex',
    height: 150,
    width: 300,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'var(--line)',
    fontSize: 14,
    lineHeight: '20px',
  },
  w48: { width: 192 },
  w56: { width: 224 },
  w64: { width: 256 },
});
const width = (name: 'w48' | 'w56' | 'w64') => stylex.props(view[name]).className;

const Choice = UiSchema.TaggedEnum({
  SetBookmarks: { value: Schema.Boolean },
  SetUrls: { value: Schema.Boolean },
  SetPerson: { value: Schema.String },
});
const Choices = Schema.Struct({
  bookmarks: Schema.Boolean,
  urls: Schema.Boolean,
  person: Schema.String,
});
const people = [
  { value: 'pedro', name: 'Pedro Duarte' },
  { value: 'colm', name: 'Colm Tuite' },
];

const DropdownDemo = Html.component({
  name: 'DropdownMenuGallery',
  model: Choices,
  message: Choice,
}).make({
  init: () => ({ bookmarks: true, urls: false, person: 'pedro' }),
  update: {
    SetBookmarks: ($, { value }) => $.evolve({ bookmarks: value }),
    SetUrls: ($, { value }) => $.evolve({ urls: value }),
    SetPerson: ($, { value }) => $.evolve({ person: value }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(view.dropdown).className).children(
      dropdownMenu(h, {
        key: 'open',
        trigger: button(h, { variant: 'outline', label: 'Open' }),
        className: width('w56'),
        nodes: [
          MenuNodes.menuLabel({}, 'My Account'),
          MenuNodes.menuSeparator(),
          MenuNodes.menuGroup(
            MenuNodes.menuItem({ value: 'profile', shortcut: '⇧⌘P' }, 'Profile'),
            MenuNodes.menuItem({ value: 'billing', shortcut: '⌘B' }, 'Billing'),
            MenuNodes.menuItem({ value: 'settings', shortcut: '⌘S' }, 'Settings'),
            MenuNodes.menuItem({ value: 'shortcuts', disabled: true }, 'Keyboard shortcuts'),
          ),
          MenuNodes.menuSeparator(),
          MenuNodes.menuGroup(
            MenuNodes.menuItem({ value: 'team' }, 'Team'),
            MenuNodes.menuSub(
              { value: 'invite', label: 'Invite users' },
              MenuNodes.menuItem({ value: 'email' }, 'Email'),
              MenuNodes.menuItem({ value: 'message' }, 'Message'),
              MenuNodes.menuSeparator(),
              MenuNodes.menuItem({ value: 'more' }, 'More...'),
            ),
            MenuNodes.menuItem({ value: 'new-team' }, 'New Team'),
          ),
          MenuNodes.menuSeparator(),
          MenuNodes.menuItem({ value: 'github' }, 'GitHub'),
          MenuNodes.menuItem({ value: 'support' }, 'Support'),
          MenuNodes.menuSeparator(),
          MenuNodes.menuItem({ value: 'logout', shortcut: '⇧⌘Q' }, 'Log out'),
        ],
      }),
      dropdownMenu(h, {
        key: 'view',
        trigger: button(h, { variant: 'outline', label: 'View' }),
        className: width('w56'),
        nodes: [
          MenuNodes.menuLabel({}, 'Appearance'),
          MenuNodes.menuSeparator(),
          MenuNodes.menuCheckboxItem(
            {
              value: 'bookmarks',
              checked: model.bookmarks,
              onCheckedChange: (value) => Choice.SetBookmarks({ value }),
            },
            'Show bookmarks',
          ),
          MenuNodes.menuCheckboxItem(
            {
              value: 'urls',
              checked: model.urls,
              onCheckedChange: (value) => Choice.SetUrls({ value }),
            },
            'Show full URLs',
          ),
          MenuNodes.menuSeparator(),
          MenuNodes.menuLabel({ inset: true }, 'People'),
          MenuNodes.menuRadioGroup(
            { value: model.person, onValueChange: (value) => Choice.SetPerson({ value }) },
            ...people.map(({ value, name }) => MenuNodes.menuRadioItem({ value }, name)),
            MenuNodes.menuRadioItem({ value: 'ana', disabled: true }, 'Ana Silva'),
          ),
        ],
      }),
      button(h, { variant: 'secondary', label: 'Outside' }),
    ),
});

const ContextDemo = Html.component({
  name: 'ContextMenuGallery',
  model: Choices,
  message: Choice,
}).make({
  init: () => ({ bookmarks: true, urls: false, person: 'pedro' }),
  update: {
    SetBookmarks: ($, { value }) => $.evolve({ bookmarks: value }),
    SetUrls: ($, { value }) => $.evolve({ urls: value }),
    SetPerson: ($, { value }) => $.evolve({ person: value }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(view.context).className).children(
      contextMenu(h, {
        key: 'page',
        trigger: h.div.class(stylex.props(view.area).className).children('Right click here'),
        className: width('w64'),
        nodes: [
          MenuNodes.menuItem({ value: 'back', inset: true, shortcut: '⌘[' }, 'Back'),
          MenuNodes.menuItem(
            { value: 'forward', inset: true, disabled: true, shortcut: '⌘]' },
            'Forward',
          ),
          MenuNodes.menuItem({ value: 'reload', inset: true, shortcut: '⌘R' }, 'Reload'),
          MenuNodes.menuSub(
            { value: 'more', inset: true, label: 'More Tools', contentClassName: width('w48') },
            MenuNodes.menuItem({ value: 'save', shortcut: '⇧⌘S' }, 'Save Page As...'),
            MenuNodes.menuItem({ value: 'shortcut' }, 'Create Shortcut...'),
            MenuNodes.menuItem({ value: 'window' }, 'Name Window...'),
            MenuNodes.menuSeparator(),
            MenuNodes.menuItem({ value: 'devtools' }, 'Developer Tools'),
          ),
          MenuNodes.menuSeparator(),
          MenuNodes.menuCheckboxItem(
            {
              value: 'bookmarks',
              checked: model.bookmarks,
              shortcut: '⌘⇧B',
              onCheckedChange: (value) => Choice.SetBookmarks({ value }),
            },
            'Show Bookmarks Bar',
          ),
          MenuNodes.menuCheckboxItem(
            {
              value: 'urls',
              checked: model.urls,
              onCheckedChange: (value) => Choice.SetUrls({ value }),
            },
            'Show Full URLs',
          ),
          MenuNodes.menuSeparator(),
          MenuNodes.menuLabel({ inset: true }, 'People'),
          MenuNodes.menuRadioGroup(
            { value: model.person, onValueChange: (value) => Choice.SetPerson({ value }) },
            ...people.map(({ value, name }) => MenuNodes.menuRadioItem({ value }, name)),
          ),
        ],
      }),
    ),
});

const BarMessage = UiSchema.TaggedEnum({
  SetBookmarks: { value: Schema.Boolean },
  SetUrls: { value: Schema.Boolean },
  SetProfile: { value: Schema.String },
});
const MenubarDemo = Html.component({
  name: 'MenubarGallery',
  model: Schema.Struct({
    bookmarks: Schema.Boolean,
    urls: Schema.Boolean,
    profile: Schema.String,
  }),
  message: BarMessage,
}).make({
  init: () => ({ bookmarks: false, urls: true, profile: 'benoit' }),
  update: {
    SetBookmarks: ($, { value }) => $.evolve({ bookmarks: value }),
    SetUrls: ($, { value }) => $.evolve({ urls: value }),
    SetProfile: ($, { value }) => $.evolve({ profile: value }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(view.menubar).className).children(
      menubar(h, {
        key: 'bar',
        menus: [
          MenuNodes.menubarMenu(
            { value: 'file', trigger: 'File' },
            MenuNodes.menuItem({ value: 'new-tab', shortcut: '⌘T' }, 'New Tab'),
            MenuNodes.menuItem({ value: 'new-window', shortcut: '⌘N' }, 'New Window'),
            MenuNodes.menuItem({ value: 'incognito', disabled: true }, 'New Incognito Window'),
            MenuNodes.menuSeparator(),
            MenuNodes.menuSub(
              { value: 'share', label: 'Share' },
              MenuNodes.menuItem({ value: 'email' }, 'Email link'),
              MenuNodes.menuItem({ value: 'messages' }, 'Messages'),
              MenuNodes.menuItem({ value: 'notes' }, 'Notes'),
            ),
            MenuNodes.menuSeparator(),
            MenuNodes.menuItem({ value: 'print', shortcut: '⌘P' }, 'Print...'),
          ),
          MenuNodes.menubarMenu(
            { value: 'edit', trigger: 'Edit' },
            MenuNodes.menuItem({ value: 'undo', shortcut: '⌘Z' }, 'Undo'),
            MenuNodes.menuItem({ value: 'redo', shortcut: '⇧⌘Z' }, 'Redo'),
            MenuNodes.menuSeparator(),
            MenuNodes.menuSub(
              { value: 'find', label: 'Find' },
              MenuNodes.menuItem({ value: 'search-web' }, 'Search the web'),
              MenuNodes.menuSeparator(),
              MenuNodes.menuItem({ value: 'find-item' }, 'Find...'),
              MenuNodes.menuItem({ value: 'find-next' }, 'Find Next'),
              MenuNodes.menuItem({ value: 'find-previous' }, 'Find Previous'),
            ),
            MenuNodes.menuSeparator(),
            MenuNodes.menuItem({ value: 'cut' }, 'Cut'),
            MenuNodes.menuItem({ value: 'copy' }, 'Copy'),
            MenuNodes.menuItem({ value: 'paste' }, 'Paste'),
          ),
          MenuNodes.menubarMenu(
            { value: 'view', trigger: 'View' },
            MenuNodes.menuCheckboxItem(
              {
                value: 'bookmarks',
                checked: model.bookmarks,
                onCheckedChange: (value) => BarMessage.SetBookmarks({ value }),
              },
              'Always Show Bookmarks Bar',
            ),
            MenuNodes.menuCheckboxItem(
              {
                value: 'urls',
                checked: model.urls,
                onCheckedChange: (value) => BarMessage.SetUrls({ value }),
              },
              'Always Show Full URLs',
            ),
            MenuNodes.menuSeparator(),
            MenuNodes.menuItem({ value: 'reload', inset: true, shortcut: '⌘R' }, 'Reload'),
            MenuNodes.menuItem(
              { value: 'force-reload', inset: true, disabled: true, shortcut: '⇧⌘R' },
              'Force Reload',
            ),
            MenuNodes.menuSeparator(),
            MenuNodes.menuItem({ value: 'fullscreen', inset: true }, 'Toggle Fullscreen'),
            MenuNodes.menuSeparator(),
            MenuNodes.menuItem({ value: 'sidebar', inset: true }, 'Hide Sidebar'),
          ),
          MenuNodes.menubarMenu(
            { value: 'profiles', trigger: 'Profiles' },
            MenuNodes.menuRadioGroup(
              {
                value: model.profile,
                onValueChange: (value) => BarMessage.SetProfile({ value }),
              },
              MenuNodes.menuRadioItem({ value: 'andy' }, 'Andy'),
              MenuNodes.menuRadioItem({ value: 'benoit' }, 'Benoit'),
              MenuNodes.menuRadioItem({ value: 'luis' }, 'Luis'),
            ),
            MenuNodes.menuSeparator(),
            MenuNodes.menuItem({ value: 'edit-profile', inset: true }, 'Edit...'),
            MenuNodes.menuSeparator(),
            MenuNodes.menuItem({ value: 'add-profile', inset: true }, 'Add Profile...'),
          ),
        ],
      }),
    ),
});

/** Disabled items sit at both ends: the arrow keys skip them, and stay put when none lies beyond. */
const KeysDemo = Html.component({
  name: 'MenuKeysGallery',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.class(stylex.props(view.keys).className).children(
      menubar(h, {
        key: 'bar',
        menus: [
          MenuNodes.menubarMenu(
            { value: 'edit', trigger: 'Edit' },
            MenuNodes.menuItem({ value: 'cut', disabled: true }, 'Cut'),
            MenuNodes.menuItem({ value: 'copy' }, 'Copy'),
            MenuNodes.menuItem({ value: 'paste' }, 'Paste'),
            MenuNodes.menuItem({ value: 'delete', disabled: true }, 'Delete'),
            MenuNodes.menuItem({ value: 'select-all', disabled: true }, 'Select all'),
          ),
        ],
      }),
    ),
});

export function galleryMenus<M>(h: Html.H<M>) {
  return {
    'dropdown-menu': () => DropdownDemo(h, { key: 'gallery-dropdown-menu' }),
    'context-menu': () => ContextDemo(h, { key: 'gallery-context-menu' }),
    menubar: () => MenubarDemo(h, { key: 'gallery-menubar' }),
    'menu-keys': () => KeysDemo(h, { key: 'gallery-menu-keys' }),
  };
}
