# Design a screen around the work

Start with the [person and task](./docs/design/ux.md#screens). Sketch the
first useful content, the decision it helps someone make and where they
land afterward. For example, in an inbox the first unread message earns
the space. Its subject opens the conversation. Archive acts on that message,
bulk actions appear after selection, and Back returns to the same row.

For a working list, start with the [workspace composition](./docs/design/workspace.md).
It carries the chosen Relay Study 06 reference through reading, editing
and returning on both platforms. Check the rendered task after replacing
the starter with your own data.

## Load-bearing rules

- **Show the work first.** Give the list, map, document or comparison the
  most space and contrast. Align related facts on shared edges. Group with
  spacing first. A border should separate things that can change independently.
- **Expose actions in context.** A destination gets a link. Put frequent
  edits beside their values and occasional actions under More. Reveal
  advanced filters on demand and leave active constraints easy to clear.
  A reading view can have no primary button. Two equal choices in a
  comparison deserve equal weight.
- **Keep the path continuous.** Use the [shared shell](./docs/design/layout-and-shell.md)
  and [interaction defaults](./docs/design/interaction-defaults.md). On a
  phone, give the work the full width and open detail over it. Back should
  restore the query, selection, reading position and focus.
- **Use the system.** Clutch starts with near-black surfaces, quiet
  hairlines, Inter and Geist Mono. Reserve lavender-blue for brand, focus,
  active navigation and at most one primary action. Pick [color roles](./docs/design/tokens.md)
  and [type, spacing and motion](./docs/design/type-space-motion.md) by purpose.
  Raw values and custom component skins break theme changes.

## Common UI mistakes

- Replacing a row of filled buttons with a row of outlines leaves the same
  decisions competing. Move each action to the point where it becomes useful.
- A placeholder disappears. Give fields persistent labels and icon controls
  accessible names. Keep keyboard focus visible and touch targets at least
  44 by 44 pixels. Keep a visible alternative to hover and gestures.
- A second submit while saving can repeat the write. Show pending, failure
  and recovery [where the action happened](./docs/design/ux.md#honest-states).

## Components

- Folders: `packages/design-system/ui/web`, `packages/design-system/ui/native`
- Outside the system: `ix-*`

Use the [chooser](./docs/design/components.md) for the task, then the linked
options and metadata for the API. Use explicit button variants and layout-only
classes on shared components. [Design lint](./docs/contributing/setup/lint-rules.md#design-system-components)
reads the index built from these folders. For an existing app, [check coverage](./docs/contributing/design-adoption.md)
before assuming the starter's components or gates apply.

## Pre-handoff UI checklist

[Exercise the path and inspect the renders](./docs/design/ux.md#done-for-a-visible-change).
If the first thing you see is a toolbar, find what it pushed out of view.
