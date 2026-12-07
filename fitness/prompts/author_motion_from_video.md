# How to animate a mobility move from its video

You get a batch of exercises from the mobility source (`data/sources/mobility-bundle/`). For each one you write a move card that describes the move, and a motion file that animates it. You work from frames of the move's demonstration videos.

**Read `prompts/author_motion.md` first, completely.** It explains the engine, the figure, the base poses, the motion file format, the validator and the preview sheets. Everything there applies here. This file only adds what is different: the inputs, how to read video frames, the move card, and the commands with the second library.

Do not change the engine, the tools, the base poses or the schemas. Do not touch `data/exercises.json`, `data/motions/`, `videos/` or `frames/`. Write only the cards and motions of your own batch.

Your task gives you your own scratch folder. Write every frame sheet, preview and note there. Never write into a shared scratch folder or into the project (except your cards and motions).

## 1. The inputs

All paths are below `data/sources/mobility-bundle/`.

- `exercises.json`: one entry per exercise. Read `id`, `name`, `name_variants`, `per_side`, `sides_seen`, `doses_seen`, `videos` (Loom ids; the first is used most), `same_video_as` (other exercises that use the same clip) and `first_source_matches`. `captions_source` and `tips_source` are the coach's own words: read them to understand the move, never copy them (section 7).
- `videos/<loom_id>.mp4`: the clips. Look at them only through `scripts/video_frame_sheet.py`, which writes one image of labelled frames into your scratch folder (section 2). Never run `scripts/extract_video_frames.py`; it belongs to the download job.
- `programs.json`: where the exercise is used. Each day has `exercises`, each with `exercise_id`, `section` and `section_role` (warm up, main, cool down), `side`, `level` and `dose` (reps or seconds, `per_side`). The day's `format` and each section's `format` give `seconds_per_exercise` and `rounds`. This tells you if the move is done for reps, held, or done for time, and how long. To list the uses of one exercise:

  ```
  python3 -c 'import json,sys; P=json.load(open("data/sources/mobility-bundle/programs.json"))["programs"]
  for p in P:
    for d in p["days"]:
      for e in d["exercises"]:
        if e["exercise_id"]==sys.argv[1]: print(d["id"], e["section_role"], e["side"], (e["dose"] or {}).get("text"), d["format"]["seconds_per_exercise"])' <exercise_id>
  ```

- The first library, `data/exercises.json` and `data/motions/`: check whether the move is already there (section 6).

If a clip is not downloaded yet, the frame script says so. Do another exercise first.

## 2. Frame sheets and how to read them

Make a sheet of one clip:

```
uv run scripts/video_frame_sheet.py --clip <loom_id> --count 24 --out <your scratch folder>
uv run scripts/video_frame_sheet.py --clip <loom_id> --start 2 --end 5 --step 0.2 --out <your scratch folder>
uv run scripts/video_frame_sheet.py --clip <loom_id> --times 1.5 2 2.5 --out <your scratch folder>
uv run scripts/video_frame_sheet.py --clip <loom_id> --count 18 --crop 0,0.6,1,1 --out <your scratch folder>
```

A sheet of 18 to 30 frames over the clip is usually enough. For a fast move, make a finer sheet of one or two repetitions with `--start`, `--end` and `--step`. For small joints (feet, wrists, neck), add `--crop LEFT,TOP,RIGHT,BOTTOM` (shares of the frame from 0 to 1) to see a close-up. `--columns` and `--width` change the layout.

- **Time order:** left to right, then top to bottom. Each frame shows its time in seconds in the top left corner.
- **Tempo:** find two frames at the same point of the movement (for example both at the bottom). The time between them is one repetition. Count the repetitions in the whole clip: clip length divided by repetitions is `rep_s` (section 4 says how it relates to `cycle_s`).
- **Start pose:** the pose the person returns to between repetitions, usually in the first frames. Many clips start with a set-up; skip it.
- **End of the range:** the pose farthest from the start. For a hold, the start and the end are the same.
- **Which limb moves:** compare a start frame with an end frame and name each joint that changed. Look at the hands, the feet and the head, not only the trunk.
- **Which side:** decide which of the person's legs or arms works, from the person's point of view, not the screen's. A person facing the camera has their right side on the screen's left.
- **Camera direction:** note whether the clip is filmed from the side, the front or at an angle. A sideways movement filmed from the side shows almost nothing; look for the frames where the person turns.

Write down what you found (start pose, end of range, moving joints, side, tempo) before you write any file.

**The clip wins.** When the clip and the coach's text disagree (for example the text says to reach one arm up but the coach keeps the hands on the hips), animate and describe what the clip shows, and note the difference in the card's `notes`.

## 3. Sides

The person in the clip may face left or right, and may work the right side first. The motion file does not copy the clip's screen direction: the figure always faces +x, and a file with `"sides": "one"` must show the figure's **left** side (`author_motion.md`, "Sides"). So if the clip shows the right leg working, write the same movement with the left leg. The player mirrors it for the right side.

`unilateral` on the card means what it means in the first library: true when a workout step can be "left side" or "right side", that is, when the move is done on one side for a while and then on the other. It is false for a move with no sides, a move that uses both sides at once, and a move that always alternates and is never done on one side alone (the first library marks windshield wipers and Russian twists false). Doses such as "30 seconds each side" mean true; a move that swings from side to side without a pause means false. `per_side`, `sides_seen` and the doses in `programs.json` are hints.

### Writing the right half of a `sides: both` file

Base poses show the left side, so the right half of a `both` cycle must give every joint. Write the first half (t below 0.5) only, then print the mirrored second half and paste it after the first half:

```
uv run scripts/pose_math.py mirror <motion file>          # the mirrored keyframes, at t + 0.5
uv run scripts/pose_math.py mirror <motion file> --full   # the whole keyframe list, ready to paste
```

The mirror swaps left and right joints, negates z, mirrors the contacts and shifts the times by 0.5. Remove any old right-half keyframes from the file before you paste.

## 4. The move card

One file per exercise: `data/sources/mobility-bundle/moves/<exercise_id>.json`. `schema/mobility_move.schema.json` describes every field; read it. The values use the first library's words (kind, position, targets), so the sources can be merged later. Notes on the fields that need judgement:

- `name`: a clean display name, without numbers, levels or bracketed notes.
- `position`, `end_position`: the first library's positions. A deep squat counts as `standing`, half kneeling as `kneeling`.
- `targets`: the first library's areas, plus `hip_flexors`, `knees`, `feet`, `shins` and `elbows`.
- `description`: two or three plain sentences that say what the body does, from the start to the end of the range, written from the frames in new words.
- `cues`: up to three short technique points, in new words. May be empty.
- `mode` and `rep_s`: how the move is normally done, from the clip and `programs.json`. `rep_s` is null for a hold, and only for a hold. When `unilateral` is true, `rep_s` is one repetition on one side; when the move always alternates, it covers both sides.
- `rep_s` and the motion's `cycle_s`: for a `sides: none` file, `cycle_s` equals `rep_s`. For a `sides: one` file, `cycle_s` is one side: equal to `rep_s` when `unilateral` is true, half of `rep_s` when the move always alternates (the player plays the left cycle, then the mirrored right cycle). For a `sides: both` file, `cycle_s` covers both sides: equal to `rep_s` when `unilateral` is false, twice `rep_s` when it is true. The validator warns when `cycle_s` differs from this by more than 20 percent. Holds and pulses are not checked.
- `equipment`: what the move needs besides a mat; empty for none. Props are never drawn; `notes` may say so.
- `videos`: the Loom ids you looked at.
- `animation`: `status` (`done`, `approximate`, `none`), `motion` (`own`, `library`, `mobility`, or null for `none`) and `limits` (section 5).
- `same_as`: the same move in the first library (`library_id`) or another mobility exercise that is the same movement (`mobility_id`) (section 6).
- `confidence` and `notes`: how sure you are, and what the next person should know.

The card's `mode`, `unilateral` and `position` are what the motion validator compares the motion with, as it does with `usage.modes`, `unilateral` and `position` in the first library.

### Base poses for mobility positions

Fifteen base poses exist for the positions this source uses most: `deep_squat`, `ninety_ninety`, `seated_knees_up` (the start of 90/90 switches), `pigeon`, `cobra` (low, arms bent), `high_cobra` (arms almost straight, hips down; the coach's usual cobra), `cossack_squat`, `single_leg_stand`, `half_kneeling` (back toes tucked, hands on the hips, as the coach does it), `runners_lunge`, `wide_stance`, `frog`, `supine_twist`, `supine_knees_tucked` (the start of window wipers) and `wall_sit` (see the table in `author_motion.md`). Start from them instead of rebuilding these positions by hand. For good mornings and Romanian deadlifts start from `halfway_lift` (a straight-leg hinge) and move the hands. For a horse stance start from `squat` or `wide_stance`. The coach's plain squat stance lies between `squat` and `wide_stance` (feet about 0.5 m apart, toes out, hands low); there is no pose for it, so start from `squat`, widen the feet and lower the hands. One-sided poses show the left side working or in front, as everywhere.

### Placing joints

`scripts/pose_math.py` does the geometry with the engine's own bone lengths, and prints JSON to paste into a keyframe:

```
uv run scripts/pose_math.py pose <base pose>                                   # all joints of a base pose
uv run scripts/pose_math.py place --from 0,1.379,-0.18 --joint elbow_l --azimuth 0 --elevation -30
uv run scripts/pose_math.py limb --root 0,0.929,-0.09 --end 0.3,0.2,-0.1 --joints knee_l,ankle_l --bend 1,0,0
uv run scripts/pose_math.py turn --base kneeling --turn 40                     # chest, head and arms turned 40 degrees to the left
uv run scripts/pose_math.py turn --keyframe <motion file>:1 --lean 20         # from a keyframe of your file
```

`place` puts a joint one bone length from its parent. `limb` finds the knee from hip and ankle (or the elbow from shoulder and hand), bent toward `--bend`. `turn` rotates the upper body about the pelvis: `--turn` (toward the left is positive), `--lean` (forward is positive) and `--side` (toward the left is positive), for a figure upright and facing +x. From Python, `import pose_math` gives the same functions.

## 5. When the figure cannot show the move

The figure has a straight torso (pelvis to chest is one bone), no fingers, no props, and nothing to hold or lean on. Many mobility moves need a curved spine (Jefferson curl, cat-cow, spinal waves), a wall or a couch, a band, or hands that grip.

- Animate what can be shown: the limbs, the hinge at the hips, the turn of the chest, the body position. A hand that presses a wall can be placed where the wall would be.
- Set `"status": "approximate"` and say in `limits` exactly what is missing ("the spine stays straight; the person rounds the back one vertebra at a time").
- `status` describes the body movement only. A wall, band, box or couch that is not drawn does not by itself make a move `approximate`: list it in `equipment` and, if it helps, say in `notes` that it is not drawn. `approximate` is for body movement the figure cannot show.
- Set `"status": "none"` (with `"motion": null`) only when the animation would mislead: when what the figure can show is not the point of the move (for example breathing, a toe spread, an eye or jaw movement, a move whose only motion is inside the spine). Say why in `limits`.

## 6. The same movement under two names

- **Same as a first-library move** that already has a motion in `data/motions/`: do not copy the file. Set `same_as.library_id` to its id and `"motion": "library"`. Preview it with your card to check that it matches the video. If it does not match well, write your own motion instead (`"motion": "own"`) and keep `library_id` set.
- **Two mobility exercises that are one movement** (a left and a right version, two names for one clip, see `same_video_as`, or the same move with different equipment): write one motion, under the exercise you do first. The other card sets `same_as.mobility_id` to that exercise and `"motion": "mobility"`. It still gets its own card, with its own name, equipment and dose.
- A left and a right version share one `"sides": "one"` file. The workout chooses the side.
- **Same as a first-library move that has no motion file:** set `same_as.library_id` anyway and write your own motion (`"motion": "own"`).

The tools follow these links: the validator and the preview use the motion file the card points at.

### Things the pilot learned

- **Arcs between keyframes.** Bones swing on arcs between keyframes, and the pelvis moves in a straight line. With planted hands, the chest can rise above both key poses in the in-between frames (for example from child's pose to cobra). When the in-between frames show this, add a guide keyframe on each side of the extreme pose that keeps the path low.
- **`side_switch_via`.** It helps when the direct blend between the left and the right side would roll the body over (side planks: `high_plank`). It makes things worse when the pose it names is far from both sides: a half-kneeling move switched through `kneeling` made the figure rise almost to standing. Leave it out when the direct blend looks right in the preview of `--transition <id> <id>`.
- **Standing to the floor.** The blend from a standing move into a floor move (or back) can look like a fall in a transition preview. That is a known limit of the player. Do not try to fix it in a motion file.

## 7. Text: new words only

The card is shown in the app. The coach's text (every field ending in `_source`) is someone else's work. Read it for understanding, then close it and describe what you saw in the frames, in your own short sentences. Never paste or lightly edit the coach's sentences.

The card check fails a `description` or cue that shares **8 or more consecutive words** with any coach text in `exercises.json`. Passing that check is not enough: also do not copy a sentence by swapping a few words.

## 8. The order of work for one exercise

1. Read the exercise entry and its uses in `programs.json`.
2. Make a frame sheet of each video (18 to 30 frames), and finer or cropped sheets where the movement is fast or small. Write down the start pose, end of range, moving joints, side, tempo and camera direction.
3. Check the first library and `same_video_as` for the same movement (section 6).
4. Write the card.
5. Write the motion (or point to one), following `author_motion.md`.
6. Validate the card and the motion (commands below). Fix every error, and every warning unless the motion's note explains it.
7. Preview: every sheet, plus `--mode hold` or `--mode pulse` if the move is held or pulsed, plus one transition from a move that comes before it in a program day.
8. **Compare the preview sheet with the video frames side by side.** Look at the start pose, the end of the range, the moving limb, the depth, the direction of travel and the tempo. Fix what differs, and run the checks again.
9. Set `status` and `confidence` honestly.

## 9. Commands

Always pass both options, with these paths:

```
L="--library data/sources/mobility-bundle/moves --motions data/sources/mobility-bundle/motions"

uv run scripts/validate_mobility_moves.py <exercise_id>                 # the card (schema, ids, videos, links, copied text)
uv run scripts/validate_motions.py <exercise_id> ${=L}                  # the motion
uv run scripts/preview_motion.py <exercise_id> ${=L} --out <scratch>    # the sheets
uv run scripts/preview_motion.py <exercise_id> ${=L} --numbers [--side side_b]
uv run scripts/preview_motion.py <exercise_id> ${=L} --mode hold --out <scratch>
uv run scripts/preview_motion.py --transition <previous_id> <exercise_id> ${=L} --out <scratch>
```

`${=L}` splits the variable into words in zsh. You can also write the options out each time.

In a transition both moves come from the mobility library, so the move before yours needs a card and a motion too. If it has none yet, use the move itself (`--transition <id> <id>`), which also shows the change of sides of a one-sided move.

`validate_mobility_moves.py` without ids checks every card and prints the coverage. Run it at the end of your batch. It fails cards that other workers are still writing; only your own cards must pass.

## 10. Report at the end of a batch

Give a short report:

- per exercise: the id, the status (`done`, `approximate`, `none`), the motion (own, or which move it uses), the confidence, and one line on what is missing or uncertain;
- the exercises you skipped, and why (clip not downloaded, unclear video);
- the result lines of `validate_mobility_moves.py` for your ids and of `validate_motions.py` for your ids (both with no errors);
- anything the tools, the base poses or the card format could not express, with the exercises it affects. Name the base pose you missed most, but do not add it.
