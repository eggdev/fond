# Design-foundations review

A fresh reviewer runs this review on every direction before the owner sees the
proposal. The owner judges the direction, never the craft, so each direction
reaches the owner already clean. The reviewer reads the prototype code and the
renders at both widths, and returns findings. The proposal applies every fix,
then records each finding in the record's Foundations review table.

## Run it

Spawn one reviewer with no context beyond the repository. Give it the record,
the prototype file, the render paths and this file, and nothing else. When the
user-level skills `emil-design-foundations` and `emil-ui-review` are installed,
tell the reviewer to load them too. This rubric stands alone: another provider
or machine lacks those skills, and the review must still hold.

Ask for findings in this form, one row per finding, with the direction letter:

```md
| Direction | Before | After | Why |
| --------- | ------ | ----- | --- |
| B | Two `primary` buttons: "Add note" and "Share" | "Share" is `ghost` | One primary per view: two ask the user which job the screen is for |
```

"Before" quotes what is there. "After" is the exact change. "Why" names the
rule below and the harm it prevents. A finding with no harm is taste: drop it.
Apply each fix to the prototype, render again, and run a fresh reviewer once
more when a fix changed the structure. Stop when a review returns no finding.

## The rubric

Each check names its pass condition and its reason. The reviewer checks every
line on every direction, at phone and desktop width.

### Hierarchy

- **One primary action per view.** At most one `variant: 'primary'` button is
  visible. Secondary actions are `secondary`, `outline` or `ghost`, and an
  inline one is `link`. Because: two primaries ask the user which job the
  screen is for.
- **Hierarchy by subtraction.** The most important thing reads first because
  the others are quieter, not because it is louder. Quiet means `fg-muted`
  text, a smaller type role, or no border. Never add size, weight and color to
  the same element. Because: every emphasis taken from the rest is worth more
  than one added to a single element.
- **Restraint.** At most 2 type weights per view (`normal` and `medium` or
  `semibold`), color only from the semantic roles, accent on at most the
  primary action, the active item and the focus ring. One icon set (Lucide),
  one stroke width. Because: each extra weight, color or icon style is
  another thing the eye has to sort before it reads.

### Copy

- **Buttons name the outcome.** A label starts with a verb and names what
  happens: "Add note", "Delete space". Never "Submit", "OK" or "Yes". Because:
  the user decides from the label alone.
- **No filler.** `check-copy` rejects the phrases in `tools/copy-rules.yaml`
  and `.clutch/copy-rules.yaml`, such as "click here". Run it on the prototype.
  Because: filler makes a person read more to learn less.
- **Errors say how to fix it.** What failed, then the next action: "Could not
  save the note. Check your connection and try again." Never a raw error
  string, a code or "Something went wrong". Because: an error the user cannot
  act on is a dead end.
- **Empty states say why and what next.** Why the list is empty and the one
  action that fills it. Because: a blank list looks broken.
- **Sentence case, no "please", the user's words.** No internal vocabulary
  (record, sync, transaction, tenant). Because: the user reads the screen in
  their own terms, and politeness words only add length.

### Tokens, space and type

- **Semantic tokens only.** Every color, radius, shadow, size and duration is a
  role from `packages/design-system/ui/theme.css`. No hex, no `rgb()`, no
  bracket value, no `dark:`. Because: a raw value misses the next restyle and
  the contrast its role was measured for.
- **Space by parent gap.** Siblings are spaced by the parent's `gap`, not by
  each child's margin. Prose stops at `65ch`. Because: margins drift between
  screens, and long lines tire the eye.
- **Nested radius.** An inner corner radius equals the outer radius minus the
  padding between them. Because: unequal curves look like a mistake.
- **Tabular numbers.** Every count, total and numeric column sets
  `tabular-nums`. Because: proportional digits make a changing number jitter.
- **A 12px floor.** No visible text is under `12px`. Because: smaller text
  fails on a phone held at arm's length.

### States

- **Every state designed.** Default, hover, focus, pressed, disabled, loading,
  empty and error each have a look. Loading is a `Skeleton` in the shape of
  the content when the layout would shift, never a bare "Loading…" line.
  Because: an undesigned state is the one a user meets when something goes
  wrong. In a proposal, check the screen's own states: default, empty,
  loading, error, a refused write and no access. A secondary flow, such as a
  create form, and each write's pending state belong to the Spec after
  adoption, so report them as "Spec" rather than as a missing frame.
- **Errors carry three signals.** A border color, an icon and text. Because:
  color alone fails a color-blind user.

### Accessibility floor

- **Visible labels.** Every field has a label that stays visible while typing.
  A placeholder is never the only label, except in an inline editor whose row
  names it. Because: a placeholder vanishes on the first keystroke.
- **A visible focus ring.** A `2px` ring with a `2px` offset on every
  interactive element. Because: a keyboard user must see where they are.
- **44 by 44 touch targets.** Every control on a touch screen is at least
  `44x44px`. Because: a smaller target makes a thumb miss.
- **Real buttons.** An action is a `Button` or `IconButton`, never a clickable
  `div` or a link styled as a button. An `IconButton` has its own
  `ariaLabel`. Because: only a real button gets keyboard and screen-reader
  behavior for free.

### Motion

- **Hover and press: `--speed-quick`.** Entrances use `--ease-out`. Exits are
  shorter than entrances. Because: slow feedback feels like lag.
- **Motion has numbers.** A direction that moves on press states its duration
  and easing, measured with the `motion(name, target, axis)` journey step in
  `packages/journeys/testing/motion.ts`. Quote its report in the record. See
  [motion](../../../../docs/contributing/end-to-end-testing.md#motion).
  Because: "it feels right" is not something a reviewer can check.
- **Name each property.** Never `transition-all`. Use `transition-control` or
  `transition-field`. Because: `all` animates layout by accident.
- **Reduced motion respected.** Durations come from `--speed-*` tokens, which
  reduced motion sets to zero. Because: motion can make some users ill.
- **No motion on keyboard navigation.** A highlight moved by arrow keys
  changes at once. Because: animated keyboard navigation feels slow.

### Information architecture

- **Destructive actions stand apart.** A destructive action is `destructive`,
  separated from the confirm action by space or a divider, and never the
  default focus. Because: a misclick next to "Save" deletes work.
- **Distinguish tabs by purpose.** Use in-page tabs for views of one object
  or list. Use shell tabs for destinations. Switching destinations inside
  the content hides the way back.
- **One job per screen.** Compare the first viewport with the
  [screen's job](../../../../docs/design/ux.md#screens). Name the content
  that leads and the decision it supports. If controls push that content
  away, identify which can move beside their object or wait for selection.
  Trace the result and return on phone and desktop.

## What the reviewer returns

The findings table, then one line: "No findings" or the count per direction.
The reviewer never edits files. The proposal agent applies the fixes, so the
record shows what changed.
