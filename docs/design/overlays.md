# Overlays: dialogs, sheets and drawers

See [disclosure-options.ts](../../packages/design-system/ui/disclosure-options.ts), [popover-options.ts](../../packages/design-system/ui/popover-options.ts), [menu-options.ts](../../packages/design-system/ui/menu-options.ts) and [menu-nodes.ts](../../packages/design-system/ui/menu-nodes.ts).

## Choose the overlay

Keep the source visible when it helps the person decide. Edit a property
in place. Use a [menu or popover](./menus-and-popovers.md) for local
choices. Give long independent work its own route.

## AlertDialog

Use `alertDialog` to confirm removal, revocation or loss of work. Name
the affected item and consequence. Focus Cancel first. Keep outside
presses from confirming or dismissing. Confirm only once and keep a
failed write in place with a safe way to recover.

## Dialog

Use `dialog` for a short focused task. Give it a title, explicit close
control and initial focus. Drive `open` and `pending` from the model.
Keep it open while saving. Use `dismissible: false` when a backdrop
press or Escape could discard a draft. Provide a safe exit.

## Sheet and Drawer

On desktop present detail beside its source, normally on the right.
On phones prefer a native form sheet. On mobile web start with `sheet`
and `content({ side: 'bottom' })`. The header owns Close once. Use
`showCloseButton: false` if the shell already provides it.

Keep the underlying view mounted and inert. Use `container: 'parent'`
only when other panes should stay available. Allow one scrollable body
and push related records inside it. Close the active picker first.
Apply [movement and return](./interaction-defaults.md#movement-and-return)
to every dismissal path.

Reserve a phone `drawer` for short options. Provide visible Cancel.
Use a handle for drag when the body scrolls. Restore the invoking
control, show changed values and keep the original scroll position.
