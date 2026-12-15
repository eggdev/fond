# Fond: blueprint

The cross-channel 90-day operating system for Fond. Blueprint joins [`fitness/`](../fitness/README.md) (4-day Upper/Lower progressive overload, Zone 2 conditioning, follow-along player) with [`nutrition/`](../nutrition/README.md) (pantry-first high-protein meals, household ballot, grocery list, calendar) into one daily loop for Brendan and his wife.

Everything runs on Python 3 (standard library only), local JSON/JSONL state, and a zero-dependency phone-native web UI served over Tailnet. Run commands from `blueprint/`.

## How a week works

1. **Thursday 17:00 — Automatic weekly draft.** A local `launchd` schedule drafts next week's household meal ballot, matching training days (higher carbs) and rest/Zone 2 days, prioritizing expiring pantry items, and respecting the 80/20 flex meal budget.
2. **Thursday–Saturday — Vote together on the phone.** Open `https://dev-hub.taild8ff28.ts.net:8449` on iPhone Safari, pick **Brendan** or **Wife** in the top switcher, tap **Keep** or **Swap**, drop in a craving, or mark a date-night **Flex** slot.
3. **Finalize & shop.** Tap **Finalize & Build Week** (or run `blueprint.py finalize`) to write `nutrition/plans/<start>/` (`plan.json`, `grocery.md`, `menu.md`, `week.ics`) and refresh the live `/calendar.ics` subscription. Check items off the interactive Grocery List as you shop.
4. **Every day — 5-step cockpit & training.** Log morning weight, steps, sleep, creatine, and lifts from the **Today** and **Train** tabs. Rolling 7-day weight averages auto-recalibrate calorie guidance, and cut-safety alerts flag any >10% lift regression.

## Commands

Run from `blueprint/`:

```sh
# 90-day dashboard: day counter, 5 pillars, 7-day weight trend, cut-safety alerts
python3 -I scripts/blueprint.py status

# Daily check-in (any subset of fields)
python3 -I scripts/blueprint.py checkin --weight 184.6 --steps 9400 --sleep 7.5 --creatine --workout

# Draft next week's household ballot (--force overwrites an existing draft)
python3 -I scripts/blueprint.py draft [--start YYYY-MM-DD] [--force]

# Finalize a ballot into nutrition/plans/<start>/ (grocery.md, menu.md, week.ics)
python3 -I scripts/blueprint.py finalize [--start YYYY-MM-DD]

# Install the Thursday 17:00 weekly draft launchd agent and Tailnet server
python3 -I scripts/blueprint.py install-schedule
```

Start the local web server manually (default `127.0.0.1:8765`, exposed over Tailnet HTTPS via `tailscale serve --bg --https=8449 http://127.0.0.1:8765` at `https://dev-hub.taild8ff28.ts.net:8449`):

```sh
python3 -I scripts/server.py --host 127.0.0.1 --port 8765
```

## Live calendar subscription

Subscribe once in Apple Calendar or Google Calendar to:

- `https://dev-hub.taild8ff28.ts.net:8449/calendar.ics` (or `webcal://dev-hub.taild8ff28.ts.net:8449/calendar.ics`)

The feed merges finalized weekly meals, thaw reminders, shopping trips, and scheduled lifting / Zone 2 workouts automatically.

## Phone-native web UI (`web/`)

Static vanilla HTML/CSS/JS served directly by `scripts/server.py` with zero external CDN dependencies:

| Tab | What it does |
|---|---|
| **Meals** (default) | Household voter switcher (`Brendan` / `Wife`), 80/20 weekly macro & flex summary, Craving bar, Mon–Sun ballot cards with Keep / Swap / Recipe / Flex controls, interactive Grocery List drawer, and `.ics` subscribe sheet. |
| **Today** | 90-day progress bar, 5-pillar daily checklist, quick check-in form (weight, steps `+2k`, sleep, creatine, workout, Zone 2), inline SVG weight-trend sparkline with auto-recalibration status, and cut-safety lift alerts. |
| **Train** | 7-day schedule strip, progressive overload badges (`Ready to +5 lb`, `Building`, `Cut Alert`, `New`), inline quick **Log Set** form, and direct launch links for the follow-along player and Peloton screen mode. |
| **Kitchen** | Searchable recipe library with high-protein / quick / meal / autopilot filters (tap to inspect or drop into the ballot) and live Pantry inventory with expiring-soon alerts and paste-to-preview shopping list intake. |

## Clutch Native/Desktop & Peloton Integration Contract

Blueprint's HTTP server exposes a clean, self-contained JSON + HTML contract so `eggdev/clutch` (`apps/native`, `apps/web`) and a Peloton tablet browser can wrap Fond directly without duplicating business logic.

Base URL on Tailnet: `https://dev-hub.taild8ff28.ts.net:8449` (proxied to `http://127.0.0.1:8765`)

### REST JSON API

| Method & Path | Purpose | Key Request / Response Fields |
|---|---|---|
| `GET /api/blueprint` | 90-day cockpit state | `today`, `config`, `day_number`, `days_remaining`, `progress_pct`, `today_checkin`, `today_score` (`completed`, `total`, `pillars`), `weight_trend` (`latest_lb`, `avg_7d_lb`, `prev_7d_lb`, `weekly_delta_lb`, `weekly_delta_pct`, `status`, `advice`, `history`), `recent_checkins`, `today_workout`, `cut_safety_alerts`, `members`, `today_targets`, `calendar_url` |
| `POST /api/checkins` | Log or update daily check-in | Body: `{date?, weight_lb?, steps?, sleep_hours?, creatine?, workout_done?, zone2_done?, notes?}` -> returns updated blueprint state (`{checkin, blueprint}` or blueprint) |
| `GET /api/program` | Weekly training schedule & overload | `program_id`, `name`, `training_days`, `zone2_days`, `schedule`, `cut_safety_alerts`, `days[]` (`weekday`, `day_id`, `title`, `kind`, `minutes`, `optional`, `player_url`, `peloton_url`, `exercises[]` with `progression`) |
| `POST /api/lifts` | Log completed strength sets | Body: `{exercise_id, weight_lb, reps, date?, rpe?, note?}` (`reps` accepts `"10,10,10,10"` or `[10,10,10,10]`) -> `{ok, entry, progression, program}` |
| `GET /api/ballot` | Active week's meal ballot (`?start=YYYY-MM-DD`) | `start`, `end`, `shop`, `status` (`"draft"` \| `"finalized"`), `members[]`, `days[]` (`meals[]` with `votes`, `alternatives`, `member_nutrition`; `totals`), `weekly` (`flex_used`, `flex_allowed`, `members`), `grocery_preview[]`, `warnings[]`, `cravings[]`, `plan_dir` |
| `POST /api/ballot/draft` | Generate / regenerate draft ballot | Body: `{start?, force: true}` -> new ballot object |
| `POST /api/ballot/<start>/vote` | Vote, swap, mark flex/leftovers, or adjust portion | Body: `{date, meal, member, action ("keep"\|"swap"\|"flex"\|"leftovers"\|"portion"), recipe?, out?, leftovers?, portions?}` -> updated ballot |
| `POST /api/ballot/<start>/craving` | Search craving recipes or drop one into a slot | Body: `{member, text, date?, meal?, apply_recipe_id?}` -> `{ok, matches, ballot}` |
| `POST /api/ballot/<start>/finalize` | Build finalized nutrition plan, grocery list, and `.ics` | Body: `{}` -> `{ok, ballot, files, calendar_url}` |
| `POST /api/ballot/<start>/grocery-check` | Sync grocery checkbox state across devices | Body: `{item, checked}` -> `{ok, ballot}` |
| `GET /api/recipes` | Query recipe library (`?q=&meal=&protein=&max_minutes=`) | `{recipes: [{id, name, meals, minutes, cuisine, protein_type, kcal, protein, carbs, fat, fiber, pantry_share, rating, is_autopilot, ingredients, steps}]}` |
| `GET /api/pantry` | Current pantry lots & expiring summary | `{lots[], out[], summary: {total, expiring_soon}}` |
| `POST /api/pantry/intake` | Dry-run preview or apply pasted grocery/pantry text | Body: `{text, apply: bool, storage?}` -> `{applied, entries, applied_lines?, pantry?}` |

### Follow-Along Player & Peloton Screen Sources

- **Standard player:** `GET /player/<day_id>.html` (phone / tablet / Clutch WebView)
- **Peloton screen mode:** `GET /player/<day_id>.html?mode=peloton` — high-contrast dark saddle UI with oversized typography (`clamp(3.2rem, 9vw, 6.2rem)` timer/reps, `56px` controls) built for reading from the Peloton bike or floor across the room.
- **Calendar feed:** `GET /calendar.ics` (`text/calendar; charset=utf-8`).

## Tests

```sh
cd blueprint && uv run --with pytest pytest tests/
```
