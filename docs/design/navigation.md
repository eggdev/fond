# Navigation and tabs

See [sidebar.ts](../../packages/design-system/ui/web/sidebar.ts), [tabs-options.ts](../../packages/design-system/ui/tabs-options.ts), [choice-options.ts](../../packages/design-system/ui/choice-options.ts) and [breadcrumb.ts](../../packages/design-system/ui/web/breadcrumb.ts).

## Sidebar

The shared shell owns primary destinations. Give `sidebarItem` a stable
key, label, icon and route address. Derive `active` from the route so
the current item stays marked on a deep link. Preserve modified clicks
and opening in a new tab. Let user-entered names wrap when truncation
would hide the difference.

Use [phone navigation](./mobile-navigation.md) for the same destinations
on smaller screens. Group occasional destinations by purpose. A new
capability belongs in the task that uses it unless someone would visit
it independently.

## Tabs

Use `tabs` for views of one thing. Under the screen title use
`underline`. Use the parts API with a value, change handler and view.
Use `toggleGroup` for a short filter on one list. Do not turn every
filter or destination into another row of pills.

## Breadcrumb

Add a breadcrumb only when parent links help someone navigate a hierarchy.
Keep the current page marked. Omit duplicate titles.

## Steps

Use `steps` for ordered flows. Give completed, current and upcoming
steps spoken labels so state never depends on color.
