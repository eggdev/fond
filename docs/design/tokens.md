# Color tokens

One file owns every color: [theme.css](../../packages/design-system/ui/theme.css).
This page says which role to use for which job.
Type, spacing, radii and motion are in [type, space and motion](./type-space-motion.md).

## The layer rule

Product code reads semantic roles only. Never a primitive, never a raw value.

| Layer         | Where                                                                   | Who reads it                      |
| ------------- | ----------------------------------------------------------------------- | --------------------------------- |
| Primitive     | `:root` in `theme.css`, such as `--surface: #18191e` or `--data-head`   | `theme.css` and the design system |
| Semantic role | Tailwind class `bg-surface`, or `color.surface` from `tokens.stylex.ts` | Product code and components       |
| Component     | `button`, `card`, `alert`                                               | Product code                      |

- In `apps/` and `features/`, style with role classes in `.class(...)`, such as `bg-surface`, `text-fg-muted` or `border-line`.
- Never call `stylex.create` in a product screen. StyleX belongs to `packages/design-system` and the gallery's demo files, which are not patterns for product code.
- Never write a hex, `rgb()`, `oklch()`, a bracket value such as `bg-[#0f1011]`, `var(--surface)` in a class, or a `dark:` class.
- Keep colors out of inline styles. Use a role that can adapt to the theme.
- Never use a Tailwind palette name, such as `bg-white`, `text-gray-500` or `bg-indigo-600`.

Because: `theme.css` starts with `--*: initial`, so only the roles exist as classes.
A palette class compiles to nothing, and the element silently loses its color.
A raw value misses the next restyle and the contrast that its role was measured for.

Component-only primitives, such as `--sidebar-tint`, `--item-hover`, `--data-head` and `--field-border-focus`, belong to one component.
`theme.css` marks each group `@private <owner>`. They are not public roles, so product code renders the component instead: `known-tokens` refuses one outside `packages/design-system`, and `raw-style-values` refuses one in product code.

Some roles share a value today but do different jobs. Pick by the job, never by the value:

- `line-strong` is a selected edge, `focus` is the keyboard ring, and `accent` is the primary fill.
- The [workspace](./workspace.md) owns `rail` for desktop navigation, `glass` for floating controls and `selected` for the active destination.
- `press` is a pressed or current row, and `surface-raised` is a layer that floats above the page.

## Background

Ask in this order. The first yes wins.

```text
Is it a button, a badge or an alert?
 └── Yes -> render Button, Badge or Alert. Never paint bg-accent or bg-danger yourself.
Is it a modal backdrop?
 └── Yes -> bg-scrim
Is it a status wash behind a message?
 ├── Error   -> bg-error-tint
 ├── Success -> bg-success-tint
 ├── Warning -> bg-warning-tint
 └── Info    -> bg-info-tint
Is it the page or the desktop sidebar rail?
 └── Yes -> bg-bg
Does it float above the page: a popover, a menu, a dialog?
 └── Yes -> bg-surface-raised
Is it a card, a panel or a list?
 └── Yes -> bg-surface
Is it a hovered row?
 └── Yes -> hover:bg-hover
Is it the selected or current row, or a field's fill?
 └── Yes -> bg-press
Otherwise -> no background. Let the parent show through.
```

Surfaces step from dark to light: `bg`, `surface`, `surface-raised`.
Never put a darker surface on a lighter one. Because: depth reads as the step in lightness.

## Text

```text
Is the text inside a filled accent element, such as a primary button?
 └── Yes -> text-on-accent (Button sets it for you)
Is it a validation error or a failure?
 └── Yes -> text-error-fg
Is it a success or a confirmation?
 └── Yes -> text-success-fg
Is it a warning?
 └── Yes -> text-warning-fg
Is it a link, or the label of the current item?
 └── Yes -> text-accent-text
Is it an uppercase group label over a list or a sidebar group?
 └── Yes -> text-group-label
Is it secondary: a description, a timestamp, a helper note, a count?
 └── Yes -> text-fg-muted
Otherwise: a heading, body copy or a control label -> text-fg
```

- Never use `text-accent` for text. Use `text-accent-text`. The fill and text roles can change independently.
- Never set `text-group-label` on a hovered row. Because: it drops under WCAG AA on `hover`.
- `text-card-fg` and `text-secondary-fg` belong to `card` and the insight blocks. Product code uses `text-fg` and `text-fg-muted`.

## Border

```text
Is it a field, or a control that shows an error?
 └── Yes -> border-danger (Field sets it through aria-invalid)
Is it a keyboard focus ring?
 └── Yes -> the component's ring. Never draw your own.
Is it the edge of a selected item?
 └── Yes -> border-line-strong
Is it a divider, a card edge or a panel edge?
 └── Yes -> border-line
Otherwise -> no border. Use space instead.
```

- Keep every border `1px`. Write `border` with a role, such as `border border-line`.
- Use `border-line-strong` only for focus or selection. Use `border-line` everywhere else. Because: a `3.54:1` edge on every card reads as a table.
- Never rely on `border-line` alone as a control's only edge. Because: it is a quiet divider, under the `3:1` that WCAG 1.4.11 asks of a control edge.

## Status and data colors

- Status text and icons use `text-success-fg`, `text-warning-fg` and `text-error-fg`. Never a raw hex: the blocks' `#4ade80`, `#fbbf24` and `#f87171` become these three.
- Presence dots render `statusIndicator`. Never write `bg-status-*` in product code, because the owner decided those raw status colors become the `*-fg` roles.
- A series, a kind or a person's tint takes a categorical slot. `data-1-fill` to `data-9-fill` paint the mark, and the matching `data-N-ink` paints a line, a legend glyph, or text on its own tint. Give each entity a fixed slot in slot order, never one by rank, and fold a tenth series into "Other".
- One measure, low to high, takes `data-scale-1` to `data-scale-5`: a heatmap cell, a choropleth region or a funnel step.
- An icon on a data fill takes `on-data`. Never small text on a data fill, because it drops under WCAG AA on four slots.
- Product code passes a chart its data, never a color. The chart picks the slots.
- Trends in metrics: `text-trend-up` with `bg-trend-up-tint`, and `text-error-fg` with `bg-trend-down-tint`.
- Solid status fills, `bg-success-fill` and `bg-warning-fill`, carry white text only. Render `badge` with `variant: 'success'` or `'warning'`.
- `rating-star`, `drawer-handle` and `panel-tint` belong to `rating`, `drawer` and the insight cards.

## Elevation

- A card or a panel: `shadow-card`. `card` sets it.
- A popover, a menu or a dialog: `shadow-raised` on `bg-surface-raised` with `border-line`.
- A focus ring: `shadow-focus`, or `shadow-ring-offset` for a `2px` ring with a `2px` offset.
- Never write `outline-none` without a replacement ring. Because: a keyboard user loses their place.
- A disabled control uses its component's `disabled` option, which draws `bg-disabled` and `text-disabled-fg`. Never write `opacity-*` for a disabled look. Because: it drops the text below WCAG AA.
- `disabled-fg` is 5.25:1 on surface, a step under `fg-muted`, and stays AA on every surface. `disabled` sits under `press` and `hover`, so a disabled control never reads as a hovered one.

## Add a role

Add a role only when no role above names the job.
Follow [design tokens](../principles/design-tokens.md), then run `mise exec -- bun run tokens`.
The run regenerates the StyleX and native tokens.
