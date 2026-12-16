# Lint and format rules

[Oxlint configuration](../../../oxlint.config.ts) is the source for import
boundaries, which presets apply and their exceptions. Run the checks with
`mise exec -- bun run check`. Use the examples in the lint tests to resolve
questions about a specific rule.

## How a rule is chosen

Use the base preset. When a rule gives a false positive, configure it in
the shared lint policy and record why. Apply [shrink-only ratchets](../decisions/0001-allow-shrink-only-ratchets.md)
to existing violations rather than adding new exceptions. Review the diff
when the preset changes.

A design rule's message names what to use instead and why, in one sentence.
The [message test](../../../tools/lint/rule-messages.test.ts) holds this for
the class, component and layout rules.

## CSS

[Stylelint config](../../../stylelint.config.ts) and its
[tests](../../../tools/lint/stylelint-config.test.ts) enforce
[compositor-only motion](../../principles/compositor-only-motion.md).

## Tailwind classes

[Class policy tests](../../../tools/lint/class-policy.test.ts) exercise token
use, motion, variant selectors and fallback behavior. The rules read classes
in JSX attributes, class helpers, `.class(…)` calls and `className:` or
`class:` options.

`repo-classes/known-tokens` checks each color, type, radius, shadow and size
class against `theme-roles.json`, which `bun run tokens` writes from theme.css.
A class that names no role renders nothing, so the message names the nearest
roles. A Tailwind default such as `bg-gray-500` or `text-sm` is compared by
value, and any other class by name. Several close roles are all listed, and
the message asks to choose by job. A role that theme.css marks
`@deprecated use <role>` names its replacement. A class that reads a variable
theme.css marks `@private <owner>`, such as `bg-(--sidebar-tint)`, fails
outside `packages/design-system` and names the owner. A test holds the rule to
what Tailwind renders with the theme.

`repo-classes/raw-style-values` checks the literal values of `.style({…})`,
`style:` and `StyleSheet.create` in `apps/` and `features/`. A read of a
private variable names its owner. A raw color names
the role within the merge threshold of
[Styling](../architecture/styling.md#theme-roles), and a raw number names the
`nativeMetrics` token equal to it. [`tools/style-tokens.ts`](../../../tools/style-tokens.ts)
holds StyleX files to the same value rules.

## Design-system components

A raw control loses the behavior of its design-system wrapper. If no variant
fits a real use case, improve the component instead of replacing it in a
feature. [Component policy tests](../../../tools/lint/component-policy.test.ts)
cover these rules. They read `.clutch/design-system.json`, which
[`check-design-system`](./checks.md#design-system) writes from the code and
each [component's metadata](../architecture/styling.md#component-metadata).

| Rule                     | Reports                                                                                                                                                                                                   |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `design-system-only`     | A raw element that a component replaces: the built-in list, after each meta's `replaces`. It names the component for the platform of the file                                                             |
| `no-restyle`             | A class, a style or a `className` on a component beyond layout: margin, width, flex and grid placement, `hidden`, `@container` and `tabular-nums`. A meta's `allowedClasses` and `allowedStyles` widen it |
| `max-label-chars`        | A literal label or child longer than `limits.maxLabelChars`                                                                                                                                               |
| `max-per-view`           | More calls in one file than `limits.maxPerView` allows, counting each listed value and each `or` match                                                                                                    |
| `no-fixtures`            | An import of a package's `fixtures/` sample data outside a test, a gallery file, a journey or another fixture                                                                                             |
| `require-button-variant` | A product `button` without an explicit `variant`, so screens keep one primary action                                                                                                                      |

`no-restyle`, the limits and `require-button-variant` cover `apps/` and
`features/`, excluding tests and gallery demos. The raw element check also
reads literal tags in `document.createElement` and `h.el`. A dynamic
factory requires review. Rules can only recommend indexed replacements.
The file limit cannot see the final arrangement across components, so
inspect the rendered hierarchy too. A restyle message names the fix.
It offers the props that choose the component's look, from its options type.
It adds the classes its meta allows, its `instead` components, and a layout
wrapper. A component with
no metadata yet still gets its props, and the message ends with "See DESIGN.md
and the component's .meta.ts."

### Old findings

The design rules hold their old findings in the
[design baseline](./checks.md#design-baseline), by file, rule and text. A rule
reports a finding only beyond its file's count, so a new finding in an old
file still fails in the same turn.

### Ratchet a rule

For any other rule, use `mise exec -- bun run clutch ratchet --help`. To count
a plugin's violations, use [lint-counts](../../../tools/lint/lint-counts.ts).
An existing ratchet's count can only go down.

## Common UI mistakes

`repo-ui` catches [common UI mistakes](../../../DESIGN.md#common-ui-mistakes)
in `features` and web and native hosts under `apps`. This includes names
ending in `-web` or `-native`. The design system, gallery demos and tests
are exempt.

| Rule                         | Fails                                                                                   |
| ---------------------------- | --------------------------------------------------------------------------------------- |
| `repo-ui/no-loading-text`    | Loading as plain text in `.children(...)`, such as `'Loading…'`. Use `skeleton`         |
| `repo-ui/placeholder-label`  | A placeholder with no visible label: no `field`, `label`, `h.label`, id or labelledby   |
| `repo-ui/icon-button-name`   | An `iconButton` with no `ariaLabel`, `aria-label` or `accessibilityLabel` of its own    |
| `repo-ui/control-label`      | A `switchControl` or `checkbox` named only by `aria-label`, in a row that shows a title |
| `repo-ui/vague-action-label` | A button labelled "OK", "Submit" or "Yes"                                               |

The rules read the Effect UI call style, `button(h, { label })` and
`h.p.children(...)`. They follow no value through a variable, so check those
cases in review. Old findings wait in the
[design baseline](./checks.md#design-baseline), by file, rule and text. The
[rule tests](../../../tools/lint/ui-mistakes-policy.test.ts) show each case.

## Feature gates

Use the feature generator to register a gate. Make all entry points call
it, and exercise direct links independently of navigation.
[Gate policy tests](../../../tools/lint/gate-policy.test.ts).

## Client code

Client views use Effect UI. Queries read the pool and Commands write through
it. Consult the [client rule tests](../../../tools/lint/client-rules.test.ts)
and the [client architecture](../architecture/client.md).

## Escape hatches

Validate external input at the boundary. The
[type-assertion tests](../../../tools/lint/type-assertions.test.ts) cover
the cast policy across apps, packages and tooling.

## Test files

[Test policy fixtures](../../../tools/lint/test-policy.test.ts) cover
hiding tests, retries, snapshots and assertions. Review still has to ask
whether a passing assertion proves an outcome that matters.

## Effect code

[Effect policy test cases](../../../tools/lint/client-rules.test.ts) cover
callback purity, edge execution and tagged errors.
[Effect trait tests](../../../tools/lint/effect-traits.test.ts) cover the
mechanical rules from [`.agents/traits/`](../../../.agents/traits/).
These include `no-switch`, `use-null-for-stateless-model`,
`keep-effect-import-names`, `evolve-model-fields`,
`render-optional-children-with-and`, `prefer-union-variant-guards`,
`prefer-effect-array-helpers`, `pascal-case-components-only`,
`repo-imports/namespace-imports` and `no-nested-ternary`.
The manifest in [`.clutch/effect-traits.yaml`](../../../.clutch/effect-traits.yaml)
maps each adopted trait to its lint rule or review pass. See
[server boundaries](../architecture/server.md#edges-and-errors).

## Determinism

Use a stamped command input for client IDs or times that a replay must preserve,
and Effect `Clock`, `Random` or `SecureRandom` in server product code.
[Determinism tests](../../../tools/lint/determinism-policy.test.ts) show
where the lint rule applies.

## Layout

Size components to their containers. Only the host should depend on the
viewport. [Layout tests](../../../tools/lint/layout-policy.test.ts) describe
the lint coverage. The rule does not follow a viewport value through an
object or function call, so check those cases in review.

## Formatting

[Oxfmt settings](../../../.oxfmtrc.json) are authoritative. Keep the
native build fingerprint excluded because the native builder owns its format.

## Shared feature behavior

[Feature policy](../../../tools/lint/feature-policy.test.ts) checks common
declarations and imports. Use [application ownership](../architecture/application.md)
to decide whether focus, hover or a drawer is an ordinary platform concern
or whether it changes domain behavior.
