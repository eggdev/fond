# Fond

Be fond of yourself. Fond ties the routines of a personal life together, one channel at a time. Each channel
first works alone, as a prototype the owner uses every day. Then the channels are joined.

| Channel    | Folder                                | Status    | What it does                                                                                                                                                                                                     |
| ---------- | ------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Blueprint  | [`blueprint/`](blueprint/README.md)   | Active    | The 90-day loop joining fitness and nutrition: daily check-ins, weight auto-recalibration, weekly household meal ballot, progressive overload tracking, live `.ics` calendar, and a phone-native Tailnet web UI. |
| Fitness    | [`fitness/`](fitness/README.md)       | Done      | A move library from workout videos, a gym's programming and a mobility program; a coach that plans sessions; a follow-along player.                                                                              |
| Nutrition  | [`nutrition/`](nutrition/README.md)   | Prototype | The kitchen: what food is in the house and how long it stays good, a week of meals that uses it first and meets the day's calories and protein, the grocery list, and the calendar.                              |
| Dollars    | [`dollars/`](dollars/README.md)       | Planned   | Money in and out, the cost of the kitchen, and budgets for the other channels.                                                                                                                                   |
| Operations | [`operations/`](operations/README.md) | Planned   | The recurring work of running a home, and one calendar for every channel's plans.                                                                                                                                |

Each folder has its own README, data, scripts and tests. Run a channel's commands from its folder.

In Claude Code, `/blueprint` runs the 90-day check-in, weekly meal ballot, cravings and lift log, `/coach` plans a workout session, `/chef` plans a week of meals or writes a new recipe from what is in the kitchen, and `/pantry` parses a pasted shopping list or receipt into the pantry.

## The joins, later

- Fitness → nutrition: calories burned and the training day set the day's food targets (joined in `blueprint/`).
- Nutrition → fitness: what was eaten (`nutrition/kitchen/log.jsonl`) feeds the weight trend (joined in `blueprint/`).
- Nutrition → dollars: each grocery list becomes spending; dollars gives back a weekly budget.
- All → operations: workouts, meals, shopping and bills on one calendar.

## Tests

```
cd blueprint && uv run --with pytest pytest tests/
cd fitness   && uv run --with pytest --with jsonschema pytest tests/ && node --test tests/*.test.js
cd nutrition && uv run --with pytest pytest tests/
```
