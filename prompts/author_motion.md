# How to animate a move

You write one motion file for one exercise move. The workout player uses it to show a stick figure doing the move. A person follows the figure, so the movement must be clear and correct.

You cannot watch the animation. You check your work with two tools: a validator that measures the poses, and a preview tool that draws still frames into a PNG file that you look at.

For a move of the mobility source, animated from video frames, also read `prompts/author_motion_from_video.md` after this file. For a move with equipment (barbell, dumbbell, kettlebell, box, bench, pull up bar, rings, wall and so on), also read section 9, "Equipment".

Do not change the engine, the tools, the base poses or the schema. If a move needs something they cannot do, finish what you can and report the problem.

## 1. The files

- `data/exercises.json`: the move library. Read your move's `description`, `position`, `unilateral`, `usage` (`median_s`, `median_reps`, `modes`) and `cues`.
- `data/motions/base_poses.json`: 62 named poses. Every keyframe starts from one of them.
- `data/motions/<exercise_id>.json`: the file you write. A gym move goes into `data/silver/motions/<exercise_id>.json` instead (section 9).
- `schema/motion.schema.json`: the exact format, with a description of every field.
- `player/motion.js`: the engine. You do not need to read it.

## 2. The world and the figure

Units are metres and seconds. The figure is about 1.7 m tall.

```
              y (up)
              |
              |      a standing figure at the origin
              |      faces +x (along the mat)
              |
              +----------------- x (forward, along the mat)
             /
            /
           z (the figure's RIGHT side)

   seen from above, figure standing at the origin and facing +x:

        -z  (figure's LEFT)
         ^
         |   left foot   (0, 0.07, -0.10)
   ------O-------> +x   (forward)
         |   right foot  (0, 0.07, +0.10)
         v
        +z  (figure's RIGHT)
```

- The floor is y = 0.
- The figure's **left** side is **-z**. Its **right** side is **+z**. This stays true when the figure lies down: the engine knows left and right from the joint names, not from the screen.
- Lying on the back, the head points to -x. Lying face down, in plank, on all fours, in downward dog and in the side positions, the head points to +x. Seated, the legs point to +x.

### Joints

17 joints. `_l` is the figure's left side, `_r` its right side.

| Joint | Where it is | Parent | Bone length |
|---|---|---|---|
| `pelvis` | centre between the hip joints | (root) | |
| `chest` | top of the sternum, between the shoulders | pelvis | 0.45 |
| `head` | centre of the head | chest | 0.23 |
| `shoulder_l`, `shoulder_r` | shoulder joint | chest | 0.18 |
| `elbow_l`, `elbow_r` | elbow | shoulder | 0.29 |
| `hand_l`, `hand_r` | wrist and palm | elbow | 0.27 |
| `hip_l`, `hip_r` | hip joint | pelvis | 0.09 |
| `knee_l`, `knee_r` | knee | hip | 0.44 |
| `ankle_l`, `ankle_r` | ankle | knee | 0.42 |
| `toe_l`, `toe_r` | tip of the foot | ankle | 0.16 |

Useful sums: a straight arm (shoulder to hand) is 0.56 m. A straight leg (hip to ankle) is 0.86 m.

### What the engine does with your positions

You only need to place joints approximately. For every pose the engine:

1. Rescales every bone to its fixed length, from the pelvis outward. Each bone keeps the direction from its (corrected) parent toward the position you wrote.
2. Moves the whole figure up or down so that its lowest point rests on the floor. Each joint has a body thickness, so a joint "touches" the floor when its height equals that thickness: head 0.10, pelvis 0.10, hip 0.09, chest 0.07, shoulder 0.06, ankle 0.06, knee 0.05, elbow 0.04, hand 0.03, toe 0.02.

Between keyframes, every bone turns on an arc and the pelvis moves in a straight line. A hand or foot that is on the floor in both keyframes, and moves less than 15 cm, stays on the floor in between. A swinging hand or foot that would go through the floor bends up to it.

So limbs never stretch and the figure never floats or sinks. But a wrong guess still changes the pose: if you put a hand 70 cm from the shoulder, the engine shortens the arm along that line, and the hand ends up somewhere you did not intend. The validator warns about this.

## 3. The base poses

All coordinates are in `data/motions/base_poses.json`. To print one pose:

```
node -e 'const P=require("./data/motions/base_poses.json").poses; for (const [j,v] of Object.entries(P[process.argv[1]].joints)) console.log(j.padEnd(11), v.join(", "))' high_plank
```

To see them all: `uv run scripts/preview_motion.py --poses --out <folder>` (eight sheets).

| Name | Description |
|---|---|
| `standing` | Standing tall, feet hip-width apart, arms by the sides. |
| `forward_fold` | Standing forward fold, hands near the floor. |
| `squat` | Feet wider than the hips, hips back and down, arms forward. |
| `chair` | Feet together, knees bent, hips back, arms up. |
| `high_lunge` | Left foot forward (knee over ankle), right leg straight back on the ball of the foot, arms up. |
| `low_lunge` | Left foot forward, right knee and top of the right foot on the mat, arms up. |
| `high_plank` | Hands under the shoulders, straight arms, one line from head to heels. |
| `forearm_plank` | Elbows under the shoulders, forearms forward on the mat. |
| `downward_dog` | Hands and feet on the mat, hips high, upside-down V. |
| `upward_dog` | Straight arms, chest lifted, legs just off the mat, tops of the feet down. |
| `all_fours` | Hands under the shoulders, knees under the hips, back flat. |
| `childs_pose` | Hips on the heels, chest on the thighs, forehead down, arms forward. |
| `kneeling` | Kneeling upright, thighs and torso vertical. |
| `kneeling_side_plank` | Left knee and left hand down, right leg straight with the foot down, right arm up. |
| `side_plank` | Left hand down with a straight arm, feet stacked, right arm up. |
| `side_lying` | On the left side, legs stacked, head on the left arm, right hand on the hip. |
| `seated` | Legs straight forward, torso upright, hands beside the hips. |
| `seated_cross_legged` | Knees wide, shins crossed, hands on the knees. |
| `boat` | On the sit bones, torso back, shins parallel to the mat, arms forward. |
| `supine` | Lying on the back, legs straight, arms by the sides. |
| `supine_knees_bent` | Lying on the back, knees bent, feet flat. |
| `supine_tabletop` | Lying on the back, knees over the hips, shins parallel to the mat. |
| `bridge` | Shoulders and feet down, hips lifted. |
| `prone` | Lying face down, arms by the sides. |
| `hero` | Kneeling and sitting back on the heels, torso upright, hands on the thighs. |
| `supine_curl_up` | On the back, knees bent, head and shoulders lifted, arms reaching toward the feet. |
| `supine_crunch` | On the back, knees bent, shoulders curled up, hands behind the head, elbows wide. |
| `supine_legs_up` | On the back, both legs straight up, feet flexed. |
| `supine_arms_overhead` | On the back, legs straight, arms stretched overhead on the mat. |
| `forearm_side_plank` | Left forearm on the mat (pointing forward), body in one line, right arm up. |
| `dolphin` | Forearms on the mat, hips high: downward dog on the forearms. |
| `three_legged_dog` | Downward dog with the straight left leg lifted in line with the back. |
| `knee_plank` | Plank on the knees: straight arms, one line from head to knees. |
| `all_fours_toes_tucked` | All fours with the toes tucked under and the ankles lifted. |
| `halfway_lift` | Standing, back flat and parallel to the mat, hands on the shins. |
| `standing_arms_up` | Standing tall with both arms straight up. |
| `warrior_ii` | Left foot forward with the knee over the ankle, chest facing the side of the mat (+z), arms out along the mat. |
| `deep_squat` | Full squat with the heels down: hips below the knees, knees forward and out over the toes, torso leaning forward, arms forward. |
| `ninety_ninety` | Sitting in 90/90: left shin across the front of the body, right leg out to the right with the shin pointing back, hands on the mat behind the hips. |
| `pigeon` | Left shin across the front of the mat, right leg straight back (top of the foot down), hips low, torso upright, hands beside the hips. |
| `cobra` | Face down with the hips and legs on the mat, chest lifted on bent arms, hands under the shoulders. A low cobra; the bottom of a cobra push-up. |
| `high_cobra` | Face down with the hips and legs on the mat, arms almost straight, hands ahead of the shoulders, chest high. Use it when the hips stay down; use `upward_dog` when the hips and legs lift off the mat. |
| `cossack_squat` | Feet very wide, sitting low over the bent left leg, right leg straight out to the side with the toes up, arms forward. |
| `single_leg_stand` | Standing on the right leg, left knee lifted to hip height, arms by the sides. |
| `half_kneeling` | Right knee down under the hip with the toes tucked under, left foot forward with the shin vertical, torso upright, hands on the hips. |
| `runners_lunge` | Hands on the mat under the shoulders, left foot forward outside the left hand, right leg straight back on the ball of the foot. |
| `wide_stance` | Standing with the feet about twice shoulder width apart, legs straight, arms by the sides. |
| `frog` | On the forearms, knees wide apart, shins pointing back in line with the knees, hips sinking back. |
| `supine_twist` | On the back with the arms out to the sides, knees bent and dropped together to the left. |
| `wall_sit` | Back upright as against a wall (not drawn), thighs level, knees over the ankles, arms by the sides. |
| `seated_knees_up` | Seated with the feet flat and wide apart, knees up, hands on the mat behind the hips. The start of 90/90 switches. |
| `supine_knees_tucked` | On the back with the knees pulled in over the hips, feet off the mat, arms out to the sides. The start of window wipers. |

The last ten poses are for gym moves. Most of them need a prop and prop contacts; section 9 says which.

| Name | Description |
|---|---|
| `dead_hang` | Hanging from a bar with straight arms, hands at x = 0 and z = -0.25 and 0.25. No floor contacts. |
| `pull_up_top` | Top of a pull up: chin over a bar at x = 0, elbows down, body just behind the bar. No floor contacts. |
| `handstand` | Free handstand, hands at x = 0.25 under the shoulders, body vertical, the front of the body facing -x. |
| `wall_handstand` | Handstand with the back to a wall at x = 0.45 (faces -x): hands at x = 0.25, heels (ankles) on the wall. |
| `bench_supine` | On the back on a bench 0.43 m high (bench at [-0.35, 0]), feet flat on the floor, arms straight up with the hands wide: the top of a bench press. |
| `bench_seated` | Sitting upright on the end of a bench 0.43 m high (bench at [-0.35, 0]), feet flat, hands on the thighs. |
| `straight_arm_support` | Top of a dip: hands by the hips on two bars (x = 0.03, z = -0.25 and 0.25), knees bent, feet behind. No floor contacts. |
| `front_rack` | Standing, hands just in front of the shoulders (height 1.46, z = -0.22 and 0.22), elbows high: a bar on the front of the shoulders. |
| `overhead_lockout` | Standing, arms straight overhead with the hands wide (z = -0.3 and 0.3): a bar held overhead. |
| `deadlift_start` | Hinge with a flat back, hips above the knees, hands at shin height (about 0.22 m) over the middle of the feet: a loaded bar on the floor. |

The poses share anchor points, so that moving between them keeps planted hands and knees in place. In every pose that bears weight on the hands (plank, knee plank, upward dog, downward dog, three-legged dog, all fours, both side planks, cobra, high cobra, runner's lunge), the hands are at x = 0.25. In the forearm poses (forearm plank, dolphin, forearm side plank, frog) the elbows are at x = 0.2. The kneeling poses (kneeling, child's pose, hero, half kneeling, frog) have the knees at x = -0.2 (in half kneeling, the right knee). `bridge` has its shoulders where `supine_knees_bent` has them, but its feet are nearer the hips (ankles at x = 0.31, not 0.48), so that shoulders, hips and knees make one straight line over near-vertical shins. A move that rises from `supine_knees_bent` into `bridge` must set the feet at the bridge position in its lying keyframe (Example 1), or the feet slide. Keep these anchors when you move joints: a hand that should stay planted must keep its position.

In the side positions the front of the body faces +z, and the figure rests on its left side.

## 4. The motion file

### Fields

| Field | Required | Meaning |
|---|---|---|
| `exercise_id` | yes | The move's id. Must equal the file name. |
| `note` | yes | One or two sentences for the next author: what the motion shows and any choice that is not obvious. |
| `sides` | yes | `none`, `one` or `both`: which sides the keyframes show (see "Sides" below). |
| `loop` | yes | `cycle`, `pingpong`, `hold` or `once` (see below). |
| `cycle_s` | yes | Seconds for one full cycle at natural tempo. |
| `camera` | no | `side` (default), `front` or `three_quarter`: the direction the player shows the move from. |
| `hold_key` | no | The keyframe to stay at when a workout holds the move. |
| `pulse` | no | `{ "at_key", "toward_key", "amplitude", "cycle_s" }`: how a pulsed step looks. |
| `side_switch_via` | no | One-sided moves: a base pose to pass through when the figure changes sides. |
| `keyframes` | yes | The key poses in time order. |
| `props` | no | The equipment: held objects, boxes, bars, a wall (section 9). |

Each keyframe:

| Field | Required | Meaning |
|---|---|---|
| `t` | yes | Position in the cycle, 0 to 1. The first keyframe has `t` 0. |
| `base` | yes | The base pose it starts from. |
| `joints` | no | New absolute positions for some joints. |
| `shift` | no | Offsets added to some joints, for example `"pelvis": [0, 0.2, 0]`. Children do not follow: move them too. |
| `contacts` | no | The joints that touch the floor. Default: the base pose's contacts without the joints you moved. A joint on equipment is written `joint@id` (section 9). |
| `ease` | no | Speed curve into this keyframe: `ease_in_out` (default), `linear`, `ease_in`, `ease_out`. |
| `airborne` | no | Jumps only: height of the lowest point above the floor. |

### Loop types

- `cycle`: keyframe 0, 1, 2 ... and back to 0, repeated. Use it for reps that go through several poses, and for every alternating move. The last keyframe has `t` < 1, because the cycle wraps to keyframe 0.
- `pingpong`: forward through the keyframes to the last, then backward, repeated. Use it for a simple rep: down and up, lift and lower. The last keyframe has `t` = 1. `cycle_s` covers the way there and back.
- `hold`: one keyframe, still, with a slight breathing movement. Use it for poses that are held.
- `once`: forward through the keyframes one time, then the last pose holds. Use it for a move that travels from one position to another (a vinyasa: plank to downward dog). The last keyframe has `t` = 1.

### How workout steps use the file

A workout step has a `mode`. The player plays your file like this:

- `reps` and `flow`: the loop at `cycle_s`, repeated for the length of the step.
- `hold`: the figure stays at `hold_key` and breathes. A `hold` loop always does this.
- `pulse`: small fast movements from `pulse.at_key` (default: `hold_key`) toward `pulse.toward_key` (default: keyframe 0), by `amplitude` (default 0.3) of the distance, every `pulse.cycle_s` seconds (default 0.8).

The default `hold_key` is the keyframe farthest from keyframe 0, which is usually the end of the range. Look at `usage.modes` in the library. If the move is also held or pulsed, check that `hold_key` and `pulse` show the right place. Example: a high lunge is held high (keyframe 0) and pulsed low (keyframe 1), so it uses `"hold_key": 0` and `"pulse": { "at_key": 1, "toward_key": 0 }`.

### Sides: one-sided and alternating moves

Every file says in `sides` which sides of the body its keyframes show. Choose by reading the keyframes you wrote, not the move's name.

- `none`: the move has no side. Both sides do the same thing (squat, plank, glute bridge, cat-cow).
- `one`: the keyframes show the move on the figure's **left side** only. The player shows the mirror image for the right side.
- `both`: one cycle shows the left side and then the right side. Keyframes with `t` below 0.5 are the left side; from 0.5 on, the right side, as the mirror image of the left. The loop must be `cycle`. Examples: bicycle crunch, mountain climber, scissors, Russian twist.

"Left side" means: the left leg is the one that steps forward, lifts or reaches. When only an arm works, the left arm does. In a side position (side plank, side lying, kneeling side plank) the figure rests on its left side, so the right leg is the top leg.

How the player plays each combination of `sides` and the workout step's side:

| `sides` | Step on side_a (left) | Step on side_b (right) | Alternating step |
|---|---|---|---|
| `none` | as written | as written | as written |
| `one` | as written | mirror image | left cycle, right cycle (mirror image), left, right ... with a smooth blend where the sides change |
| `both` | the left half of the cycle | the left half, mirror image | as written |

Which to choose when a move can be done both ways:

- Prefer `one`. It works for every kind of step: one side, the other side, and alternating.
- Choose `both` only when the move is mostly done alternating and the two sides flow into each other without a pause (bicycle crunch, scissors). If the move can also be stepped on one side (it is `unilateral` in the library), put a neutral pose at `t` 0 and at `t` 0.5 (for example the plank between two hip dips), so that the left half loops cleanly on its own. The validator warns when it does not.
- A held or pulsed alternating step of a `one` file holds the left side for the first half of the step and the right side for the second half.

When the figure changes sides and the direct blend would roll the body over (side plank on the left hand to side plank on the right hand), set `side_switch_via` to a pose in between: `high_plank` for side planks, `all_fours` for kneeling side planks, `prone` for side lying. The player also uses it for the side changes inside an alternating step.

In a side position the player turns the camera for the right side, so the person sees the front of the body on both sides. It labels the step by what to do: "On your left side", "Lying on your right side", "Left leg", "Alternating sides".

The validator checks that `sides` matches the keyframes: `none` with a one-sided keyframe, `one` with only symmetric keyframes, a cycle whose second half mirrors the first but is not marked `both`, and a `both` file whose right half does not mirror its left half.

### Example 1: a rep move (glute bridge)

```json
{
  "exercise_id": "glute-bridge",
  "note": "From lying with the knees bent and the heels set near the hips (ankles at x = 0.31, as in the bridge pose), the hips lift until the body is a straight line from the shoulders to the knees, shins near vertical, then lower. Shoulders and feet stay where they are.",
  "sides": "none",
  "loop": "pingpong",
  "cycle_s": 3,
  "camera": "side",
  "keyframes": [
    { "t": 0, "base": "supine_knees_bent",
      "joints": {
        "knee_l": [0.221, 0.48, -0.104], "ankle_l": [0.31, 0.07, -0.11], "toe_l": [0.462, 0.02, -0.11],
        "knee_r": [0.221, 0.48, 0.104], "ankle_r": [0.31, 0.07, 0.11], "toe_r": [0.462, 0.02, 0.11]
      },
      "contacts": ["pelvis", "chest", "head", "hand_l", "hand_r", "ankle_l", "ankle_r", "toe_l", "toe_r"] },
    { "t": 1, "base": "bridge" }
  ]
}
```

### Example 2: a hold with changed joints (superman)

```json
{
  "exercise_id": "superman",
  "note": "Lying face down with the arms reaching forward; the chest, arms and legs lift off the mat and hold. Only the belly and hips stay down.",
  "sides": "none",
  "loop": "hold",
  "cycle_s": 4.5,
  "camera": "side",
  "keyframes": [
    {
      "t": 0, "base": "prone",
      "joints": {
        "chest": [0.43, 0.24, 0],
        "head": [0.64, 0.33, 0],
        "shoulder_l": [0.43, 0.24, -0.18],
        "elbow_l": [0.71, 0.31, -0.2],
        "hand_l": [0.97, 0.39, -0.2],
        "shoulder_r": [0.43, 0.24, 0.18],
        "elbow_r": [0.71, 0.31, 0.2],
        "hand_r": [0.97, 0.39, 0.2],
        "knee_l": [-0.43, 0.17, -0.1],
        "ankle_l": [-0.84, 0.27, -0.1],
        "toe_l": [-0.99, 0.25, -0.1],
        "knee_r": [-0.43, 0.17, 0.1],
        "ankle_r": [-0.84, 0.27, 0.1],
        "toe_r": [-0.99, 0.25, 0.1]
      },
      "contacts": ["pelvis", "hip_l", "hip_r"]
    }
  ]
}
```

More examples, all checked: the files already in `data/motions/`. Read the one closest to your move first. `vinyasa.json` and `sun-salutation.json` are travelling `once` moves, `mountain-climber.json` and `bicycle-crunch.json` have `"sides": "both"`, `plank-knee-drive.json` is `"sides": "one"`, `high-lunge.json` uses `hold_key` and `pulse`, and `side-plank.json` uses `side_switch_via`.

## 5. Choosing keyframes and cycle time

1. Read the move's `description`. Find the start pose and the end of the range. Pick the base pose closest to each.
2. Use as few keyframes as show the movement. A simple rep is two keyframes with `pingpong`. Add a keyframe only where the path would otherwise be wrong (a knee that must pass high, hands that must stay planted).
3. Move only the joints that change. When you move a joint, also move its children (knee, then ankle, then toe), or they will be pulled along a strange line.
4. Compute positions from the bone lengths. Example: a straight arm reaching forward from a shoulder at (0.25, 0.58, 0.18) puts the elbow at (0.54, 0.58, 0.18) and the hand at (0.81, 0.58, 0.18).
5. Cycle time: a controlled rep takes 2 to 4 seconds. A fast move (mountain climbers, jogging) takes about 1 to 1.6 seconds per cycle; fast pumps (the Hundred) about 0.5 seconds. A pulse is under 1 second. A flow played `once` takes as long as the whole flow (a sun salutation about 14 seconds). The validator warns outside these ranges: `cycle` 0.4 to 20 seconds (a cycle may be a whole repeating flow), `pingpong` 0.4 to 10, `once` 2 to 25. Check against the library: `usage.median_s` divided by `usage.median_reps` is the real time per rep in the videos (for an alternating move, count both sides as one cycle when the narration counts each side).
6. A hold: `"loop": "hold"`, one keyframe, `"cycle_s": 4.5`.
7. Choose the camera that shows the movement best. `side` is right for most moves. Use `three_quarter` when the movement is sideways or crosses the body (squat with wide feet, bicycle crunch). `front` is rarely best.

## 6. Check your work

Run both tools after every change.

```
uv run scripts/validate_motions.py <exercise_id>
uv run scripts/preview_motion.py <exercise_id> --out <scratch folder>
```

The preview draws one sheet for every step side that applies: side_a and side_b for a `one` file, the alternating cycle (and side_a, when the move is one-sided in the library) for a `both` file. `--side alternating` (or `side_a`, `side_b`, `both`) draws one side only; use it to check how a `one` file looks in an alternating step.

To see the numbers the engine really produces for each keyframe, after it fixes the bone lengths and rests the figure on the floor, print them instead of drawing:

```
uv run scripts/preview_motion.py <exercise_id> --numbers [--side side_b]
```

Also preview the held and pulsed versions if the move uses them (`--mode hold`, `--mode pulse`), and a transition from a move that comes before yours in workouts:

```
uv run scripts/preview_motion.py --transition <previous_id> <exercise_id> --out <scratch folder>
```

Write previews to a scratch folder, never into the project.

**The shell is zsh.** zsh does not split a variable into several words. `ids="squat lunge"; uv run scripts/preview_motion.py $ids --out x` passes one argument, "squat lunge", and fails. Write the ids as separate words, or use `${=ids}` to split them:

```
uv run scripts/preview_motion.py squat high-lunge --out <folder>
for pair in "squat high-lunge" "high-plank side-plank"; do uv run scripts/preview_motion.py --transition ${=pair} --out <folder>; done
```

### The validator

Exit code 0 means no errors. Treat every warning as a mistake until you have looked at the preview. It reports:

- **bone ... is X m, fixed length Y m (N% off)**: you misjudged a position by more than 15 percent. The engine fixes the length, so the joint is not where you put it. Recompute it from the bone lengths.
- **... should touch the floor but is X m above it**: a joint listed in `contacts` floats. Usually another joint went too low and the engine lifted the whole figure. Find the joint that is lowest by mistake.
- **the left knee bends backward**: always wrong. Move the knee so it is in front of the line from hip to ankle (seen from the figure's side).
- Schema and structure errors: wrong field names, unknown base pose or joint, keyframe times out of order.

### The sampled check: faults between keyframes

The validator looks only at your keyframes. Most faults that reviewers find happen between them. Run the sampled check after every change:

```
uv run scripts/validate_motions.py <exercise_id> --sampled          (add --silver for a silver file)
```

It plays the file through the engine over the whole cycle: as written, the mirror image (side_b), the change of sides of an alternating step, and the held version when the move is held. Each finding is a warning, `sampled: kind N ...`, with its size and the time in the cycle (`at 0.42 of the cycle (side_a)`). The time is a share of the cycle, so 0.42 of a 3 s cycle is 1.26 s into the sheet. The warnings never change the exit code, but treat each one as a mistake until you have looked at the frames at that time. `--sampled-json PATH` writes the findings as JSON.

- **kind 1 planted slide**: a hand, foot or knee is a floor contact in two keyframes in a row, but slides more than 6 cm along the floor between them. Put it at the same place in both keyframes. If it really moves, take it out of `contacts` in one keyframe and add a middle keyframe that lifts it.
- **kind 2 drag**: a hand, foot or knee moves more than 20 cm along the floor without lifting: a step or a hop drawn as a slide. Add a keyframe in the middle of the step that lifts the foot 8 to 12 cm (the knee bends, the toe stays below the ankle). A hand that sweeps the mat while you lie (arm circles) is not judged.
- **kind 3 knee backward**: a knee bends backward by more than 8 degrees between keyframes. It happens most when the hips move between plank, upward dog and downward dog, or in a straight-leg pivot. Add a middle keyframe with the knee a little bent, toward the front of the leg.
- **kind 4 elbow backward**: an elbow bends backward by more than 8 degrees (after allowing for a turned upper arm). Put the elbow on or just behind the line from shoulder to hand. A hanging arm takes the arm of the `standing` base pose; do not copy older numbers.
- **kind 5 float**: a hand, foot or knee listed as a floor contact in two keyframes rises more than 2.5 cm off the floor between them. It happens when the body turns a long way around planted hands or feet. Add a keyframe about half way.
- **kind 6 fold**: the torso comes within 10 degrees of a raised thigh while the figure stands on its feet. Stop the trunk where a real body stops. A standing forward fold with the thighs hanging straight down is not judged.
- **kind 7 through**: a forearm, shin or foot passes into the head or the trunk, a joint goes into a block or behind a wall or below the floor, or a held weight goes 10 cm into the head, the trunk, a thigh, or below the floor. Add a middle keyframe that takes the limb or the weight around.

The measured size helps you judge: a slide of 7 cm is a small flaw, one of 60 cm is a different movement. A finding that is right on purpose (a slide the move really has) stays; say why in the `note`.

### Reading a preview sheet

- Each column is one moment of the cycle. Columns marked **KEY** (yellow) are your keyframes. Between every two keyframes there is at least one in-between frame, which shows the path. A long sheet wraps onto more rows of frames.
- Row 1 is the pure **side** view, seen from the figure's right side (+z). Row 2 is the pure **front** view, seen from +x. These two rows have no tilt, so the floor is a single line: anything that should touch the floor must touch that line. Faint lines mark heights of 0.5, 1.0 and 1.5 m.
- Row 3 is the **player** view: the camera the player will use, tilted down a little, with the mat.
- **Blue is the figure's left, orange its right.** Pale lines are on the far side of the body. The dot on the head marks the face, so you can see whether the figure faces up or down.
- A one-sided move gets a second sheet, `<id>__side_b.png`, with the mirror image. Check that the other leg or arm now works.
- A transition sheet shows the blend from the end of one move into the start of the next, as the player plays it.

### Look at each sheet like a fitness instructor

- Do knees and elbows bend the natural way?
- Is the head above or in line with the shoulders, never folded into the chest?
- Are the hands and feet that should be on the floor on the floor line, in every frame, not only the keyframes?
- Is the spine a plausible shape?
- Would a person recognise the move from the player row alone?
- Does the path between keyframes look like the real movement, and does the correct limb move?
- On the side_b sheet, is it the mirror image, with the other limb working?

Fix what is wrong, then run both tools again.

## 7. Mistakes I made, and how to avoid them

- **Guessing arm and leg positions.** My first bicycle crunch had forearms 40 to 90 percent too long, and the arms became a tangle. Always compute positions from the bone lengths, and look at the validator's bone warnings.
- **A knee bending backward.** My first `supine_tabletop` had the thighs flat and the shins up. It looked almost plausible in the picture, and only the validator caught it. Check the knee direction in the side view.
- **Feet pushed through the floor.** In plank, toes that point down from an ankle that is too low go below the floor. The engine then lifts the whole body, so the hands float. Keep the ankle high enough above a pointed toe (about 0.17 m for toes tucked under).
- **The front knee behind the ankle** in a lunge. "Knee over the ankle" means the same x for knee and ankle.
- **A support arm that cannot be straight.** In a side plank the bottom shoulder must be one arm length (0.59 m) above the floor, or the arm bends.
- **Planted hands that slide.** If two keyframes put a planted hand in different places, the hand slides across the mat. Keep planted hands and feet at the same position in every keyframe.
- **A swinging limb that scrapes the floor.** When a knee drives forward under the body (mountain climber), the thigh passes straight down. Lift the hips a little in that keyframe, or the knee touches the mat on the way.
- **Bent arms where straight arms are meant.** If a target is closer than the limb's length, the elbow bends. For a straight arm, put the hand a full 0.56 m from the shoulder.
- **A strange-looking arm in a side position.** A hand placed on the mat in front of the chest looked like a tent from the side. Simple positions (hand on the hip, arm along the body) read better.

The other workers found these:

- **Planted hands and knees fix the height of the body.** On all fours, the hips are one thigh length (0.44 m) above the knees and the chest is about one arm length (0.56 m) above the hands. In plank, the shoulders are one arm length above the hands. If you lift or lower the hips or chest in a keyframe without moving the planted joints, the bones cannot reach and the engine bends the limbs or lifts the hands off the mat. To round or arch the back, move the pelvis and chest only as far as the arms and thighs allow.
- **A foot when the leg points up.** The foot is turned 90 degrees from the shin toward the front of the leg, as it is when standing (leg down, foot forward). So with the leg pointing straight up, a flexed foot points toward the head end of the body; with the leg lifted up and back (three-legged dog), the toes point down toward the mat. For pointed toes, put the toe in line with the shin.
- **The side view hides arms that point toward the camera.** An arm reaching sideways (toward +z) is a dot in the side row. Always check the front row for arms and legs that move sideways, and for twists.
- **Alternating content needs `sides` set right.** A one-sided file played in an alternating step was shown on the left side only, until `sides` existed. Read section 4, "Sides", and choose `one` unless the move is mostly done alternating.

## 8. Checklist before you finish

- [ ] The file is named `<exercise_id>.json`, and `exercise_id` matches.
- [ ] `note` says what the motion shows and any choice you made.
- [ ] The loop type fits the move; the first keyframe has `t` 0; the last has `t` 1 for `pingpong` and `once`, and less than 1 for `cycle`.
- [ ] `cycle_s` is plausible (compare with `usage.median_s` / `usage.median_reps`).
- [ ] If the move is held or pulsed in `usage.modes`, `hold_key` and `pulse` show the right place, and you looked at the `--mode hold` and `--mode pulse` sheets.
- [ ] `sides` is set: `none`, `one` (the left side) or `both` (left half, then right half). The side_b sheet, or the alternating sheet, looks right. A side position that rolls over between sides has `side_switch_via`.
- [ ] `uv run scripts/validate_motions.py <id>` shows `ok` (no errors, no warnings), or the note explains the warning.
- [ ] `uv run scripts/validate_motions.py <id> --sampled` shows no `sampled:` warning, or the note explains it.
- [ ] You looked at every sheet and answered the instructor questions above.
- [ ] You previewed at least one transition into the move.

## 9. Equipment

A gym move shows its equipment: a bar in the hands, a box under the feet, a pull up bar overhead. You add a `props` list to the file and name the props in `contacts`. A file without `props` works exactly as before. The full format, with every field and default, is in `schema/motion.schema.json` (`$defs.prop`).

Gym motion files go into `data/silver/motions/`. Their exercise ids come from the gym catalogue `data/sources/sugarwod-catalyst/exercises.json`. Check and preview them with `--silver`:

```
uv run scripts/validate_motions.py --silver [<exercise_id> ...]
uv run scripts/preview_motion.py --silver <exercise_id> --out <scratch folder>
```

### Props

Every prop has an `id` (lower case, unique in the file) and a `type`. There are two kinds.

**Held props** follow the hands. They change nothing in the pose; you only place the hands right.

| `type` | Fields | Where it is drawn |
|---|---|---|
| `barbell` | `length` (2.2), `plates` (plate radius 0.225; 0 = empty bar) | Through both hands, centred between them. With full plates resting on the floor, the hands are 0.225 m high. |
| `pvc` | `length` (1.5) | A plain stick through both hands. |
| `dumbbell` | `hand` (`left` or `right`), `grip` (`neutral` or `across`) | Centred on that hand. `neutral`: the handle points forward (palms in); `across`: along the shoulders. Use one prop per hand. |
| `kettlebell` | `hand` (`left`, `right` or `both`) | The handle at the hand (between the hands for `both`), the bell along the line of the forearm. |
| `ball` | `radius` (0.17) | Centred between the hands. Put the hands on its sides, about two radii apart. |
| `plate` | `radius` (0.225) | Centred between the hands, its face toward the front of the body. |
| `band` | `from`, `to`: a joint name or a point [x, y, z] | A straight line between the two anchors. |

A bar on the back (back squat) or on the front of the shoulders (front squat) is a `barbell` too: put the hands where they hold the bar. For the front, start from `front_rack`; for the back, put the hands behind the neck at shoulder height, wide (z about -0.4 and 0.4).

**Static props** stand in the world. Positions are in the world axes of section 2.

| `type` | Fields | What it does |
|---|---|---|
| `box`, `bench`, `step` | `at` [x, z]: centre of the footprint; `size` [length along x, height, width along z] (box [0.6, 0.5, 0.75], bench [1.2, 0.43, 0.3], step [0.8, 0.15, 0.35]) | Its top carries every joint over it, as the floor does. |
| `bar` | `at` [x, y, z]: centre of the bar (y about 2.25 for a pull up bar); `length` (1.2). The bar runs along z. | The hands hang from it. |
| `rings` | `at` [x, y, z]: midway between the grips; `spread` (0.5) along z | The hands hang from the lowest point of each ring. |
| `parallel_bars` | `at` [x, y, z]: midway between the bars (y: 0.15 parallettes, about 1.2 dip bars); `spread` (0.5); `length` (0.5). The bars run along x. | Their tops carry the hands on them. |
| `wall` | `x`: the plane of the wall; `faces`: `+x` when the wall is behind the figure (lower x), `-x` when ahead | Joints can touch it. It carries no weight. |

### Prop contacts

A contact is still a joint name for the floor (`"ankle_l"`). A joint on a prop is `"joint@id"`: `"ankle_l@box"`, `"hand_r@bar"`, `"pelvis@bench"`, `"ankle_l@wall"`.

What the engine does with them:

- A keyframe whose contacts hang a hand from a `bar` or `rings` is placed so that the hanging hands are at the grip height. Only the height is set: you must put the hands at the bar's x and z yourself.
- Every other keyframe rests its lowest point on whatever is under each joint: the floor, or the top of a box, bench, step or parallel bar. So a figure whose feet are over the box stands on the box, with no extra work.
- Between keyframes, a hand or foot that rests on a prop (or holds a bar) in both keyframes stays on its straight path, as on the floor. The body keeps the height of the straight path between the two keyframes; it is not dropped onto the floor. A hand, foot or body part that would go into a box is lifted onto its top.

What the validator checks in a file with props (every finding is an error):

- Every keyframe that is not `airborne` has a contact that carries the figure: a floor joint, a box, bench, step, parallel bar, bar or rings. A wall carries nothing. **A keyframe that moves the feet loses the base pose's floor contacts** (section 4), so in a file with props you almost always write `contacts` yourself.
- Every contact is met: a floor joint touches the floor; a joint "on the box" is over the box top and touches it; a hand "at the bar" is within 5 cm of it; a joint "on the wall" touches the wall. The tolerance is 4 cm, as for the floor.
- `joint@id` names a static prop of the file, and only hands hold a `bar` or `rings`.
- No joint is below the floor or inside a block, and none is behind a wall.
- Between keyframes, a prop contact that two keyframes share holds too (a warning).

### Mirror image

On side_b the player mirrors the props with the figure: z is negated, and `hand` left becomes right. A box at [0.6, -0.3] is at [0.6, 0.3] on side_b. Contacts keep their prop. Keep the props of a `one` file on the left side or in the middle, as you keep the movement on the left side.

### How to author a gym move

1. Choose the props and put the static ones where the move needs them. Keep the figure near the origin in its main position. Put a box or bench so that the joints that rest on it are inside its top, not on an edge.
2. Start each keyframe from the closest base pose, gym or not. Place the hands on the held prop, or at the bar, with `scripts/pose_math.py` (`limb` for an elbow from shoulder and hand).
3. A figure on a prop is higher than on the floor: add the height of the top to every joint of the pose you start from. Standing on a 0.5 m box: every y + 0.5.
4. Write `contacts` for every keyframe.
5. A foot that moves from the floor onto a box must pass above the box's edge, or the engine lifts it onto the top with a jump in the picture. Add a keyframe with the knee driven up and the foot above the top in front of the box. Do the same when the foot comes down.
6. Look at the preview of every frame: the equipment is grey. Static props are drawn behind the figure, held props in depth order with the limbs.

### Worked example 1: pull up (hanging from a bar)

```json
{
  "exercise_id": "pull-up",
  "note": "Strict pull up on a bar 2.25 m high: from a dead hang the body rises until the chin is over the bar, then lowers.",
  "sides": "none", "loop": "pingpong", "cycle_s": 3, "camera": "side",
  "props": [{ "id": "bar", "type": "bar", "at": [0, 2.25, 0] }],
  "keyframes": [
    { "t": 0, "base": "dead_hang", "contacts": ["hand_l@bar", "hand_r@bar"] },
    { "t": 1, "base": "pull_up_top", "contacts": ["hand_l@bar", "hand_r@bar"] }
  ]
}
```

Both base poses have the hands at x = 0, so the bar is at x = 0. The bar height is free: the engine lifts the figure until the hands are at 2.25 m. Choose it so that the toes stay off the floor in the dead hang (the validator fails a foot below the floor). Without the two contacts, both keyframes would have no support, and the validator says so.

### Worked example 2: deadlift (held barbell, nothing to rest on but the floor)

```json
{
  "exercise_id": "deadlift",
  "note": "Barbell deadlift from the floor to standing tall, and back.",
  "sides": "none", "loop": "pingpong", "cycle_s": 4, "camera": "side",
  "props": [{ "id": "bar", "type": "barbell" }],
  "keyframes": [
    { "t": 0, "base": "deadlift_start" },
    { "t": 1, "base": "standing",
      "joints": {
        "elbow_l": [0.035, 1.105, -0.21], "hand_l": [0.07, 0.83, -0.24],
        "elbow_r": [0.035, 1.105, 0.21], "hand_r": [0.07, 0.83, 0.24]
      },
      "contacts": ["ankle_l", "ankle_r", "toe_l", "toe_r"] }
  ]
}
```

In `deadlift_start` the hands are 0.22 m high over the middle of the feet, so the plates rest on the floor. At the top the hands hang in front of the thighs, and the bar follows them. The second keyframe moves only arm joints, so it would keep the floor contacts of `standing` anyway; writing them out does no harm. The real file in `data/silver/motions/deadlift.json` adds a keyframe in the middle that keeps the shins vertical as the bar passes the knees.

More examples, all checked: the six files in `data/silver/motions/`. `box-jump.json` has airborne keyframes over a box and lands with `ankle_l@box`; `dumbbell-box-step-over.json` has two dumbbells and turns the figure around on the floor with two quarter turns; `bench-press.json` lies on a bench with `pelvis@bench`, `chest@bench` and `head@bench`.

### What the engine cannot show yet

- Machines (rower, ski machine, cable stations) have no prop type. The stationary bike exists only inside the ride generator (section 10).
- A jump rope, and a bar that leaves the hands (a thrown ball, a dropped bar).
- A bar resting on the body with the hands off it.
- A prop that moves in the world (a sled, a rolled ball), and a box or bench turned at an angle.
- Transitions between two moves rest on the floor and show only the held props of the next move; a hanging figure drops to the floor in the transition.

## 10. The bike exercises are generated

Do not write keyframes for `bike-erg` or `bike`. Their motion files (`data/silver/motions/bike-erg.json` and `bike.json`) say `"generator": "ride"` in place of keyframes. The engine computes the rider from the crank angle: a stationary bike with a turning crank, feet on the pedals, knees from the real bone lengths, hands on the handlebar.

- The code is in `player/ride.js` (geometry, posture, the ride track that ramps the cadence and blends the position over time). `player/motion.js` turns a generator file into a clip (`generatedClip`) and chains consecutive ride steps of a workout on one track (`createTimeline`, `rideTransition`).
- A workout step's `ride` object (type, position, cadence_rpm, resistance, effort) drives it. A step without one rides seated at 80 rpm, moderate effort.
- Preview a ride: `uv run scripts/preview_motion.py --silver bike-erg --out DIR --position standing --cadence 60-70 --effort hard --type climb`. Add `--then-position`, `--then-cadence`, `--then-effort` or `--then-type` to see the frames around a change from one ride to the next.
- The validator samples every position, effort and type, and checks bone lengths, feet on the pedals, hands on the bar and the knee range.
- To change how the rider looks, change `player/ride.js` and run `node --test tests/ride.test.js`. No other motion file may use `generator`.
