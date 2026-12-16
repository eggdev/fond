# Forms, fields and choices

See [field.ts](../../packages/design-system/ui/web/field.ts), [field-options.ts](../../packages/design-system/ui/field-options.ts), [select-options.ts](../../packages/design-system/ui/select-options.ts) and [choice-options.ts](../../packages/design-system/ui/choice-options.ts).

## Choose the control

Start with what people know and how frequently they change it. Keep
common choices beside the results. Disclose the rest through Filters.
Show applied constraints with a way to clear them.

- For comparable alternatives, use `radioGroup`. Put the text next to each
  dot. Reserve card options for choices that need an explanation.
- For an occasional choice use `select`. Prefer the system picker on a
  phone when it fits. Use `combobox` if searching beats scrolling.
- Use a named `toggleGroup` for a short set of filters on the same list.
  Use [navigation](./navigation.md) to switch jobs.
- Use `switchControl` for an immediate change and `checkbox` for one
  applied on save. Group related options under one visible label.
  For an extensive selection use `multiSelect`. For free tags use `tagInput`.
- Use a slider for relative adjustment and `numberInput` for precision.
  Use [date controls](./dates.md) for a known day, time or range.

## Field + Input

Use `field` for a persistent label, description, required state and error.
Pass `htmlFor` and wire the value and change handler on `input`. Use a
placeholder only as an example. A titled row should name its control
with `aria-labelledby` when the label sits outside.

- `textArea`, `select` and `combobox` supply their own labels. Avoid
  nested fields. Reserve hidden labels for self-explanatory composers.
- `textField` supplies a placeholder and accessible name. Limit it
  to a visibly named inline edit. Use `searchInput` for list search.
- A one-time code uses `inputOTP` with one input for paste and autofill.
  Keep pending checks read-only, and return focus on failure.

## Layout and validation

Keep related fields together with parent gaps. Place errors under the
affected input with a border, icon and recovery text. Focus the first
invalid field on submit. Preserve permitted input and prevent repeat
submissions while saving. Exercise keyboard, touch, invalid values and
a refused write in the real form.
