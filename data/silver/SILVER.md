# The silver tier

The silver tier is one normalised data set built on top of the three sources.
A program that plans workouts reads the silver tier only.

The three sources are not changed by anything here:

| Source name | Where | What |
|---|---|---|
| `playlist` | `data/exercises.json`, `data/routines/`, `data/motions/` | 393 moves from the video playlist |
| `mobility-bundle` | `data/sources/mobility-bundle/` | 327 mobility exercises |
| `sugarwod-catalyst` | `data/sources/sugarwod-catalyst/` | 928 gym exercises and 4,635 workout parts |

## Files

| File | Made by | Content |
|---|---|---|
| `vocab.json` | hand | Every fixed word list used below. The schema and the build read it. |
| `curation/links.json` | hand | Which source exercises are one exercise, the ids and display names. Input of the build. |
| `curation/alias_fixes.json` | hand | Aliases from the sources' own name lists that sit under the wrong record: moved or dropped. Input of the build. |
| `curation/attributes/*.json` | hand | The attributes of each silver exercise that no source holds. Input of the build. |
| `motions/` | hand | Motion files for silver records that had none (`<silver id>.json`, `schema/motion.schema.json`). Checked with `uv run scripts/validate_motions.py --silver`. |
| `exercises.json` | build | One record per exercise. |
| `report.txt` | build | Counts, checks, and everything that is missing or doubtful. |

Build: `python3 -I scripts/build_silver.py`. The build is deterministic and uses the standard library only.
Format: `schema/silver_exercise.schema.json` for `exercises.json`, `schema/silver_attributes.schema.json` for one
file in `curation/attributes/`, `schema/silver_alias_fixes.schema.json` for `curation/alias_fixes.json`.
Tests: `tests/test_build_silver.py`.

Worklists for the writers of the hand-written fields: `python3 -I scripts/silver_worklist.py --out DIR`
(see "Worklists" below).

`block_kinds.json` (the rules of each kind of block), `position_transitions.json` and the session checker are
described in "Blocks, plans and the checker" at the end of this file. A later stage adds `workouts.json` (the
source workouts in one shape).

## One record per exercise

Two source exercises are the same exercise when a person who is told either name does the same thing:
the same movement and the same body position. The test: would a coach give the same instructions and cues?

- A pause, a tempo, a rep scheme (1 1/4 reps, 1-1-2, a "negative") or a pulse is not a different exercise.
  Such a record is merged into its base exercise.
- Two names for one movement are one exercise: "clean" and "squat clean" in this gym (a clean is received in a
  full squat here), "ring row" and "strict ring row", a "farmer" reverse lunge and a reverse lunge with
  dumbbells at the sides.
- A different implement is a different exercise only when it changes how the movement is done. When the
  implement is only a weight held in the same way, it is one exercise with several equipment options: a goblet
  squat with a dumbbell or a kettlebell, a farmer carry, a suitcase deadlift, a goblet lunge, a weighted sit up
  with a plate, a dumbbell or a ball. A kettlebell swing and a dumbbell swing are the same; a kettlebell clean
  and a dumbbell clean are not (the bell turns over the wrist); a barbell lift and its dumbbell version are not.
- "Dumbbell X" next to "Double Dumbbell X": in this gym a plain "DB X" nearly always means two dumbbells. The
  plain record is merged into the two-dumbbell record when the facts (load per implement, not one-sided,
  aliases) show two dumbbells or do not say. "Single-arm" and "single dumbbell" records stay apart. When a name
  does not say one or two dumbbells and a single-arm record exists, the record means two, and lists only two.
  Where the name names one implement, the facts do not say how many and no single-arm record exists, one
  record keeps both counts as equipment options, two first.
- One arm or one leg against two stays a different exercise. A weighted version stays different from the
  bodyweight version. Hand support against forearm support stays different (plank on the hands, plank on the
  forearms). Assisted against unassisted stays different.
- If you are not sure, keep the two apart and list each in the other's `related`.
- A record whose single source exercise mixes two movements cannot be split; its `notes` say so
  (`dumbbell-lateral-front-raise`, `medicine-ball-squat-clean-and-hold`, `sled-pull`).

A silver record keeps a link to every source exercise it was made from, in `sources`.
Every source exercise belongs to exactly one silver record.

The silver `id` is a slug. The default: the `playlist` id if there is one, else the `mobility-bundle` id, else
the `sugarwod-catalyst` id (the first in alphabetical order when there are several). `links.json` may name any
other clear slug: the plainest common name a person would search for (`goblet-squat`, `farmer-carry`,
`dead-hang`), or a correct spelling of a source id (`wall-tibialis-raise` for the source's "tibialias").
Two different exercises never share an id; the build fails when they do and does not choose for you. Ids are
kept stable once given.

Display names are plain Title Case and unique across the tier; the build fails when two records share one.

### Evidence used for the merge

- Equal or near-equal names and aliases across sources, then a reading of the descriptions, positions and
  equipment of each candidate.
- `same_as.library_id` on a mobility card: the card's author judged the move equal to a playlist move. It was
  followed where the descriptions agree, and not where the card adds a band or a bench (`banded-clamshell`,
  `side-lying-banded-hip-abduction`, `single-leg-bench-hip-thrust`) or turns a held pose into another movement
  (`chair-pose-thoracic-rotations`, `childs-pose-shifts`, `seated-spinal-rolls-backs`).
- `same_as.mobility_id` on a mobility card means "uses the motion of that card". The authoring guide
  (`prompts/author_motion_from_video.md`, section 6) sets it for two names of one clip and for the other side
  of a move, but also for "the same move with different equipment", and authors used it for assisted and
  weighted versions. So it is not a merge on its own. Two mobility cards are merged only when the source links
  them (`same_as.mobility_id` or `same_video_as` in `exercises.json`) and the rule above holds.
- Stage 1 never merged two exercises of one source without such a link. The consolidation pass after the
  attributes were written applied the rule above also inside a source (the gym's "Pike Press" and "Pike Push
  Up", "Clean" and "Squat Clean"), from the facts of the sources and the writers' notes.

## Fields of an exercise

Fields marked S come from the sources. Fields marked A are written by hand in `curation/attributes/`.

| Field | | Meaning |
|---|---|---|
| `id`, `name` | S | The slug and the display name. |
| `aliases` | S | Other written names, from all sources, in source order. Case-insensitive duplicates and the display name are left out. Mobility name variants lose their list number and side mark ("2. Hip Flexor Lunge (L)"). A gym name that the gym folded into a more generic exercise (its workout items carry `generic_match: true`: the `generic_names` of its `exercise_names.json`, or a heading such as "Tempo Squat" under a squat) is a variant, not an alias, and is left out ("BTN Snatch Push Press" under `push-press`). |
| `sources` | S | List of `{source, id}`, playlist first, then mobility, then gym. |
| `usage` | S | How often each source uses the exercise. For ranking only. An object keyed by source name: `playlist` is the playlist's `usage` block, copied; `mobility-bundle` is `{program_days, programs, uses}` over all its cards in the record (from `used_in` and `use_count` in its `exercises.json`); `sugarwod-catalyst` is `{use_count, alternative_use_count, workout_count, in_kinds, measures}`, each count summed over all gym exercises in the record. |
| `attributes` | build | `complete` when `curation/attributes/` holds a record for the id, else `missing`; then every A field and `region` is null. |
| `kind` | A | What sort of exercise it is. One word from `vocab.kinds`. |
| `patterns` | A | The movement pattern, 1 or 2 words from `vocab.patterns`. The first is the main one. |
| `targets` | A | `{primary: [...], secondary: [...]}`, words from `vocab.body_areas`. Primary: the 1 to 3 areas that do most of the work or get most of the stretch. Secondary: other areas that clearly work. |
| `region` | build | `upper`, `lower`, `core` or `full`, worked out from the primary targets with `vocab.regions`: `full` when they hold both an `upper` area and a `lower` area, else the region of the first primary target. So put the main area first: a hanging leg raise is `core, hip_flexors` (region `core`); a burpee needs an upper and a lower area (region `full`). |
| `fits` | A | The kinds of block the exercise may be used in. Words from `vocab.block_kinds`. See the rules below. |
| `position`, `end_position` | A | The body position at the start and at the end. Words from `vocab.positions`. For a hold, both are the held position (a handstand hold is `inverted`, a squat held at the bottom is `deep_squat`). A wall sit is `standing`. |
| `side_mode` | A | How the sides work, one word from `vocab.side_modes`: `both` (both sides work together; the exercise has no side), `alternating` (the sides take turns rep by rep), `one_then_other` (all the work on one side, then the same on the other side), `either` (it can be done alternating or one side then the other). |
| `unilateral` | build | `side_mode` is not `both`. An attribute file does not hold it; during the change a file may still hold it when it agrees with `side_mode`. |
| `dose_modes` | A | The ways to state an amount: words from `vocab.dose_modes`. |
| `default_mode` | A | The usual one. |
| `typical` | A | A usual amount for one set, per mode: `reps: [low, high]`, `hold_s: [low, high]`, `work_s: [low, high]`, `distance_m: [low, high]`, `calories: [low, high]`. `reps` and `hold_s` are per side for every side_mode except `both`. `work_s` is one continuous stretch of work: for `alternating` and `either` both sides share it; for `one_then_other` it is the time on one side. `distance_m` and `calories` are totals. `rep_s` is one rep on one side. |
| `rep_s` | A | Seconds for one controlled rep: one rep on one side. Null when the exercise has no reps. |
| `setup_s` | A | Seconds to get the equipment and the body ready before the first rep: 0, 10, 20, 30, 60 or 120. For the usual way (the first `equipment` option). A wall alone gives 0. |
| `load` | A | `none` (no resistance to speak of), `bodyweight`, `external` or `assisted`. `none` is only for stretches, breathing, resting positions and easy mobility moves; an unweighted arm or leg move done to tire a muscle is `bodyweight`. |
| `loadable` | A | True when a person can hold or add weight to make it harder. A separate weighted record may also exist; link it in `related`. |
| `common_loads` | S | Loads the gym used, when there are any. |
| `equipment` | A | What the exercise needs. A list of options; each option is a list of `{item, count}` that are all needed. An empty list means nothing is needed. Items are words from `vocab.equipment`. |
| `substitutes` | A | Up to 3 silver ids that train the same pattern, best first. For an exercise that needs equipment, at least one substitute must be doable without the exercise's main item (the first item of its first equipment option): it uses other equipment that a person is likely to have at home (dumbbells, a kettlebell, a band) or none. Put that substitute first. The build counts as home equipment `dumbbell`, `kettlebell`, `any_weight`, `band`, `mini_band`, `chair`, `couch`, `step`, `wall`, `anchor` and the places, and the substitute may also use the other items the exercise itself needs (a box for a step up). Put the defining item first in an option (`weight_vest` before `box` for a vested step up). For an exercise that needs no equipment: up to 2 easier or very similar no-equipment exercises, or empty. |
| `related` | A | Silver ids of close relatives that are kept apart. An attribute file needs one direction only: the build mirrors it. The build also adds the `related` of `curation/links.json` in both directions, so this list is filled even before the attributes are written. |
| `intensity` | A | How hard it drives breathing at a usual amount. 1: can talk easily (stretches, mobility, light isolation work, easy holds). 2: breathing is clearly up (most strength sets and circuit moves). 3: breathing hard (burpees, thrusters, sprints, fast jumps). |
| `impact` | A | `none`, `low` or `high`: jumps and landings. |
| `skill` | A | 1 anyone can do it after reading the description, 2 needs some practice, 3 advanced. Skill includes range of motion: if many adults cannot get into the position, use 2. |
| `description` | A | Two or three sentences in new words: start position, the movement, the end. |
| `cues` | A | 2 to 4 short coaching points in new words. |
| `animation` | S | `{status, source, motion_id, path, limits}`, or `{status: "none"}`. Status is `done`, `approximate` or `none`. A file `data/silver/motions/<id>.json` gives `source: "silver"`: `done`, or `approximate` when its `note` starts with "Approximate:" (then `limits` is the rest of the note's first sentence); it wins over a source motion only when that one is `approximate` or missing. A playlist move with a file in `data/motions/` is `done`. A mobility card gives its own `animation.status` and `limits`; its file follows `animation.motion` (`own`: its file in the bundle's `motions/`; `mobility`: the file of `same_as.mobility_id`, followed to the end; `library`: `data/motions/<same_as.library_id>.json`), as `scripts/move_library.py` does. When several source exercises have one, `done` wins over `approximate`, then playlist over mobility. `source` is the source whose motions directory holds the file, `path` is relative to the project root. |
| `confidence` | A | `high`, `medium` or `low` for the hand-written fields as a whole. |
| `notes` | A | Anything the next maintainer must know. May be empty. |

Text rule: `description` and `cues` must be in new words. Never copy a field whose name ends in `_source`.
Write `cues` new for every record. Keep a source card's `description` when it is right for the merged exercise.

How to choose `patterns`:

- An upright row or a shrug is `isolation_upper`.
- A high pull is `olympic`.
- A loaded hold without walking (front rack hold, overhead hold, farmer hold) is `carry`.
- An unloaded twist done for range of motion is `joint_mobility`, not `rotation`.

### Rules for `fits`

`fits` is what stops a bench press from landing in a yoga flow. Give an exercise a block kind only
when all of that kind's conditions hold.

| Block kind | An exercise fits when |
|---|---|
| `warm_up` | Prepares the joints or raises the pulse. Intensity 2 or less, skill 2 or less. A loaded exercise is done light in a warm up (an empty bar, a light weight). An exercise with load `external` fits `warm_up` only when a source used it in a warm up (usage shows it), or its only equipment is a band, a mini band or a PVC pipe (a fixture or furniture that holds the band or the body, such as an anchor, a wall or a bench, may also be listed). Of the usage the build holds, only the gym's `in_kinds.warm_up` names the phase; the playlist and mobility usage does not, so it is not evidence. |
| `flow` | Done on a mat with no equipment, `setup_s` is 0, and a person can move into it and out of it without a stop. Poses, mat strength moves, mobility moves. |
| `circuit` | Kind is strength, power, cardio, skill or balance. Skill 2 or less, `setup_s` 30 or less, and it can be done at a controlled pace in rounds, for reps or for seconds, and stays safe when the person is tired. A mobility drill, a stretch, a yoga pose, a breathing exercise or a resting pose does not fit (arm circles are not a circuit exercise). |
| `strength_sets` | A strength exercise where sets with rest between them make sense: loaded lifts and hard bodyweight strength. |
| `conditioning` | The gym used it in conditioning (`in_kinds` in its usage), or it is a fast repeatable bodyweight or cardio move, safe at speed. Not for a skill 3 move unless the gym itself used it in conditioning. |
| `hold_sequence` | Has the mode `hold`, `typical.hold_s` reaches 20 or more at its high end, suits a held stretch or pose of 20 seconds or more, and has kind stretch, yoga_pose, mobility, balance, rest or breath. A strength hold (a plank, a hollow hold, a wall sit) keeps the mode `hold` and fits `circuit` or `strength_sets`. |
| `cool_down` | Low intensity: a stretch, a gentle mobility move, a resting pose, breathing. |

Evidence to use: where the sources use the exercise (`usage`), then judgement.

### Rules for `equipment`

- List what a person needs at home to do the exercise as written, and nothing else. A mat is never listed.
- Alternatives are separate options: two dumbbells or two kettlebells is `[[{dumbbell, 2}], [{kettlebell, 2}]]`.
- A barbell lift lists `barbell` and `plates`. `plates` always has count 1, means a set of plates to load a
  barbell, and is only listed together with `barbell` or `ez_bar`.
- `plate` is one weight plate, held in the hands or laid on the floor as a low platform; the count is the number
  of plates (2 for a deficit push up with a hand on each). Use `any_weight` when any object with weight will do.
- List `rack` when the bar sits on the upper back at a working load (back squat and its versions, back-rack
  lunge and step up, good morning, snatch balance, behind-the-neck press or jerk), for a bench press, and for
  a lift named 'from rack'. Also list `rack` when the usual working weight is more than a person can lift into
  position (a quarter squat, a heavy partial lift). A front-rack or overhead lift that starts from the floor
  lists no rack.
- Equipment that is only an obstacle or a marker (a sandbag, a dumbbell or a line to jump over) is not listed
  when any low object will do; say so in `notes`. List the object only when the exercise also lifts it or its
  size matters (the bar of a bar-facing burpee stays).
- List `bench` for a bench. An exercise that needs the tilt lists `incline_bench`, not `bench`.
- `equipment` and `setup_s` describe the usual way to do the exercise; that way is the first option.
- A fixture is equipment too: `wall`, `pull_up_bar`, `anchor` (a fixed point to tie a band to).
- A run lists `run_route`. List `open_floor` only when the exercise travels (walking lunge, carry, crawl,
  shuttle run). A drill that can be done in place lists nothing and has no `distance` mode.

## curation/links.json

```json
{"about": "...", "records": [
  {"id": "squat", "name": "Bodyweight Squat",
   "sources": [{"source": "playlist", "id": "squat"}, {"source": "mobility-bundle", "id": "bodyweight-squats"},
               {"source": "sugarwod-catalyst", "id": "air-squat"}],
   "related": [], "merge_note": "Bodyweight squat; the gym calls it Air Squat. ..."}]}
```

A record is listed when it has more than one source exercise, an id or name other than the default, or a
`related` list. `related` holds the "considered, kept apart" decisions: each pair is written on one side and the
build adds the other direction. `merge_note` says why, in a few words. Every source exercise that is not listed
becomes its own record, with its source id and its source name. Display names are plain Title Case; where two
records would show the same name, one gets a telling name ("Couch Stretch Lunge at a Wall").

## curation/alias_fixes.json

```json
{"about": "...", "move": [
  {"alias": "Staggered-Stance RDL", "from": "romanian-deadlift", "to": "staggered-rdl"},
  {"alias": "Weighted Couch Stretch", "from": "couch-stretch", "to": null}]}
```

Some aliases come from a source's own name list but name another exercise. The build collects the aliases first,
then applies this list: it removes the alias from `from` (case does not matter) and adds it to `to`, or drops it
when `to` is null. Each entry is a confirmed case. The build fails when an id does not exist or when `from` does
not hold the alias, so the list cannot go stale without notice. The build itself has no special cases.

## curation/attributes/*.json

Any number of files, each one object keyed by silver id. The value holds every A field of the table above,
and nothing else (`schema/silver_attributes.schema.json`):

```json
{"squat": {
  "kind": "strength", "patterns": ["squat"], "targets": {"primary": ["quads", "glutes"], "secondary": ["core"]},
  "fits": ["warm_up", "circuit", "strength_sets"], "position": "standing", "end_position": "standing",
  "side_mode": "both", "dose_modes": ["reps", "hold"], "default_mode": "reps",
  "typical": {"reps": [10, 20], "hold_s": [20, 40]}, "rep_s": 3, "setup_s": 0, "load": "bodyweight",
  "loadable": true, "equipment": [], "substitutes": ["chair-pose"], "related": [], "intensity": 1,
  "impact": "none", "skill": 1, "description": "...", "cues": ["...", "..."], "confidence": "medium", "notes": ""}}
```

The amount key of each dose mode in `typical`: `reps` for `reps`, `hold_s` for `hold`, `work_s` for
`work_time`, `distance_m` for `distance`, `calories` for `calories`. One id may appear in one file only.

## Trust

- A value the sources state is copied, not rewritten.
- A hand-written record has a `confidence`. `low` means a reader must check it before use.

The build fails, with a message that starts "silver build failed", when:

- a word is not in `vocab.json`, or a hand-written field has the wrong shape or is missing (a missing
  `side_mode` has its own message); `unilateral` in an attribute file disagrees with `side_mode`;
- `links.json` names an unknown source or source exercise, or puts a source exercise in two records
  (every source exercise not in `links.json` becomes its own record, so none can be in no record);
- two records share an id, an id is not a slug, or two records share a display name;
- `alias_fixes.json` names an id that does not exist, or a `from` record that does not hold the alias;
- a `substitutes` or `related` id (in the attributes or in `links.json`) does not exist, or names the record itself;
- attributes are given for an id that does not exist, or for one id in two files;
- a record breaks a rule the build can test: `default_mode` not in `dose_modes`; `typical` without the
  default mode, or with an amount for a mode that is not in `dose_modes`; `rep_s` null while `reps` is a mode;
  `flow` with equipment or with `setup_s` above 0; `hold_sequence` without the mode `hold`, with a kind other
  than stretch, yoga_pose, mobility, balance, rest or breath, or with `typical.hold_s` below 20 at its high end;
  `circuit` with `setup_s` above 30, `skill` 3, or a kind other than strength, power, cardio, skill or balance;
  `warm_up` with `intensity` or `skill` above 2, or with load `external` and no gym warm-up use and not a band,
  mini band or PVC pipe alone; `cool_down` with `intensity` above 1; `plates` in an option without `barbell` or
  `ez_bar`;
- a mobility card points to a motion file that does not exist.

`report.txt` only warns about: records with `confidence` `low`; records with no animation (the count, and the 30
most used ids with their use count: gym uses, mobility uses and playlist segments); records whose usual way (the
first equipment option) needs equipment other than a place (`run_route`, `open_floor`) but that have no
`substitutes`; records whose first substitute cannot be done without the main item ("No substitute works without
the main item"); and pairs where the exercise needs no equipment but a substitute needs some. It also gives the
counts: source exercises in, records out, merged records by the sources they join, gym names left out of
aliases, ids that differ from the default, animations by status, and attributes complete and missing.

## Worklists

`python3 -I scripts/silver_worklist.py --out DIR` writes `batch-NN.json` files of about 45 records (`--size`)
and `index.json` (every id, name and batch, to look up ids for `substitutes` and `related`). Records are
sorted by main implement, then kind, then name, so relatives land in the same batch. Each entry holds the id,
name, aliases, related ids, animation status and, per source exercise, the facts that source states (playlist:
kind, positions, targets, unilateral, description, cues, usage modes and medians, variations; mobility: kind,
positions, targets, equipment, unilateral, mode, rep_s, description, cues; gym: category, equipment,
unilateral, measures, common loads, kinds of part, use count, and up to 5 exercises the gym's workouts give as
alternatives to it, as silver ids with counts). No field whose name ends in `_source` is copied.

## Blocks, plans and the checker

A planning program (the coach) writes a plan for one session. The checker rejects a plan that breaks a rule and
says why, in words the coach can act on. A session is a warm up, one or more main blocks and a cool down.

| File | Made by | Content |
|---|---|---|
| `data/silver/block_kinds.json` | hand | The rules of each kind of block and of the session: limits, modes, the time model's numbers. The checker reads every number from here. |
| `data/silver/curation/position_judgement.json` | hand | Decisions on body position changes that the videos do not settle. |
| `data/silver/position_transitions.json` | build | For each ordered pair of positions: `seconds`, `natural`, and `via` for a change that is not natural. |
| `schema/session_plan.schema.json` | hand | The plan format. One `$defs` entry per block kind (and per conditioning format), so a field of the wrong kind is a schema error. |
| `schema/equipment_profile.schema.json` | hand | The format of an equipment profile. |
| `profile/equipment.example.json` | hand | An example profile for a modest home set. The owner's own profile goes in `profile/equipment.json`. |
| `examples/plans/` | hand | Plans that pass and plans that fail, listed with the expected errors in `index.json`. An entry with a `profile` (the ride examples) is checked with that profile, because the example profile has no bike. |

Tools:

```
python3 -I scripts/validate_session.py PLAN.json [--profile PATH] [--json]   # check a plan
python3 -I scripts/silver_available.py [--profile PATH] [--json]            # what the profile allows
python3 -I scripts/coach_menu.py [filters] | --show ID ... | --history [N]   # the coach's menu (below)
python3 -I scripts/build_position_transitions.py [--check]                  # rebuild position_transitions.json
```

The profile defaults to `profile/equipment.json`. When that file does not exist, the tools use the example
profile and print a warning. The checker exits with 0 when the plan has no errors, 1 when it has errors, and 2
when a file is missing or the profile is not valid. Tests: `tests/test_validate_session.py`.

### A plan

```json
{"title": "Two dumbbell circuits, 40 minutes",
 "request": {"minutes": 40, "focus": [], "style": "dumbbell circuits"},
 "blocks": [
  {"kind": "warm_up", "items": [{"exercise_id": "squat", "mode": "reps", "reps": 10}, "..."]},
  {"kind": "circuit", "title": "Circuit A", "rounds": 3, "rest_between_items_s": 15, "rest_between_rounds_s": 90,
   "items": [{"exercise_id": "goblet-squat", "mode": "reps", "reps": 12, "load_note": "one 25 lb dumbbell"}, "..."]},
  {"kind": "cool_down", "items": [{"exercise_id": "childs-pose", "mode": "hold", "hold_s": 45}, "..."]}]}
```

An item names an `exercise_id`, a `mode` and exactly one amount: `reps`, `hold_s`, `work_s`, `distance_m` or
`calories`, the key of its mode. Optional: `sides` (`both`, `alternating` or `each`), `load_note` (free text) and
`equipment_option` (the 0-based index of the exercise's equipment option). Without `sides`, the exercise's
`side_mode` decides: `both` gives `both`, `alternating` gives `alternating`, `one_then_other` and `either` give
`each`. `focus` holds body areas or the regions `upper`, `lower`, `core`, `full`; empty means a balanced session.

### The rules

The session: the first block is a `warm_up`, the last is a `cool_down`, and 1 to 6 main blocks stand between
them. A `ride` block may stand first in place of the warm up when it opens with `warm_up` segments of at least 180
s in all at `easy` (`session.ride_opens`), and last in place of the cool down when it ends with `cool_down`
segments of at least 120 s at `easy` (`session.ride_closes`). It still counts as a main block, so a session may be
one ride block alone. Any block but the last may have `rest_after_s` (0 to 300, `session.rest_after_s` in `block_kinds.json`): a
rest after the block, before the next one (`[rest after]` when it is out of range or on the last block). A main block is a `flow`, `circuit`, `strength_sets`, `conditioning`, `hold_sequence` or `ride`. One block has one
kind, so a flow and circuits can be in one session only as separate blocks. The checker's estimate of the
session must be within 15% of `request.minutes`.

| Kind | Pacing | Items | Fields | Modes | Length | Other rules |
|---|---|---|---|---|---|---|
| `warm_up` | timed | 4 to 10 | `rounds` 1 to 3 (default 1) | reps, hold, work_time | 3 to 12 min | No rest between items. |
| `flow` | timed | 6 to 40 | none | work_time, hold, reps | 4 to 45 min | No equipment, no rest. Each item starts where the last one ended, or the change is natural. An exercise may come back, but not twice in a row. |
| `circuit` | self-paced | 3 to 8 | `rounds` 2 to 6, `rest_between_items_s` 0 to 30, `rest_between_rounds_s` 0 to 120 | reps, work_time, hold | 4 to 35 min | At most 3 different equipment items (places do not count). No exercise with `setup_s` above 30. |
| `strength_sets` | self-paced | 1, or 2 (a superset) | `sets` 2 to 6, `rest_s` 30 to 180 | reps, hold | 2 to 25 min | |
| `conditioning` | clock | 1 to 6 | `format` and its fields (below) | by format | 2 to 40 min | |
| `hold_sequence` | timed | 3 to 12 | none | hold | 3 to 25 min | `hold_s` 20 to 120. |
| `cool_down` | timed | 3 to 10 | none | hold, work_time, reps | 3 to 12 min | |
| `ride` | timed | none: 1 to 60 `segments` | `segments`, optional `exercise_id` (`bike-erg` or `bike`, default `bike-erg`) | none | 5 to 90 min | See "Ride blocks". |

Conditioning formats:

| Format | Fields | Items | Length |
|---|---|---|---|
| `amrap` | `duration_s` 180 to 1800 | reps, calories or distance | `duration_s` |
| `for_time` | `rounds` 1 to 10, or `rep_scheme` (for example `[21, 15, 9]`); optional `time_cap_s` 120 to 2400 | with amounts; with a rep scheme, mode reps and no amount | the estimate, at most `time_cap_s` |
| `emom` | `interval_s` 30 to 300, `duration_s` 240 to 2400 (whole intervals), optional `alternate` | with amounts; all in each interval, or one per interval in turn | `duration_s` |
| `intervals` | `work_s` 10 to 300, `rest_s` 0 to 300, `rounds` 1 to 12 | mode reps or work_time and no amount | rounds × items × (work_s + rest_s) |

Every item, in every block:

- The exercise exists. An unknown id gets the ids whose name or alias matches it.
- The exercise lists the block kind in `fits`.
- The profile allows the exercise (below). The error names the missing items and the exercise's `substitutes`
  that fit the block and are available, or else available exercises with the same main pattern.
- The mode is allowed in the block kind and is one of the exercise's `dose_modes`.
- The amount is within `amount_limits` of `block_kinds.json` (and the kind's own limits).
- `sides` suits the exercise's `side_mode`.
- In a block other than a flow, an exercise is used once.

Warnings (the plan is not rejected): an amount more than 2 times above or below the exercise's `typical` range;
confidence `low`; no animation; skill 3; three intensity 3 exercises in a row in a circuit; two items in a row of
a circuit round that share a primary body area (`[same area in a row]`; the last item and the first item of the
next round are not compared); a region with more than
70% of the main part's working time when `focus` does not ask for it; an AMRAP round longer than the AMRAP; a
for-time estimate above its cap; an EMOM interval more than 85% full (above 100% is an error).

### Ride blocks

A ride block is an indoor cycling class: segments ridden one after the other with no gap. Recovery is a segment,
because the rider keeps pedalling. The rules are `kinds.ride` in `block_kinds.json`.

```json
{"kind": "ride", "title": "Sprints", "segments": [
  {"type": "warm_up", "position": "seated", "cadence_rpm": [85, 95], "resistance": [20, 28], "effort": "easy", "seconds": 300},
  {"repeat": 6, "segments": [
    {"type": "sprint", "position": "seated", "cadence_rpm": [100, 115], "resistance": [32, 40], "effort": "hard", "seconds": 30, "cue": "Fast legs, quiet hips."},
    {"type": "recovery", "position": "seated", "cadence_rpm": [75, 85], "resistance": [20, 26], "effort": "easy", "seconds": 60}]},
  {"type": "cool_down", "position": "seated", "cadence_rpm": [75, 90], "resistance": [18, 25], "effort": "easy", "seconds": 180}]}
```

A segment holds the `ride` object (`type`: `warm_up`, `flat`, `climb`, `sprint`, `recovery`, `cool_down`;
`position`: `seated` or `standing`; `cadence_rpm` `[low, high]` 40 to 130; optional `resistance` `[low, high]` on
the Peloton's 0 to 100 scale; `effort`: `easy`, `moderate`, `hard`, `all_out`), plus `seconds` (10 to 1200) and an
optional `name` and `cue`. A repeat group `{"repeat": 2 to 20, "segments": [1 to 10 segments]}` stands for its
segments ridden that many times; groups do not nest. Outside a ride block, an item of `bike-erg` or `bike` may
carry the same `ride` object; on any other exercise it is an error (`[ride exercise]`).

Errors: `[ride targets]` low above high, a value out of range, cadence wider than 20 rpm or resistance wider than
15, standing above 100 rpm; `[ride segment length]` seconds out of range, a `sprint` above 90 s, `all_out` above 60
s; `[ride effort]` `warm_up` or `cool_down` not `easy`, `recovery` not `easy` or `moderate`; `[ride order]` a
`warm_up` segment after other work has started, or a `cool_down` segment before it has ended; `[structure]` too
many entries or a repeat out of range.

Warnings: `[ride standing]` standing with resistance under 40 or none, or above 85 rpm; `[ride cadence]` seated
under 60 rpm; `[ride climb]` a climb above 85 rpm or with resistance under 40 (or none); `[ride sprint]` a sprint
under 95 rpm; `[ride recovery]` a sprint or `all_out` segment not followed by an `easy` segment of at least half
its length; `[ride hard share]` more than half the ride at `hard` or `all_out`; `[ride long segment]` one segment
above 480 s; `[ride variety]` a ride above 10 minutes with fewer than 4 different segments; `[ride start]` a first
segment that is not `easy` when no bike work comes earlier in the session. A message names the segment by its
place: `segment 8.1` is the first segment of the repeat group that is entry 8. A segment of a repeat group is
reported once.

A ride counts as work on its bike exercise (one item of `bike-erg`, mode `work_time`) for the summary's areas and
regions, the equipment, the history and `--not-used-in-last`. The balance warning is left out when every main
block of the session is a ride. `kinds.ride.typical` holds the usual targets of each kind of segment, for the
coach's instructions.

### Equipment and availability

A profile gives a `count` for each word of `vocab.json` `equipment`, and for weights an optional `weights_lb`
list with one number per item. Places and fixtures are items too (count 1 when present). A word that is not
listed counts 0.

An exercise is available when at least one of its equipment options has every item in the profile with a count at
least as high. `equipment_counts_as` in `block_kinds.json` lets some items stand in for others, and the counts add
up: every dumbbell, kettlebell, plate, medicine ball, slam ball and sandbag is also an `any_weight`; an incline
bench is a `bench`; a box or a bench is a `step`; a couch is a `foot_anchor`. A plan item uses its
`equipment_option`, or else the first option the profile allows.

### The position rule and position_transitions.json

In a flow, the `end_position` of item N must equal the `position` of item N+1, or the change between them must be
`natural`. Otherwise the checker rejects the flow, names the pair and gives the positions that would connect them.

`scripts/build_position_transitions.py` makes the table:

1. Observed: `position_changes` in `data/transitions.json` count the end position of one video segment and the
   start position of the next. A change seen at least 3 times in at least 2 videos is natural. Its seconds are 2
   plus the median pause between the segments, at most 6.
2. Judgement: `curation/position_judgement.json` decides the rest, and wins over the counts. It adds the positions
   the videos do not have (`deep_squat`, `hanging`, `support`, `inverted`, `on_bench`, `on_machine`), common
   changes that the videos show too rarely (rolling from prone to supine, all fours to prone), and turns a few
   observed changes into not natural where the person really passes through a third position (standing to
   supine, Downward Dog to supine, supine to plank). Each entry says why.
3. Every other pair is not natural. Its `seconds` are those of the quickest chain of natural changes, and `via`
   lists the positions in between. `other` has no natural change to any other position.

The same position is natural with 0 seconds. The table covers all 17 × 17 ordered pairs.

### The time model

The checker estimates the length of each block and of the session. The numbers are in `block_kinds.json`
`timing`. It is an estimate for planning, not a measurement.

- One go of an item:
  - `reps`: reps × `rep_s`, doubled when the exercise has sides (`sides` is not `both`), because reps are per
    side;
  - `hold`: `hold_s`, doubled when the exercise has sides;
  - `work_time`: `work_s`, doubled only when `sides` is `each` (both sides share it when alternating);
  - `distance`: metres × the seconds per metre of the pace table (by exercise id, then by an item of the
    equipment option used, then by main pattern, then 1.5 s per metre; a run is 0.36 s per metre, 6 minutes a
    kilometre; a row 0.26, 2:10 per 500 m);
  - `calories`: 4 s per calorie (15 a minute), 3 s on an air bike.
- Between two items: the block's rest, or `change_s` (5 s), whichever is longer. Between rounds or sets the same,
  with the round rest or `rest_s`. A warm up, hold sequence and cool down have no rest, so they get 5 s.
- In a flow, between two items: the `seconds` of the position change. No other gap.
- Setup: each different equipment setup's `setup_s` once per block. Items whose options hold the same items and
  counts share one setup (the longest `setup_s` counts). Items with no equipment add nothing.
- Warm up, circuit, strength sets: rounds (or sets) × (the items + the gaps between them) + the gaps between rounds
  + setup. Hold sequence and cool down: the items + the gaps + setup.
- A block's `rest_after_s` is added to the session's length, not to the block's own length (so the block limits
  are unchanged). Without it there is no gap between two blocks.
- Ride: the sum of the segments' seconds (a repeat group counted `repeat` times) plus the bike exercise's
  `setup_s` once, to get on. No gap between segments.
- Conditioning: `amrap` and `emom` last `duration_s`; `intervals` last rounds × items × (work_s + rest_s);
  `for_time` lasts the sum of its rounds with 5 s gaps (a rep scheme gives each round's reps), at most
  `time_cap_s`.

Working time: the seconds of the items alone (in an AMRAP, the items' share of the time; under a cap, scaled to
the cap). The summary splits each item's working time evenly over its primary targets, and adds the areas up into
regions. The balance warning uses the main blocks only.

### What the checker prints

Errors, then warnings, then a summary: the length of each block and of the session, the working time per body area
and per region, the equipment the session uses (the highest count per item), the number of items per intensity,
and the exercises without an animation. Each message names the block, the item and its exercise, the rule in
brackets (`[fits]`, `[equipment]`, `[flow position]`, `[session time]` ...) and, where it can, a fix.
`--json` prints `{plan, profile, ok, errors, warnings, summary}`; each error and warning is
`{rule, block, item, exercise_id, message, fix}` with 1-based block and item numbers.

The checker first checks the plan against the schema (with its own small schema checker, so it needs only the
standard library). When the schema check fails, it reports only those errors, because the other rules need a plan
of the right shape.

### Limits

- The time model has no time for switching sides, for loading weights between sets, or for moving between blocks.
- `typical`, `rep_s` and `setup_s` are hand-written estimates. A long rep scheme or a heavy set takes longer than
  the model says.
- The position rule applies only in a flow. A warm up or cool down may jump between positions.
- The checker does not compare `load_note` with the weights in the profile.
- The checker's length leaves out the first block's equipment setup when the converter makes the page (see
  below).

### The converter: from a plan to a page

```
python3 -I scripts/plan_to_workout.py PLAN.json [--profile PATH] --out DIR [--html] [--name NAME]
python3 -I scripts/build_player.py DIR/NAME.json --silver --out DIR/NAME.html     # what --html does
```

The converter runs the checker first and refuses a plan with errors (exit 1, with the checker's report). It
writes `DIR/NAME.json` (NAME is the plan's file name, or `--name`; the converter refuses to write over the plan
itself, exit 2), a workout in the player's format (`schema/workout.schema.json`), and `DIR/NAME.txt`, a
table of the steps. `--html` also builds the follow-along page. `examples/plans/built/` holds the passing
example plans built this way (the ride examples with `profile/equipment.json`). Tests: `tests/test_plan_to_workout.py` and `tests/plan_session.test.js`.

The steps follow the time model above one to one, so the page plans the checker's length. The one known gap: the
player starts with its own 5 second "get ready", so an equipment setup in the very first block (10 s for a ride
that opens the session) is not on the page.

| Block | Steps on the page |
|---|---|
| warm up, flow, hold sequence, cool down | Timed steps: each runs on its clock and moves on by itself. A step by reps shows its reps and the time left. |
| circuit, strength sets | Steps by reps, distance or calories wait for **Done** (their clock counts up); holds and work for time count down. Rounds and sets repeat the steps with a round number. |
| conditioning, amrap | One block clock that counts down. Each exercise waits for **Done**; after the last one the round starts again. When the clock ends, the page goes on to the next block. |
| conditioning, for time | One block clock that counts up, with the cap. Every round is its own steps (a rep scheme gives each round its reps). The block ends after the last step, or at the cap. |
| conditioning, emom | One clock per interval. The exercises of the interval come first (reps wait for **Done**, holds count down), then a rest that lasts to the end of the interval. |
| conditioning, intervals | Timed work steps of `work_s` ("Max reps" or "Keep moving") and rest steps of `rest_s`. |
| ride | One timed step per segment, with no gap between them; a repeat group is written out, each step with its `round`. The step is `bike-erg` (`cardio`, `work_time`, `on_machine`), named by the segment's `name` or the default from type and position ("Seated climb"), with the length as `amount`, the targets as `load` ("Seated · 60–70 rpm · resistance 45–50 · hard"), a description of the type, the segment's `cue` as its cue (else default cues), and the plan's object as `ride`. Warm up segments of a ride that opens the session are in the warm up phase; cool down segments with only a cool down after them are in the cool down phase. The text table opens the ride with one line: its length and number of segments. |

- A clock block shows its exercises and amounts over the figure, with the current one marked.
- Sides: `each` is two steps, the first and the second side (`side_a`, `side_b`), each with the amount per side.
  `alternating` is one step with side `alternating`, for both sides' time.
- A block's `rest_after_s` is a rest step after its last step.
- Gaps: a rest of more than 5 s is a rest step ("Recover"). A shorter gap is a 5 s "get into position" count. A
  block's equipment setup is a count before its first step. In a flow, the count between two steps is the
  position change's `seconds` from `position_transitions.json`, and the step's `link` is `same_position` or
  `position_change`, with the change's video count as evidence.
- Text: each step has the record's `name`, `description` and `cues`, the amount in words (`amount`), and the
  plan's `load_note` as `load`. No field ending in `_source` is copied. The overview groups the steps by block
  (`section`).
- Animation: `build_player.py --silver` takes each move's motion from its record's `animation.path`, in
  whichever of the three motions folders it lies (`data/motions`, `data/sources/mobility-bundle/motions`,
  `data/silver/motions`). Rebuild the tier with `scripts/build_silver.py` after new motion files are added. A
  move with no animation gets `figure_pose`, the base pose of its start position (standing, plank, supine and so
  on). The page then shows the figure still in that pose, with the note "No animation for this move yet" and the
  first four lines of the description below it. Without `figure_pose` (every older workout), a move without a
  motion shows only its name and description, as before.

What the workout format gained (all optional, so every older workout file plays as before):

- `pace` on a step: `timed` or `waits`, which overrides the workout's `pacing` for that step. A plan's workout
  has `pacing: self_paced` and a `pace` on every step.
- `clock` on a step: the steps of one clock block share `{id, kind, length_s}` (`kind` `amrap`, `emom` or
  `for_time`; `cap_s` for a cap; `interval` and `intervals` for an EMOM; `list` and `at` for the list of
  exercises). In the planned time a block takes `length_s`, whatever its steps.
- `amount`, `section`, `figure_pose` and `cues` on a step; the silver tier's words for `kind`, `mode`
  (`work_time`, `distance`, `calories`), `position` and `targets`.
- `ride` on a step of `bike-erg` or `bike`: the plan's ride object (type, position, cadence_rpm, resistance,
  effort). The player pedals at the middle of `cadence_rpm` in that position. A bike item without one carries no
  `ride`.

### The coach and its menu tool

The coach is a language model agent that follows `prompts/coach.md` (started in Claude Code with `/coach
<request>`, `.claude/commands/coach.md`). `prompts/coach.md` is the only place for the coaching rules: the
defaults of a request, the split of the minutes, the rules for choosing and ordering exercises, the steps, and
the limits (only ids from the menu tool, no change under `data/`, at most 5 rounds of fixes).

`scripts/coach_menu.py` reads this tier for the coach. It prints only the exercises the profile allows (the
availability rule above), one line each: id, name, main pattern, primary areas, `fits` in short words, start and
end position, side mode, default mode with its `typical` range, intensity, impact, skill, the equipment options
the profile allows (each as `items [equipment_option N]`; with `--uses` only those that use the items; when an
option other than 0 is shown, also the equipment of option 0, which the description is written for), animation
status and confidence. Filters: `--fits`, `--region`, `--area` (`--secondary`), `--pattern`
(`--main-pattern`), `--kind`, `--position`, `--end-position`, `--side-mode`, `--max-intensity`, `--max-skill`,
`--max-impact`, `--min-confidence`, `--animated`, `--no-equipment`, `--uses ITEM`, `--without ITEM` (the item
counts 0 for this run), `--search`, `--not-used-in-last N` (the exercises of the last N finished sessions and the `related` ids of each),
`--limit`, `--json`. An unknown word is refused with
the list of known words.

Sort order: animation `done`, then `approximate`, then `none`; then confidence `high`, `medium`, `low`; then the
use count (gym `use_count` + mobility `uses` + playlist `segments`), most first; then the id. An animation comes
first because the page can show it, confidence next because a `low` record may be wrong, and the use count last
because a well-used exercise is a proven choice.

`--show ID ...` prints a record in full: description, cues, every dose mode with its `typical` range and the
seconds one set takes in the checker's time model (with the default sides), `rep_s`, `setup_s`, the side rule of
its `side_mode`, the equipment options (marked when the profile lacks them), the gym's prescribed loads, and the
substitutes the profile allows. When the description is written for an option the plan may not use, a `NOTE:`
says so and asks for the way to do it in the item's `load_note`. `--transitions` prints the natural changes of `position_transitions.json`.
No field whose name ends in `_source` is printed.

Sessions are saved as `sessions/<YYYY-MM-DD>-<short-name>/plan.json`, with `check.txt` (the checker's report) and
the page (`plan_to_workout.py ... --name session --html`: `session.json`, `session.txt`, `session.html`). The coach
makes the folder before the first write, so parallel runs never share a file. A session is finished when its
folder holds `session.json` (written only for a plan without errors); only finished sessions count.
`--history [N]` reads the newest N finished sessions and prints, for each, the date, title, the checker's length,
block kinds, exercise ids (a ride shows `bike-erg`, its length, its style: easy spin, mostly climbs, climbs and
intervals, intervals or steady, and its time at a hard effort) and the main part's working time per region, then the totals per region and per main
pattern, and lists the unfinished folders as "not counted". `--json` gives `{sessions, not_finished}`. A session
the owner skipped is deleted. Test sessions made by following the prompt are in `examples/coach-trials/`. Tests: `tests/test_coach_menu.py`.
