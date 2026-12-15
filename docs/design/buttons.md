# Buttons, icon buttons and links

Source of truth: [options.ts](../../packages/design-system/ui/options.ts), [button.ts](../../packages/design-system/ui/web/button.ts), [icon-button-options.ts](../../packages/design-system/ui/icon-button-options.ts) and [styles/button.ts](../../packages/design-system/ui/styles/button.ts).

## Choose the control

```text
Does pressing it go to another route?
 ├── In the desktop sidebar -> SidebarItem (navigation.md)
 ├── In a breadcrumb -> BreadcrumbLink
 └── Elsewhere -> a link: h.a with href and text-accent-text. Never a Button.
Does it open a list of more actions?
 └── Yes -> Anchored menu or touch option sheet (menus-and-popovers.md)
Does it copy a value to the clipboard?
 └── Yes -> CopyButton
Does it show only an icon?
 └── Yes -> IconButton with ariaLabel
Otherwise -> Button
```

## Button

Use `button` for an action that submits, creates, saves, deletes or opens a workflow in the app.
Use `iconButton` for an icon-only control in a toolbar or a row.
Use `variant: 'link'` for an action that reads as text, such as switching the sign-in form to sign-up.

Never use `button` for a route change. Use a link or `sidebarItem`.
Because: a button has no link semantics. A user cannot open the route in a new tab, and a screen reader announces the wrong thing.

### Variants

`primary`, `secondary`, `outline`, `ghost`, `destructive`, `link`.
Nothing else exists. An unlisted variant, such as `subtle` or `tertiary`, is a bug.
One `primary` per view is a hard limit. Because: two primaries ask the user which job the screen is for.

In `apps/` and `features/`, pass `variant` on every `button`.
`repo-components/require-button-variant` enforces it. Because: an omitted variant renders as `primary`.

| Variant       | Use for                                                                  | Example                            |
| ------------- | ------------------------------------------------------------------------ | ---------------------------------- |
| `primary`     | The one main action of the view. At most one is visible.                 | "Add", "Sign in", "Go home"        |
| `destructive` | An action that deletes, revokes or cannot be undone, in its confirm step | "Delete space" in an `alertDialog` |
| `secondary`   | A standard action that is not the main one                               | "Create space", "Join", "Sign out" |
| `outline`     | A low-emphasis action on a card or a filter bar                          | "Export" beside a table            |
| `ghost`       | Quiet chrome: a row action, Cancel, a header action                      | "Cancel", "Edit", "Leave"          |
| `link`        | An action that reads as text, never a route change                       | "Sign up" under the sign-in form   |

### Variant flowchart

Ask the safety question first, so "Delete project" never becomes `primary`.

```text
Does it delete, revoke or lose work, and is this the step that confirms it?
 └── Yes -> destructive
Does it delete from a row?
 └── Yes -> More menu, with destructive confirmation
Is it the single main action of this view?
 └── Yes -> primary
Is it Cancel, a row action or a header action?
 └── Yes -> ghost
Does it act inside a sentence or under a form, without changing the route?
 └── Yes -> link
Does it sit on a card or filter bar beside other quiet actions?
 └── Yes -> outline
Otherwise -> secondary
```

### Sizes

`sm` is `32px` tall, `default` is `36px` and `lg` is `40px`. `icon` is `36x36px` and `icon-sm` is `32x32px`.
Nothing else exists.

- `sm`: headers, toolbars, list rows and compact cards. Most product buttons are `sm`.
- `default`: a form's submit button, and the main action of a landing section.
- `lg`: never in a workspace screen. Keep it for a marketing block.

### States

- **Loading:** pass `loading: true` while a write waits for the server. The button disables itself and shows a spinner in place of its icon. Keep the label, or pass `loadingLabel` (such as "Saving…"), which is spoken where it changes. A loading button with no `loadingLabel` sets `aria-busy` instead. It keeps its own look. `ixLoadingButton` is template inventory: never use it.
- **Result:** pass `status: 'success'` with a `successLabel` that names the result, such as "Draft saved". Or pass `status: 'error'` with an `errorLabel` that starts with the retry, such as "Retry save". Both labels are required. A success shows a check. It is a status, so the button takes no press while it shows. A failure shows an alert icon and a border in the error color; on `primary` and `destructive` the icon keeps the fill's ink. The button speaks the label. On an icon-only button, the loading and result labels are spoken as its name and never drawn. It keeps no timer, so set `status` back to `'idle'` yourself.
- **Disabled:** pass `disabled`. The button draws a quiet `press` fill with `fg-muted` text (ghost and link stay bare) and takes no press. That fill keeps its label above WCAG AA. Never style a disabled look with classes or opacity.
- **Icon:** pass `icon` with a Lucide icon. Never nest an `icon` in the children.
- **Shortcut:** pass `shortcut` when one exists, so the title and `aria-keyshortcuts` match it.

### Examples

```ts
// Correct: from features/auth/web/auth-screens.ts. One primary submit, pending while busy.
button(h, {
  label: submitLabel,
  variant: 'primary',
  className: 'w-full',
  disabled: model.busy,
  loading: model.busy,
  onPress: AuthMessage.Submitted(),
});

// Incorrect: no variant renders Cancel as a second primary.
button(h, { label: 'Cancel', onPress: SpacesMessage.CancelledNaming() });

// Incorrect: 'subtle' does not exist. Put row deletion in More.
button(h, { label: 'Delete', variant: 'subtle', onPress: NoteEditorMessage.ClickedDelete() });
```

## IconButton

Use `iconButton` for a control that shows only an icon, such as close, more or previous.
When a word fits, use `button`. Because: a label is faster to read than an icon.

- Variants: `ghost` (the default), `secondary`, `outline`, `destructive`, `default`. Nothing else exists.
- `default` is the filled accent, so it counts as the view's primary action.
- Sizes: `xs` `28px`, `sm` `32px`, `default` `36px`, `lg` `40px`, `xl` `44px`. Use `sm` for compact pointer controls and `xl` on phones.
- `corners: 'circle'` makes it round. The default is `square`.
- Name it with `ariaLabel`, or `.attr('aria-label', ...)`. A tooltip only repeats the name, and never replaces it.

```ts
// Correct: from packages/design-system/ui/web/internal/scheduling-parts.ts. The label names the step.
iconButton(h, { variant: 'ghost', size: 'sm', onPress: options.step(direction) })
  .attr('aria-label', label)
  .children(icon(h, { icon, size: 16 }));

// Incorrect: no accessible name, so a screen reader says only "button".
iconButton(h, { onPress: Message.Closed() }).children(icon(h, { icon: X, size: 16 }));
```

## Copy and placement

- Label each button with its outcome, starting with a verb: "Add note", "Save changes", "Create space". Never "Submit", "OK" or "Yes".
- Put a `destructive` button apart from the confirm action, with `gap-2` or more, and never as the default focus.
- Give each repeated button an `accessibleName` that starts with its visible label, such as `Edit note ${title}`. Because: speech input finds the button by the words a user sees (WCAG 2.5.3).
- Touch targets: on a touch screen, every `button` grows an invisible `44px` tall hit area and keeps its drawn height. Keep `gap-2` between adjacent buttons. An `iconButton` alone on a phone takes `size: 'xl'` (`44px`).
