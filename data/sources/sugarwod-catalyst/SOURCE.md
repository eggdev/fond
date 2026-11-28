# SugarWOD workouts of the Catalyst gym (third source)

**Private copy. Do not publish or share this directory.** It holds the gym's
own programming. It is kept here as a private copy for the owner's personal use.

Text fields whose names end in `_source` (for example `description_source`,
`text_source`, `name_source`, `athlete_notes_source`) are the gym's own words.
Do not show them in the app as they are.

This source stands alone. It does not refer to the project's other exercise
libraries (`data/` and `data/sources/mobility-bundle/`). Its exercise ids are
plain slugs inside the namespace `sugarwod-catalyst`. The only links go to
SugarWOD's own movement list, which is part of this source.

## What it is

SugarWOD is a gym app for CrossFit-style gyms. The gym "Catalyst" publishes its
daily programming there. This copy holds every scheduled workout that the
owner's account can read: 4,635 workout parts on 1,216 dates, from 2023-04-24
to 2026-11-16, in two tracks:

- "Build": 4,426 parts.
- "Build - Accessory": 209 parts.

A workout part is one part of a day's session, not the whole session. A typical
day has a warm-up, a strength part, a named conditioning workout (for example
"Midnight Kiss"), and accessory or extra work. `days` in `workouts.json` lists
the parts of each day in order.

Tracks that are not in the copy:

- "AJ HYROX Program", "Hyrox Program", "Operation: Tree Trunks" and
  "Quads For Gods": the account has no access. SugarWOD answered
  "No access to this track." for every week.
- "Workout of the Day": the account can read it, but it has no workouts.

## How it was pulled

SugarWOD has no login that a script can use. So `scripts/sugarwod_crawl.js` runs
in a browser tab that is already signed in. It asks for one week of one track at
a time, from the week of 2013-01-07 to 30 weeks ahead (756 weeks per track). It
also saves SugarWOD's lists of tracks, movements, result types and score types.
It only reads. It does not read results, comments or anything about other
members. The pull ran on 2026-11-16 from 20:11 to 20:14 UTC, with no errors.
How to run it is written at the top of the script.

## Files

| File | Content |
|---|---|
| `raw/sugarwod-raw.json` | The raw copy, exactly as the crawl saved it. The build never changes it. |
| `workouts.json` | Every workout part, structured (see below). The format is `schema/sugarwod_source.schema.json`. |
| `exercises.json` | The unique exercises that the workout parts combine. The format is `$defs/exercises_file` in the same schema. |
| `exercise_names.json` | The hand-made list that says which written names are the same exercise, and the display name, category, equipment and one-side flag of each exercise. It is an input of the build. |
| `report.txt` | Counts, the result of the build's checks, and everything the parser did not understand. |

## Build it again

```sh
python3 -I scripts/build_sugarwod_source.py
uv run --with pytest --with jsonschema pytest tests/test_build_sugarwod_source.py
```

The build uses only the Python standard library and no network. It reads the
raw file and `exercise_names.json`. Two runs give byte-identical files.
`--raw`, `--out` and `--names` choose other paths.

The build stops with a clear message when one of its checks fails:

- Every raw workout id appears exactly once in `workouts.json`.
- For every workout part, the non-blank lines of the raw description equal, in
  order, the `text_source` of its `lines`. The check reads the raw file again.
  It does not trust the parser's own records. This is the proof that no line
  was lost.
- Every `exercise_id` exists in `exercises.json`. Every exercise has at least
  one use. No two exercises share an id. Every name in `exercise_names.json`
  points to a described exercise.
- Both output files match the schema.

## workouts.json

The top level has `source` (the pull time, the dates, counts, and the tracks that
could not be read), `tracks`, `days` (one entry per date and track, with the
ordered workout ids and `review_count`, the number of its parts marked
`review`) and `workouts`.

Each workout part has its SugarWOD id, date, track, order, title, the SugarWOD
type and flags, its `kind`, `named`, `format`, an estimated duration, its
`blocks`, its `set_specs`, its `lines`, the raw texts and `parse_check`.

### Trust flag: parse_check

Read this before you use the structured data. Every part has
`parse_check: {status, reasons}`.

- `review`: do not use the blocks, items or format of this part without reading
  its text. At least one mechanical reason applies.
- `clean`: no reason applies. The structure is expected to be right.

The reasons come from the mistakes that two independent reviews found. Each one
is a simple test on the output:

| Reason | What it means |
|---|---|
| `unparsed_line` | A line the parser could not read. |
| `unresolved_item` | An item or alternative with no exercise. |
| `note_with_exercise` | A note line with a number and a known exercise name. |
| `note_with_structure` | A note line that looks like rounds, sets, an interval, a repeat, a time, a cap or a target (unless its cap or target value is already in `format`). |
| `label_with_exercise` | A block label with a number and a known exercise name. |
| `block_without_items` | A block with a label or a format but no items. |
| `no_items` | No items in a part that is not an announcement or a video. |
| `item_without_amount` | An item with no amount while other items of the part have one. |
| `detail_with_digits` | Leftover bracket text with digits on an item. |
| `timed_without_duration` | An AMRAP, EMOM, interval or Tabata block with no duration. |
| `several_timed_blocks` | More than one timed block: `format` holds only the first. |
| `estimate_above_cap` | An estimate above the time cap. |
| `set_specs_not_tied` | Set lines that could not be tied to one item. |
| `exercise_from_title` | An item whose exercise comes from the title or a note. |
| `choice` | Option blocks: only one of them is done. |
| `repeat_over_blocks` | A "Repeat" line in a part with more than one block. |
| `rest_inside_sequence` | A rest line between the items of one block. |
| `name_with_digits` | An item name that still holds digits or symbols. |
| `distance_on_rep_exercise` | A distance on an exercise that is counted in reps. |
| `label_with_structure` | A block label that states rounds, sets or a time, but the block has no format. |
| `shared_amount_split` | One line split into several exercises that share one amount. |
| `title_exercise_missing` | The title names an exercise that no item uses. |
| `no_amount_anywhere` | Items, but no amount, rounds, sets or set lines anywhere in the part. |
| `format_bracket_with_amounts` | A format line with a bracket that gives other amounts (for women, scaled, Rx). |
| `remaining_time_block` | A block done "in the remaining time" or "after each set" of another block. Blocks do not nest. |
| `scheme_after_items` | A rep scheme that starts a block after other items. The two blocks may be done together, round by round. |
| `example_after_items` | Item lines after an "Example:" line. They show the work again (for example per round), so they are not more work. |
| `doubtful_name` | An exercise and modifier pair listed in `exercise_names.json` under `doubtful` ("P-Bar Facing Burpees": the bar may be a parallette). |
| `label_block_after_format` | A labelled block with no format right after a block with rounds, sets or a timed format ("Pull Up Complex:" inside "4 Sets:", "Swap" inside an AMRAP). It may belong to the block above. |
| `sets_and_rounds` | A block with both sets and rounds that differ. One may be inside the other. An EMOM whose minutes are a whole number of sets ("16 minutes, 4 sets") does not count. |
| `sets_inside_rounds` | An item with its own sets ("2x10 Empty Bar Deadlifts", "3x100m") inside a block whose rounds or sets differ. |
| `superset_split` | A "Superset" or "Superset With" label with no format starts a second block. The two are done in turn. |
| `alternation_by_round` | "Odd rounds: Bike", "Even rounds: Run". The items are done in turn; the rule is only in `details_source`. |
| `bare_time_header` | A line that is only a time ("8:00") gives a duration, but not how the block is done. |
| `same_time_work` | Partners work at the same time ("Both working at same time"), but the items are stored in order. |
| `format_words_dropped` | A format line has "Max", "Weighted", "Unbroken", "Strict", "Odd" or "Even" that no field took ("2:00 on/1:00 off x 8 Sets Max"). |
| `count_on_machine_or_hold` | A bare count on a rower, bike or ski ("15/12 Echo Bike"), or on a hold ("30-45 Wall Facing Handstand Hold"). The unit is not stated, so nothing is guessed. |
| `percent_of_other_weight` | A percent of another weight ("@70% of Complex Weight", "of the heavy triple"). It stays in `details_source` and is not a load. |

The flag is strict on purpose. About 35% of the parts are `review`. Do not
weaken a reason to make the clean count larger. `report.txt` gives the counts
per kind and per reason.

Some digits hide no amount, so they do not trigger `detail_with_digits` or
`name_with_digits`: a tempo or pause ("3 sec down", "2-second pause", "3-1-1"),
a pace ("@ 2k pace"), a machine setting ("Damper 10", "D10", "Standing Only"),
"C2", "arm 1", a target height ("6in touch"), a manner word after a comma
("Lateral Lunges, Heavy"), and a percent text whose percent is already the
item's load ("75-78% 1RM Clean"). Laps, lengths, bare numbers, reps and loads
in a name ("Weighted Pull-Ups – 5", "Carry 50 pound sandbag") still trigger
them. `no_amount_anywhere` and `item_without_amount` treat an item in a block
with a rep scheme as having its amount. `title_exercise_missing` does not fire
for a title with "complex", "combo" or "variation", or when an item belongs to
the family that the title names ("Sandbag Carry" over "Sandbag Bear Hug
Carry").

How well it works: on the 83 + 96 parts of the two reviews, judged on the parse
the reviewers saw, no part judged wrong was marked `clean` (81 clean parts:
77 correct, 4 minor). These samples were also used to choose the reasons. On a
new sample of 80 parts judged after the reasons were fixed, 50 parts were
`clean`: 49 correct and 1 minor, none wrong. A third review read 85 `clean`
parts: 76 correct, 6 minor and 3 wrong. The 3 wrong ones came from blocks that
took a round count or lost a set ("After 5 Rounds, Complete:", "into" after a
sets block, two dose lines on one lift); those causes are fixed.

Round 5 (the unresolved names) moved 102 parts from `review` to `clean` and 3
from `clean` to `review`. A random 60 of the first 104 moved parts (seed
20261116) were read: 52 correct, 2 minor and 6 wrong. The 2 minor ones lost
"wide grip" on "Wide Grip Weighted Pull Up" (an older name entry; it is now a
`generic_names` entry with the modifier "wide grip"). The 6 wrong
ones had a fault that the old unresolved item had hidden, and all are fixed: a
"200m Sprint" that took a walk, "Min 1 - 8-10 ..." read as the label "Min 1 -
8", "@ 5% heavier than last week" read as 5% of 1RM, "Complete 10 Total Sets"
in a rest line lost, a rep max lost on "In 10 Sets, Build to a Heavy Single
Front Squat", and item rows under "Example:" (now the reason
`example_after_items`). Outside the sample, "M/F Teams = 135 Cals" was a note;
it is now `unparsed`.

Round 6 followed an independent review of all 241 parts that round 5 changed.
The reviewer found 12 wrong parts among the 102 that had moved to `clean`. The
cause was the same each time: the unresolved item had kept the part `review`
and so hid another fault. Round 6 fixed the reading where the text is clear
and added the reasons above (from `doubtful_name` down) where it is not. Each
new reason was tested on up to 15 random parts it marks; a reason was kept only
when at least about half of its hits were real faults. One proposed reason
(a count word left in a label) was dropped: after count words were read, it
marked no part. Round 6 moved 53 parts from `clean` to `review` and none the
other way.

### Lines

`lines` has one entry for each non-blank line of the description, in order:
`{n, role, text_source}`. A line that holds only spaces or invisible characters
(such as a zero-width space) counts as blank. The roles are:

- `format`: how the part or block is done ("For Time:", "AMRAP 8", "3 Sets:",
  "21-15-9", "Repeat 2x", "5 Rounds (Split as you like):"), or a dose line.
  A dose line gives only an amount: "5 Sets of 4 Reps @ 80%", "4 x 6-8", "3×12–15", "Heavy 3", "Find a 1RM", "Back Squat 5RM",
  a tempo or pause line, or a load alone such as "(135/95)". Its amounts go to
  the exercise above it. When no exercise is above it, they wait for the next
  item, or for the exercise that the title or a note names.
- `block_label`: a line that starts a block ("Then", "Part 1", "C. Triset",
  "Buy In:", "0:00 - 10:00").
- `item`: a line with one or more exercises.
- `set_spec`: a set of a lift ("#1: 2 reps @ 65%", "5x3 @ 80%", "Set 2: 74%").
  The set also goes to the item of its block when the block has one exercise.
- `rest`: a rest line ("Rest 2:00", "-Rest 3 Min-").
- `note`: clearly prose: it starts with "*", "Score", "Notes", "Goal", "Click"
  and similar words, or it is a sentence. Lines after a heading such as "Notes:"
  are notes until the next blank line. In announcement parts (welcome, rest day,
  new cycle), lines that the parser could not read are notes. A note or
  unparsed line that is really an exercise ("**42/37 Calorie Bike Erg", a bare
  known exercise name) becomes an `item`. Coaching prose, "Score =" lines and
  rules stay notes.
- `unparsed`: the parser could not tell what the line is.

### Blocks and items

A block has an optional `label_source`, `rounds` or `sets`, a block `format`,
`rest_s`, `rest_between_s`, `set_specs`, a time `window` for lines like "0:00 -
10:00", and its ordered `items`. When a block states two rests, `rest_s` holds
the first (often the rest inside a set) and `rest_between_s` the second (often
the rest between sets). A rest written as a range ("Rest 60-90 seconds",
"rest 1:30-2:00") is kept in `rest_s_range`, and `rest_s` is always its low
end. Blocks under "Option A", "Option B" and similar labels
have `choice: true` and share a `choice_group` number: the athlete does one of
them, not all. Blocks do not nest; the workout, its blocks and their items are
the levels.

The block format can also hold:

- `rounds_each`: partner work such as "8 rounds (4 each)".
- `repeat`: how many times the block is done in total when a "Repeat" line
  follows a block that already has rounds or sets ("3 Rounds" ... "Repeat" is
  `repeat: 2`). After a block with no rounds, "Repeat 2x" sets `rounds: 2`.
  "Repeat" and "Repeat once" mean two times in total. A rest line with "repeat"
  counts too ("Rest 2:00 and repeat", "Rest 1 minute. Repeat for a total of 5
  cycles."). An AMRAP done again gets `sets`, so its time counts once per set.
- `sets_range` or `rounds_range`: "2-3 Sets" is `[2, 3]`, and `sets` is absent.
- `until_reps` or `until_calories`: "1:00 on/1:00 off until 75 reps".
- `station_s`: the time at each station ("3x 1:00/Station"). The duration is
  rounds times stations times this time.
- `stations`: "10:00 on/3:00 off x 3 Stations" is 3 work intervals, one per
  station. It is not a round count of the first station.
- When an interval block has both sets and rounds ("4 Sets", "4:00 on/2:00
  off", then "2 Rounds"), the sets count the intervals and the rounds are done
  inside each one.
- `sets_each` (and `rounds_each`): "6 Sets Each", "10 Rounds Each" in a team
  part. With a known team size, `rounds` or `sets` is the total of the team.
- `work_rest_ratio`: "(1:1)", "(Rest 1:1)": rest as long as the partner works.
- `duration_s_range`: a stated range ("30–35 Minutes"); `duration_s` is then
  the middle.

A block can also have `rest_slots`: the rest turns of a rotation, such as
"Minute 5: Rest" in an EMOM. `position` is the turn, counted from 1.

How blocks are formed:

- Count words at the start of a line are numbers ("Five rounds of:", "Three
  sets of:", "One to Two sets of:" is `sets_range` [1, 2]). Inside prose they
  are not read.
- An item line with "Cash Out" or "Buy In" after a block with rounds or sets
  starts its own block with `rounds: 1` ("6 Rounds", "Into:", "90/75 Calorie
  Row Cash Out").
- An exercise line followed by its own dose line with other sets, after a
  block that already has sets and items, starts a new block ("In 10 Sets, Build
  to a Heavy Single Front Squat", then "Front Foot Elevated Split Squats" and
  "5x10/leg"). So does an item with its own sets right after a rest or an
  unread line ("-Full Recovery-", then "5x (8 seconds at full sprint)").
- "1 Barbell Complex" inside a sets block is one more item of the set, not a
  new block. "Max Effort UNBROKEN:" is a label; it names no exercise.
- "Alternating Rounds Until You have BOTH done 5 Each" gives `rounds_each: 5`.
- A "Max Set at same weight" line gets its own block with `sets: 1`; the main
  sets keep their own item from the title. A dose that waits for the title's
  lift and is written after "Then" gets a second item in that block.
- "+10 Box Jump Overs each round" under "Then:" after an AMRAP is an increase
  of the item above. It goes to that item's `details_source` and adds no item.
- "Odd rounds: Bike" and "Even rounds: Run" under "Echo Bike/800m Run" make two
  items, not a choice; each has its rule in `details_source`.

- "After 5 Rounds, Complete:" starts a new block with no round count. It says
  when, not how many times.
- "into" right after a block with sets or rounds continues the same set ("5
  Sets: 5 Deadlifts, into 3 Box Jumps"). "Then" still starts a new block.
- Two dose lines on one lift ("2 sets x 3 @ 75%", then "3 sets x 3 @ 80%") give
  one set list with all sets and their percents (5 sets: 75, 75, 80, 80, 80).
  The item then has the total sets and the percent range.
- A percent at the end of a complex line ("1 Power Snatch + 1 Overhead Squat
  @65-75%") is the load of every lift of the complex. In a part titled "...
  Complex" with one block, the lifts of that block form one complex.
- A percent of effort, pace or FTP ("@ 90% effort", "@90-100% of Mile Pace")
  is a manner, not a load. A percent on a rower, bike, ski or run with no Rx
  load ("10:00 Easy (50–60%)") is a manner too: the modifier "50-60% effort".
- A percent of another rep max is `load.percent_of_rm` ("@ 75% of Tested 3RM"
  is 75 with `percent_of_rm` 3). A percent of any other weight ("of Complex
  Weight", "of last weeks number", "of the heavy triple") is not a load; it
  stays in `details_source`, and the flag says `percent_of_other_weight`.
- Words on a dose line that no field takes stay: "Weighted" and "Strict"
  become modifiers, other words go to `details_source` ("10 x 2 Weighted",
  "4 x 8-10 (weighted if possible)"). "Over 7 Sets" gives `sets`.
- A pace target ("@ 110+ RPM", "at 70+ RPM") is a modifier.
- Choices on machines share their unit: "10 Row or 10 Cal Ski" is 10 calories
  on both. A bare count on a machine is not turned into calories without such
  a word; the flag marks it.

An item has the `line` it comes from, the `exercise_id` (or `null` with
`unresolved: true`), `name_source` (the name as written, without amounts), and
the amounts that the line states:

- `reps`, `reps_range` ("8–10"), `reps_scheme` ("21-15-9", "4×12"), `sets`,
  `rep_max` ("1RM").
- `calories`, `distance_m` with `distance_stated` (the value and unit as
  written), `duration_s`, `max` ("Max Calorie Row").
- `per_side` for "/Side", "/Arm", "5L/5R", "10/10", "each". It is not set when
  the line names one side ("Right Arm"), and "each partner" is not per side.
  "/Leg" counts only at the end of the name ("Lunges/Leg", not "TTB/Leg
  Raises"). A bracket that splits a total ("12 Rows (6/6)", "14 Rows (7 each
  side)") gives the reps per side: 6 and 7.
- `percent_of_max_reps`: a share of the athlete's own max reps ("50% of Max
  Ring Muscle Ups", "35% of week 1 max effort"). It is not a load.
- `load.percent_of_rm` when the percent is of another rep max ("85-87% of
  5RM").
- `male_female` when the amount itself is split by sex ("20/16 Calorie Row").
  The main field then holds the male value.
- `load`: `rx_male`, `rx_female`, `unit` (lb unless the text says kg or pood),
  `per_implement` when the load is per dumbbell or kettlebell ("50s/35s",
  "2x50/35"), `implements`, and `percent` for "@ 75%".
- `height_in` for box heights: a pair on an exercise with a box ("(24/20)") is a
  height, not a load.
- `modifiers`: words that only describe load or manner and were taken out of the
  name ("empty barbell", "alternating", "unbroken", "light", "heavy", "tempo
  3-1-1", "moderate", "partner").
- `alternatives` for "or" choices ("Bar Muscle-Ups (or Burpee Pull Ups)",
  "15/12 Calorie Bike Erg or Ski"). Each alternative is its own small item. An
  alternative without its own amount takes the main item's amount. A slash is
  not "or" in R/L, Left/Right, Forward/Backward, Toes/Shins, or inside a load
  ("(+90/+45lb)"). A slash splits a name only when its first part is a known
  exercise.
- `complex_group`: items with the same number form one complex ("1 Power Clean +
  1 Hang Clean + 1 Jerk", or items joined by a "+" line).
- `label_source` for item labels ("Minute 1", "Partner 2").
- `details_source`: bracketed text the parser kept but did not understand.
- `exercise_from_label`: the line names no exercise ("400m at Moderate"); the
  exercise comes from the block label or the title ("5k Run Progression"), from
  the machine or lift on a heading line above it ("Squat Cleans", then "Round 1
  = 15 Reps at 135/95"), from the one machine that the part names, or from the
  machine that the part opens with ("Echo Bike" at the top, then "30 seconds @
  Moderate Effort").
- `generic_match`: `true` when the written name is a variant of a more generic
  exercise and was mapped to it ("Feet Elevated Pike Push Ups" is `pike-push-up`
  with the modifier "feet elevated"). The extra words are in `modifiers`. The
  variant differs only in grip, stance, width, tempo, pause, intensity, added
  weight or where the load is held; the movement and the kind of implement are
  the same. Absent when the name is the exercise itself.
- `from_title`: the description states only sets and reps ("5 Sets of 5 Reps"),
  so one item is added for the exercise that the title names ("Back Squat
  5x5"). It points to the first format line. This also happens for a strength
  part that has no item at all, and when a dose waits and the title exercise is
  not used yet.
- `from_note`: like `from_title`, but the exercise is named in a note ("% is
  based on 1RM Clean").
- `footnote`: the item comes from a footnote line (it starts with "*") that
  states an exercise, for example an option or a scaled amount.

Lines that only give a heading are not items: "1x", "2025 In-House Event 1",
format lines, rest text, and a heading line that repeats the exercise of the
next line with no amount.

### Kind

`kind` is decided in this order:

1. `video` when SugarWOD's type is video.
2. `warm_up` when the title starts with "Warm Up".
3. `extra_work` when the title starts with "Extra Work" or "Extra".
4. `other` for announcements (welcome, rest day, new cycle, retest week), unless
   the part has items in a timed format.
5. `strength` when SugarWOD marks it as a barbell lift, or when the score is
   "Load" and most items are main lifts (a lifting EMOM scored by load).
6. `skill` for skill, gymnastics, technique or drill titles that are not for
   time or AMRAP.
7. `accessory` for accessory, bodybuilding, core, pump and similar titles that
   are not names.
8. `conditioning` when the title is a name or the format is timed (for time,
   AMRAP, EMOM, intervals, Tabata, max effort). A generic lift title with set
   specs stays `strength`.
9. `other` when the part has no items, no set specs, no lift title and no
   "Load" score.
10. `conditioning` for aerobic, engine, cash-out, run, row and machine titles.
11. `strength` for lift titles ("Front Squat 5x3"), set specs, a "for load"
    format or a "Load" score.
12. `conditioning` for scores in rounds, reps, calories or meters.
13. `accessory` for the "Build - Accessory" track; else `accessory` when the
    part has items; otherwise `other`. So a part with items is `other` only
    when it is an announcement.

### Named

`named` is true when the title is a proper name of a workout ("Midnight Kiss",
"Fran", "MURPH"). The rule: remove every whole exercise name from the title
(using `exercise_names.json`), and remove numbers and set schemes. If a word is
left that is not on the script's list of generic words (warm up, accessory,
extra, work, strength, complex, day names and similar), the title is a name.
Warm-ups, extra work, videos and announcements are never named. Titles with
progression, program, test, phase, cycle, deload, "Week N", "Day N", a rep max
("5RM") or "Aerobic Capacity" are not names, and nor are titles made only of
exercise names. "Open 25.2" and a title in quotation marks are names.

### Format and estimated duration

`format.type` is one of `for_time`, `amrap`, `emom`, `intervals`, `tabata`,
`max_effort` (for reps, calories or distance), `sets_for_load`,
`rounds_for_quality`, `not_timed` (rounds or sets with no time word) and
`unknown`. The part's format is the format of its first block that has one.
`duration_s` is stated or follows from stated numbers ("AMRAP 15", "EMOM 12",
"Every 2:00 x 6 Sets" = 12 minutes, "On a 30:00 running clock"). `time_cap_s`
and `target_time_s` come from the description or from clearly marked athlete
notes ("**Time Cap:** 22:00", "**Target Time:** 12:00 - 15:00"). A target of
"Sub 12:00" is `[null, 720]`. Targets and caps stated per set are not used.

More cases give a duration: on/off intervals with a count (":45 on/:15 off x 2
Sets" = 2:00), "every :45 x 20" (15:00), "E2MOM14" (14:00), and rounds or sets
times work plus rest. A time cap written in a description line is used.
`format.rest_between_s` is the part's second rest, as in blocks.

`format.team_size` is set for parts with items when the text names partners
or teams ("with a partner", "teams of 3", "You Go, I Go", "Partner 1").

More durations: a duration at the top ("In 25 Minutes:", "In 16:00", "40:00
Continuous", "5:00 Running Clock", "As far as possible in 40 min", "For Max
Meters in 40:00"), time windows (the last end time), "EMOM 24" (24 rounds of one
minute), stations, and interval work and rest over several movements with no
amounts (one interval per movement). A target time or cap written as a line of
the description is used. A cap written per round ("4:45/round") is not a cap
for the part, and a cap shorter than a stated duration is a cap per round.

"6 Sets:" with "AMRAP 5" (or "as many meters as possible in 5 minutes") counts
every set: the block has `work_s` 300 and `duration_s` 30 minutes plus any rest
between sets. "5:00 Tabata" has 5 minutes. "1 set every minute on the minute"
has a one-minute interval. A "Goal:" line with a time ("Goal: Sub 11:30") is a
target time, unless the part has sets with rest between them; then the goal is
for each set.

`estimated_minutes` follows one rule, and `estimated_from` says which step gave
it: the stated duration; else the middle of the target time (or its one stated
end); else the time cap; else `null`. An estimate is never above the time cap.
Nothing else is guessed.

## exercises.json

One entry per unique exercise: `id`, `name`, `aliases` (every written form, with
a count), `category`, `equipment`, `unilateral`, `measures` (how often reps,
calories, distance, time and load appear), `common_loads` (the most frequent Rx
pairs), `use_count`, `alternative_use_count`, `workout_count`, `first_date`,
`last_date`, `in_kinds` (parts per kind) and `sugarwod_movement`. There are no
descriptions or cues: this source has none.

### What counts as one exercise

The build folds names in two steps. A mechanical check then looks for wrong
folds.

1. The script folds the mechanical differences: case, plural, punctuation and
   hyphens, abbreviations (DB, KB, SA, DU, T2B/TTB, C2B, HSPU, HSW, BMU, MU, OHS,
   S2OH/STO, RDL, SDHP, HPC, HSC, BBJO, GHD and others in the script's table),
   counts at the edges, measure words ("Calorie", "Meter") and manner words
   (they become `modifiers`).
2. `exercise_names.json` holds the judgment: which folded name belongs to which
   exercise. A name also matches when it has the same words in another order.

`exercise_names.json` also has `modifier_variants`. It maps an exercise to its
variant when a manner word was taken out of the name: "alternating" turns
`devil-press` into `single-arm-devil-press` and `v-up` into `single-leg-v-up`;
"empty barbell" turns `lunge` into `barbell-lunge`.

`generic_names` maps a folded name to a more generic exercise and the
modifiers that the name adds ("feet elevated pike push up" is `pike-push-up`
plus "feet elevated"). An item found this way has `generic_match: true`. This
is the preferred way to place a variant: it is not a new exercise, and the
detail is not lost.

`doubtful` lists exercise and modifier pairs whose reading is not sure. A part
with one is `review` (`doubtful_name`).

`not_exercise` lists written names that are not exercises ("M/F Teams =", "=
Year of Games", "Ecah"). The key is the written name in lower case with spaces
collapsed; the value is the role of the whole line: `note`, `rest`, `unparsed`
or `block_label`. Such a line adds no item. A line that holds a dose no field
can take ("M/F Teams = 135 Cals") is `unparsed`, so the part stays `review`.

`unresolved_reasons` gives, for each folded name that stays unresolved, the
reason. `report.txt` prints it next to the name.

Positions of a lift ("High Hang", "Mid Hang") are not exercises and never mean
Dead Hang. "Singles" of a lift are a set size, not jump rope.

Kept apart: single arm and two arms; dumbbell, kettlebell and barbell; single
and double dumbbell; strict and kipping; hang and floor; power and squat; pause
and deficit versions; box step over, dumbbell box step over and double dumbbell
box step over. Machines and runs are exercises too: "20 Calorie Row" and "250m
Row" are both `row`. A barbell complex written with "+" is several items, not a
new exercise.

To correct a name, edit `exercise_names.json` (no code change) and build again.
An exercise id must be a lowercase slug.

### Alias check

The build lists, in `report.txt`, every written name (alias) that needs a look:

- an alias with a word that changes the exercise (single arm, double,
  alternating, strict, kipping, incline, seated, hang, power, squat, weighted,
  an implement, and similar) that the exercise's name does not have;
- an alias that starts with a digit, a symbol or a function word ("of", "at",
  "x", "sec", "OR", "&").

A word counts as present when the exercise's equipment says it, when the
exercise is one-sided (for "alternating" and "single arm"), or when
`implied_words` in `exercise_names.json` lists it for that exercise. Each
`implied_words` entry is a reviewed decision: the exercise always means that
word ("Devil Press" is done with two dumbbells; "Pull Ups" are kipping unless
stated; a "Hang Clean and Press" is a strict press; "Standing" is the default
posture). Pause versions are kept apart only for the main barbell lifts; for
accessory moves "pause" is a tempo.

The first run listed 191 aliases. About 86 were fixed: the parse faults that
left words such as "sec", "x" or "&" in a name, and about 28 wrong folds that
got their own exercise. 105 aliases on 57 exercises are covered by
`implied_words`. The list is now empty. An item with `generic_match` is not
listed for its written name, and neither are the `generic_names` keys: the
extra words are kept as modifiers on purpose.

### Categories

`barbell`, `dumbbell`, `kettlebell`, `gymnastics` (rig, rings, rope, wall, GHD),
`bodyweight`, `monostructural` (run, walk, jump rope, swim), `machine` (rower,
bike erg, echo bike, assault bike, ski erg, assault runner), `band`,
`medicine_ball`, `sandbag_sled_carry` (sandbag, sled, carries), `core`,
`mobility` and `other`. `other` is used when the text does not say which
implement ("Goblet Squat", "Single Arm Press": dumbbell or kettlebell) and for
plates, cables and landmines.

### Link to SugarWOD's movement list

`sugarwod_movement` links an exercise to an entry of SugarWOD's own movement
list (`aux.movements` in the raw file), with its YouTube video ids. A movement
is linked when its name, folded the same way, maps to the exercise in
`exercise_names.json`. A movement whose name holds a manner word ("Goblet Squat
(tempo)") is not linked. When several movements match, the one whose name equals
the exercise name wins. 116 exercises have a link.

## Choices made where the text was unclear

- "Squats" with no implement is `air-squat`. "Step Ups" is `box-step-up`.
- "Bike" with no machine named is its own exercise, "Bike (Machine Not Stated)".
  "Machine" and "Machine of Choice" are "Cardio Machine (Athlete's Choice)".
- "Pull Ups" and "Kipping Pull Ups" are `pull-up`. "Strict Pull Ups" and "Chin
  Ups" are their own exercises. Chin-ups are strict, so "Strict Chin Ups" and
  "Supinated Strict Pull Ups" are `chin-up`.
- A "clean and jerk" is one movement, also when written with "+" ("DB Hang
  Clean + Jerk"). It is never a clean plus a barbell jerk.
- Seated, walking, reverse, lateral and weighted versions of an accessory are
  their own exercises when the text says so ("Seated Lateral Raise", "Goblet
  Walking Lunge", "Weighted Side Plank").
- No implement named: for small accessory moves (hammer curls, rear delt
  flys, skull crushers, tricep extensions) the name goes to the dumbbell
  version. The gym names the implement when it is a band, cable, barbell or
  curl bar, and the dumbbell is the most common one in the text. For other
  moves done with dumbbells and kettlebells alike ("Goblet Squat", "Single Arm
  Press") the exercise has category `other`.
- "Knees To Chest" is `hanging-knee-raise`: the same movement on the bar.
- "Single Arm Deadlift" is `single-arm-suitcase-deadlift`: one weight at the
  side.
- "Weighted Sit Up" (implement not named) and "Weighted Dumbbell Sit Up" stay
  apart, by the rule above.
- A per-side dumbbell row ("12/Side Heavy DB Rows") is
  `single-arm-dumbbell-row`. "Erg" alone is "Cardio Machine (Athlete's
  Choice)": the machine is not stated.
- "1 Second Bottom Hold" is a tempo note, not an exercise.
- "GHD" alone is `ghd-sit-up`. "Chest To Bar" alone is
  `chest-to-bar-pull-up`.
- "Devil Press" is done with two dumbbells, so "Double DB Devil Press" is
  `devil-press`. "Single Arm Devil Press" is its own exercise.
- "Clean", "Hang Clean", "Snatch" and "Jerk" with no style word stay separate
  from the power and squat versions.
- Kettlebell swings: "Kettlebell Swing" (style not stated), "Russian" (also "to
  eye level") and "American" (also "overhead") are three exercises.
- "Shoulder Press" and "Strict Shoulder Press" are `strict-press`.
- "Sprint" with a distance in a part that names no machine is a run. A
  sprint never takes a walk named in the same part. "Sprint" with RPM or a
  cadence needs a bike named somewhere in the part; with none it stays
  unresolved.
- An effort or amount line with no name takes an exercise only when the part
  gives exactly one candidate: the machine or lift on the line above, the
  machines listed in its own brackets (machine of choice), the one machine of
  the part, or the machine that the part opens with. "Regular Squat", "Tempo
  Squat" or "Pause Squat" under a squat heading is that squat, with
  `generic_match`.
- Variants of an exercise go to the generic exercise with `generic_match` and
  modifiers (about 48 written names). Only clearly new movements got a new
  exercise (20 new exercises in round 5, such as `landmine-row`,
  `offset-carry`, `plate-step-down`, `clean-pull-under`).
- A class B fold never crosses a line that this file keeps apart (single arm
  and two arms, implements, lateral and weighted versions, deficit versions,
  pause versions of main lifts). Round 6 re-checked all 59 `generic_match`
  items. Eleven written names became their own exercises instead:
  `single-arm-dumbbell-front-rack-walking-lunge`,
  `dumbbell-lateral-box-step-up`, `weighted-ring-row`,
  `deficit-front-rack-reverse-lunge`, `standing-dumbbell-chest-fly`,
  `incline-dumbbell-lateral-raise`, `barbell-cossack-squat`,
  `tall-snatch-pull`, `goblet-single-leg-box-squat`, `offset-dumbbell-carry` and
  `offset-kettlebell-carry`. "Double DB/KB Deadlifts" is the double dumbbell
  deadlift with the double kettlebell deadlift as an alternative.
- A name does not gain an implement that the text does not give: "Pulsing
  Bulgarian Split Squats" is `pulsing-bulgarian-split-squat`, "Strict Dips" is
  `strict-dip` (bars or rings not stated).
- "P-Bar Facing Burpees" is `bar-facing-burpee` with the modifier "p-bar". The
  bar may be a parallette, so the part is `review` (`doubtful_name`).
- "KBS" is kettlebell swings. It is read by a text rule, because the folded key
  "kbs" would become "kettlebell".
- "N% heavier than last week" is not a load. It stays in `details_source`.
- Rare names that could not be placed stay unresolved. `report.txt` lists them
  with counts and one reason each.

## Limits

- 0.2% of exercise uses (29 of 17,732, alternatives included) have no
  exercise. 14 are effort or amount lines with no name in a part that names no
  machine or two; 4 are "Sprint" with RPM and no bike; the rest are 9 rare
  names (the benchmark "Cindy" used as a unit, "Both Machines", "Barbell"
  whose lift changes by round, and similar). `report.txt` lists each one with
  its reason.
- 1.9% of lines (529 of 27,786) are `unparsed`. Their shapes are listed in
  `report.txt`.
- 88 parts have no items. Most are announcements and videos; 53 are other
  kinds, often a part whose text is only prose, or a Zone 2 piece written as
  "30–35 min Easy Effort" with the machines only in a note. They are marked
  `review`.
- A block done during another one ("Every 4:00, 20 Calorie Bike" during a
  chipper, "In the remaining time") is a separate block. The flag marks it.
- An effort line with no machine named ("15 Calorie Sprint") takes the
  machine of the block label or title. Without one, it takes the one machine
  that the rest of the part names. With none or with two, it stays unresolved.
- Rules for switching partners ("switch every 2:00") stay notes.
- Some details live only in notes and are not flagged: a shuttle length
  ("25ft Down/25ft Back = 1"), pace segments of a long run ("First 20 Minutes @
  Zone 2"), and score tables that repeat the rounds. The structured data is
  still right; the detail is in the text.
- A complex whose sub-items are written on their own lines under one heading
  ("21s" curls, a three-part tempo series) can keep unresolved sub-items or
  sub-items with no amount.
- The parser reads one line at a time with simple rules. It does not
  understand long prose. A rule written as a sentence ("Rest 60 seconds between
  all reps") stays a note and does not change the structure.
- The part's format is its first block's format. A part with two different
  timed pieces states both in its blocks, but `format` holds only the first.
- SugarWOD's own movement tags (`sugarwod_movement_ids`) are kept as they are.
  They are incomplete, and the exercise list does not depend on them.
- `coachesNotes` is empty in every record. `additionalNotes` is flagged on 27
  records, but only 4 hold text.
