# Deferred work

Surfaced during review of `spec-quantity-first-ingestion`. Real, but out of scope
for that change — each is its own piece of work.

## Catalogue resolution rarely fires for countable analyzer units

**Found by:** acceptance audit and adversarial review, independently.

`MealCaptureLifecycle.resolvedItem` can only adopt a catalogue candidate when the
item's unit reduces to a dimension the candidate's basis expresses. USDA whole
foods (Foundation and SR Legacy — the data types name search specifically added)
almost always come back `per_100_grams`, while the analyzer emits countable units
like `bowl`, `plate`, and `serving`. Those cannot be converted without inventing a
weight, so resolution correctly falls through to a proportional basis and the item
keeps its estimate.

Nothing here is wrong — refusing to guess is the boundary working — but the
promise "resolve each item against USDA" lands far less often than it reads.

**The fix:** USDA records carry `foodPortions`, a table of household measures with
gram weights ("1 cup, chopped" = 140 g). Threading those through
`FoodCandidate` would let a `bowl` or `cup` item convert properly. That is a
gateway schema addition plus a matching client model, and deserves its own spec.

## Portion preview shows absolute macros, not deltas

The design handoff (`docs/design/fond-calorie-macro/README.md` §4) describes the
after-logging card as showing "the three macro deltas in their channel colors".
`PortionSheet` shows the calorie figure as a delta against `remainingBefore` but
the macros as absolute grams for the portion, because no macro equivalent of
`remainingBefore` is threaded in from `TodayViewModel`.

The design text is ambiguous between "how much this adds" and "the day's totals
after logging". Worth settling with the design owner before building either.

## Log sheet recents are saved meals only

`LogSheet` still lists saved recipes as its recents. The design intends
recently-logged foods, which now exist as resolved catalogue items and would make
one-tap re-logging genuinely useful. Needs a recent-foods query and a decision
about how saved meals and recent foods share the list.
