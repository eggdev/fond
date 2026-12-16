# Hold the product bar

A person should trust each screen on first use and understand what happened
after acting. Start from the user's goal and the guarantees in
[project intent](../contributing/project-intent.md).

## Rules

- Choose direction before building. A new visible feature or a material UI
  change starts from an adopted [design proposal](../../.agents/skills/design-proposal/SKILL.md).
  The same decision costs more to change after implementation.
- Put repeated decisions in shared components and models. For example,
  keeping eligibility in one model prevents a shortcut from bypassing it.
- State the failure each rule prevents so builders can apply it to a new case.
  When a check can catch the failure, add the check and trim redundant prose.
  A lint error should name the fix.
- Use the same evidence for delivery and review. Rendered screens show
  appearance. An exercised journey shows whether the action worked.

## Where each part lives

- The [UX thesis](../design/ux.md) owns screen jobs, states, behavior, copy
  and the [visible-change checklist](../design/ux.md#done-for-a-visible-change).
- [DESIGN.md](../../DESIGN.md) owns visual rules. The theme file explains
  each [token](./design-tokens.md).
- [Review](../contributing/review.md#product-craft) sets the severity of findings.
- For a requested comparison of first attempts, use the
  [product benchmark](../../.agents/skills/product-benchmark/SKILL.md).
  It adds no step to routine delivery.

## Example

A token with its reason, so the next agent knows what a change would break:

```css
/* 5.59:1 on surface, worst case 4.89:1 on hover (WCAG AA is 4.5:1).
   Darken it and secondary text on a hovered row fails AA. */
--secondary-fg: #898a9a;
```

A rule with its reason, from a design guide:

```md
One primary action per screen. Two primaries make the user choose which one
the screen is for.
```

## Related

- [Tokens for every visual value](./design-tokens.md)
- [Mobile first](./mobile-first.md)
- [Keep agent context lean](./lean-agent-context.md)
