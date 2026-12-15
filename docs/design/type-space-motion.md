# Type, space and motion

The values live in [theme.css](../../packages/design-system/ui/theme.css).
Colors are in [color tokens](./tokens.md).

## Typography

Fonts: **Inter** (`font-sans`) for UI, and **Geist Mono** (`font-mono`) for code, IDs and shortcuts.
Left-align the shared bar's single screen title. Use `h1` or `heading(h, 1)` from [Typography](../../packages/design-system/ui/web/typography.ts). A section title is `h2`, or `sectionHeader` when it has an action.
For a headerless assistant, name the conversation region programmatically.
Never write a raw `h.h1` to `h.h4` in product code. Because: a raw heading restyles itself, so two screens drift to two heading sizes.
`features/notes/web/notes-screen.ts` still writes a raw `h.h1`. Do not copy it.
Body copy, labels and captions take the role classes below on `h.p` or `h.span`.

| Role           | Class          | Weight          | Tracking           | Use for                                |
| -------------- | -------------- | --------------- | ------------------ | -------------------------------------- |
| Screen heading | `text-heading` | `font-semibold` | `tracking-heading` | The shared bar’s visible screen title  |
| Section title  | `text-title`   | `font-semibold` | `tracking-tight`   | A panel or section `h2`                |
| Body           | `text-body`    | `font-normal`   | none               | Long copy, and the text inside a field |
| Control label  | `text-label`   | `font-medium`   | none               | Field labels, buttons, secondary copy  |
| Caption        | `text-caption` | `font-normal`   | none               | Counts, timestamps, metadata           |

Only these five sizes exist. Tailwind defaults such as `text-xs`, `text-sm`, `text-2xl`, `font-bold`, `rounded-lg` and `shadow-sm` compile to nothing.

```ts
// Correct: from apps/web/src/gallery-typography.ts
Typography.h1(h).children('The Great Gatsby');

// Incorrect: a raw heading with a Tailwind default size and weight that the theme does not define
h.h1.class('text-2xl font-bold').children('Notes');
```

- Use at most 2 weights in one view: `font-normal` plus `font-medium` or `font-semibold`. Because: each extra weight is another level the eye must sort.
- `h1`, `h2` and `sectionHeader` set their own tracking. `tracking-card-title` and `tracking-badge-small` belong to `card` and `badge`, and `tracking-sidebar-label` only to uppercase group labels.
- Never set visible text below `12px`. Because: smaller text fails on a phone held at arm's length. `badge` `sm` draws `10px` text, so never use it for a count.
- Cap prose near `65ch` with `max-w-xl`. `max-w-prose` compiles to nothing. Because: long lines tire the eye.
- Set `tabular-nums` on every count, price, metric and numeric column. Because: proportional digits make a changing number jitter.
- Write `…`, not `...`. Use sentence case in every title, label and button.
- Underline only links.

## Spacing

The base unit is `4px` (`--spacing: 0.25rem`), so `gap-4` is `16px`.

| Between                                  | Class   |
| ---------------------------------------- | ------- |
| Major page sections                      | `gap-6` |
| Cards, or the fields of a form           | `gap-4` |
| A title and its description              | `gap-1` |
| Paired controls, such as Cancel and Save | `gap-2` |

- Space siblings with the parent's `gap`. Never give a child `mb-*` or `mt-*` to space it from a sibling. Because: margins drift apart from screen to screen.
- Keep touch targets at least `44x44px`. `--spacing-control` is that size. Because: a smaller target makes a thumb miss.
- `--spacing-row` is the height of one list row.

## Radii

| Element                        | Class             |
| ------------------------------ | ----------------- |
| A button, a field, a menu item | `rounded-control` |
| A card, a list, a dialog       | `rounded-surface` |
| A badge, an avatar, a dot      | `rounded-pill`    |

A nested corner follows inner radius = outer radius minus padding.
A control inside a `rounded-surface` card takes `rounded-control`.
Because: unequal curves look like a mistake.

## Motion

Every duration is a `--speed-*` token, written as `duration-(--speed-quick)`.

| Token              | Use for                                             |
| ------------------ | --------------------------------------------------- |
| `--speed-quick`    | Hover, press, toggle and focus changes              |
| `--speed-fade-out` | A dismissed banner, popover or deleted row          |
| `--speed-regular`  | A sidebar collapse, a tab switch, a dialog entrance |
| `--speed-slow`     | A toast, a chart tooltip glide                      |
| `--speed-drawer`   | A drawer's slide only                               |

- Entrances use `ease-out` (`--ease-out`). Exits are shorter than entrances.
- Never write `transition-all`. Use `transition-control` for a control, `transition-field` for a field, or name the properties. Because: `all` animates layout by accident.
- Animate `transform` and `opacity` only, plus short color changes. See [compositor-only motion](../principles/compositor-only-motion.md).
- Never animate a highlight that arrow keys or the pointer move. Because: motion there makes the interface feel slow.
- Reduced motion sets every `--speed-*` token to zero in `theme.css`, so a token duration respects it for free.

`repo-classes/speed-tokens-only` and `repo-classes/no-transition-all` enforce the duration and `transition-all` rules in classes.
