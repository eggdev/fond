# Product benchmark run sheet

Copy one sheet per comparison. Give builders only their brief and source snapshot.
Give the judge the brief, scoring key and anonymous outputs with their evidence.
Keep the comparison details and the mapping of attempts to sides private until scoring ends.

## Owner calibration

- First build, device captures, interactions and simulated services
- Ship unchanged, revise, reject or unrated
- First hesitation in the owner’s words and the state where it happened
- Owner-approved example or counterexample, if any

## Comparison

- Run ID, date and previous run
- Variable under test and expected improvement
- Control and candidate source SHAs, model, effort, tools and environment
- Attempts per side, limits, fixture and snapshot exclusions
- Owner standard, preference threshold and tie rule, or “unrated”
- Round or resource limit and stopping condition

## Case

Repeat for the familiar and transfer tasks. Assign each a stable ID and version.

### Builder brief

Describe the person, task, constraints and desired output. Specify whether to
return a plan or build a working change. For builds, name the target platforms.
Keep work local. Preserve the first answer before any feedback.

### Scoring key

Record the rubric version and evidence behind the required outcome. Define
one observable condition per point. Score 1 for proof and 0 otherwise.
Keep the denominator fixed. A hard failure overrides the numeric pass.

| Point | Expected outcome | Evidence required | Hard failure |
| --- | --- | --- | --- |
| 1 | | | |

For rendered UI define the visual anchors and scale before the run. For example,
1 means a key action is obscured, 2 means it is visible but competes with
another action, and 3 means the next step is clear at both widths.

## Blind results

Record the judge, rubric version and randomized order. Use one row per attempt.
For plans, mark visual quality untested. Leave the owner rating unrated until
the owner responds.

| Anonymous ID | Case | Original output and proof | Points in order | Hard failure or missing proof | Visual rating and reason | Owner rating and words |
| --- | --- | --- | --- | --- | --- | --- |
| | | | | | | |

## Reveal and decision

- Map anonymous ID to side, attempt, revision, elapsed time and completion status.
- Compare all scores by case. Explain misses, disagreements and exclusions.
- Keep each rescore as a new row with its rubric version and judge.
- Record the chosen change, evidence for it and next run ID or stopping reason.

## Experiment log

Append one row per round. Keep the mapping private until the owner has voted.

| Round | Owner objection | Prediction and one guidance diff | Blind votes and artifacts | Hard failures and transfer result | Keep or discard and why | Retained revision |
| --- | --- | --- | --- | --- | --- | --- |
| | | | | | | |
