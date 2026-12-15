# Lists, tables, badges and data

Source of truth: [list.ts](../../packages/design-system/ui/web/list.ts), [item-options.ts](../../packages/design-system/ui/item-options.ts), [swipe-row-options.ts](../../packages/design-system/ui/swipe-row-options.ts), [data-table-options.ts](../../packages/design-system/ui/data-table-options.ts), [table.ts](../../packages/design-system/ui/web/table.ts) and [options.ts](../../packages/design-system/ui/options.ts).

## Choose the collection

```text
Does each row compare 3 or more values in columns?
 └── Yes -> a table (see tables)
Is opening the record the only action on the row?
 └── Yes -> ItemList with Item
Does each row hold its own controls, such as an inline editor or row buttons?
 └── Yes -> List with ListItem
Is it a handful of metrics?
 └── Yes -> StatCard in a grid
Is it events in time order?
 └── Yes -> Timeline
```

A list that can pass 50 rows renders through `VirtualList` from `effect/ui/kit`, as `features/notes/web/notes-screen.ts` does, so the device draws only visible rows. Only the design system may import `effect/ui/kit`, so a direct screen import needs an `exceptions` entry in `docs/contributing/architecture/primitives.yaml`. Use the shared wrapper when available.

## List and ListItem

A bordered, rounded `ul` on `bg-surface`, with a hairline between rows. It has no options and no states of its own.
Give the `list` an `aria-label`. Show keyboard focus and selection independently of hover.

Use [interactive rows](./interaction-defaults.md#from-a-row-to-a-decision) for editable properties. Keep each picker and the [More menu](./menus-and-popovers.md#dropdownmenu-and-contextmenu) outside the title link. Reuse detail writes and recovery, and test focus plus scroll anchoring when an edit moves a filtered row.

```ts
// Correct: from features/notes/web/notes-screen.ts. Each row is a note's inline editor.
list
  .list(list(h).attr('aria-label', 'Notes'))
  .children(
    list.items.map((index) =>
      list
        .item({ element: listItem(h).key(id), index })
        .children(NoteRow(h, { key: id, props: { id } })),
    ),
  );

// Incorrect: navigation as rows with "Open" buttons. Use SidebarItem, or Item with onPress.
list(h).children(
  listItem(h).children(
    text(h).children('General'),
    button(h, { label: 'Open', variant: 'ghost', size: 'sm' }),
  ),
);
```

`features/notes/web/spaces-panel.ts` still renders spaces as rows with "Open" buttons.
The open proposal [notes-list](./proposals/notes-list.md) replaces it. Do not copy it.

## Item and ItemList

Use `item` for a row that is one thing and opens on press. Use `list` when the row holds controls.
`item` takes `title`, `subtitle`, `leading`, `trailing`, `onPress`, `element` and `wrap`.
`wrap: true` lets a long title wrap instead of ending in an ellipsis. Pass it when the title is the whole content, such as a note.
With `onPress` it renders a real button. A row that opens its own route passes `element: h.a.attr('href', ...)`, so it is a link.

```ts
// Correct: from packages/design-system/ui/web/inline-citations.ts
itemList(h).children(
  refs.map((ref) =>
    item(h, {
      title: ref.label,
      subtitle: ref.host,
      leading: badge(h, ref.n),
      element: source(h, ref),
      onPress: options.onOpen?.(ref),
    }).key(`ref-${ref.n}`),
  ),
);
```

## SwipeRow

Wraps a mobile row with dual-threshold full-swipe actions on native (`swipeRow(h, { key, leadingPrimary, leadingSecondary, trailingPrimary, trailingSecondary, children })`). On web it passes `children` through so desktop rows keep click and keyboard actions. Leading swipes advance status (short `68pt` or brisk flick = primary, long `148pt` = terminal). Trailing swipes handle reversible undo or clear. Release snaps back with a spring (`reducedMotion` aware). Disabled edges rubber-band; omitting all actions disables swipe cleanly. Always keep tap-to-sheet parity.

## Tables

`dataTable`, `dataGrid`, `filterTable` and the `table` parts are in [tables](./tables.md).

## Badge

A badge displays read-only metadata. Use a named control for an editable value. A tag is removable or selectable: use `tagInput` for typed tags, and a `toggleGroup` for filter chips (see [forms](./forms.md)).

Variants: `outline`, `default`, `secondary`, `success-light`, `warning-light`, `destructive-light`, `success`, `warning`, `destructive`, `primary`.
Nothing else exists. `info` aliases `secondary`, and `error` aliases `destructive-light`. Never pass them, or the older `tone`.

```text
Is it a count, such as "12 notes"?
 └── No badge. Caption text: text-caption text-fg-muted tabular-nums
Is it neutral metadata, such as "Draft"?
 └── outline
Is it a status?
 ├── Failed, blocked or overdue -> destructive-light
 ├── Pending or at risk -> warning-light
 └── Done or active -> success-light
Is it an informational label, such as a plan name?
 └── secondary
Must one status stand out above everything in the view?
 └── success, warning or destructive (solid fill), at most once per view
Otherwise -> default
```

Never pass `primary`. Because: accent marks only the primary action, the active item and focus.
Sizes: `sm` (`16px` tall, `10px` uppercase text), `default` (`20px`), `lg` (`24px`). Use `default`.
`sm` text falls below the `12px` floor. Keep counts in caption text.
`dot: true` adds a dot before the label.

```ts
// Correct: from packages/design-system/ui/web/block-credit-topup.ts. A status at the default size.
badge(h, { variant: 'success-light', label: `+${int(pack.bonus)} bonus` });

// Correct: a count beside a title is caption text, not a badge.
h.span
  .class('text-caption text-fg-muted tabular-nums')
  .children(count === 1 ? '1 note' : `${count} notes`);

// Incorrect: a status shown by color alone, with an invented variant.
badge(h, { variant: 'red', className: 'size-2' });
```

## Pagination and more rows

- A product list virtualizes and shows every row. `dataTable` pages on the device with `pageSize`, and `dataGrid` draws its own footer.
- `pagination(h, { count, page, onPageChange })` draws a whole pagination: Previous, the page range with gaps (`paginationRange`), and Next, at one width as the page moves. Leave out `page` to keep the page inside, from `defaultPage`. The `pagination` parts are for result pages that each have a URL.
- Never use `ixPagination` or `ixLoadMore`, which are gallery studies.
- `recordsTable` is a company grid with search, a strength filter and selection, which the caller owns. See [tables](./tables.md#recordstable).

## Charts

`barChart`, `lineChart` and `areaChart` draw the caller's rows: `data`, `xKey` and `series`, where each series names a field, a label and a `data-N` token. Formatters and `locale` print the numbers. The caller owns the hover through `hoveredIndex`, the picked series through `activeSeries` and the period through `range`.

- `status: 'loading'` draws skeleton bars. `status: 'error'` shows `errorMessage`, or a default that names the next step, with Retry when `onRetry` is passed.
- No rows show the required `emptyMessage` in `emptyState`. `emptyAction`, a `label` and an `onPress`, adds one secondary button for the next step, such as "Show all months".
- A screen reader hears a summary and reads the rows as a table.

## Other data parts

- **StatCard:** `label`, `value` (a number prints in `locale`), `change` with `trend` `up`, `down` or `neutral` (spoken through `labels`), `description` and `icon`. `status` `loading` holds the value's place. `error` shows `errorMessage`, or a default that names the next step, with Retry when `onRetry` is passed. Its value sets `tabular-nums`.
- **Timeline:** items with `title`, `date`, `description`, and `variant` `default`, `success`, `warning` or `destructive`. `label` names the list, such as "Order history".
- **Avatar:** parts `root`, `image` and `fallback`. One size, `40px`. `avatarGroup` stacks them. **Kbd** is one key, such as `kbd(h).children('Enter')`.
- **Work tracking blocks:** `blockIssueTracker` takes `issues`: `id` such as `ENG-142`, `title`, the team's own `status` word, `done`, `priority` and `assignee`. It also takes a `label`, an `emptyMessage`, and `status` with `errorMessage` and `onRetry`. Generic words come through `labels`. `onOpen` makes each title a 44px button that opens its issue, and `href` makes it a link that opens in a new tab. `emptyAction` gives the empty state one next action, such as Create issue.
- `blockPriorityBadge` shows one `priority` on Badge's status roles: urgent `destructive-light`, high `warning-light`, medium `secondary`, low `outline`. Never color a priority by hand.
