# Menus and popovers

Source of truth: [popover-options.ts](../../packages/design-system/ui/popover-options.ts), [menu-options.ts](../../packages/design-system/ui/menu-options.ts) and [menu-nodes.ts](../../packages/design-system/ui/menu-nodes.ts).
The chooser for every overlay is in [overlays](./overlays.md#choose-the-overlay).

## Popover, Tooltip and HoverCard

- **Popover:** `side` is `bottom` (the default), `top`, `left` or `right`. `align` is `center` (the default), `start` or `end`. `collisionPadding` keeps it that many pixels from the screen edge as it flips and shifts. `modal` defaults to `false`. `content()` is `undefined` while closed, and `content({ arrow: true })` draws an arrow toward the trigger on web.
- **Tooltip:** `side` defaults to `top`, and it opens after `700ms`. Text only, at most one short sentence. Never put a control in it.
- **HoverCard:** a link preview. It opens after `700ms`.

```ts
// Correct: from packages/design-system/ui/web/block-model-picker.ts
popover(h, {
  key: 'model-picker-popover',
  open: model.open,
  onOpenChange: (open) => Message.Opened({ open }),
  align: 'end',
  view: (p) => /* p.trigger(...) and p.content({ width })?.children(...) */,
});
```

Incorrect: a `tooltip` as an `iconButton`'s only name. Give the button `ariaLabel`, then let the tooltip repeat it.

## DropdownMenu and ContextMenu

Use `dropdownMenu` for actions on one thing. Use `select` to pick a value in a form.
Build the menu from nodes: `menuItem`, `menuCheckboxItem`, `menuRadioGroup` with `menuRadioItem`, `menuLabel`, `menuSeparator`, `menuGroup` and `menuSub`.
A `menuItem` takes `value`, `onSelect`, `shortcut`, `disabled` and `destructive`.
`side` defaults to `bottom` and `align` to `center`. Pass `align: 'end'` for a menu at the right edge.

- Put a destructive item last, after a `menuSeparator`, with `destructive: true`.
- The trigger is a `button` or `iconButton` in product code. A raw `h.button` fails `repo-components/design-system-only`.
- For a record, build one set of permitted actions. Open it with a visible More button, right-click or the keyboard context-menu key (including Shift+F10). Keep the same actions on touch. Use an anchored menu when it fits and a bottom option sheet when it needs more room.
- Anchor a property picker to its value, show the current choice and keep the trigger in view. Escape cancels just the open layer and restores focus to the trigger. A picker press must never open the row underneath.

```ts
// Correct: from packages/design-system/ui/web/block-team-members.ts, with a design-system trigger.
dropdownMenu(h, {
  key,
  align: 'end',
  trigger: button(h, { label: value, variant: 'ghost', size: 'sm', accessibleName: label }),
  nodes: [
    menuRadioGroup(
      { value, onValueChange: onChange },
      ...ASSIGNABLE_ROLES.map((role) => menuRadioItem({ value: role }, role)),
    ),
  ],
});

// Incorrect: Menu is the older flat API, and a delete sits first with no separator.
menu(h, {
  label: 'Actions',
  open,
  items: [
    { value: 'delete', label: 'Delete', destructive: true },
    { value: 'rename', label: 'Rename' },
  ],
  onOpenChange,
  onSelect,
});
```
