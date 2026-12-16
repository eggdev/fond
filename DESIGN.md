# Design System

Fond ships a warm light-first and warm charcoal dark consumer aesthetic built for fast, trustworthy daily health and kitchen decisions.
Keep primary views focused on today's remaining actions and live vitals. Reveal density, breakdown details, and editing controls inside sheets and progressive sections.
Surfaces step cleanly from warm canvas (`bg`) to crisp card (`surface`) and inset well (`surface-raised`), paired with Inter, Geist Mono `tabular-nums`, and persistent semantic metric colors.
The ember accent (`accent`) highlights the brand mark, active controls, and at most one primary CTA per screen, while basil (`success-fill`) signals completion.

## Load-bearing rules

Each rule names the failure it prevents. Apply the reason to a case the rule does not name.

1. **Use semantic tokens only.** Style product code with role classes from `packages/design-system/ui/theme.css` in `.class(...)`, such as `bg-surface`, `text-fg-muted` and `border-line`. Never call `stylex.create` in `features/` or a product screen: StyleX belongs to `packages/design-system`. Never write a hex, `rgb()`, a bracket value such as `p-[13px]`, `var(--…)` in a class, a color in `.style({ ... })`, or a `dark:` class. Because: a raw value misses the next restyle and the contrast its role was measured for.
2. **Only the roles exist.** `theme.css` starts from `--*: initial`, so Tailwind defaults such as `bg-white`, `text-gray-500`, `text-sm`, `font-bold`, `rounded-lg`, `shadow-sm` and `max-w-prose` compile to nothing. Pick a role from the [color tokens](./docs/design/tokens.md) or [type, space and motion](./docs/design/type-space-motion.md). Because: a class that compiles to nothing fails silently, and the element loses its style.
3. **Compose from `packages/design-system`.** Pick each component with the [chooser](./docs/design/components.md). Import it from `@repo/design-system/ui/web/<name>` or `@repo/design-system/ui/native/<name>`. Never render a raw element that a component replaces in product screens, such as `h.button`, `h.input`, `h.textarea`, `h.select`, `h.label`, `h.p`, `h.hr`, `h.progress` or `h.h1` to `h.h4`. Each meta's `replaces` lists them, and the lint names the component. Never import template inventory, which is every `ix-*` module, or the losing side of a duplicate in the chooser. Because: a raw control drops the focus ring, the states and the native adapter that the shared one already has.
4. **Variants are closed sets.** Each topic file lists every variant and size that exists. An unlisted one, such as `variant: 'subtle'`, is a bug. Use `className` for layout only: width, flex and grid placement. Because: an invented variant fails the type check, and the usual workaround, a `className` that restyles the component, forks the design.
5. **One primary action per screen.** Pass an explicit `variant` on every `button` in product code. Never place two `variant: 'primary'` buttons in the same view: one primary per view is a hard limit. Ask the safety question first: a destructive action is never `primary`. Because: two primaries make the user choose which one the screen is for.
6. **Visible labels on every form field.** Compose inputs inside `field` with a persistent `<label>`. Never use `placeholder` as the only label. Because: a placeholder disappears on the first keystroke, so the user forgets what the field asks, and a screen reader may not announce it.
7. **Use the [shared interaction defaults](./docs/design/interaction-defaults.md).** Left-align titles in one shared toolbar. Assistant conversations have no header. Use a desktop sidebar and phone tabs. Open mobile record details in a form sheet. Make editable row icons work in place. Use dual-threshold `swipeRow` actions on mobile status rows. Choose controls by task and platform. Let people act on results inside a conversation. Preserve the place a person returns to. Because: different shells for the same task lose context and make familiar controls hard to find.
8. **Space with system.** Use parent `gap` instead of per-child margins, cap reading copy near `65ch` with `max-w-xl`, set `tabular-nums` on numeric columns and counts, and keep touch targets at least `44x44px` on touch screens. Because: margins drift apart between screens, long lines tire the eye, proportional digits make counts jitter, and a small target makes a thumb miss.
9. **Every state is designed.** Handle default, hover, focus, pressed, disabled, loading, empty and error states. Errors always carry three signals: border color, icon and text. Because: an undesigned state is the one a user meets first when something goes wrong, and color alone fails a color-blind user.

The experience, the honest states and the copy rules live in the [UX thesis](./docs/design/ux.md). `check-copy` enforces the phrase list in `tools/copy-rules.yaml` and `.clutch/copy-rules.yaml`. The prose keeps the reasons, and the YAML keeps the phrases.

## Common UI mistakes

Use the [interaction rules](./docs/design/ux.md#honest-states) for loading,
pending writes and recovery. These details matter when assembling the screen:

- Use a link or `sidebarItem` for a destination so a user can open it in a new tab.
- Give each `iconButton` its own `ariaLabel`. A tooltip only repeats the name.
- Preserve a visible `2px` focus ring with `2px` offset for keyboard navigation.
- Use `skeleton` for missing content and `emptyState` for a successful empty read.
- Use the submitting button's loading state to prevent repeat presses.
- Keep arrow-key and pointer highlights instant. A delayed highlight trails the user.
- Avoid `transition-all`, which can animate layout by accident. Name the properties
  or use `transition-control` or `transition-field`.

## Components

- Folders: `packages/design-system/ui/web`, `packages/design-system/ui/native`
- Outside the system: `ix-*`

`check-design-system` reads this list. Every other module is in the system and needs its metadata.

## Reference guides

Load only the file your current task needs:

| Topic                                 | File                                                                                     | Read when                                                             |
| ------------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Component chooser                     | [docs/design/components.md](./docs/design/components.md)                                 | Choosing any component, or checking an exact UI term                  |
| Component inventory                   | [docs/design/inventory.md](./docs/design/inventory.md)                                   | Checking whether a module exists, or is template inventory            |
| UX thesis: screens, states, copy      | [docs/design/ux.md](./docs/design/ux.md)                                                 | Adding or changing anything a user sees or reads                      |
| Color tokens                          | [docs/design/tokens.md](./docs/design/tokens.md)                                         | Choosing a background, a text color, a border or a shadow             |
| Type, space and motion                | [docs/design/type-space-motion.md](./docs/design/type-space-motion.md)                   | Choosing a type size, a gap, a radius or a duration                   |
| Buttons, icon buttons and links       | [docs/design/buttons.md](./docs/design/buttons.md)                                       | Adding any action, toolbar control or navigation link                 |
| Forms, fields and choices             | [docs/design/forms.md](./docs/design/forms.md)                                           | Building inputs, selects, checkboxes, switches or validation          |
| Dates and times                       | [docs/design/dates.md](./docs/design/dates.md)                                           | Asking for a day, a span of days or a time                            |
| Overlays: dialogs, sheets and drawers | [docs/design/overlays.md](./docs/design/overlays.md)                                     | Confirming an action, or opening a task over the page                 |
| Menus and popovers                    | [docs/design/menus-and-popovers.md](./docs/design/menus-and-popovers.md)                 | Adding a menu, a popover, a tooltip or a hover card                   |
| Feedback: loading, empty, error       | [docs/design/feedback.md](./docs/design/feedback.md)                                     | Designing a loading, empty, error or success state                    |
| Lists, tables, badges and data        | [docs/design/data-display.md](./docs/design/data-display.md)                             | Showing rows, columns, counts, statuses or metrics                    |
| Schedules and filters                 | [docs/design/schedules.md](./docs/design/schedules.md)                                   | Showing events or tasks over time, or filtering a long list           |
| Comparisons and diffs                 | [docs/design/comparisons.md](./docs/design/comparisons.md)                               | Comparing plans, or showing proposed edits to rows or a file          |
| Tables                                | [docs/design/tables.md](./docs/design/tables.md)                                         | Showing rows compared in columns, sorted, filtered or paged           |
| Boards                                | [docs/design/boards.md](./docs/design/boards.md)                                         | Showing cards that move between columns, such as a status board       |
| Layout, shell and surfaces            | [docs/design/layout-and-shell.md](./docs/design/layout-and-shell.md)                     | Designing a new screen, a section, a card or a page frame             |
| Navigation and tabs                   | [docs/design/navigation.md](./docs/design/navigation.md)                                 | Adding a destination, tabs, filters or a breadcrumb                   |
| Phone tabs and search                 | [docs/design/mobile-navigation.md](./docs/design/mobile-navigation.md)                   | Designing phone navigation below `64rem` or native bottom tabs        |
| Design proposals                      | [docs/design/proposals/](./docs/design/proposals/)                                       | Building against an adopted direction, or choosing one                |
| Cross-platform styling architecture   | [docs/contributing/architecture/styling.md](./docs/contributing/architecture/styling.md) | Editing StyleX modules, native token compilation, or porting controls |
| Design token principles               | [docs/principles/design-tokens.md](./docs/principles/design-tokens.md)                   | Adding a new semantic role to `theme.css`                             |

## Pre-handoff UI checklist

Use [Done for a visible change](./docs/design/ux.md#done-for-a-visible-change).
Inspect the rendered result against the [visual rules](#load-bearing-rules).
