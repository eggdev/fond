# Navigation and tabs

Source of truth: [sidebar.ts](../../packages/design-system/ui/web/sidebar.ts), [tabs-options.ts](../../packages/design-system/ui/tabs-options.ts), [choice-options.ts](../../packages/design-system/ui/choice-options.ts) and [breadcrumb.ts](../../packages/design-system/ui/web/breadcrumb.ts).

## Choose the navigation

```text
Does it move between the product's main places, such as Notes or Settings?
 ├── Desktop -> SidebarItem in the shell's Sidebar
 └── Phone -> bottom tabs in the shell (mobile-navigation.md)
Does it switch between views of the same thing, such as Details and Activity of one note?
 └── Yes -> Tabs
Does it filter or re-sort one list in place, such as All, Open and Done?
 └── Yes -> ToggleGroup, type 'single', variant 'pill'
Does it navigate an actual hierarchy within content?
 └── Yes -> Breadcrumb when parent links help. Avoid repeating the header.
Does it step through an ordered flow, such as onboarding?
 └── Yes -> Steps
Is it a site menu with panels on a marketing page?
 └── Yes -> NavigationMenu. Never inside the workspace.
```

In-page `tabs` switch views of one task. The shell’s bottom tabs switch destinations.

## Sidebar

The shell's `sidebar` lives in `apps/web/src/app.ts`. A feature adds a `sidebarItem` there, and never renders its own sidebar.

- Parts: `sidebar`, `sidebarHeader`, `sidebarTitle`, `sidebarContent`, `sidebarGroup`, `sidebarGroupLabel`, `sidebarItem` and `sidebarFooter`.
- `sidebarItem` takes `key`, `icon`, `label`, `active`, `collapsed`, `wrap`, `href` and `onPress`. It sets `aria-current="page"` when `active`.
- A destination that is a route passes `href`, so the item is a link that opens in a new tab. With `onPress` too, a plain click sends `onPress` in place of the navigation, and a modified or middle click opens the tab. Without `href` it is a `button`. Native gives an item with `href` the link role. On a touch screen each row is at least 44px tall.
- `wrap: true` lets a long label wrap instead of ending in an ellipsis. Pass it for names a user types, such as space names, which can start alike.
- `sidebarGroup` takes `spaced: true` to set a group apart from the one above.
- `sidebar` takes `collapsed` for a `4rem` icon rail, and `framed` for a sidebar inside a page.
- `sidebarNav` is a compact nav over the caller's `sections`: a workspace header, a quick search, one primary action and destinations with counts and quick-adds. A destination with `href` is a link. The product shell uses `sidebar` and `sidebarItem`; use `sidebarNav` only for a workspace shell with those parts.

```ts
// Correct: from apps/web/src/app.ts
sidebarItem(h, {
  key: 'nav-home',
  icon: HomeIcon,
  label: 'Overview',
  active: isHome,
  onPress: AppMessage.ClickedHome(),
});

// Incorrect: navigation as list rows with "Open" buttons. The row itself never highlights or navigates.
list(h).children(
  listItem(h).children(
    text(h).children('General'),
    button(h, { label: 'Open', variant: 'ghost', size: 'sm' }),
  ),
);
```

## Tabs

Use `tabs` for 2 to 6 views of one thing. Use `toggleGroup` to filter a list. Use separate screens for separate jobs.

- `variant`: `default` (a filled pill list) or `underline`. Nothing else exists. Use `underline` under a screen title, and `default` inside a card.
- `orientation`: `horizontal` (the default) or `vertical`. Use `vertical` only for a settings screen with 5 or more sections.
- `activationMode`: `automatic` (the default) or `manual`.
- The parts shape takes `tabs`, `value`, `onValueChange` and `view`. The older shape takes `tabs` as objects with `onSelect`. Use the parts shape.

```ts
// Correct: from packages/design-system/ui/web/block-settings-page.ts
tabs(h, {
  key: 'settings-page-tabs',
  value: model.section,
  onValueChange: (id) => Message.SelectedSection({ id }),
  tabs: SETTINGS_SECTIONS.map((s) => s.id),
  orientation: 'vertical',
  view: (t) => /* t.list() with t.trigger(id), and t.content(id) per section */,
});

// Incorrect: tabs that switch jobs. "Notes" and "Billing" are separate screens in the sidebar.
tabs(h, { tabs: ['Notes', 'Billing', 'Team'], view: (t) => /* ... */ });
```

## Duplicates

| Use           | Not in product code                | When the other applies                                                |
| ------------- | ---------------------------------- | --------------------------------------------------------------------- |
| `tabs`        | `tabsSubtle`, `ixTabs`, `codeTabs` | `codeTabs` only shows code samples. The other two are gallery studies |
| `toggleGroup` | `ixSegmentedControl`               | Never. A gallery study with a sliding thumb                           |
| `sidebarItem` | `sidebarNav`                       | A workspace shell with a switcher, a search and one primary action    |
| `pagination`  | `ixPagination`                     | Never. See [lists and tables](./data-display.md)                      |

## Breadcrumb

Parts: `breadcrumb`, `breadcrumbList`, `breadcrumbItem`, `breadcrumbLink`, `breadcrumbPage`, `breadcrumbSeparator` and `breadcrumbEllipsis`.
The last item is a `breadcrumbPage`, which sets `aria-current="page"`. Collapse the middle into `breadcrumbEllipsis` past 4 levels.

## Steps

`steps` takes `steps` (`{ title, description }`), `currentStep` and `orientation`. Each step's title carries its state for a screen reader: Completed, Current or Not started, from `labels`, which also names the list.

## Mobile

Use [mobile navigation](./mobile-navigation.md) for destinations, search and return. A feature registers its route with the shell. Keep the header for the current task.
