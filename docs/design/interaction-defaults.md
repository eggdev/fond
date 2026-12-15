# Interaction defaults

Use these defaults for product screens. Apply the patterns the task needs.
A product decision can narrow them. Keep the reason with the affected
screen in the [UX thesis](./ux.md#screens). Resolve conflicting instructions
at their source so a builder has one answer.

## Navigation

- Use one shared toolbar. **Left-align the title** with the content gutter
  or just after the leading control. Let it shrink before actions collide.
  A destination starts with its title. A sheet starts with Close. A nested
  screen uses Back to pop one level. Keep contextual actions at the trailing
  edge. Use native toolbar actions on supported platforms. Give a frequent
  action its own control and group secondary actions under More. Render each
  title once so the eye finds the same starting edge across screens.
  <!-- 2026-12-12 "Left align was good" · "all headers should be the same" -->
- **Assistant conversations have no header.** Name the region for assistive
  technology. Let the thread and composer use the available space. Reserve
  safe areas once. Keep a way to leave a pushed conversation. Put conversation
  controls near the composer so the transcript keeps its reading space.
  <!-- 2026-12-12 "Assistant shouldn’t have [one]" -->
- Keep desktop navigation stable and lists dense. On phones use platform
  tabs for frequent destinations with a clear selected state. If search is
  frequent, provide a dedicated magnifier beside the tabs. Focus the field
  when opened. Clear edits the query. Cancel restores the prior list.
  Familiar platform controls keep navigation and search easy to reach.
  <!-- 2026-12-12 "We should do the native tab approach" -->
- Use quiet surfaces, shared type and spacing, aligned columns and restrained
  color. Reserve the strongest contrast for the task. Details should show
  what changed, who owns it and what can happen next. Lead with the evidence
  that would change a decision, such as a recent event and the related record
  it affects. A grid of field values alone leaves the reader to infer the story.
  <!-- 2026-12-12 "more unique and informative approach" -->

## From a row to a decision

Choose [controls](./forms.md#choose-the-control) by task, frequency and platform. Keep frequent choices visible.
Open a picker from the property being edited and a menu from the action
trigger. Use the system picker when it fits the phone task. Choosing by
count alone fills a screen with lookalike dropdowns and hides common actions.
<!-- 2026-12-12 "Too many old looking dropdowns and interactions" -->

The title opens the record. Make editable properties work where they appear.
Give meaningful status, priority or owner controls a name, current value and
a direct picker. Make the icon itself a target so a person can change a
property without opening the record. Plain labels stay visually distinct from controls. Keep
buttons outside the row link. Share one action set across the visible menu,
right click, keyboard and touch. Preserve permission checks on every path.

<!-- 2026-12-12 "These icons and stuff should be interactive by default" -->

On phones, rows with frequent status actions use **dual-threshold swipe actions** (`swipeRow`).
A short leading swipe commits the primary status change, and a long leading swipe commits the terminal state.
A trailing swipe undoes or clears a reversible state.
Keep tap-to-sheet parity for every action, and disable swipe where permissions or privacy forbid it.
Omit a persistent left status circle when swipe and the detail sheet cover the same action.

<!-- 2026-12-12 "swipeable rows like Reddit/Apollo for quick status actions" -->

Use the same detail from lists, search, links and conversations. On phones
open inspection and short edits in a **form sheet** over the source so
dismissal returns to the exact place the person left. Push
related items within it. On desktop use the established detail or side pane.
Give long independent work its own route. Prefer native controls and system
sharing on supported platforms. Offer a usable fallback when unavailable.
Share only content the person is allowed to disclose.

<!-- 2026-12-12 "opening an issue should be a form sheet" -->

## Movement and return

- Each tab keeps its own stack and reading position. Restore query, filters,
  selection, draft and focus on return. Anchor on a stable item when rows
  move. If it disappears, focus the next available item. Show saved changes.
- Give one surface ownership of vertical scrolling. Keep the background
  still under a sheet. Let content scroll before a downward drag dismisses.
  Use the platform gesture where available. On web, a handle can own the
  drag. Respect edge Back, horizontal controls and text selection.
- A short, sideways or canceled drag settles in place. Offer visible controls
  for every gesture. Respect reduced motion. Swiping and tapping Close must
  protect edits and in-flight work equally. A gesture alone cannot commit
  a destructive action.

## Conversation actions

Let people finish work inside the conversation. Put each action beside the
result it affects so a follow-up keeps its context. Show what happened in
that turn even when the underlying record is also available elsewhere.
<!-- 2026-12-12 "Chat and the actions within could improve" -->

Keep history readable and the composer above the keyboard. Follow new output
only while the reader is at the end. Offer a way to catch up. Show progress,
Stop and links to live results. A follow-up may use an unambiguous selection.
Ask which item when more than one fits.

For a proposed write, show the target and the exact change inline. Only the
current proposal can execute. Recheck access and version, prevent duplicate
submissions and leave an accurate receipt. Offer Undo only when reversible.
Keep failures in the same turn and follow [recovery rules](./ux.md#honest-states).

## Proof

Exercise changed paths with touch and keyboard. Open the same item from the
affected entry points, edit, cancel a swipe, follow a related item, return
and check the original position. Try a long title, a keyboard covering the
bottom edge and a refused write. A screenshot shows alignment. A journey
proves behavior. For an existing project use the
[adoption guide](../contributing/design-adoption.md).
