---
name: design-proposal
description: Create, iterate, adopt and retire a design proposal - today's screen next to 2 or 3 directions, built on the project's real components and tokens, rendered in the app at phone and desktop widths in one view, reviewed against design foundations, with a recommendation and a question the owner answers in a word. Use before code for a new visible feature or a material UI change, when the owner asks for options, when the owner answers a proposal, when the build of an adopted proposal ships, and when gardening lists a stale proposal. Skip it for a routine change, which states its reason in the PR instead.
---

# Design proposals

The owner decides product direction. A proposal is where that judgment goes,
so the owner does not judge each UI PR. An agent builds the options. The owner
picks one. The adopted direction is then the spec that each build PR is checked
against, and its screenshots are the baseline for visual review. So the design
stays true from the prototype to the merge.

The owner accepts a proposal by default on two conditions, and each one is a
step below:

- **Easy to choose.** One view holds today and every direction, at both
  widths, with a thesis, a recommendation and one question. The owner reads
  nothing else before choosing. See [the choosing view](#the-choosing-view).
- **Actually good.** Every direction passes a design-foundations review by a
  fresh reviewer before the owner sees it. See
  [the foundations review](./references/foundations.md).

Each proposal is one record, `docs/design/proposals/<slug>.md`, its renders in
`docs/design/proposals/<slug>/`, and one prototype file that renders it in the
app. `bun tools/check-proposals.ts` checks the record and the prototype, in
`validate`: the question, the recommendation, the directions table and the
findings table.

## When to propose

Choose the direction before the code. A new visible feature or a material UI
change starts from an adopted proposal. A direction costs little to change in
a proposal and a lot to change in code. A routine change needs no proposal:
write `routine: <reason>` in the PR's Intent section instead.

| Change                                                                  | Propose?                                  |
| ----------------------------------------------------------------------- | ----------------------------------------- |
| A new screen, flow or visible feature                                   | Yes                                       |
| A change to the layout, hierarchy or primary action of a screen         | Yes                                       |
| A new visual pattern that the design system has no component for        | Yes                                       |
| A bug fix, a copy fix, a token value, a state an adopted spec describes | No: `routine: <reason>`                   |
| Work inside an adopted proposal                                         | No: build it, and name the record         |
| Internal refactor with no visible change                                | No                                        |
| Any change, when the owner asks for options                             | Yes                                       |

Proposals are cheap, but the owner's attention is not. Start each direction
from the [UX thesis](../../../docs/design/ux.md): the screen's job, what it
never asks, and its honest states. Keep the [interaction defaults](../../../docs/design/interaction-defaults.md)
consistent across directions unless that behavior is the decision under review. Put the ask into the owner's next stop, as
[ask the owner](../deliver/SKILL.md#ask-the-owner) says, and do other work
while it waits.

## Lifecycle

| Status       | Means                                                                 | Prototype file |
| ------------ | --------------------------------------------------------------------- | -------------- |
| `proposed`   | Today plus 2 or 3 directions wait for the owner                       | All directions |
| `adopted`    | The owner chose one. It is the spec for the build PRs                 | Today and the chosen one |
| `current`    | The build shipped. The screen is the design                           | Deleted        |
| `historical` | A later proposal replaced it, or the feature went away                | Deleted        |

## Create

1. **Read the screen.** Read the feature, its screen and the data it shows.
   Name the first useful content, next decision, deferred actions and
   return path. A reading view may need no primary button.
2. **Build today.** Render the real screen with sample data, when its
   component takes plain props. Otherwise copy its layout from the same
   components. Today is the baseline, so do not improve it.
3. **Build 2 or 3 directions that differ in kind**: what comes first, how the
   choice is framed, how much the screen holds. A color, radius or spacing
   swap of one layout is the same direction. Name each in 2 to 4 words. Give
   each three lines: the **thesis** (the bet, in one sentence), what it
   **optimizes**, and what it **gives up**. A direction that gives up nothing
   is not a real choice: find the cost.
4. **Use only the design system.** Pick each component with the
   [chooser](../../../docs/design/components.md) and each color with the
   [token flowcharts](../../../docs/design/tokens.md). No raw color, no bracket
   value, no one-off component. A direction that needs a new component says
   so in the record. So adoption is "move the code into the feature", not a
   rewrite.
5. **Design every state of the screen.** Each direction shows its default
   with realistic data (real names, a long value, a large count, never
   lorem), its empty, loading and error states, a write the server refuses,
   and any state where the user lacks access. A state the direction does not
   show is a state the build will guess. A secondary flow that the screen
   opens, such as a create form or a rename, is not a frame: the Spec lists
   it after adoption. So is each write's pending state, the control disabled
   with its label while the server answers. Because: the owner chooses from
   the main screen, and each extra frame makes the choice harder.
6. **Render the choosing view.** See [the choosing view](#the-choosing-view).
7. **Run the foundations review.** Follow
   [the foundations review](./references/foundations.md): a fresh reviewer
   checks every direction, you apply every fix, and you render again. Repeat
   until a review returns no finding. The owner never sees a direction that
   has not passed.
8. **Pick a recommendation.** Name one direction and give the reason in one
   sentence, tied to the screen's job. "B, because the list is the job and B
   puts it first." A proposal with no pick hands the owner work you could do.
9. **Write the record** from [the record template](./references/record.md).
10. **Take the renders.** Capture each direction at both widths into
    `docs/design/proposals/<slug>/`, named `<letter>-phone.png` and
    `<letter>-desktop.png`, with `today` as the letter for today.
11. **Open the proposal PR** on the issue for the work, with the renders in
    its body. The prototype is development-only code, so it merges like any
    PR. Merging it does not adopt anything.
12. **Ask the owner once**, in this session's thread. See
    [ask the owner](#ask-the-owner).

## The choosing view

The view is one development-only page in the app. The owner opens it and
chooses from it. Nothing else needs reading.

- **Route.** `/gallery/proposal-<slug>`, wired in `apps/web/src/gallery.ts`
  with a `Component.lazy` created inside `import.meta.env.DEV ? … : undefined`,
  with the prototype as a dynamic import. A lazy component created outside that check
  still ships its chunk in a production build. A project without the gallery
  adds one development-only route.
- **Prototype.** `apps/web/src/proposals/<slug>.ts` exports the view. Keep each
  file under the 400-line budget: split the directions into sibling files and
  import them.
- **Order.** Today first, then A, B and C. Each section shows a phone frame
  (390 px) and a desktop frame (1024 px) side by side, and stacks them when
  the window is narrow.
- **Header of each section.** The letter and name, then the thesis, what it
  optimizes and what it gives up, one line each. Today's header says what is
  wrong with it, in one line.
- **Recommendation.** The recommended direction's header carries a
  "Recommended" badge and the one-sentence reason.
- **States.** Under each direction's frames, its empty, loading and error
  states in phone frames.
- **Question.** The view ends with the one question, such as "Which
  direction: A, B or C?".
- **Real materials.** Every frame renders the design system's components and
  tokens, so the render is what ships.
- **One component per frame.** Render each frame as its own component, keyed by
  direction, width and state. A select or a menu in one frame then keeps its
  key apart from the same part in the next frame.
- **Renders.** Take each frame with the repository's Playwright Chromium, one
  image per `<figure>`, after the page has loaded once. The dev server reloads
  on the first visit after a change.

## Iterate

An answer such as "B, but with the total from C" is still a choice. Change
direction B, keep `proposed`, run the foundations review on the change, take
new renders, and ask again only when the change is large. A request for a new
direction replaces the weakest one, so a proposal never holds more than 3.

## Adopt

When the owner picks a direction:

1. Set `status: adopted`, `adopted: <letter>`, and `decided: <date>`. Quote
   the answer and link it in the Decision section.
2. Delete the other directions from the prototype and their renders. Keep
   today and the chosen one, so the build can compare them.
3. Fill the Spec section: the order of the content, the components, the
   primary action, each state (loading, empty, error, done) and each width.
   Each line is something a reviewer can check on a screenshot.
4. The adopted renders are the baseline for visual review. Store them where
   the project's visual review keeps its baselines.
5. File or update the build issues. Each one links the record.

## Build against the spec

Each build PR names the record in its Intent section, such as "Design:
docs/design/proposals/approval.md (adopted B)". It attaches screenshots at the
same widths, and says how they match the Spec. A difference is either a fix
in the PR, or a change to the record in the same PR, with the reason. A
material change, one that the owner would choose differently, goes back to
the owner as a new direction.

## Retire

- **The build shipped.** In the PR that finishes the last build issue, set
  `status: current`, and delete the prototype file and the renders folder.
  `check-proposals` fails when a current record still has its prototype.
- **Replaced or dropped.** Set `status: historical` and say why in `retired`,
  such as "replaced by checkout-v2.md". Delete the prototype file and the
  renders folder.
- **Stale.** `bun tools/check-proposals.ts --stale` lists a proposal with no
  choice after 14 days, and an adoption whose issue is done. Weekly gardening
  reads the same list. Ask once more, or retire it, or mark it current.

## Ask the owner

Ask once, in this session's thread, as
[ask the owner](../deliver/SKILL.md#ask-the-owner) says. The ask holds the
renders, the route of the choosing view and four short sections:

```markdown
## Goal

The notes screen's job: capture a note in one step and find it again.

## Options

Today, A. Inline list, B. Composer first, C. Spaces rail. Renders below; the
view is /gallery/proposal-notes-list.

## What each option changes for users

A: … B: … C: … (the thesis of each, one line)

## My pick

B, because capture is the job and B puts the composer first.

Which direction: A, B or C? "B, but …" works too.
```

The answer is one word, or one word and a change. When no person can answer
in the thread, use `bun run pr ask`, and read the owner's reply on that issue.

Do not ask again before the answer arrives. Finish other work before you ask,
because the question tool holds the turn.

## Related

- [Research and design](../deliver/references/research-and-design.md) routes
  an unsettled visible interaction here.
- The `emil-prototype` skill, when installed, has craft guidance for building
  the directions.
- Visual review compares each UI PR's screenshots with the baseline, and a
  lint rule makes product code use the design system components. Both are
  other issues. This skill supplies the baseline and the spec.
