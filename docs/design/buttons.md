# Buttons, icon buttons and links

See [options.ts](../../packages/design-system/ui/options.ts), [button.ts](../../packages/design-system/ui/web/button.ts), [icon-button-options.ts](../../packages/design-system/ui/icon-button-options.ts) and [styles/button.ts](../../packages/design-system/ui/styles/button.ts).

## Choose the control

- A route needs a link with an address. In the shell use `sidebarItem`
  with `href`. In a collection make the title the link. Keep editing
  controls outside it.
- Use `button` for an action. Ask what belongs beside the content before
  choosing a variant. Keep occasional actions in the [More menu](./menus-and-popovers.md#dropdownmenu-and-contextmenu).
- Use `iconButton` for familiar symbols such as Close or More. Give it
  `ariaLabel`. A tooltip only repeats the name. Give repeated controls
  an accessible name that starts with the visible label and identifies the item.

## Button

Specify the variant. The default is primary. Choose the emphasis by role.

| Role                         | Variant                                          |
| ---------------------------- | ------------------------------------------------ |
| Main commitment, if any      | `primary` once across the rendered view          |
| Irreversible confirmation    | `destructive`, separated and never focused first |
| Ordinary supporting action   | `secondary`                                      |
| Quiet action on a filter bar | `outline`                                        |
| Cancel or local row action   | `ghost`                                          |
| Action in running text       | `link`                                           |

Use `sm` in compact desktop layouts and `default` for forms. Keep touch
targets 44px across with room between them. On phones use `xl` for
standalone icon buttons. A filled `iconButton` counts as the primary action.

Pass `loading` while waiting. Keep the label or give a `loadingLabel`.
For `success` and `error`, supply the matching result label and return
to `idle` from the model. Keep actionable failures on screen. Pass
`disabled`, `icon` and `shortcut` through the control to retain its
contrast, focus behavior and accessible name.
