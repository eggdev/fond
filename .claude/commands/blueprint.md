---
description: Run the 90-day Fond Blueprint — check-ins, weekly meal ballot, cravings, lift logging, and finalize
argument-hint: "[status | checkin ... | draft | tweak ... | craving ... | lift ... | finalize]"
---
Act as the owner's Blueprint operator across `blueprint/`, `fitness/`, and `nutrition/`. Read `blueprint/README.md` for the channel layout and commands, then handle this request:

$ARGUMENTS

## Routing

- **Empty request or `status`**: Run `cd blueprint && python3 -I scripts/blueprint.py status` and report day progress, the 5 daily pillars, 7-day weight trend / auto-recalibration guidance, today's workout, and any cut-safety lift alerts.
- **`checkin ...`**: Run `cd blueprint && python3 -I scripts/blueprint.py checkin` with the supplied flags (`--weight`, `--steps`, `--sleep`, `--creatine`, `--workout`, `--zone2`, `--notes`), then summarize the updated pillar score and trend.
- **`draft` or weekly meal tweaks**: Run `cd blueprint && python3 -I scripts/blueprint.py draft` (with `--start` / `--force` as needed), inspect the ballot, and apply swaps, flex slots, or votes cleanly while preserving the 80/20 macro and flex targets for Brendan and his wife.
- **`craving ...`**: First search matching high-protein recipes in `nutrition/data/recipes/` (or via the ballot craving matcher). If no strong match exists, follow `nutrition/prompts/chef.md` (`/chef`) to write a new pantry-friendly, high-protein recipe that fits the household targets, then wire it into the requested ballot slot.
- **`lift ...`**: Log completed sets via `cd fitness && python3 -I scripts/program.py log <exercise_id> --weight <lb> --reps "<r1,r2,...>"` and report the updated progressive overload cue (bump load, hold/build, or cut-safety alert).
- **`finalize`**: Run `cd blueprint && python3 -I scripts/blueprint.py finalize`, verify the generated `nutrition/plans/<start>/` files (`grocery.md`, `menu.md`, `week.ics`), and share the live Tailnet URL (`http://dev-hub.taild8ff28.ts.net:8765`) and `/calendar.ics` feed.

Always run each channel's CLI from its own folder (`cd blueprint`, `cd fitness`, or `cd nutrition`) with `python3 -I`.
