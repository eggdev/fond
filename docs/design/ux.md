# UX thesis

<!-- kickoff: One or two sentences: what using the product should feel like, and the one quality that every screen protects. -->

[Project intent](../contributing/project-intent.md) sets the goals and guarantees.
This page describes the intended experience. [DESIGN.md](../../DESIGN.md)
owns visual choices. Ask the owner before changing product intent and update
this page in the same PR.

## Reference product

Use the reference for open design questions. When an existing workflow
already serves the task, extend that workflow. A familiar reference cannot
override the product's guarantees.

<!-- kickoff: The reference product or products, and the share of the experience that follows each. Name what is taken from each one and what differs, with the reason. For example: "Three quarters follows Linear: dense lists, keyboard first, quiet chrome. Our capture flow is new, because no reference has one." -->

## Screens

Each primary screen has one job. Its row names the job and what the screen
never asks of the user. A control that serves another job moves to the screen
that owns that job. A new screen gets a row here before it gets code.

<!-- kickoff: A table with one row for each primary screen: Screen, Job, Never asks. Write one or two sentences in each cell. For example: "Home | Shows what needs the user today. | Never asks for a setting, a model or a technical choice." -->

### One task, multiple entry points

Trace the existing action through its screen, model and journey. A shortcut
can preselect context. It must use the same permissions, validation, save
and recovery as the original action. Use the [interaction defaults](./interaction-defaults.md)
for navigation, direct actions, sheets, gestures and conversations.

For example, opening an editor from search should select the same item as
opening it from a list. On return, restore the originating screen, filters,
scroll position and focus when available.

## Honest states

Show only what the product can prove. A sent invitation can remain unanswered.
Keep delivery, identity and consent separate when they can change independently.

- Show available authorized content immediately. Reserve its shape while
  missing data loads. A successful read with zero results gets an empty
  state with a reason and a next action.
- If refresh fails, keep content the person can still access. Explain the
  failure and offer retry when safe. Never show a failed read as empty.
- Mark [local writes](../principles/local-first.md#writes) pending until confirmed.
  For a write that waits for the server, keep the editor open and disable
  repeat submission while leaving other actions usable.
- On refusal, restore confirmed values. Preserve permitted input separately
  and explain how to recover. Stop offering retry if access was revoked.
- Protect unfinished work on dismissal. Keep a draft or ask before discarding
  it. Canceling a destructive confirmation leaves the item unchanged.

<!-- kickoff: List the states of the core object and the evidence for each. Show ordering only where required. Keep independent facts separate. For example, an invitation can be accepted without proof of email delivery. -->

## What users never see

- Internal vocabulary: package, module, record, transaction, sync, tenant,
  schema, or any term that names the architecture. Use the words a user would
  say. The [glossary](../contributing/glossary.md) owns the internal terms.
  An internal word that reached users once goes into `.clutch/copy-rules.yaml`,
  so `check-copy` stops it the next time.
- Raw error strings: a stack trace, an error class, a status code or a vendor
  message. Log those for operators.

## Voice and copy

<!-- kickoff: Three to five bullets on the product's voice: who it speaks to, how formal it is, and the words it prefers. For example: "Speak to a busy shop owner. Plain words, no jargon, never cute." -->

These rules hold in every voice:

- A description is optional, and omitted by default. Add one only when a user
  would misunderstand the screen without it. It never restates the title, the
  label or the action.
- A button label starts with a verb and names the result, such as "Save note"
  or "Invite member". "OK", "Submit" and "Yes" say nothing.
- No filler. Filler makes a person read more to learn less. `check-copy`
  holds the list of phrases: `tools/copy-rules.yaml` for every project and
  `.clutch/copy-rules.yaml` for this one. Each rule prints its reason and what
  to write instead. Add a phrase the team keeps seeing to
  `.clutch/copy-rules.yaml`, never to this page, so the prose and the list
  cannot drift apart.
- Error copy names what happened, then the next action, such as "Could not
  save the note. Check your connection and try again." Because: an error
  that stops at what failed leaves the person to guess how to recover.
  `check-copy` fails a string under an error key when no sentence starts with
  a step from `error_copy.next_actions`; add a project's own steps there.
- A consequence stays visible: a permission, a cost, a limit or what a
  destructive action removes. Never put it only in a tooltip or on hover.
- Sentence case for titles, labels and buttons.

## Done for a visible change

1. Exercise each changed entry point against the established path with the
   same data. Compare allowed and denied users, submitted values, saved
   results and destination. Extend the nearest test or journey for the
   affected failures, retry and reopening.
2. Inspect each affected state at phone and desktop widths in every supported
   appearance mode. Check long names, large counts and translated labels.
   Check [movement and return](./interaction-defaults.md#movement-and-return) with touch and keyboard.
   Check affected native builds on device.
3. Fix defects and repeat the affected checks. Show the rendered screens
   on the PR and report the observed outcomes. For motion, include duration
   and easing. Identify missing evidence explicitly.

See [visual rules](../../DESIGN.md#load-bearing-rules) and
[the product bar](../principles/product-bar.md).
