# Mobile navigation

Use [interaction defaults](./interaction-defaults.md) for the shared shell.
Desktop keeps the [sidebar](./navigation.md#sidebar) at `64rem` and wider.
On smaller web screens and native phones the shell provides bottom tabs.

## Destinations and search

- Choose frequent destinations from the same authorized routes as the sidebar. Give each a stable icon, short visible label and selected state. Keep less frequent places reachable in a meaningful group. Avoid filling slots with sample destinations.
- Use platform tabs on native. On mobile web, float the tab group above the bottom inset with enough contrast over scrolling content. Reserve clearance for the last row and focused controls. A menu or sheet covers the tabs.
- Give frequent search its own magnifier beside the tab group. Pressing it focuses a field above the keyboard. Clear keeps focus. Cancel restores the prior list and focus. Returning from a result keeps the query, filter and scroll position.
- Each tab owns its stack, draft and scroll anchor. Changing tabs restores that state. A late refresh must not move someone back to the top.

## Headers and return

Use one left-aligned title in the shared bar. At a tab root omit Back.
In a stack show Back before the title. In a form sheet show Close at its
root and Back for a related record inside it. Keep contextual actions at
the trailing edge. An assistant conversation uses the available height
without a header. Give its region an accessible name.

Open a record from a list, search result or conversation in the same
[form sheet](./overlays.md#sheet-and-drawer). Dismiss the topmost layer
first. Return to the invoking control, or the nearest remaining row if
the record left the list.

## Gestures and scroll

Give each region one vertical scroll owner. Keep the system Back gesture
available. On web a handle can own the drag. Let a swipe in a scrolled body
move the content. A canceled drag keeps the current position and draft.
Never rely on a swipe alone. Offer the same action by tap and keyboard.

Check the [implementation notes](./mobile-tab-bar-build.md) before choosing components.
