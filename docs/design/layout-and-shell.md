# Layout, shell and surfaces

## The shell

The [shell](../../apps/web/src/app.ts) supplies navigation. Use the shared
[workspace](./workspace.md) for a collection and its detail. The collection
owns the toolbar. Follow [interaction defaults](./interaction-defaults.md#navigation)
for titles, Back, Close and conversations. The starter uses a 224px rail
above 900px. [Phone navigation](./mobile-navigation.md)
keeps frequent destinations in reach. A focused sign-in or onboarding
flow can omit workspace navigation.

## Choose the surface

Start with the content in reading order. Use type and gaps to show what
belongs together. Add a boundary when it clarifies ownership or scrolling.

- Use [screen](../../packages/design-system/ui/web/screen.ts) for a centered
  page. A collection already supplies a bounded content area. Give maps and comparison tables enough
  room to work in the shared shell. Keep viewport reads in the shell.
  Let sections adapt to their available space with container queries.
- Use [sectionHeader](../../packages/design-system/ui/web/section-header.ts)
  for a section inside the page. Omit redundant descriptions. Add a local
  action only when someone needs it while reading that section.
- A [card](../../packages/design-system/ui/web/card.ts) can group an
  independent summary or form. Use one [collection](./data-display.md) for
  peers. Repeated frames and nested shadows obscure what belongs together.
- Align headings with content. Use parent [gaps](./type-space-motion.md#spacing)
  between groups. Keep secondary facts beside or beneath the value they
  qualify. Put a divider only where a reader needs a break.

## Blocks

Read the nearest `block-*` example in the [inventory](./inventory.md) for
component usage. Sample controls, navigation and private styles belong
to the example. Import a block only once it takes product data, emits
intents and has component metadata.
