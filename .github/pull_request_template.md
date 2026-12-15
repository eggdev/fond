## Intent

<!-- What this change does and why, in two or three sentences. Link the issue. A change to a file that a user can see names its direction on one line: "Design: docs/design/proposals/<slug>.md (adopted B)" for a build of an adopted proposal, "Proposal: docs/design/proposals/<slug>.md" for the proposal itself, or "routine: <reason>" for a routine change. `bun run pr merge` refuses a visible change with none. -->

## Delivery

<!-- Link the authoritative task record. Name the agreed destination and any owner decision still needed. -->

## Risk

<!-- The level: `composes` (low), `extends` (medium) or `adds` (high), and the primitive ids that the change touches. See the risk levels in docs/contributing/architecture/primitives.yaml. An `adds` change updates that registry in this PR. On request, the visual-recap skill can fill a recap block in this description. -->

## Verification

<!-- `bun run pr open` writes the first line, `Verified: ...`, from the verify receipts. Do not write it yourself. Below it, map acceptance criteria to observed results at the tested revision. Include commands such as `mise exec -- bun run validate`, their results, artifacts and any unverified criteria. -->

## Flows checked on the preview

<!-- For a change that a user can see: flows exercised, platform, seed role and data conditions. Name native/device checks separately from browser checks. Write "None" for a change with no user-visible effect. -->

## Screens

<!-- `bun run pr open` fills this section when the change touches a file that a user can see, and `bun run pr shots <number>` fills it again after a later push. It shows each touched screen at phone and desktop widths, in each appearance mode of the product, before and after. For a change with no visible effect, replace this comment with one line: `Screens: none (<reason>)`. `bun run pr merge` refuses a visible change with neither. -->

## One-way doors

<!-- Each copy that outlives the deploy and its recovery path, or "None". See docs/principles/two-way-doors.md. -->

## Older copies

<!-- For a change to a server rule, a refusal, a retry, a queue, a cache or a stored shape: the test that feeds an older build's copy through this code and shows that it recovers. Write "None" for a change that touches none of these. See docs/principles/older-copies-recover.md. -->
