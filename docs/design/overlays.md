# Overlays: dialogs, sheets and drawers

Source of truth: [disclosure-options.ts](../../packages/design-system/ui/disclosure-options.ts), [popover-options.ts](../../packages/design-system/ui/popover-options.ts), [menu-options.ts](../../packages/design-system/ui/menu-options.ts) and [menu-nodes.ts](../../packages/design-system/ui/menu-nodes.ts).
Popovers, tooltips and menus are in [menus and popovers](./menus-and-popovers.md).
The blocks in `packages/design-system/ui/web/block-*.ts` illustrate API calls. Choose the surface for the task and device.

## Choose the overlay

Ask in this order. The first yes wins.

```text
Does the user confirm a delete, a revoke or a loss of work?
 └── Yes -> AlertDialog
Is it short read-only text that names or explains a control?
 └── Yes -> Tooltip
Is it phone record inspection or a short edit from a list, search, link or conversation?
 └── Yes -> Form sheet, with the originating screen underneath
Is it a list of actions or choices for one thing?
 ├── Needs room for touch or longer labels -> Bottom option sheet
 ├── Opened from a button -> DropdownMenu
 └── Opened by a right click on an area -> ContextMenu, plus a button that opens the same DropdownMenu
Is it a desktop search over commands or places?
 └── Yes -> CommandDialog
Does it hold controls next to its trigger, while the page stays usable?
 └── Yes -> Popover
Is it a short task that needs full attention: at most 5 fields, no scrolling at 390px?
 └── Yes -> Dialog
Is it details or a longer form, with the page still visible beside it?
 └── Yes -> Sheet
Is it a set of options or a short task raised from the bottom on a phone?
 └── Yes -> Drawer
Otherwise -> no overlay. Give long independent work its own route.
```

A link preview on hover is `hoverCard`. Never put information only there, because a touch screen has no hover.

## Duplicates

Product code uses the left column. An `ix-*` module on the right is template inventory, outside the system. `menu` and `gooeyDropdown` stay in the system, but product code never picks them.

| Use             | Not in product code                   | When the other applies                                                |
| --------------- | ------------------------------------- | --------------------------------------------------------------------- |
| `dialog`        | `ixModal`                             | Never. `ixModal` shows a props-only modal in the gallery              |
| `sheet`         | `ixDrawer`                            | Never. `ixDrawer` shows a swipe-to-close side panel                   |
| `drawer`        | `ixDrawer`                            | As above                                                              |
| `popover`       | `ixPopover`                           | Never. `ixPopover` shows an arrowed popover                           |
| `tooltip`       | `ixTooltipGroup`                      | Never. Template inventory, outside the system                         |
| `dropdownMenu`  | `menu`, `ixDropdown`, `gooeyDropdown` | `menu` is an older flat API. The other two pick a value: use `select` |
| `contextMenu`   | `ixContextMenu`                       | Never. `ixContextMenu` shows a long-press menu                        |
| `commandDialog` | `ixCommandPalette`                    | Never                                                                 |

## AlertDialog

Use it to confirm a destructive action. Keep ordinary edits on the surface that owns them.
A click outside never dismisses it, it shows no close button, and `cancel` takes the first focus.
Options: `open`, `onOpenChange`, `modal` (default `true`), and `view`. It has no variant.

```ts
// Correct: the shape of apps/web/src/gallery-overlays.ts, with the server-confirmed delete.
alertDialog(h, {
  open: model.confirming,
  onOpenChange: (open) => Message.ChangedConfirm({ open }),
  view: (d) =>
    d.content()?.children(
      alertDialogHeader(h).children(
        d.title().children('Delete this space?'),
        d.description().children('Its 12 notes are deleted for every member.'),
      ),
      alertDialogFooter(h).children(
        d.cancel().children('Cancel'),
        button(h, {
          label: 'Delete space',
          variant: 'destructive',
          loading: model.deleting,
          onPress: Message.ConfirmedDelete(),
        }),
      ),
    ),
});

// Incorrect: d.action() closes at once and is styled primary, so "Delete" looks safe and the dialog hides before the server answers.
alertDialogFooter(h).children(d.cancel().children('Cancel'), d.action().children('Delete'));
```

## Dialog

Use `dialog` for a short, focused task. For record details use the [sheet guidance](#sheet-and-drawer).
It takes two shapes:

- **Props:** `open`, `title`, `description`, `onClose`, `closeLabel` (default "Close"), `confirmLabel`, `onConfirm`, `destructive`, `content`, `size`, `dismissible`, `initialFocus`, `pending` and `footer`. The confirm button is `primary`, or `destructive` when `destructive: true`. It stays open until the model sets `open: false`.
  - `size`: `sm` for a confirmation, `md` (the default), or `lg` for a form.
  - `dismissible: false`: Escape, a press on the backdrop and Android's back request do not close it. Use it when the dialog holds unsaved input.
  - `initialFocus: 'close'`: focuses Close first, for a confirm the user should not hit by reflex.
  - `pending`: the confirm button shows a spinner and takes no press while a write waits for the server. Nothing else closes the dialog until the answer comes.
  - `footer`: replaces the Close and confirm row with actions of your own.
- **Parts:** `open`, `onOpenChange`, `modal` (default `true`), `view`. The parts are `trigger`, `content`, `title`, `description`, `close`, `cancel` and `action`. `action` closes at once.

For a write that waits for the server, pass `pending` to the props shape. In the parts shape, render a `button` with `loading` in `dialogFooter`. Close on the server's answer.

```ts
// Desktop example of the props API from packages/design-system/ui/web/block-kanban-board.ts.
dialog(h, {
  key: 'kanban-card-dialog',
  open: opened !== undefined,
  onClose: Message.Closed(),
  title: opened?.title ?? '',
  description: opened?.about ?? '',
  ...(opened === undefined ? {} : { content: kanbanDialogContent(h, opened) }),
});

// Incorrect: a destructive confirm in a plain Dialog. A click outside dismisses it. Use AlertDialog.
dialog(h, {
  open,
  title: 'Delete space?',
  onClose: Message.Closed(),
  confirmLabel: 'Delete',
  onConfirm: Message.Deleted(),
  destructive: true,
});
```

## Sheet and Drawer

A phone form sheet is an interaction pattern. Prefer the native platform
presentation. On mobile web, start with `sheet` and `content({ side: 'bottom' })`.
Verify the result against [mobile navigation](./mobile-navigation.md). Extend
the shared control for missing behavior rather than simulating a sheet in
a feature.

- Keep the source mounted and inert. Give the sheet one scrollable body and a shared header. If the header provides Close, suppress the duplicate with `showCloseButton: false`.
- Push related records within the sheet. Back steps out one level. Close, swipe, Escape and system Back follow the same rules for pending saves and unsaved drafts. Dismiss the active picker first.
- Keep failures beside the field or action. On return, update changed values in the source and restore its position and focus.
- **Desktop sheet:** a side panel. Use `right` by default. A left or right sheet takes `content({ size })`: `sm` (20rem), `md` (24rem, the default) or `lg` (32rem), never past 75% of the screen. It shows a close button unless `showCloseButton: false`.
- **Every overlay** (Sheet, Dialog parts, AlertDialog and Drawer) takes `container` and `dismissible`. `container: 'parent'` draws it over the nearest positioned parent only, as a side panel of one pane. The rest of the screen stays usable. `viewport` (the default) covers the screen. `dismissible: false` leaves only its own buttons: Escape, a press outside and Android's back do not close it.
- **Drawer:** a panel for short options. It has a grip and no built-in close button. Supply a visible way to cancel. `direction` is `bottom` (the default), `top`, `left` or `right`. Use `bottom`, on a phone only.

```ts
// Correct: from packages/design-system/ui/web/internal/block-profile-page-views.ts
sheet(h, {
  key: 'profile-sheet',
  open: model.open,
  onOpenChange: (open) => Message.SetOpen({ open }),
  view: (s) => /* s.trigger(Button(...)) and s.content()?.children(sheetHeader(h)...) */,
});
```

For scrollable drawers use `handleOnly: true`, render `d.handle()` and include a visible Close control. Test a short drag, content scrolling and dismissal independently.
