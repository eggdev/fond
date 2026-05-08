# Kitchen Essentials Starter Cart product brief

Date: 2026-05-08
Status: Draft product brief / PRD slice, no implementation
Tasks: t_602feedd, revised by t_fba76bf7

## Problem

A Fond user who likely already has a stocked kitchen should not have to complete a full pantry inventory before Fond becomes useful. The onboarding wedge is deterministic: “I’m going to the store; set my foundation for Fond to work.” Fond should provide a tiny, broadly useful baseline first, let the user mark items as already at home or remove items they do not want, then drive immediately into recipe generation and pantry usefulness.

For Brendan’s next shopping trip, the goal is to prove whether a ~10-item mostly fresh/perishable baseline can create enough trusted pantry context for Fond to suggest plausible meals without turning onboarding into generic pantry entry, grocery architecture, or a 20-25 item starter pantry.

## Recommendation

Go for tomorrow’s manual trial with a tiny fresh baseline, not a general pantry-staples cart. The product bet is that Fond can reduce upfront pantry-entry friction by assuming/checking a few common shelf-stable staples separately, asking only for lightweight “already have / skip / buy” decisions, and then moving straight to recipe generation after the baseline is accepted, purchased, or confirmed.

Conditional go for a later Fond slice only if the manual trial shows that this deterministic baseline produces immediate cooking confidence and makes `pantry add`, `recipes check`, `recipes cook`, and `pantry cook` feel more valuable. Do not build broad grocery architecture yet.

If justified, the tiny future slice should remain read-only: `fond setup starter-cart` prints a curated baseline checklist, marks likely pantry staples as “check/assume already have,” and gives post-shopping pantry-add guidance. No grocery persistence, retailer carts, prices, health/accountability scope, meal planning, schema churn, or architecture changes.

## Assumptions

- Fond’s MVP remains food/pantry/recipe/grocery-adjacent cooking support only.
- Postgres is source of truth; CLI stays API-backed.
- Current local surfaces include setup bootstrap/status, pantry add/list, recipes create/list/show/cook/check, and pantry cook.
- Tomorrow can be a human/manual product trial before code exists.
- The target user likely has some stocked-kitchen basics already; the flow must support “already have,” skip/remove, and buy.
- Emina is spice-sensitive, so the baseline should emphasize mild flexible meals, not heat.
- Cuisine-specific baselines, including Chinese pantry foundations, are future scope. Start broad/American-ish and weeknight-flexible.

## Non-goals

No implementation in this task. No grocery-list persistence, retailer APIs, price optimization, purchase tracking, barcode scanning, substitutions, fuzzy ingredient parsing, nutrition/diet advice, health/accountability scope, cuisine-specific starter packs, mobile/web onboarding, automatic pantry seeding before purchase, or architecture churn.

This brief is not a 20-25 item “starter pantry” recommendation. It is a small deterministic baseline for a user about to shop, with separate handling for items they already own.

## Tomorrow MVP trial using existing CLI/API/Postgres

1. Before shopping, review the baseline below and assign each item one status: `already have`, `buy`, or `skip`.
2. Separately check the “assume/check already have” pantry staples. Do not turn this into a full inventory; only note missing staples if they block tomorrow’s recipes.
3. If using Fond locally, start the normal local stack and confirm context:

```sh
bun apps/cli/src/main.ts setup status
bun apps/cli/src/main.ts setup bootstrap \
  --user-email brendan@eggers.dev \
  --user-name "Brendan" \
  --household "Brendan and Emina" \
  --pantry "Home Pantry"
```

4. Buy only the baseline items marked `buy`.
5. After purchase or confirmation, seed only confirmed available items with existing commands, e.g.:

```sh
bun apps/cli/src/main.ts pantry add "eggs" --category protein.egg --quantity "1 dozen" --purchased 2026-05-09
bun apps/cli/src/main.ts pantry add "chicken thighs" --category protein.chicken --quantity "1.5 lb" --purchased 2026-05-09
bun apps/cli/src/main.ts pantry add "broccoli" --category produce.vegetable --quantity "2 crowns" --purchased 2026-05-09
bun apps/cli/src/main.ts pantry list
```

6. Immediately ask Fond for cooking paths from the confirmed baseline:

```sh
bun apps/cli/src/main.ts recipes list
bun apps/cli/src/main.ts recipes check "<recipe name>"
bun apps/cli/src/main.ts pantry cook
```

Trial success signal: Brendan can produce at least two plausible weeknight cooking paths from the accepted/bought/confirmed baseline, while spending only a few minutes on pantry state. Capture what felt useful, what felt like clutter, which “already have” assumptions were right or wrong, whether the cart stayed small enough for a real trip, and whether Fond naturally pulled the user toward immediate recipe generation.

## Tomorrow fresh baseline, ~10 items

Use this as a deterministic first-pass baseline. It should feel like “buy/confirm these and Fond can cook for you tonight,” not “stock an entire kitchen.”

| Item                                  | Default action | Why it is in the baseline                                       |
| ------------------------------------- | -------------- | --------------------------------------------------------------- |
| Eggs                                  | Buy or confirm | Fast protein; breakfast, rice bowls, salads, quick dinners.     |
| Chicken thighs or breasts             | Buy or confirm | Mild versatile dinner anchor.                                   |
| One fish/tofu/alternate quick protein | Buy optional   | Gives a second non-chicken dinner path without cuisine lock-in. |
| Greek yogurt or sour cream            | Buy or confirm | Sauce base, marinade, bowl topping, quick dairy finisher.       |
| Parmesan, feta, or cheddar            | Buy or confirm | Adds payoff to pasta, eggs, salads, roasted vegetables.         |
| Broccoli or green beans               | Buy            | Reliable cookable green vegetable.                              |
| Salad greens or spinach               | Buy            | No-cook vegetable path; bowls, eggs, sandwiches, sides.         |
| Carrots                               | Buy or confirm | Cheap durable vegetable; snack, roast, soup/stir path.          |
| Yellow onions                         | Buy or confirm | Mild aromatic foundation for many American-ish weeknight meals. |
| Lemons                                | Buy            | Acid for sauces, salads, chicken/fish, vegetables.              |

Optional 11th if the trip needs one more fresh flavor bridge: scallions or parsley/cilantro. Keep this optional so the core baseline stays around 10 items.

## Assume/check already-have pantry staples

These should not be treated as the starter cart unless missing. The point is to reduce pantry-entry friction, not force a full pantry audit.

- Fats: olive oil or neutral oil; butter.
- Seasoning: kosher salt; black pepper; garlic powder; mild/smoked paprika; dried oregano or Italian seasoning.
- Sauce/acid: Dijon mustard; honey; soy sauce; rice vinegar or apple cider vinegar.
- Starches/anchors: rice; pasta; canned beans; canned tomatoes or sauce.
- Backup/freezer: frozen peas or mixed vegetables, if already present.

Trial behavior: mark these as `already have`, `missing but not needed today`, or `buy only if recipe-blocking`. Do not expand the cart just because a useful pantry staple is absent.

## Immediate recipe-generation paths to test

After accepting/buying/confirming the baseline, Fond should be able to produce or validate meals like:

- Lemon chicken thighs with broccoli and rice or pasta.
- Egg, greens, and cheese scramble/frittata with side salad.
- Fish/tofu with lemon-yogurt sauce, carrots, and greens.
- Pasta with greens, onions, cheese, and optional canned tomatoes if already present.

The important product behavior is the transition: baseline accepted → pantry truth updated → recipe paths generated immediately. If the user still has to inventory 30 items before Fond helps, the trial failed.

## Tiny future implementation slice, only if validated

Candidate: `fond setup starter-cart [--servings 2] [--style mild-weeknight]`, backed by `GET /setup/starter-cart`.

Behavior: authenticated, household-scoped, read-only. It reads active pantry contents, marks each baseline item as `already_have`, `suggested_buy`, or `skip_candidate`, prints the ~10 fresh baseline with short rationale, separately lists “assume/check already have” pantry staples, and gives copy-pasteable `fond pantry add` examples for after purchase or confirmation. It does not write pantry rows, create grocery lists, call external services, or infer health/nutrition goals.

BDD acceptance scenarios:

Scenario 1: user gets a tiny deterministic baseline
Given Brendan has a bootstrapped household
When he runs `fond setup starter-cart --servings 2 --style mild-weeknight`
Then the CLI calls the API over HTTP
And the result contains about 10 baseline fresh/perishable suggestions
And pantry staples are separated as “check/assume already have,” not merged into a 20-25 item cart
And the output states that no pantry rows were created.

Scenario 2: existing kitchen items are respected
Given active pantry already contains eggs and chicken thighs
When Brendan asks for the starter cart
Then those items are marked `already_have`
And they are not presented as urgent must-buy items
And the user can skip or remove any suggestion.

Scenario 3: onboarding drives toward cooking
Given Brendan accepts, buys, or confirms the baseline
When output renders
Then it points to existing `fond pantry add`, `recipes check`, `recipes cook`, and `pantry cook` as the immediate next steps
And it avoids asking for a full pantry inventory before recipe generation.

Scenario 4: no broad grocery or cuisine-pack scope
Given any starter-cart request
When output renders
Then it does not create grocery records, prices, retailer carts, substitutions, nutrition targets, meal plans, health advice, cuisine-specific baselines, or external-service calls
And it keeps Chinese or other cuisine-specific baselines as future scope only.

Scenario 5: auth/household fails closed
Given no active local session or selected household
When the endpoint is called
Then it returns the existing typed auth/household problem
And pantry persistence is not called.

## Risk call

Distraction if this becomes retailer/cart/price/nutrition/meal-plan work, a cuisine-pack system, a general 25-item pantry checklist, or schema churn before manual proof. Also risky if “already have” handling is weak: stocked-kitchen users will reject the flow if Fond tells them to buy obvious items they already own.

Strong wedge if one small shopping trip or confirmation pass creates trusted pantry state, unlocks multiple meals, and makes existing `recipes check`, `recipes cook`, and `pantry cook` immediately more useful.

Decision checkpoint after tomorrow: if the fresh baseline produces real pantry entries and at least two useful recipe/pantry checks, spec `fond setup starter-cart` as the next narrow read-only slice. If not, focus onboarding on faster manual pantry capture instead of curated shopping.
