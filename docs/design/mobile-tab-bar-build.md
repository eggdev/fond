# Implementing mobile navigation

Follow [mobile navigation](./mobile-navigation.md) in the app shell. The
starter has a desktop sidebar and sample header links. It does not export
a bottom tab component or supply glass tokens. Check the receiving
project's existing controls before adding a shared adapter.

- Share destination IDs, labels, permissions and route events with the desktop sidebar. Derive selection from the route, including after a deep link. Filter inaccessible destinations before rendering the tabs.
- Native uses the platform tab and navigation stack where available. Keep the top inset even on headerless screens. Apply each inset once. Follow the [platform styling contract](../contributing/architecture/styling.md#views).
- On web use a labeled navigation region with real links and `aria-current="page"` on the active route. Use semantic surface, border and focus tokens. Check contrast without blur. Keep touch targets at least 44 by 44 pixels.
- Let the shell adapt when the keyboard opens. Keep search, its cancel action and the conversation composer clear of the keyboard. Restore the previous focus and bottom clearance when it closes.
- Respect reduced motion. Test switching destinations while scrolled, opening a result, editing it and returning. Repeat with larger type, a short viewport, a canceled swipe and system Back. Check that search, drafts and selection survive and that the last row remains reachable.
