# A collection that keeps your place

Someone needs to change a detail in a long list without losing the context
that tells them which record is right. Start with the most useful line in
the record. Make the change nearby and leave a clear path back to that line.

The visual reference is [Relay Study 06](https://github.com/eggdev/clutch/blob/main/product-benchmarks/relay-06/README.md).
Look at the desktop list and phone sheet together. Borrow the reading order,
density and return behavior. Decide which fields the person actually needs.
A list of appointments might lead with the time and address, while a reading
queue might need two lines of title and only a source.

## Start in the host

The generator registers a route in both starter hosts. After example
removal the first feature opens at `/`. Web selects its destination in
the rail or tab bar. Native starts on that screen with no link back to
itself. Later features add destinations and leave the opening task alone.
Custom hosts own their navigation.

- Find the [web](../../packages/design-system/ui/web/workspace.ts) and
  [native](../../packages/design-system/ui/native/workspace.ts) implementations
  and their [shared options](../../packages/design-system/ui/workspace-options.ts).
  Pass real destinations to one `workspace`. Reuse the existing host if it
  already supplies one. Keep a focused task like signing in independent.
- `collection` owns the single title, count, search, primary action and
  optional filters. Put the collection on the page. A frame around every row
  consumes room without adding information. Keep the first result in sight.
- Replace the generator's empty record input with a live query. Project
  the actual fields into the model. Key each `row` by identity, including
  while filtered or reordered. Keep the open target separate from direct
  edits and More. If the task is a map, document or conversation, keep
  the shell and replace the collection with the right surface.
- `detail` supplies the return control, scrolling content and a place for
  actions. Keep the list mounted. Let one guarded close event handle gesture,
  Back, Escape and Close. Put the distinguishing fact near the top. A
  destructive confirmation names the item and the effect on other people.

## Fit the task to the device

On desktop keep navigation still and align metadata across rows. Place the
search field where the list starts. Use `workspace.search` outside text
fields and `workspace.save` inside a valid editor. Use the keyboard registry
in [shortcuts](../../packages/application/ui/shortcuts.ts).

On a phone, give the title the available width before trimming a secondary
fact. Keep the last record clear of navigation. Frequent search can replace
the dock while typing. Give the field focus, show how to cancel and preserve
the previous list. Let a scrolling sheet own its content. A short pull
returns to rest. A longer pull requests dismissal. Keep an explicit close
control for people who cannot drag. Honor the platform's reduced motion.

## Prove a round trip

1. Seed enough records to scroll. Include an unusually long value and two
   similar titles. Capture the same task at 1440 × 900 and 390 × 844.
   Inspect 320px, keyboard focus and a real device when shipping native.
2. Filter, open a result, edit it and return by two paths. Check the
   selected destination, query, reading position and focus. When an edit
   removes the match, leave the filter visible and offer a way to clear it.
3. Check a first read, no records, no matches, loss of permission and a
   refusal. Keep recoverable input. Distinguish local pending work from
   server confirmation. Disconnect one client, edit and reconnect. Prove
   process restart separately before promising offline durability.
4. Change a second field or add a related task. Check that it uses the
   same components and behavior. Record measured outcomes separately from
   the owner's judgment of how the result looks and feels.
