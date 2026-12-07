# Fond: fitness

The fitness channel of Fond. Every path and command in this file is relative to this folder: run commands from `fitness/`.

A data set of the exercises done in a playlist of workout videos, in a format that a program can read.
The purpose is to build new workout videos from the same moves.

Source playlist: [Boho Beautiful Pilates & Fitness](https://www.youtube.com/playlist?list=PLb09q0R7gAwRdT0XuHUe3STBK0Zib4WZp) (79 videos, about 21 hours).

## What is in the data

| File | Content |
|---|---|
| `data/exercises.json` | The move library. One entry for each distinct move, with a stable `id`. Start here. |
| `data/routines/<video_id>.json` | The exercise timeline of one video. Intro, sponsor messages and outro are left out. |
| `data/videos.json` | The list of videos in playlist order, with title, URL and duration. |
| `data/exercise_catalog.json` | The hand-made list that says which move names are the same move. It is the input for `exercises.json`. |
| `data/exercise_references.json` | For each move, a link to a published definition, or a mark that the move is custom. It is also an input for `exercises.json`. |
| `data/transitions.json` | What the instructor does after each move: which move follows which, and which body position follows which, with counts. |
| `schema/workout.schema.json` | The exact format of a workout, generated or written by hand. |
| `examples/` | Generated workouts as JSON and as a readable table, a follow-along page for two of them, and `strength-circuit.sample.json`: a hand-made sample of a self-paced workout. |
| `data/motions/<exercise_id>.json` | The animation of one move: a few key poses of a 3D stick figure. `base_poses.json` holds the named poses that all moves build on. |
| `schema/motion.schema.json` | The exact format of a motion file. |
| `player/` | The source of the follow-along page: the animation engine (`motion.js`), the workout session (`session.js`), the figure drawing (`figure.js`) and the page itself. |
| `workouts/` | Workouts that are ready to follow. Open the `.html` file in a browser. |
| `sessions/` | Sessions the coach planned for the owner, one folder each (see "The coach"). |
| `data/transcripts/<video_id>.txt` | The timed captions of one video, one row per caption line. |
| `data/raw/` | The original caption and metadata files from YouTube. |
| `schema/routine.schema.json` | The exact format of a routine file. Every field is described there. |

77 of the 79 videos have a routine. The other two (`tKxjPat0R9I` and `b8lC-c9NFUM`) are trailers shorter than two minutes, not workouts.

### Second source: a mobility program bundle

`data/sources/mobility-bundle/` holds a second source: 11 mobility programs from a public Notion page tree. It is a private copy of a paid program. Do not publish or share that directory.

| File | Content |
|---|---|
| `data/sources/mobility-bundle/SOURCE.md` | What the source is, what each file holds, and how to fetch and build it again. Start here. |
| `data/sources/mobility-bundle/raw/` | The raw copy: every Notion record as the server returned it, and the metadata of every video. |
| `data/sources/mobility-bundle/videos/` | The 374 exercise clips (1.5 GB). `frames/` holds one sheet of 12 frames for each clip. |
| `data/sources/mobility-bundle/programs.json` | The programs, their days, and each day's sections, exercises, video links and format (rounds, seconds per exercise). |
| `data/sources/mobility-bundle/exercises.json` | The unique exercises of this source, with the videos and the days that use each one. |
| `data/sources/mobility-bundle/videos.json` | One entry per video: link, title, duration and the exercises that use it. |
| `data/sources/mobility-bundle/moves/<exercise_id>.json` | The move card of one exercise: position, body areas, equipment, a description and cues in new words, and where its animation is. |
| `data/sources/mobility-bundle/motions/<exercise_id>.json` | The animation of one exercise, in the same format as `data/motions/`. A card can also use the animation of another exercise. |
| `data/sources/mobility-bundle/report.txt` | Counts, everything that did not fit, and the overlap with `data/exercises.json`. |
| `schema/mobility_source.schema.json` | The exact format of `programs.json`. |
| `schema/mobility_move.schema.json` | The exact format of a move card. |

All 327 exercises have a move card. 324 have an animation, written from the frames of their clips: about two thirds show the whole body movement, and one third are approximations, with the limit stated on the card. Three have none, because the figure cannot show the movement (breathing, a toe, the arch of the foot).

This source is not merged into the move library yet, and the workout generator does not use it. The player can play a day of a program (see "Follow a workout").
Fields whose names end in `_source` hold the coach's own words. The app must not show them. The move cards hold text in new words for the app.

### Third source: gym workouts from SugarWOD

`data/sources/sugarwod-catalyst/` holds a third source: every scheduled workout of the owner's gym ("Catalyst") from the gym app SugarWOD. It is the gym's own programming, kept as a private copy. Do not publish or share that directory.

| File | Content |
|---|---|
| `data/sources/sugarwod-catalyst/SOURCE.md` | What the source is, how it was pulled, the rules of the parser, and how to build it again. Start here. |
| `data/sources/sugarwod-catalyst/raw/sugarwod-raw.json` | The raw copy, pulled in a signed-in browser with `scripts/sugarwod_crawl.js`. |
| `data/sources/sugarwod-catalyst/workouts.json` | Every workout part: kind, format, estimated duration, blocks, the exercises in each block with their amounts and loads, and an accounting of every description line. |
| `data/sources/sugarwod-catalyst/exercises.json` | The unique exercises of this source, with written forms, category, equipment, how they are measured, common loads and use counts. |
| `data/sources/sugarwod-catalyst/exercise_names.json` | The hand-made list that says which written names are the same exercise. It is an input of the build. |
| `data/sources/sugarwod-catalyst/report.txt` | Counts, the build's checks, and every name and line the parser did not understand. |
| `schema/sugarwod_source.schema.json` | The exact format of `workouts.json` and `exercises.json`. |

The copy has 4,635 workout parts on 1,216 dates (2023-04-24 to 2026-11-16), in 1,394 day sessions of two tracks. They combine 928 unique exercises. 99.8% of the 17,732 exercise uses are matched to an exercise, and 1.9% of the 27,786 description lines are not understood. 1,917 parts have an estimated duration. Four tracks are missing because the account has no access to them.

Every part has a trust flag, `parse_check`. 2,991 parts are `clean` and 1,644 are `review`. `review` means: read the text before you use the structured data of that part. Each day in `days` also gives `review_count`. The reasons are listed in `SOURCE.md`.

This source stands alone: it does not refer to `data/exercises.json` or to the mobility bundle. Build it again with `python3 -I scripts/build_sugarwod_source.py`. Fields whose names end in `_source` hold the gym's own words. The app must not show them.

### The silver tier: one record per exercise

`data/silver/` holds one normalised list of exercises built on top of the three sources. It has one record for each exercise, whichever sources use it. A program that plans workouts reads this tier only. The sources are not changed. The rules are in `data/silver/SILVER.md`.

| File | Content |
|---|---|
| `data/silver/SILVER.md` | The rules: when two source exercises are one exercise, the id rule, every field, and the build's checks. Start here. |
| `data/silver/vocab.json` | Every fixed word list (kinds, movement patterns, body areas, block kinds, positions, equipment and others). |
| `data/silver/curation/links.json` | Hand-made: which source exercises are one exercise, the display names, and the pairs that were considered and kept apart. |
| `data/silver/curation/attributes/` | Hand-made: the fields that no source holds (kind, pattern, targets, the kinds of block it fits, dose, equipment, substitutes, intensity and others). |
| `data/silver/curation/alias_fixes.json` | Hand-made: aliases moved to the right record or dropped. |
| `data/silver/motions/<silver id>.json` | Hand-made: animations for silver records that had none, in the format of `data/motions/`. Check them with `uv run scripts/validate_motions.py --silver`. |
| `data/silver/exercises.json` | Built: one record per exercise, with its links to the source exercises, usage counts, gym loads and animation. |
| `data/silver/report.txt` | Built: counts and warnings. |
| `schema/silver_exercise.schema.json`, `schema/silver_attributes.schema.json`, `schema/silver_alias_fixes.schema.json` | The exact formats of `exercises.json`, of an attribute file and of the alias fixes. |

The 1,648 source exercises (393 + 327 + 928) make 1,385 silver records. 190 records join several source exercises: 57 join two or three sources, and 133 join exercises of one source (mostly gym names for one movement, such as a pause or a two-dumbbell version, and mobility cards for one movement). 337 records have an animation (246 `done`, 91 `approximate`); 6 of them come from `data/silver/motions/`, the new animations for records that had none.

Every record has its hand-written fields (`attributes: "complete"`). 44 records have `confidence` `low`: read them before use; `report.txt` lists them. 13 records have no substitute that a person can do without their main item (muscle ups, ring holds, banded pulldowns and the shrug); `report.txt` lists them too. `curation/alias_fixes.json` moves or drops a few aliases that the sources' own name lists put under the wrong record.

Build the tier again with `python3 -I scripts/build_silver.py`. It uses the standard library only, and two runs give the same files. It stops with a clear message when a check fails, for example a word that is not in `vocab.json` or a source exercise in two records.

### Session plans and the checker

A planning program (a language model acting as a coach) writes a plan for one session in the format of `schema/session_plan.schema.json`: a warm up, one or more main blocks (a flow, circuits, strength sets, conditioning against a clock, a hold sequence, or a ride on the bike) and a cool down. A ride is a cycling class: segments with a riding position, a cadence, a resistance and an effort, ridden without a stop; it may open the session with its own warm up and close it with its own cool down, so a session can be one ride alone. A checker rejects a plan that breaks a rule and says what to fix:

```
python3 -I scripts/validate_session.py examples/plans/pass/dumbbell-circuits-40min.json
python3 -I scripts/silver_available.py      # how many exercises the equipment profile allows
```

The checker tests that each exercise fits its block kind (no bench press in a yoga flow), that the owner has its equipment, that the mode and amount suit the exercise, that each move in a flow starts where the last one ended, that each block stays within its limits, and that the estimated length is within 15 percent of the asked length. For a ride it also checks that each segment's targets are safe and sensible (no standing sprint, recovery after hard efforts, a warm up first and a cool down last). It prints errors, warnings and a summary: the length of each block, the working time per body area, the equipment used and the moves without an animation.

A plan that passes becomes a follow-along page:

```
python3 -I scripts/plan_to_workout.py examples/plans/pass/mat-flow-30min.json --out workouts/plans --html
```

This writes the workout (`.json`), a table of its steps (`.txt`) and the page (`.html`). The converter refuses a plan that has errors. The page mixes steps that run on a clock (warm up, flow, holds, cool down) with steps that wait for **Done** (strength sets), and plays clock blocks: an AMRAP counts down and repeats its round, a for-time block counts up to its cap, an EMOM gives each interval its own clock, and intervals alternate work and rest. A ride is one timed step per segment, with its targets beside the clock ("Seated · 60–70 rpm · resistance 45–50 · hard"). A move without an animation shows a still figure in its start position, with its description. `examples/plans/built/` holds the example plans built this way. To build a page from a workout file yourself, use `python3 -I scripts/build_player.py NAME.json --silver --out NAME.html`.

What the owner has at home goes in `profile/equipment.json` (format `schema/equipment_profile.schema.json`). Until that file exists, the tools use `profile/equipment.example.json` and print a warning. The rules of each block kind are in `data/silver/block_kinds.json`, and how one body position leads to another is in `data/silver/position_transitions.json`. `data/silver/SILVER.md`, part "Blocks, plans and the checker", explains every rule and the time model. `examples/plans/` holds plans that pass and plans that fail on purpose; `examples/plans/index.json` lists the expected errors.

### The coach: a session on request

The coach is a Claude Code agent that plans one session for the owner. In Claude Code, in this folder, type:

```
/coach 40 minutes, circuits, whole body, moderate
/coach 30 minute Peloton class, intervals, hard
```

The command (`.claude/commands/coach.md`) tells the agent to follow `prompts/coach.md`, which holds every rule:
the defaults for each part of the request, how to split the minutes, the coaching rules, the steps and the hard
limits. The agent picks exercises with the menu tool, writes a plan, runs the checker (at most 5 rounds of
fixes), converts the plan to a page and saves it.

The menu tool lists the exercises the profile allows, one line each, with filters, because the exercise file is
too large to read whole:

```
python3 -I scripts/coach_menu.py --fits circuit --region lower --max-intensity 2 --limit 20
python3 -I scripts/coach_menu.py --show goblet-squat reverse-lunge   # full details of chosen exercises
python3 -I scripts/coach_menu.py --history 7                         # the last saved sessions
python3 -I scripts/coach_menu.py --words                             # the words each filter takes
python3 -I scripts/coach_menu.py --transitions                       # natural position changes, for a flow
```

`--help` lists every filter. Each line shows the block kinds the exercise fits and the equipment options the
profile allows, with the value for the plan's `equipment_option`. The best choices come first: exercises with an
animation, then high confidence, then the most used. `--not-used-in-last N` leaves out the exercises of the last
N sessions and their close relatives.

Each session is saved in its own folder, `sessions/<YYYY-MM-DD>-<short-name>/`:

| File | Content |
|---|---|
| `plan.json` | The plan (`schema/session_plan.schema.json`). The history reads it. |
| `check.txt` | The checker's report: warnings and the length of each block. |
| `session.html` | The follow-along page. Open it in a browser. |
| `session.json`, `session.txt` | The workout for the player, and a table of its steps. |

The coach makes the folder first (`command mkdir`, which fails if another run has the same name) and writes `plan.json`
there, so two runs at the same time never share a file. A session counts once its folder holds `session.json`:
the converter writes it only for a plan without errors. `--history` reads those folders, newest first, and prints
the block kinds, the exercise ids (a ride also shows its length and style, such as "intervals" or "mostly climbs") and the main part's working time per region and per movement pattern. A folder
with a plan but no `session.json` is listed as "not finished, not counted". The coach uses the history to vary the
exercises and to balance the week.

`sessions/` is meant to hold only the sessions you did. If you skip a planned session, delete its folder. Delete a
"not finished" folder too once you have read why it failed.

`examples/coach-trials/` holds test sessions made by following `prompts/coach.md`, kept as examples. They are not
your history.

### A routine

A routine is a list of segments in time order. One segment is one continuous stretch of one move on one side.

```json
{
  "n": 8, "start_s": 207, "end_s": 229, "phase": "main",
  "name": "Lateral Arm Pulses", "exercise_id": "lateral-arm-pulses",
  "kind": "strength", "mode": "pulse", "position": "standing", "side": "both", "reps": 40,
  "targets": ["shoulders", "arms"],
  "description": "Hold both arms straight out to the sides at shoulder height. Move them up and down a few centimetres in small fast pulses.",
  "cues": [],
  "confidence": "high"
}
```

- `start_s` and `end_s` are seconds from the start of the source video.
- `exercise_id` points to the move in `data/exercises.json`.
- `mode` says how the move is done: `reps`, `pulse`, `hold`, or `flow` (a chain of linked poses, listed in `sequence`).
- `side` is `left` or `right` only when the instructor names the side. Otherwise one-sided moves use `side_a` for the first side and `side_b` for the second.
- `reps` is a number only when the instructor states or counts it.
- `confidence` says how sure the extraction is about what the move is.

### A move in the library

Each entry in `data/exercises.json` has the `id`, the `name`, the other names used for it (`aliases`), `kind`, `position`, `end_position`, `targets`, `unilateral`, and a `description` of how to do it.
`position` is the body position the move starts in. `end_position` is the position it ends in. The two differ only for moves that travel, for example a Vinyasa, which starts in a plank and ends in Downward-Facing Dog.
`reference` says how the move relates to published exercises. Its `status` is one of three values:

- `standard`: the move is a named, published exercise. `url` points to the definition.
- `variation`: the move is a published exercise with a change. `difference` says what the change is.
- `custom`: the move is the instructor's own combination or transition. No published definition fits.

The definitions come from Wikipedia (yoga poses), Pilates Anytime (Pilates mat exercises), and the open databases free-exercise-db and wger (fitness moves). Pilates Anytime is a commercial site: link to it, but do not copy its text.

Each entry also has facts computed from the routines: how often and for how long the move is used (`usage`), the `variations` and `cues` seen, and the `video_ids` where it appears.

## Generate a workout

```
python3 -I scripts/compose_workout.py --minutes 20 --format text
python3 -I scripts/compose_workout.py --minutes 15 --focus core,glutes --seed 7 --out workout.json
```

The generator builds a new workout from the moves in the library. It orders the moves the way the instructor does, so that the workout is fluid:

- After each move it prefers a move that the instructor really did next in a video.
- It changes body position only by a change that is common in the videos. For example, the instructor almost never goes from standing straight to lying on the back, so the generator does not do that either. When a wanted move starts in a position that cannot be reached directly, the generator inserts connecting moves, marked `bridge`.
- It does a block of several moves in one position before it moves on.
- It does a one-sided move on both sides, back to back.

Every step has a `link` that says why the step can follow the previous one, and how many times that connection occurs in the videos. The same arguments and `--seed` always give the same workout.

### Pacing

A workout has a `pacing` field. It says how the player moves through the steps:

- `continuous`: the workout plays straight through, like a follow-along yoga or Pilates class. Every step runs on its clock and moves on by itself. A rep step shows its rep count as the main number and the time left as a small second line. There is no stop between two steps, also when the body position changes: the figure moves into the new position in the first seconds of the step, as the instructor does in the videos.
- `self_paced`: like a strength or HIIT session. A rep step waits until the person marks it done, and its clock counts up. A hold, a flow or a rest counts down and moves on by itself. Where the workout file leaves time between two steps, the player counts it down as "get into position".

Every generated workout is `continuous`, because all source videos are follow-along classes. `PACING` in `scripts/compose_workout.py` is the place to change this when other workout types arrive.

A self-paced workout can also give a step a `load` (for example "2 × 15 lb"), a `round` number, and a `rest` mark for a "Recover" step. `examples/strength-circuit.sample.json` uses all three. It is written by hand and does not come from the videos. It is the only self-paced workout so far.

### Tests

The Python tests check the generator's rules on many generated workouts, check every workout file against the schema, and check the session tools (the checker, the converter, the coach's menu tool):

```
uv run --with pytest --with jsonschema pytest tests/
```

The JavaScript tests check the workout session in `player/session.js`: both pacing models, "get into position", pause, previous, next, jump, done and rests. They also check the motion engine, the bike ride and the figure drawing in `player/figure.js` (the body parts and their order, the colours of equipment, the turn of the camera by a drag). They need only node, with no packages:

```
node --test tests/*.test.js
```

## Follow a workout

```
python3 -I scripts/compose_workout.py --minutes 20 --seed 22 --animated-only --out workouts/my-workout.json
python3 -I scripts/build_player.py workouts/my-workout.json --out workouts/my-workout.html
```

The second command writes one HTML file that needs no network. Open it in a browser on a laptop or a phone. `workouts/full-body-20min.html`, `examples/foundation-5min.html` and `examples/strength-circuit.sample.html` are built this way.

The figure is a mannequin: round tubes for the arms and legs, a block for the torso and a round head, each with a dark outline. Its left side is light and its right side is dark, in every view. Equipment that the person holds or loads (a barbell, dumbbells, a kettlebell, a plate, a ball, a band) is blue. Bars are thick tubes, and plates and dumbbell heads are solid drums. When a move has one weight in one hand, the weight moves to the other hand in front of the body when the sides change. Fixed equipment (a bench, a box, a bar, the bike) is grey. A small dark mark on the head shows the face, so you can see whether a figure that lies faces up or down. Drag the figure left or right to turn the camera and see the move from another side. The view stays turned until the next step; then the camera glides back. A tap does not turn it.

On a phone, the figure fills the screen. A line at the top shows the progress and the time left. A small sheet at the bottom shows the move, its side and its measure: a countdown, or the rep count. Pull the sheet up, or tap it, to see the overview of all moves. The overview marks the current move, and a tap on another move goes there. On a laptop, the figure is on the left and the same information is in a column on the right, in large type. The overview opens as a panel. A phone turned sideways and an opened folding phone get this split layout too (any screen in landscape that is at least 560 px wide), with type sized to the height of the screen.

- A "get ready" count runs before the first step. In a self-paced workout, a "get into position" count also runs where the workout leaves time before a step.
- In a self-paced workout, a rep step waits for **Done**.
- The paused screen has the previous and the next move. The overview has them too: tap a move to go there.
- An option in the paused screen and in the overview reads the move names aloud. It is off by default.
- Keys: Space starts, pauses and resumes. The arrow keys go to the previous and the next step. D marks a waiting step done. Escape closes the overview.

When the page is hidden (the screen locks, or you switch to another app or tab), the workout pauses. It does not resume by itself. While a workout runs, the page asks the browser to keep the screen on. Browsers allow this only on a page served over HTTPS, not on a file opened from disk, so on a file from disk the screen can still lock.

`--animated-only` limits the generator to the moves that have a motion file. Without it, a step whose move has no motion file shows the description of the move in place of the figure.

### Play a day of a mobility program

```
python3 -I scripts/mobility_day_to_workout.py PROGRAM_ID DAY_ID --out workouts/NAME.json
python3 -I scripts/build_player.py workouts/NAME.json --out workouts/NAME.html --library data/sources/mobility-bundle/moves --motions data/sources/mobility-bundle/motions
```

The first command turns one day of `data/sources/mobility-bundle/programs.json` into a workout. `DAY_ID` can be a short form such as `day-08` or the day's title. A day that has only times is a continuous workout. A day that has repetition counts is a self-paced workout. Where a day says "choose N" from a list, the workout takes the first N; `--choose-seed` takes others. The workout's `note` lists what the workout format cannot hold, such as rests between rounds.
`workouts/mobility-march-day-08.html`, `workouts/mobility-october-day-01.html` and `workouts/mobility-december-day-31.html` are three such pages. They hold exercise names from the private bundle, so do not share them.

### Add an animation for a move

A motion file is written by hand or by a language model, following `prompts/author_motion.md`. Check the result with these two commands:

```
uv run scripts/validate_motions.py                               # check every motion file
uv run scripts/preview_motion.py <exercise_id> --out <folder>   # draw the key poses and the frames between them as a PNG
```

The figure has a straight torso, no wrists and no neck. It cannot show a rounded or arched back, so moves such as Cat-Cow and Roll Up are approximations.

## How the data is made

```
scripts/fetch_playlist.sh               # 1. download captions and metadata (no video) into data/raw
python3 -I scripts/build_transcripts.py # 2. write data/transcripts and data/videos.json
                                        # 3. extract one routine per transcript (see below)
uv run scripts/validate_routines.py     # 4. check every routine file
python3 -I scripts/build_library.py     # 5. add exercise_id to the routines and write data/exercises.json
python3 -I scripts/build_transitions.py # 6. write data/transitions.json
```

Step 3 is done by a language model, not by a script. The model reads one transcript and writes one routine file, following the rules in `prompts/extract_routine.md`.
The descriptions and cues are written in new words. They are not copies of the instructor's narration.

The second source has its own steps to fetch and build the data, with no language model. They are in `data/sources/mobility-bundle/SOURCE.md`. Its move cards and animations were written by a language model from video frames, following `prompts/author_motion_from_video.md`.

The third source is pulled in a signed-in browser and built by one script, with no language model at build time. The steps are in `data/sources/sugarwod-catalyst/SOURCE.md`. The hand-made name list `exercise_names.json` was written by a language model that read every name the parser found.

To add a video, run steps 1 and 2, extract its routine, and run step 5. Step 5 lists every move name that is not yet in `data/exercise_catalog.json`. Add each name to the catalog, as a new entry or as an alias of an existing entry, and run steps 5 and 6 again.

## Remote storage

A copy of `data/`, `sessions/`, `profile/` and `workouts/` is kept in a private Cloudflare R2 bucket (`fond-data`). The bucket must stay private, because some sources are paid material. `current/<path>` holds the latest copy of each file, at the same path as in the project. `history/<UTC time>/<path>` holds each earlier version that a push replaced. `scripts/remote_data.py` does the work with rclone. The R2 endpoint and bucket are in `~/.config/fond/remote.env`. The two keys are in the macOS login Keychain.

```
python3 -I scripts/remote_data.py push [PATH...] [--dry-run]   # copy new and changed files to the bucket
python3 -I scripts/remote_data.py status [PATH...]             # what differs between this Mac and the bucket
python3 -I scripts/remote_data.py verify PATH...               # prove that every local file is in the bucket, unchanged
python3 -I scripts/remote_data.py pull PATH... [--force]       # copy files from the bucket back into the project
python3 -I scripts/remote_data.py install-schedule             # push every day at 03:45 (launchd)
```

Push never deletes a file in the bucket. A file that you delete on this Mac stays in the bucket, and `status` lists it as "remote only". Push does not copy symlinks: `status` lists them, and `verify` fails while a symlink is in the folder. Only one push runs at a time. A second push stops with exit code 75 and copies nothing. Pull never replaces a file that exists on this Mac, unless you give `--force`. It lists the local files that differ from the bucket copy or that it could not compare.

To free space on this Mac, for example the videos in `data/sources/mobility-bundle/videos`:

1. Run `push`, then `verify data/sources/mobility-bundle/videos`. Continue only if verify says "verified".
2. Delete the local folder.
3. When you need the files again, run `pull data/sources/mobility-bundle/videos`.

## Limits of the data

- The routines come from what the instructor says, not from what the video shows. Moves that the instructor does not describe clearly have `confidence` `medium` or `low`.
- One video, `_qNmbXRZtfY`, has no spoken instructions. Its routine comes from video frames, and none of its segments has `confidence` `high`.
- Times come from caption timestamps. They are accurate to a few seconds.
- A move `name` follows what the instructor calls the move. A few of these names differ from the published name. For example, the instructor's "Hero Pose" is Thunderbolt Pose in the references. `reference.standard_name` and `reference.difference` record these cases.
- The data does not say how long a change of body position takes, because a segment ends where the next one starts. So a generated workout leaves no time between two steps either: the change happens in the first seconds of the next step. The figure takes 1 to 3 seconds for it. A person can need longer for a large change, for example from sitting to lying on the side.
- When the instructor does not name the side, the data cannot say whether the first side is left or right.

## Limits of the player

- A wall is always drawn behind the figure. When you turn the camera to the far side of it, it is drawn see-through. Other equipment is drawn in front of or behind each part of the body, as it is in the room.
- Bands are thin lines. A band never hides a limb it is tied to, so seen from some sides it looks to pass behind that limb.
- On a phone, the measure is too small to read from across a room.
- On a phone held upright, "previous step" is only in the paused screen and in the overview.
- On the smallest phones turned sideways, the technique cue is left out of the column when there is no room for it. The overview still shows it.
- In a self-paced workout, the time of a rep step is an estimate. So "time left" is an estimate too.
- On a file opened from disk, the page cannot keep the screen on. When the screen locks, the workout pauses.
- The design values were chosen on a laptop. Nobody has tuned them on a real phone yet. The decision record is `docs/decisions/2026-11-13-workout-screen.md`.

## Planned: the Peloton bike's own screen

The owner plans to run the player in two places: on a phone for work in the room, and on the Peloton bike's own screen (through OpenPelo) for rides. Nothing is built for the bike's screen yet, and the layout is not changed for it. Keep these points in mind when you change the player:

- The bike's screen is an Android tablet with an older browser engine. Keep player code in the style and syntax of the existing files in `player/`, and keep the page one file that needs no network.
- On the bike, the real cadence and resistance may be readable. The rider's crank angle comes from one function, `crankAngleAt` in `player/ride.js`, which today reads the plan's target. A live cadence can replace it there.
- The ride targets reach the page as plain step fields (`ride`, `load`, `name`), so a larger display for a screen seen from the saddle needs no change to the data.
