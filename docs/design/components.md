# Component chooser

Every component is in `packages/design-system/ui/web/<name>.ts`, with a native twin in `ui/native/<name>.ts` that takes the same options.
Import from `@repo/design-system/ui/web/<name>` or `@repo/design-system/ui/native/<name>`.
Live samples are at `/gallery` in development.

## How to choose

1. For a searchable collection, start with [workspace, collection, row and detail](./workspace.md). Find other jobs below. Use the product choice. Follow the links for interaction details. Read the options type for variants and the gallery for examples.
2. A module not named in this table is a specialty, chart, AI or novelty component, or template inventory. Check the inventory before you use it.
3. If no component fits, ask for a design proposal. Never build a one-off component in a feature.

| Job                                      | Product choice                              | Topic                                 |
| ---------------------------------------- | ------------------------------------------- | ------------------------------------- |
| An action                                | `button`                                    | [buttons](./buttons.md)               |
| An icon-only action                      | `iconButton`                                | [buttons](./buttons.md)               |
| An action that reads as text             | `button`, `variant: 'link'`                 | [buttons](./buttons.md)               |
| A route change                           | A link, or `sidebarItem`                    | [buttons](./buttons.md)               |
| Copy a value                             | `copyButton`                                | [buttons](./buttons.md)               |
| A typed value in a form                  | `field` + `input` or `textArea`             | [forms](./forms.md)                   |
| An inline title edit in a row            | `textField`                                 | [forms](./forms.md)                   |
| Compare visible options                  | `radioGroup`                                | [forms](./forms.md)                   |
| Occasional compact choice                | `select`                                    | [forms](./forms.md)                   |
| On or off, applied at once               | `switchControl`                             | [forms](./forms.md)                   |
| On or off, saved with the form           | `checkbox`                                  | [forms](./forms.md)                   |
| Filter chips over one list               | `toggleGroup`, `variant: 'pill'`            | [forms](./forms.md)                   |
| Rules that narrow a long list            | `filterBuilder`                             | [schedules](./schedules.md)           |
| A day in a form                          | `datePicker`                                | [dates](./dates.md)                   |
| A span of days                           | `dateRangePicker`                           | [dates](./dates.md)                   |
| A time of day                            | `timePicker`                                | [dates](./dates.md)                   |
| Confirm a delete                         | `alertDialog`                               | [overlays](./overlays.md)             |
| A short task that needs full attention   | `dialog`                                    | [overlays](./overlays.md)             |
| Desktop details beside the page          | `sheet`                                     | [overlays](./overlays.md)             |
| Inspect or edit a record on a phone      | Form sheet                                  | [overlays](./overlays.md)             |
| A short option panel on a phone          | `drawer`                                    | [overlays](./overlays.md)             |
| Controls anchored to a trigger           | `popover`                                   | [menus](./menus-and-popovers.md)      |
| A short hint on hover or focus           | `tooltip`                                   | [menus](./menus-and-popovers.md)      |
| Actions on one thing                     | `dropdownMenu`                              | [menus](./menus-and-popovers.md)      |
| A failed read or a refused write         | `alert`, `variant: 'destructive'`           | [feedback](./feedback.md)             |
| A confirmation the user can miss         | `toast` from `toast-store`                  | [feedback](./feedback.md)             |
| Nothing to show                          | `emptyState`                                | [feedback](./feedback.md)             |
| Data on its way                          | `skeleton`                                  | [feedback](./feedback.md)             |
| A wait inside a button                   | `button`, `loading: true`                   | [buttons](./buttons.md)               |
| Rows that hold their own controls        | `list` + `listItem`                         | [lists and tables](./data-display.md) |
| Rows that open on press                  | `itemList` + `item`                         | [lists and tables](./data-display.md) |
| Quick touch actions on a phone row       | `swipeRow`                                  | [lists and tables](./data-display.md) |
| Rows compared in columns                 | `dataTable`                                 | [tables](./tables.md)                 |
| Rows filtered by status                  | `filterTable`                               | [tables](./tables.md)                 |
| Companies with a strength filter         | `recordsTable`                              | [tables](./tables.md)                 |
| An editable row property                 | Named control with a picker                 | [lists and tables](./data-display.md) |
| A read-only status label                 | `badge`                                     | [lists and tables](./data-display.md) |
| A count beside a title                   | Caption text with `tabular-nums`            | [lists and tables](./data-display.md) |
| An independent summary                   | `statCard`                                  | [lists and tables](./data-display.md) |
| Events by day, or tasks over time        | `eventCalendar` or `ganttChart`             | [schedules](./schedules.md)           |
| Plans compared by feature                | `comparisonTable`                           | [comparisons](./comparisons.md)       |
| Proposed edits to rows, or to a file     | `diffTable` or `fileDiff`                   | [comparisons](./comparisons.md)       |
| Cards moved between columns              | `kanban`                                    | [boards](./boards.md)                 |
| A sales pipeline of leads or deals       | `pipelineBoard`                             | [boards](./boards.md)                 |
| The frame of a screen                    | `screen`                                    | [layout](./layout-and-shell.md)       |
| A visible screen title in the shared bar | `h1` or `heading(h, 1)`, never a raw `h.h1` | [type](./type-space-motion.md)        |
| A section title with an action           | `sectionHeader`                             | [layout](./layout-and-shell.md)       |
| A group needing its own boundary         | `card`                                      | [layout](./layout-and-shell.md)       |
| A main place in the product              | Desktop `sidebarItem` or phone bottom tab   | [navigation](./navigation.md)         |
| Views of the same thing                  | `tabs`                                      | [navigation](./navigation.md)         |
| Parent links in hierarchical content     | `breadcrumb`                                | [navigation](./navigation.md)         |

## Rules for the whole inventory

- **Template inventory stays in the repository, outside the system.** Product code never imports it. It is every `ix-*` module, and nothing else.
- **Every other module is in the system**, the blocks and the showcase modules too: `block-*`, `advanced-*`, `aicss-*`, `studio-*` and the novelty set.
- **The losing side of a duplicate** below stays in the system when it is not an `ix-*` module. Product code still never picks it.
- **A `block-*` module is a whole screen or panel built from the system.** It takes its data as props and reports each intent as an event. A block that still holds its own sample data is mid-conversion: read it as a reference, and never import it until its meta lands.
- **A job that only an `ix-*` module does** needs a design proposal, such as a tree view or a reorderable list. The proposal brings a component into the system.
- **A specialty component** below may be used when its job comes up. Read its options file first, because these have no topic file.
- **A novelty component** is for marketing pages and demos. Never use it in the workspace.

## Duplicates

Product code composes from the left column, never the right. An `ix-*` module on the right is template inventory. The others stay in the system.

| Use                     | Not in product code     |
| ----------------------- | ----------------------- |
| `dialog`                | `ixModal`               |
| `dropdownMenu`          | `menu`, `gooeyDropdown` |
| `select`                | `ixDropdown`            |
| `tabs`                  | `ixTabs`, `tabsSubtle`  |
| `textArea`              | `textarea`              |
| `emptyState`            | `empty`                 |
| `toast`                 | `sonner`                |
| `button` with `loading` | `ixLoadingButton`       |
| `sheet`                 | `ixDrawer`              |
| `popover`               | `ixPopover`             |
| `accordion`             | `ixAccordion`           |
| `pagination`            | `ixPagination`          |
| `inputOTP`              | `ixOtpInput`            |
| `command`               | `ixCommandPalette`      |
| `contextMenu`           | `ixContextMenu`         |

## Inventory

Every module, grouped by kind, is in the [inventory](./inventory.md).

## Vocabulary

Use these words in specs, issues and reviews, so near-synonyms never blur:

- **Badge vs tag:** a badge is attached and read-only. A tag is removable or selectable.
- **Tooltip vs popover:** a tooltip is read-only text on hover or focus. A popover opens on press and holds controls.
- **Dialog vs sheet vs drawer:** a dialog sits centered and interrupts. A sheet can present a desktop side panel or a phone form. A drawer holds short options on a phone.
- **Tokens vs variables:** a CSS variable is any `--name`. A semantic token is a role, such as `--surface` or `--accent-text`, that names a job.
- **Swipe actions (leading vs trailing, dual-threshold):** a leading swipe (right) commits forward status actions, short for primary and long for terminal. A trailing swipe (left) handles reversible undo or clear. Release past a threshold commits; dragging back cancels.
