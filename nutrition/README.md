# Fond: nutrition

The kitchen channel of Fond. It knows what food is in the house and how long each item stays good. It plans
a week of meals that uses that food first and meets the owner's daily calories and protein. It writes the
grocery list for what is missing and puts the week on a calendar. Every path and command in this file is
relative to this folder: run commands from `nutrition/`.

Status: a prototype for the owner's own kitchen. It runs on the command line with Python 3 (standard library
only) and JSON files. There is no server and no app. The links to fitness (calories burned), dollars (grocery
spend) and operations (one shared calendar) come later.

## How a week works

1. **Stock the pantry.** Add what is in the house: `python3 -I scripts/kitchen.py pantry add "eggs 12" "chicken thighs 1.5 lb"`.
   Staples (oil, salt, spices, rice, pasta, canned goods) are assumed to be on hand. You only mark one when it runs out.
2. **Plan.** Run `/chef` in Claude Code. The chef reads the brief (`kitchen.py brief`), writes
   `plans/<start date>/plan.json`, and runs the checker until the plan has no errors. Then it builds the week.
3. **Shop.** `plans/<start date>/grocery.md` is the list. After shopping, `kitchen.py shop plans/<start date>`
   adds everything on the list to the pantry.
4. **Cook.** `kitchen.py cook plans/<start date> 2026-12-08 dinner` takes the ingredients out of the pantry,
   keeps the extra servings as leftovers, and logs what the owner ate.
5. **Rate.** `kitchen.py rate <recipe> 4` tells the next brief what you liked.

`plans/<start date>/week.ics` puts every meal, the shopping trip and each thaw reminder on a calendar. Import
it into any calendar app.

## Where things are

| Path | What it holds |
|---|---|
| `data/ingredients.json` | The ingredient catalog: what each food is, where it is stored, how it is bought, and its nutrition. |
| `data/concepts.json` | The parent → child food concept graph (e.g. `chicken` → `chicken-breast`, `chicken-thigh`) with global defaults. |
| `data/equipment.json` | Canonical kitchen equipment, cooking capabilities, functional substitutes, and onboarding presets. |
| `data/shelf_life.json` | How many days each kind of food stays good in each storage place, closed and opened. |
| `data/recipes/<id>.json` | The recipe library. One file per recipe (including canonical `equipment`). |
| `data/starter_cart.json` | The first shopping list for an empty kitchen: about ten fresh items, and the staples to have. |
| `kitchen/profile.json` | The owner's settings: people, targets, meal times, time to cook, foods to avoid, items to keep in stock. |
| `kitchen/defaults.json` | The household resolution matrix: personal food defaults (`chicken -> chicken-thigh`), storage overrides, pack sizes, and learned choice history. |
| `kitchen/equipment.json` | The kitchen's equipment preset plus added/excluded gear. |
| `kitchen/pantry.json` | What is in the house now: one entry (a "lot") per purchase, with exact or approximate (`level`) precision. |
| `kitchen/log.jsonl` | One line per event: cooked, ate, used, discarded, shopped, rated. It is the history. |
| `plans/<start date>/` | One planned week: `plan.json`, `check.txt`, `grocery.md`, `menu.md`, `week.ics`. |
| `prompts/chef.md` | The chef's rules. `/chef` in Claude Code follows them. |
| `prompts/intake.md` | Level-1 intake rules. `/pantry` in Claude Code follows them. |
| `scripts/` | The code. `kitchen.py` is the only command; the other files are its modules. |
| `examples/` | A full example week built from an example pantry: `examples/kitchen/` (profile and pantry) and `examples/plans/2026-12-14/`. The tests rebuild it; after a change to the data or the code, rebuild it with `FOND_KITCHEN=examples/kitchen python3 -I scripts/kitchen.py build examples/plans/2026-12-14`. |
| `tests/` | The tests. |

`data/` is reference data. It changes when we add foods or recipes. `kitchen/` is the owner's state, and the
commands change it. Set `FOND_KITCHEN` to another folder to use another state folder, and `FOND_DATA` to read
another reference data folder (the tests do both, with the small catalog in `tests/fixtures/data/`).

## The ingredient catalog: `data/ingredients.json`

```json
{
  "ingredients": [
    {
      "id": "chicken-thigh",
      "name": "chicken thighs, boneless skinless",
      "aliases": ["chicken thigh", "chicken thighs", "boneless chicken thighs"],
      "tags": ["poultry"],
      "section": "meat-seafood",
      "shelf": "protein:raw-poultry",
      "storage": "fridge",
      "unit": "g",
      "buy": {"amount": 680, "label": "1.5 lb pack"},
      "per_100g": {"kcal": 121, "protein": 19.7, "carbs": 0, "fat": 4.1, "fiber": 0},
      "source": "USDA FDC SR Legacy 05096, raw"
    }
  ]
}
```

| Field | Rule |
|---|---|
| `id` | Lowercase words joined by `-`. Unique. Never changes once used. |
| `name` | What a person calls it, with the form when it matters ("raw", "canned, drained"). |
| `aliases` | Other names a person types. Used to resolve names in commands. Lowercase. Unique across the catalog. |
| `tags` | Required list, may be empty. Words from a fixed vocabulary that the profile's `allergies` and `avoid` can name. Allergens: `milk`, `egg`, `fish`, `shellfish`, `tree-nut`, `peanut`, `wheat`, `gluten`, `soy`, `sesame`. Groups: `meat` (beef, pork and other red meat), `poultry`, `beef`, `pork`, `seafood`. |
| `section` | The store section for the grocery list: `produce`, `meat-seafood`, `dairy-eggs`, `bakery`, `pantry`, `spices`, `frozen`. |
| `shelf` | A key of `data/shelf_life.json` (see below). |
| `storage` | Where it goes after shopping: `fridge`, `freezer`, `pantry` or `counter`. Must have days in its shelf class. |
| `unit` | How the pantry counts it: `g`, `ml` or `each`. |
| `g_each` | Grams of one piece as recipes count it (an egg is 50, a lemon is 85, a clove of garlic, one scoop of protein powder). Required when `unit` is `each`. `buy` may be a different piece (a head of garlic). |
| `g_per_ml` | Grams in one millilitre. Required to use a volume measure (cup, tbsp) for a food counted in `g`, or to get nutrition for a food counted in `ml`. Olive oil is 0.91, rice is 0.78. Never assumed. |
| `buy` | The smallest amount the store sells, in `unit`, and its label. The grocery list rounds up to whole multiples. For canned foods, the nutrition and `buy` are the drained weight. |
| `staple` | `true` for food that is assumed to be on hand: salt, pepper, oil, spices, vinegar, soy sauce, rice, pasta, flour, canned tomatoes and beans. The pantry does not count a staple. Mark it out when it runs out. |
| `ripens` | Optional. Days from purchase to peak ripeness on the counter, for bananas, avocados and tomatoes. In the fridge the days double. |
| `per_100g` | Nutrition per 100 g of the food as it is weighed in recipes: `kcal`, `protein`, `carbs`, `fat`, `fiber` (grams), and `alcohol` (grams, optional, for wine and other drinks with alcohol). |
| `source` | Where the nutrition numbers come from. |

Nutrition is computed, never typed into a plan or a log. A food's `kcal` must agree with 4 × protein +
4 × (carbs − fiber) + 2 × fiber + 9 × fat + 7 × alcohol within 20 kcal or 15% of `kcal`, whichever is more (USDA
carbs include the fiber); the tests check every food.

## Shelf life: `data/shelf_life.json`

```json
{
  "version": 1,
  "use_soon_days": 2,
  "classes": {
    "protein:raw-meat": {"fridge": 2, "freezer": 180, "thawed": 2, "perishable": true},
    "dairy:milk":       {"fridge": 10, "freezer": 90, "opened": {"fridge": 7}, "perishable": true},
    "pantry:sauce":     {"pantry": 540, "fridge": 540, "opened": {"fridge": 180, "pantry": 60}, "perishable": false}
  }
}
```

A class names a kind of food (`category:kind`). It gives days for each storage place where the food can go.
A place that is not listed is not a valid place for that food. `opened` gives the days after opening, for each
place where opening shortens them. `thawed` gives the days in the fridge after the food leaves the freezer.
`perishable` marks the food that spoils within days or weeks. The planner tries hardest not to waste it.

**The use-by date of a lot** is the earliest of:

- the date the lot entered its storage place + the days for that place,
- the date it was opened + the opened days for that place (when the class has them),
- the date printed on the package, when the owner gave one (`--use-by`).

A lot that moves to another place starts a new clock there (`since` is the day it moved). A lot that goes into
the freezer, by a move or straight from `pantry add --storage freezer`, drops its printed date: freezing stops
it. A lot that moves from the freezer to the fridge gets `"thawed": true` and its clock uses the `thawed` days
(or the fridge days when there is no `thawed`). Moving an opened lot into or out of the freezer restarts its
opened clock: the opened days count from the day of the move.

**Opening.** Taking part of a lot opens only the pack it came from. A food counted in pieces (`each`) is never
opened: each piece is its own package. For a food counted in g or ml whose class has `opened` days, the whole
`buy` packs left stay in the unopened lot, and the rest of the opened pack becomes a new lot, opened that day.
`cook`, `pantry use` and the checker all work this way.

**Ripening.** A ripening food gets its `peak` date when it is added: the day + `ripens` days, or twice that in
the fridge. Moving it from the counter to the fridge doubles the days left to the peak; from the fridge to the
counter halves them. The freezer pauses ripening: the lot keeps its days left (`ripen_left`) and goes on when it
comes out. A lot past its peak stays past it.

**The status of a lot**, on a given day, first match wins:

| Status | When |
|---|---|
| `expired` | The use-by date is before the day. |
| `use-soon` | The use-by date is at most `use_soon_days` (2) days away. |
| `peak` | A ripening food whose peak is at most 1 day away, before or after. |
| `ripening` | A ripening food before its peak. |
| `frozen` | In the freezer. |
| `fresh` | Anything else. |

The pantry sorts lots by use-by date, then perishable before not perishable, then name. That order is the
priority that the brief gives the chef.

## Recipes: `data/recipes/<id>.json`

```json
{
  "id": "lemon-chicken-thighs-broccoli-rice",
  "name": "Lemon chicken thighs with broccoli and rice",
  "servings": 4,
  "minutes": {"active": 20, "total": 45},
  "meals": ["dinner", "lunch"],
  "cuisine": "mediterranean",
  "protein": "chicken",
  "keeps_days": 4,
  "ingredients": [
    {"item": "chicken-thigh", "amount": 680, "unit": "g"},
    {"item": "broccoli", "amount": 450, "unit": "g"},
    {"item": "white-rice", "amount": 1.5, "unit": "cup"},
    {"item": "lemon", "amount": 2, "unit": "each"},
    {"item": "olive-oil", "amount": 2, "unit": "tbsp"}
  ],
  "steps": ["Heat the oven to 220 °C (425 °F).", "..."],
  "notes": "",
  "source": "fond"
}
```

| Field | Rule |
|---|---|
| `id` | Same as the file name. |
| `servings` | How many servings the amounts make. Plans scale the amounts. |
| `minutes` | `active`: hands-on time. `total`: start to table. `"ahead": true` (optional) marks a recipe made ahead, the evening before (overnight oats): the time warning then compares `active` with the meal's minutes, and the calendar puts the work at 20:00 the evening before. |
| `meals` | The meals it suits: `breakfast`, `lunch`, `dinner`, `snack`. |
| `cuisine`, `protein` | One word each. The checker uses them to keep the week varied. `protein` is the main protein (`chicken`, `turkey`, `beef`, `pork`, `fish`, `shrimp`, `eggs`, `tofu`, `beans`, `dairy`, `none`). |
| `keeps_days` | Days the cooked food keeps in the fridge as leftovers. |
| `ingredients` | `item` is a catalog id. `unit` is `g`, `kg`, `oz`, `lb`, `ml`, `l`, `tsp`, `tbsp`, `cup` or `each`. The amount converts to the food's pantry unit; a conversion that needs `g_each` or `g_per_ml` that the food does not have is an error. `"optional": true` leaves it out of the shopping list, of the nutrition and of the pantry; an optional food the profile avoids is left out of the menu. `note` is free text. |
| `source` | `fond` (written here), `chef` (written by the chef for a plan), `owner`, or a URL. |

Conversions: 1 oz = 28.35 g, 1 lb = 453.6 g, 1 kg = 1000 g, 1 tsp = 4.93 ml, 1 tbsp = 14.79 ml,
1 cup = 236.6 ml, 1 l = 1000 ml. Nutrition per serving is computed from the ingredients, never stored.

## The owner's settings: `kitchen/profile.json`

```json
{
  "people": 2,
  "targets": {"kcal": 2300, "protein": 170},
  "body": {"sex": "male", "age": 35, "height_cm": 180, "weight_lb": 190, "goal_weight_lb": 175,
           "activity": 1.35, "loss_lb_per_week": 0.5},
  "meals": {
    "breakfast": {"time": "07:30", "minutes": 10},
    "lunch":     {"time": "12:30", "minutes": 15},
    "dinner":    {"time": "18:30", "minutes": 45, "weekend_minutes": 90}
  },
  "plan_meals": ["breakfast", "lunch", "dinner"],
  "avoid": ["cilantro"],
  "allergies": [],
  "heat": "mild",
  "cuisines": ["mediterranean", "american", "mexican", "japanese", "italian"],
  "keep": {"eggs": 12, "greek-yogurt": 500},
  "shop": {"day": "sunday", "time": "10:00"}
}
```

- `people`: how many people eat each planned meal. One serving per person.
- `targets` are the owner's own daily numbers (one person, not the household). When `targets` is missing,
  `kitchen.py targets` computes them from `body`: resting energy by Mifflin–St Jeor
  (10 × kg + 6.25 × cm − 5 × age, + 5 for male or − 161 for female), maintenance = resting × `activity`,
  target = maintenance − `loss_lb_per_week` × 3500 / 7, never below resting energy. Protein = 1 g per lb of
  goal weight. These are the rules of the earlier Fond calorie tracker. Later, fitness will set the activity.
- `meals`: the clock time of each meal and the minutes there are to cook it. `weekend_minutes` applies on
  Saturday and Sunday.
- `plan_meals`: the meals the chef plans each day. Every day of a plan must fill each of them.
- `avoid` and `allergies`: words. Case, spaces and plurals do not matter (`"Peanuts"` is `peanut`, `"tree nuts"`
  is `tree-nut`). A word names a food when it is the food's id, one of its `tags`, or whole words of its name or
  of one of its aliases (`"peanut"` names peanut butter; `"coriander"` names cilantro by its alias "coriander
  leaves"). A few words stand for tags:

  | Word | Tags |
  |---|---|
  | `dairy` | `milk` |
  | `nuts` | `tree-nut`, `peanut` |
  | `red meat` | `meat` |
  | `vegetarian` | `meat`, `poultry`, `seafood` |
  | `vegan` | `meat`, `poultry`, `seafood`, `milk`, `egg` |

  A plan or a recipe that uses such a food (not as an optional ingredient) is refused: by `check`, `recipe
  check` and `cook`, which changes nothing and exits with 1. These are hard rules. A word that names no food and
  no tag is an error in `check`, `recipe check`, `brief` and `cook`: a misspelled allergy must never let the
  food through. Fix the word in `profile.json`.
- `heat`: `mild`, `medium` or `hot`. A rule for the chef.
- `keep`: foods (id, name or alias) to always have, with the least amount in the pantry unit. When the plan
  would leave less than that, still good, at the end of the week, the grocery list tops it up in whole `buy`
  amounts.

## The pantry: `kitchen/pantry.json`

```json
{
  "next_id": 3,
  "lots": [
    {"id": 1, "item": "chicken-thigh", "amount": 680, "storage": "fridge", "added": "2026-12-06",
     "since": "2026-12-06", "opened": null, "use_by": null, "checked": "2026-12-06"},
    {"id": 2, "recipe": "lemon-chicken-thighs-broccoli-rice", "servings": 2, "storage": "fridge",
     "added": "2026-12-07", "since": "2026-12-07", "opened": null, "use_by": "2026-12-11", "checked": "2026-12-07"}
  ],
  "out": ["soy-sauce"]
}
```

A lot is one purchase of one food, or one batch of leftovers (`recipe` and `servings` in place of `item` and
`amount`). `since` is the date it entered its storage place. `use_by` is the printed date, or for leftovers the
day they spoil (cooked day + the recipe's `keeps_days`). `thawed` is `true` on a lot that came out of the
freezer into the fridge. `checked` is the last date a person confirmed the amount. `out` lists the staples that
ran out. Leftovers stay in the fridge: they cannot be moved.

Every change is written to a new file and renamed over `pantry.json`, so a crash never leaves half a file.

## The log: `kitchen/log.jsonl`

One JSON object per line, each with `date` and `event`: `added`, `used`, `discarded` (with the amount and the
lot's status, to count waste), `out`, `restocked`, `shopped` (with `plan`), `cooked` (with `plan`, `meal`,
`recipe`, `made` (the day the food came out), the lots used, what was short, and `leftover_lot`), `ate` (with `plan`, `meal`, `portion` and the
owner's `nutrition`: kcal, protein, carbs, fat and fiber) and `rated`. The `ate` lines are what fitness will
read.

## Commands

All commands: `python3 -I scripts/kitchen.py <command>`. Dates are `YYYY-MM-DD`; the default is today. An
amount is a number and a unit: `680g`, `1.5 lb`, `2 cups`, `12` (pieces). A food is a catalog id, name or alias,
or a part of one that names a single food; when it could be several foods, the error lists them. Each command
that changes the pantry takes `--date DATE` for the day it happened. Exit codes: 0 done, 1 `check` or
`recipe check` found errors, or a command was refused by the profile's restrictions; 2 bad input. On 1 and 2
the message says what to fix, and nothing is changed.

| Command | What it does |
|---|---|
| `pantry list [--all] [--on DATE]` | The lots by priority, with amount, place, use-by date and status. `--all` also lists the staples and the ones that are out. |
| `pantry add "FOOD AMOUNT" ... [--storage PLACE] [--date DATE] [--use-by DATE] [--opened]` | Adds one lot per argument. Without an amount, one `buy` amount. A staple is not counted: adding one marks it back in stock. |
| `pantry use FOOD AMOUNT` | Takes an amount out, from the lot with the earliest use-by date first. Logged as `used`. |
| `pantry discard LOT [AMOUNT]` | Throws out a lot, or part of it. Logged as `discarded` with the amount, so waste can be counted later. |
| `pantry open LOT` / `pantry move LOT PLACE [--amount AMOUNT]` / `pantry set LOT AMOUNT` | Mark opened; move to another storage place (`--amount` moves only that much, as a new lot: thaw 340 g of a 680 g pack); correct the amount or approximate level (`full`, `mostly-full`, `half`, `low`) (also sets `checked`). |
| `pantry out FOOD` / `pantry restock FOOD` | Mark a staple as out, or as back in stock. |
| `pantry check` | The lots to look at now: expired, use-soon, and perishable lots not checked for 7 days. |
| `intake [ITEMS...] [--file PATH] [--stdin] [--storage PLACE] [--date DATE] [--apply] [--json]` | **L1 resolver:** parse messy shopping lists, receipts, or pantry dumps against the household defaults matrix and food graph. Dry-run preview by default; `--apply` writes to `pantry.json`. |
| `defaults list` / `defaults set TERM FOOD` / `defaults unset TERM` / `defaults storage FOOD PLACE` / `defaults pack FOOD AMOUNT` | Manage the household resolution matrix (`kitchen/defaults.json`), e.g. `defaults set chicken chicken-thigh`. |
| `equipment list [--all]` / `equipment preset NAME` / `equipment add ITEMS...` / `equipment remove ITEMS...` | Configure kitchen gear (`kitchen/equipment.json`) from a preset (`minimal`, `standard`, `well-equipped`) plus individual additions/removals. |
| `starter` | The starter cart and the staples, each marked as on hand or not. Changes nothing. |
| `targets` | The daily targets from `profile.json`, and how they were computed. |
| `brief [--start DATE] [--days 7]` | The chef's brief for a week (see below). |
| `check PLAN [--json]` | Checks a plan (see "The checker"). Exits with 1 when there are errors. |
| `build PLAN` | Writes `check.txt`, `grocery.md`, `menu.md` and `week.ics` in the plan's folder. Refuses a plan with errors. |
| `shop PLAN [--date DATE]` | Adds the plan's grocery list to the pantry, bought on that date, and restocks the staples on it. Refuses to run twice for one plan. |
| `cook PLAN DATE MEAL` | Cooks or eats that meal of the plan: takes the ingredients out of the pantry, adds the extra servings as a leftover lot, logs the owner's portion and its nutrition. Refuses a meal that is already logged. |
| `cook --recipe ID --servings N [--portion P] [--date DATE]` | Cooks N servings of a recipe that is not in a plan. The household (`people`) eats now; the rest becomes a leftover lot. |
| `rate RECIPE 1-5 [--note TEXT]` | Logs a rating. |
| `recipe check FILE_OR_ID [--servings N] [--max-minutes M] [--min-protein G] [--kcal LO-HI] [--uses FOOD ...] [--meal MEAL] [--on DATE] [--days 7]` | Checks one recipe (see "Checking a recipe"). Exits with 1 when there are errors. |

PLAN is a plan folder or its `plan.json`.

A plan is known in the log by its folder, relative to this folder (`plans/2026-12-14`), or by its full path
when it is elsewhere. `check`, `build` and `shop` skip the meals of the plan that the log already shows as
cooked or eaten: their food is out of the pantry already, and the leftovers of a cooked meal are the real
leftover lot that `cook` made.

`shop` adds what the checker computes from the pantry at that moment; that is the list in `grocery.md` unless
the pantry changed since `build`. Food the list says to freeze goes into the freezer. A food the list says to
buy closer to the day is its own line, and it is not added: add it with `pantry add` when you buy it.

`cook` takes each counted food (not optional, not a staple) from the lots still good on that day, earliest
use-by first; a frozen lot counts as thawed. It opens lots as "Opening" above says. For a made-ahead recipe the
food comes out the evening before (the log's `cooked` line says `made`), and the leftovers keep from that day.
What the pantry lacks is reported, not refused. For a `leftovers` meal it takes the servings from the leftover
lot that the cooked meal made (the `cooked` line of the log names it) or from `lot N`; when the lot has fewer
servings, it logs the nutrition of what was eaten. `cook` and `shop` write the log line before the pantry, so a
crash in between leaves the food in the pantry and a rerun is refused, instead of taking the food twice.

### Checking a recipe

`recipe check` checks a recipe file before it goes into the library or a plan. The chef writes new recipes
this way. **Errors**: a field rule of "Recipes" above (the id must match the file name), an unknown food, an
amount that does not convert, a food in the profile's `avoid` or `allergies`, an `avoid` or `allergies` word
that names nothing, and each criterion given that it
misses: protein per serving below `--min-protein`, kcal per serving outside `--kcal`, total minutes above
`--max-minutes`, a `--uses` food not in its ingredients, a `--meal` not in its `meals`. The plan checker uses
the same rules for every recipe a plan names. **Summary**: nutrition per serving; for `--servings` (default its
own), which lots on `--on` give each counted food and what would be bought; the priority lots it uses (over
`--days` days from `--on`, as in the brief); the staples it needs, and which of them are out.

## A plan: `plans/<start date>/plan.json`

```json
{
  "start": "2026-12-07",
  "days": 7,
  "shop": "2026-12-06",
  "notes": "Spinach and feta go first.",
  "meals": [
    {"date": "2026-12-07", "meal": "breakfast", "items": [{"item": "greek-yogurt", "amount": 200, "unit": "g"},
                                                       {"item": "blueberries", "amount": 75, "unit": "g"}]},
    {"date": "2026-12-07", "meal": "dinner", "recipe": "lemon-chicken-thighs-broccoli-rice",
     "cook": 4, "servings": 2, "portion": 1.5, "why": "Uses the broccoli before Wednesday."},
    {"date": "2026-12-08", "meal": "lunch", "leftovers": "2026-12-07 dinner", "servings": 2},
    {"date": "2026-12-12", "meal": "dinner", "out": "Dinner with friends."}
  ]
}
```

A meal takes only the fields shown here, and one entry per meal and day (`breakfast`, `lunch`, `dinner` or
`snack`). The `shop` date is on or before `start`. Each meal has exactly one of:

- `recipe`: cook a recipe. `cook` is the servings to cook (default: `servings`); the extra servings become
  leftovers that keep for the recipe's `keeps_days`.
- `leftovers`: eat leftovers of an earlier cooked meal of this plan (`"DATE MEAL"`), or of a leftover lot in
  the pantry (`"lot 12"`).
- `items`: simple foods with no recipe, eaten as they are (yogurt, fruit, a shake). The amounts are for the
  whole meal; the owner's portion is the owner's share. An optional `name` ("Greek yogurt with berries") is its
  title in `menu.md` and on the calendar.
- `out`: the meal is eaten away from home. No shopping and no nutrition for it.

`servings` is how many servings are eaten at the meal (default: `people`). `portion` is how many of them the
owner eats (default 1). The owner's nutrition for the day is the sum of the portions.

## The checker

`check` plays the week day by day against the pantry. Each meal takes its ingredients from the lots that are
still good on that day, earliest use-by first (a made-ahead recipe: the evening before). A shortfall of at
most 3% of the needed amount counts as covered (5 oz of arugula is 141.75 g; a recipe that asks for 142 g does
not buy another bag). What the pantry cannot give is bought on the `shop` date, in whole `buy` amounts, with the
same 3% allowed (283.5 g short of a 283 g pint buys one pint). A meal that uses part of a frozen lot thaws only
that part; the rest stays frozen. The bought food is then a lot like any other, so a food bought on Sunday and needed on
Friday must still be good on Friday.

**Errors** (the plan is refused):

- unknown recipe or food; an amount that does not convert; a field that is wrong or missing;
- a date outside the plan; two entries for one meal; a planned meal (`plan_meals`) missing on a day;
- leftovers that are not there yet, are eaten after they spoil, or are eaten more than were made;
- a food in `avoid` or `allergies`, also in the recipe of a `"lot N"` leftover lot; a word in `avoid` or
  `allergies` that names no food and no tag.

**Warnings** (the plan can be built; fix them when you can):

- **waste**: a perishable lot that spoils during the week with an amount the plan does not use (less than
  15 g or ml or 5% of a `buy` amount, whichever is more, less than half a piece, or less than a quarter serving
  of leftovers, does not count);
- **spoils before use**: a food bought on the shop date that is not good on the day it is needed. When its
  class has freezer days, the grocery list says to freeze it on the shop day and the checker plays it as frozen
  (the meal gets a thaw reminder). Otherwise the list says to buy it closer to the day, between the first day it
  would still be good and the day it is needed;
- **calories** outside 10% of the target, or **protein** below 90% of the target, on a day with no `out` meal;
- **time**: a recipe's total minutes (its active minutes when it is made ahead) longer than the minutes the
  profile gives that meal on that day;
- **variety**: one recipe cooked twice; one cuisine three cooked meals in a row; one protein on three days in a row;
- **meal**: a recipe planned at a meal that is not in its `meals` ("egg-greens-scramble is for breakfast, planned
  at lunch").

**Summary**: the owner's calories, protein, carbs, fat and fiber per day against the targets; the pantry lots
the plan uses and when; the grocery list by store section, with the day each food is first needed; the
staples that are out; and what is left in the pantry at the end of the week. `--json` prints the same as one
JSON object.

## What `build` writes

- `check.txt`: the checker's report.
- `grocery.md`: one checkbox per food, grouped by store section, with the packs to buy, the day it is first
  needed, and how many to freeze on the shop day. What to buy closer to the day is a line of its own. Staples
  that are out are on it too.
- `menu.md`: each day and meal with the recipe's ingredients scaled to the servings cooked (whole grams and
  millilitres, or the recipe's cups and spoons), the steps, the owner's portion and its nutrition, the day's
  totals, and what to thaw: the amount, the lot, and the command (`pantry move 1 fridge --amount 340g`). A meal
  already logged is marked "(logged)".
- `week.ics` (RFC 5545, floating local times, stable ids so a new import replaces the old events): a cooking
  event per cooked meal that ends at the meal time and starts the recipe's total minutes before, with the
  ingredients and steps; for a made-ahead recipe, the work at 20:00 the evening before (its active minutes) and a
  short event at the meal; a short event for each leftovers or items meal; the shopping trip at the profile's
  shop time on the shop date, with the list; and a thaw reminder at 20:00 the evening before the day a frozen
  lot is cooked (for a made-ahead recipe, two evenings before the meal).

## The brief

`brief` is what the chef reads before planning. It is Markdown, and it has:

- the targets, the meals to plan for each day of the week with their minutes, `avoid`, `allergies` and `heat`;
- the pantry by priority: each lot with its amount, use-by date and status; peak-ripe produce first;
- the leftovers on hand;
- the meals cooked in the last 14 days, from the log, and the average rating of each recipe;
- the recipe library, ranked. For each recipe: servings, total minutes, nutrition per serving, how much of
  it the pantry covers, which priority lots it uses, when it was last cooked, its rating, and a score. Recipes
  that the profile's `avoid` or `allergies` forbid, and recipes with errors, are listed apart, never ranked;
- the **gaps**: the priority lots that no allowed library recipe uses, so the chef knows when to write a new
  recipe.

A priority lot is a lot that is still good on the start date and is use-soon, peak, or spoils by the last day.
The brief, its score and gaps, and `recipe check` use this one definition. A food is covered when the pantry has
the whole amount the recipe (as written) needs on the start date; the counted foods leave out staples and
optional ingredients. A food the pantry covers in part is listed as such ("chicken-thigh (lot 1 gives 400 g of
680 g; buy the rest)"), not as one to buy.

The score is a guide for the chef, not a rule:

```
score = 2.0 × (priority lots it uses: lots that are use-soon, peak, or spoil within the week)
      + 1.5 × (share of its counted foods that the pantry covers, 0 to 1)
      + 0.3 × (average rating − 3, or 0 when never rated)
      − 1.0 if it was cooked in the last 7 days
      + 0.2 if it was never cooked
```

## The chef

`/chef` in Claude Code makes a week, or one recipe. It follows `prompts/chef.md`.

- **A week** (`/chef`, `/chef 5 days from 2026-12-08, no fish`): read the profile and the brief, choose recipes
  from the library (or write a new recipe file when the gaps call for one), write the plan, run `check`, fix it
  (at most five rounds), run `build`, and report.
- **A recipe** (`/chef recipe 30 min, uses the spinach, 45 g protein`): write one new
  `data/recipes/<id>.json` with `"source": "chef"` from catalog foods only, run `recipe check` with the criteria
  of the request until it is clean (at most five rounds), and report it. In a week, every new recipe goes
  through the same loop before it goes into the plan.

Restrictions and targets come only from `kitchen/profile.json`. The chef never edits `kitchen/`, an existing
recipe, `ingredients.json` or `shelf_life.json`, and never types nutrition numbers: the numbers come from the
catalog.

## Tests

```
uv run --with pytest pytest tests/
```

They check the shelf-life rules, the units, the name lookup, every food in the catalog (its fields, tags and the
4/4/9 rule), every shelf class, every recipe (its foods and units), the starter cart, the checker on many small
plans, the grocery list, the calendar file, `recipe check`, the brief, the pantry commands end to end, and the
example week. All but the data checks use the small catalog in `tests/fixtures/`.

## Where this came from

Fond has had three kitchen attempts before this one. This channel keeps the parts of each that worked:

- **The Home Chef app** (`eggdev/fond-legacy`, April 2026: Cloudflare Workers and Expo): the shelf-life table
  by storage place, with opened times; the ripeness peak of bananas, avocados and tomatoes; one status per item;
  the pantry sorted by priority; and the rule that the plan may only use food that exists. Its confidence score
  fell too fast and counted expiry twice, so it is not kept: here a lot has an amount and a use-by date.
- **The kitchen CLI** (`eggdev/fond`, April and May 2026, before the iOS app): the two-day use-soon window,
  the starter cart and the staples that are assumed to be on hand, the four first recipes, and the hard rule for
  allergies and foods to avoid.
- **The calorie tracker** (`eggdev/fond`, July 2026: iOS): the target formula, protein from goal weight, the
  4/4/9 check, and "macros are computed, never typed". Its weight trend and weekly recalibration wait for the
  link to fitness.

None of the three joined the pantry, the recipes and the nutrition, or took food out of the pantry when it was
cooked. That is new here.
