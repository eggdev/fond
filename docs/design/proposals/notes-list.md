---
title: Notes workspace
status: historical
date: 2026-12-08
issue: CL-9004
screen: features/notes/web/notes-screen.ts
prototype: apps/web/src/proposals/notes-list.ts
directions: [today, a, b, c]
adopted: c
decided: 2026-12-16
retired: 'Kickoff replaced the Notes example.'
---

# Notes workspace

## Decision

The owner chose the final [Relay Study 06](https://github.com/eggdev/clutch/blob/main/product-benchmarks/relay-06/README.md) as the baseline for future projects.

> Okay so yeah that is exactly what we want to use as our benchmark/baseline for the future projects.

[CL-9004](https://github.com/eggdev/clutch/blob/main/.clutch/issues/CL-9004.md) carries that direction into the working product. C replaces the earlier spaces overview. The owner selected the study directly. No numerical rating was given for this file.

## Choose

Which should lead the workspace, A, B or C?

Recommended: **C**, because a person correcting one line in a long handoff can see the context before changing it and keep their place afterwards.

|                    | Thesis                                                             | Optimizes                                | Gives up                                   |
| ------------------ | ------------------------------------------------------------------ | ---------------------------------------- | ------------------------------------------ |
| Today              | A row of fields and destructive controls makes notes hard to read. | Direct input                             | Reading space                              |
| A: Spaces rail     | Keep every space in view.                                          | Switching spaces                         | Width for the handoff                      |
| B: Composer first  | Keep a blank note open.                                            | Capture                                  | A row of reading space and room for search |
| C: Relay workspace | Lead with a searchable collection. Open one record at a time.      | Finding and correcting a note in context | Adding needs a press to open the editor    |

The [adoption PR](https://github.com/eggdev/clutch/pull/579) preserves the comparison. The shared [workspace](../workspace.md) carries the pattern into new products.

## Foundations review

| Direction | Before                                                                | After                                                                            | Why                                                    |
| --------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Today     | Five handoffs clip in the visible phone fields.                       | Wrapping reading rows and full text in detail.                                   | A changed pier number can come at the end of the line. |
| Today     | A fixed inner viewport hides the new entry.                           | One scroll owner for the list and space under the last row for phone navigation. | The member needs to find their own change.             |
| C         | Relay has an owner, priority and status for every issue.              | Show note text, real time and space. Keep secondary actions under More.          | Invented fields could mislead a colleague.             |
| C         | A short pull snaps back and a long one dismisses the reference sheet. | Keep the gesture and protect unsaved input.                                      | The study has no pending local note to lose.           |

Rounds: 1. Inspection of the shipped clients and the selected study. The earlier [CL-599](https://github.com/eggdev/clutch/blob/main/.clutch/issues/CL-599.md) review concerned different directions. Check the working adaptation against these observations.

## Spec

- Open directly on General with a compact heading, local count and Add note. Spaces is a peer destination. Keep account entry separate. The gallery stays available for development.
- At desktop width use a quiet rail, a bounded reading area, an immediately accessible search field and aligned rows separated by fine rules. Let the reader open a row, edit directly or reach contextual actions by keyboard. Reserve destructive styling for confirmation.
- On phone keep navigation and search within reach. Preserve bottom clearance, including safe areas. Detail opens above the same list, with a close control, contextual actions, a handle and a scrolling body. Use platform dismissal conventions. Preserve position and query on return.
- Show the whole note and meaningful dates. Label the editor, keep the keyboard clear of the field, validate before submission and preserve the draft on refusal. Confirm deletion. A pending local change must never look like server confirmation.
- Keep loading in the shape of the list. Separate an empty space, no search matches, loss of access and a failed first read. Show the appropriate next step. Keep usable local rows during refresh failures. Never expose a space after access ends.
- Share the composition across Notes and generated routes. A new app supplies its own nouns, data, routes and actions. The reference runner and evaluation data stay in Clutch.
