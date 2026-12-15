# AI review findings gate merge (severity / triage)

AI review gating lets a blocking finding from the review agent stop the merge.

## Why

Rank 62 of the researched practices. About one in seven of the leading repositories use it (15%). It lets a team trust a green pull request without a full human read. A finding level separates a blocking finding from a note.

## Detection

`clutch doctor` recognizes an existing review workflow under
`.github/workflows/*review*.y*ml` that reads `.blocking`. See
`ai_review_blocking` in [the registry](./registry.yaml).

## Adopt

1. Define the finding levels in the review rules. See [finding levels](../review.md#finding-levels).
2. Configure a review workflow under `.github/workflows/` that fails on `.blocking` findings.
3. Confirm the workflow fails when a blocking finding is raised.
4. Set `ai_review_blocking` to `adopted` in `clutch.yaml`.

## Waive

Set `ai_review_blocking` to `waived` in `clutch.yaml` with a reason. A waiver fits when pre-CI session review replaces a CI gate or a person approves each merge.
