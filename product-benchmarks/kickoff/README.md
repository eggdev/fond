# Kickoff benchmark

Measure what a fresh project delivers, then what it costs to add an unseen feature. The receiving project gets none of these files. Normal delivery has no new steps. Use the [product benchmark skill](../../.agents/skills/product-benchmark/SKILL.md) for blind comparisons and stopping rules.

## Run a calibration

Run from a Clutch checkout with its dependencies, Node 24, Bun and Playwright Chromium installed. Use a trusted suite and revision in a disposable environment without secrets. The commands run builder code locally. A fresh tree hides history and previous answers from ordinary searches. It is not a sandbox. Restrict the builder to its project directory and the supplied input.

```sh
trial=product-benchmarks/kickoff/trial.mjs
run=$(mktemp -d)/attempt
mise exec -- node "$trial" prepare "$run" HEAD
```

The optional last argument selects a suite directory. Preparation pins the template commit, hashes the suite, excludes prior runs and initializes a single-commit project with a local origin that cannot push. It installs the frozen dependencies and runs the real kickoff strip.

Give a fresh agent only the project directory and the contents of the run's brief.md. Ask it to commit its work locally. With an authorized noninteractive builder that accepts the brief on stdin, use `build RUN base COMMAND [ARGS...]` instead. That command runs in the project with a 30-minute limit and evaluates the commit. No provider is selected by default. Record the builder, effort and limits in the separate run sheet. Never include credentials in arguments.

```sh
# After a manually dispatched build
mise exec -- node "$trial" evaluate "$run" base
mise exec -- node "$trial" reveal "$run"
# Give a fresh agent the same project and only extension.md. Commit the addition.
mise exec -- node "$trial" evaluate "$run" extension
```

Each phase gets one output directory. A failed check exits nonzero and keeps the evidence. Preserve failures, including incomplete kickoffs. Use a fresh run for another attempt. Review the committed diff and project decisions alongside the generated design notes. Check whether the new behavior uses the existing data model and surfaces, whether unrelated code changed, and whether the original journeys still pass. Change size is evidence for review, never a quality score.

## Test a design hypothesis

The [interaction defaults](../../docs/design/interaction-defaults.md) ship with the template.
Compare pinned revisions with the same suite and brief. Keep the rubric out
of the builder input. Do not inject a second copy of the guidance.

For a fresh transfer case, inspect a different record type. Check a long
left-aligned title, a conversation with no header, transitions between tabs
and a sheet opened from two entry points. Drag briefly and cancel, scroll
content, navigate one level deeper and return. Verify saved values, focus,
query, draft and reading position. Record a missing interaction separately
from a failed one. Keep owner ratings separate from journey results.

Inspect whether the phone can enter and leave search without losing the current list. On desktop, try a property, right click and keyboard access. Open a detail and compare what it adds to the row. Ask a follow-up, open a result, return and recover from a refusal. Record which tasks were possible and what felt awkward. The owner judges each surface separately.

## Owner review

Show each phase's review.html, phone and desktop captures and design choices before revealing model names, timings or recommendations. The assistant and identities are simulated. Ask whether the owner would ship unchanged and what first made them hesitate. Rate looks (visual hierarchy and distinctiveness) and feel (speed, clarity and control) separately from 1 to 5. A 1 gets in the way, 3 is usable but ordinary and 5 is the owner's target. Only record ratings the owner supplied.

```sh
mise exec -- node "$trial" rate "$run" base "$verdict" "$looks" "$feel" "$words"
mise exec -- node "$trial" report "$run"
```

Use ship, revise or reject. Repeat for extension. Ratings are write-once and tied to the artifact hash. Pass additional run directories to report for JSON rows across attempts. An unrated output remains unrated. Compare like suite hashes, builder settings and machines. A technical pass cannot override rejection.

When the owner rates one platform or screen, use a lowercase scope such as `mobile` or `desktop-list`. Record the score from 1 to 5 in half steps and quote their exact words.

```sh
mise exec -- node "$trial" feedback "$run" base mobile 2.5 "$mobile_words"
mise exec -- node "$trial" feedback "$run" base desktop-list 4 "$desktop_words"
```

Each scope can be recorded once per phase. The report lists these observations in `scopedFeedback`. They leave the overall verdict, looks and feel untouched.

## What the evidence covers

The [example brief](workspace/brief.md) fixes the behavior and leaves the design to the builder. Swap the suite to change the app. Provide project.txt, brief.md, extension.md, [limits](workspace/spec.json) and a trusted [journey module](workspace/journey.mjs) with latency and journey functions. Use validResponse and checkIsolation for domain-specific data assertions.

- Rebuild the recorded commit in an empty directory. Time the production build separately from install. Smoke-test the copied offline artifact. Run the served app with fresh phone and desktop contexts and capture key states, including recovery.
- Measure five cold browser contexts against one local process. Record every sample and median time to usable rows and filtered results. These are local interaction timings including automation overhead.
- Warm up the read endpoints, then run 1, 10 and 50 concurrent users, ten requests each. Report latency percentiles, throughput, errors and identity mismatches. Check private writes and the last page separately. This measures local application work with fixtures. It cannot predict production capacity, real model latency or authentication security.
- Run the identical checks after the addition. Review kickoff completion, integration with the template, behavior and owner judgment separately. Keep the incumbent if evidence is missing or the added feature regresses behavior.
