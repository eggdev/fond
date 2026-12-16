# The proposal record

Copy this into `docs/design/proposals/<slug>.md`. The slug names the screen,
such as `change-order-approval`. `bun tools/check-proposals.ts` checks the
frontmatter. While the record is proposed or adopted, it also checks the
Choose section and the Foundations review against this template.

```md
---
title: Change order approval
status: proposed # proposed | adopted | current | historical
date: 2026-11-03 # the day the proposal opened
issue: CL-218 # the issue for the work
screen: features/change-order-approval/web/approval-screen.ts
prototype: apps/web/src/proposals/change-order-approval.ts
gallery: /gallery/proposal-change-order-approval # the choosing view
directions: [today, a, b, c]
adopted: '' # the chosen letter, once adopted
decided: '' # the date of the owner's choice
retired: '' # historical only: why, or the record that replaced it
---

# Change order approval

## Choose

Which direction: A, B or C? "B, but …" works too.

Recommended: **B**, because <one sentence tied to the screen's job>.

| | Thesis | Optimizes | Gives up |
| --- | --- | --- | --- |
| Today | <what is wrong, one line> | | |
| A: <name> | <the bet, one sentence> | <what gets easier> | <what it costs> |
| B: <name> | | | |
| C: <name> | | | |

Renders: `docs/design/proposals/<slug>/`. View: `/gallery/proposal-<slug>`.

## Problem

Who uses the screen, the job they do there, and what is wrong with today, in
two or three sentences.

## Directions

One short paragraph per direction: the structure, the primary action, and any
new component it needs. The table above already holds the thesis.

## Foundations review

The findings of the fresh reviewer, each applied before the owner saw the
proposal. See [the foundations review](./foundations.md).

| Direction | Before | After | Why |
| --------- | ------ | ----- | --- |

Rounds: <n>. The last round returned no finding.

## Decision

Empty while proposed. Then the owner's answer, quoted, with its date and link.

## Spec

Empty while proposed. Then the lines that each build PR is checked against:
the order of the content, the components, the primary action, each state and
each width.
```

Keep the record short. The Choose section is all the owner reads. The view
shows the design. The rest of the record says why, and what to check.
