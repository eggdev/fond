# UX thesis

<!-- kickoff: What should using this product feel like? Name the one quality every screen protects. -->

[Product intent](../contributing/project-intent.md) sets the goals and
guarantees. [DESIGN.md](../../DESIGN.md) sets the visual rules. Ask the
owner before changing product intent.

## Reference product

For a collection and its return path, start with the [workspace reference](./workspace.md).
Record the product-specific choice below.

<!-- kickoff: Name one concrete interaction or layout to borrow, the problem it solves and where this product must differ. A name or percentage alone leaves the design undecided. -->

## Screens

<!-- kickoff: One row per primary screen. Name the person's task, first useful content, next decision, what stays out of the way and what survives the return. Identify the default route. Example: Inbox | Find a reply | First unread subject and excerpt | Open the thread | Bulk actions wait for selection | Back restores the row and filter. -->

Extend the nearest existing path before adding a destination. A shortcut
can supply context. Keep the same permissions, validation, save and
recovery at every entry point. Follow the [interaction defaults](./interaction-defaults.md).

## Honest states

<!-- kickoff: Name the states of the core object and the evidence for each. A sent invitation can remain unanswered. Preserve independent facts. -->

- Show authorized content immediately. Reserve space for missing data.
  Only a successful read can show an empty state with a reason and next step.
- On refresh failure, keep permitted content and offer a safe retry.
  Remove restricted data when access ends.
- Mark [writes](../principles/local-first.md#writes) pending until confirmed.
  Keep a waiting editor open and prevent repeat submission. After refusal,
  restore confirmed values, retain permitted input and explain recovery.
- Protect drafts on dismissal. Canceling a destructive action changes nothing.

## What users never see

Keep architecture terms and raw vendor errors out of the interface.
Log diagnostics for operators. Add recurring copy mistakes to
`.clutch/copy-rules.yaml` so `check-copy` can catch them.

## Voice and copy

<!-- kickoff: Who is reading, how formal is the voice and which words fit this product? -->

Use sentence case. Label an action with a verb and its result, such as
“Save note”. Delete repeated descriptions. State consequences before a
choice. An error says what failed and how to recover.

## Done for a visible change

1. Walk the actual entry, action and return with realistic data. Extend the
   nearest journey to assert the result and restored context. Check alternate
   entry points, refusals, retry and reopening where affected.
2. Compare the same states on phone and desktop in each supported appearance.
   Inspect what leads before scrolling, what stays hidden until needed and
   what moves when content arrives. Try long values, touch, keyboard and
   [Back](./interaction-defaults.md#movement-and-return). Check native on device.
3. Fix and repeat. Show the renders and observed outcomes on the PR. Give
   duration and easing for motion. Identify missing evidence. Lint can find
   a raw control but only the rendered flow shows whether it belongs there.
