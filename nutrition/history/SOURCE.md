# History: the kitchen data of earlier Fond versions

This folder holds the owner's kitchen data that survived from earlier versions of Fond, so that nothing is lost
and the source of each fact is known. The commands do not read this folder. The profile and the catalog were
set up from it once, by hand.

## What survived

| File | What it is | Where it came from |
|---|---|---|
| `raw/pantry-interview-2026-04-01.json` | The first pantry interview: 77 items with a rough amount ("plenty", "some", "low") and a note ("8oz portions, frozen"), and the owner's preferences: cuisines, no pork, skill level, a household of 2, dinner at 19:00. | `data/seed-brendan.json` in `eggdev/fond-legacy`, commit `3db1c29` (2026-04-01, "seed: Brendan's kitchen - 77 items from pantry interview"). |
| `raw/d1-fond-2026-11-18.sql` | A full SQL dump of the production database of the Home Chef app (Cloudflare D1 `fond`, behind `api.fond.sh`): 77 pantry items (71 from the interview, 6 added in the app on 2026-04-19 and 20, one of them removed), 11 items confirmed again in the app between 2026-04-10 and 2026-04-20, 2 grocery items that the app added by itself (yogurt on 04-10, honey on 04-19), 1 dinner plan for 2026-04-10 with no recipe, and 2 versions of the chef prompt. | Saved to `~/cloudflare-removed/fond-2026-11-18/d1-fond.sql` on 2026-11-18, before the database, the Worker, the Pages project and the DNS record were deleted. Load it with `sqlite3 :memory: < raw/d1-fond-2026-11-18.sql` or Python's `executescript`. |
| `pantry-2026-04.json` | Every item of the two files above (79 names), once, mapped to an id of `data/ingredients.json`, with where it was recorded and its last confirmation. Where both files have an item, the amount is the database's, the later record. | Built from the two raw files. Every item resolves to a catalog food. Two mappings are guesses: "chicken" (8 oz frozen portions) is `chicken-breast`, and "cereal" uses the nutrition of a plain oat cereal. The database put frozen proteins in the fridge; the file keeps what was recorded. |

The dates in the interview and the database are not purchase dates: the app set every item's date to the day of
the import (2026-04-08). The amounts are rough words, not quantities. So the April pantry cannot be loaded as
today's pantry; it tells what this kitchen keeps, not what is in it now.

## What did not survive

- **Recipes, cooking logs, ratings, purchase history:** the Home Chef app's tables for them were empty.
- **The kitchen CLI (May 2026):** its data was in a Docker volume of a local Postgres. Docker is no longer on this
  Mac, so the volume is gone. Its documents (the starter cart, the four first recipes) are in `eggdev/fond`
  before commit `2b85ed3`, and this channel uses them.
- **The iOS calorie tracker (July 2026, bundle `com.blockmengroup.fond`):** its meals were in a SQLite file on
  the phone. The simulators on this Mac were wiped, and no export (`fond-export.json`, `meals.csv`) exists on
  this Mac. If the app is still on the owner's iPhone, its Settings can export the meals.

## What this channel took from it

- `kitchen/profile.json`: 2 people, dinner at 19:00, no pork (`"avoid": ["pork"]`), and the cuisines of the
  interview (its "asian" became japanese, korean, chinese and thai).
- `data/ingredients.json`: every food of the April pantry is in the catalog, so the owner can add the real
  kitchen by the names used then.
- `data/recipes/`: no pork recipe. The souvlaki uses chicken.
