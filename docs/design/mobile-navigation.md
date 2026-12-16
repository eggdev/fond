# Mobile navigation

Use [interaction defaults](./interaction-defaults.md) for title, Back,
search, dismissal, gestures and return. The [workspace](./workspace.md) turns the desktop rail into floating
phone navigation. It owns the glass surface, selected state and search
control. Keep the native stack for pushed routes.

- Share authorized route IDs, labels and events with desktop. Show frequent
  destinations in the tabs, with a short label and a stable icon. Derive
  selection from the current route, including after a deep link.
- Prefer platform tabs and navigation stacks on native. On web use a named
  navigation region, real links and `aria-current="page"`. Float tabs above
  the bottom inset. Check contrast without blur and 44px touch targets.
- Claim each inset once. Keep the last row, search and composer clear of
  tabs and keyboard. Menus and sheets cover tabs. Dismiss the top layer first.
- Test switching tabs after scrolling, opening a result, editing and returning.
  Repeat with larger type, a short viewport, a canceled swipe and system Back.
  Check drafts, scroll anchors, focus and selection after refresh.
