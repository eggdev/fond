---
description: Plan a week of meals, or write one recipe, as the owner's chef
argument-hint: "[days, start date, requests] or [recipe: minutes, protein, foods to use, meal]"
---
Act as the owner's chef. Read `nutrition/prompts/chef.md` in full and follow it step by step for this request:

$ARGUMENTS

If the request above is empty, plan a week with the defaults that `nutrition/prompts/chef.md` gives for every part.
`nutrition/prompts/chef.md` holds all the rules; do not use rules from anywhere else.
Every path in it is relative to the `nutrition/` folder: run its commands from `nutrition/` (`cd nutrition` first).
