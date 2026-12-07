# How to extract a routine from a workout transcript

This guide tells you how to turn one timed transcript of a workout video into one routine file.
A routine file is the exercise timeline of the video in a fixed JSON format.
Later, a program will read these files to build new workout videos from the same moves.
So the data must be exact, consistent, and free of chatter.

## Files

All paths are relative to the project root `/Users/clyde/dev/fond`.

- `data/transcripts/<video_id>.txt` is your input. Each row is `[m:ss] text`. The time is when the instructor starts to say that row. Header rows that start with `#` give the title, the duration, and sometimes YouTube chapter marks.
- `data/videos.json` gives `title`, `url` and `duration_s` for each video. Copy these three values exactly.
- `schema/routine.schema.json` is the output format. Read it first. The field descriptions in it are part of these rules.
- `data/routines/W2Mq_c-dgVY.json` is a finished example. Its input is `data/transcripts/W2Mq_c-dgVY.txt`. Read both before you start, and match the example's level of detail.
- `data/routines/<video_id>.json` is your output. Write one file for each video.

Do not change any other file.

## What goes in and what stays out

Put in every move the instructor leads: warm-up moves, exercises, yoga poses, stretches, breathing exercises, rests in a pose such as Child's Pose, and the final relaxation.

Leave out everything else: the welcome, the description of the location, sponsor messages, requests to subscribe, challenge rules, motivation talk, and the goodbye.
`workout_start_s` is the time of the first movement instruction. `workout_end_s` is the time the last move ends.

## How to cut the timeline into segments

1. One segment is one continuous stretch of one move on one side in one mode.
2. Start a new segment when the move changes, when the side changes, or when the mode changes. For example, 20 seconds of leg lifts followed by leg-lift pulses and then a hold are three segments.
3. When a move comes back later, add a new segment for it. Use exactly the same `name` as before.
4. `start_s` is the time the instructor starts to set up or announce the move. `end_s` is the time the next move starts or the instructor says to release. If the instructor is silent while the move continues, the segment continues through the silence.
5. Segments are in time order and must not overlap. A gap between two segments is correct when the instructor only changes position.
6. A segment must be at least 3 seconds long. Join a shorter set-up moment to the segment that follows it.
7. Use `mode: "flow"` for a quick linked chain of poses, where no pose is held longer than about 10 seconds. Examples are a vinyasa and a sun salutation. List the poses in `sequence`. A pose that is held longer than about 10 seconds gets its own segment with `mode: "hold"`.
8. A circuit that repeats must be written out in full. Every round gets its own segments.

## How to fill the fields

- `name`: Use the common English name of the move, in Title Case. Use standard Pilates, yoga and fitness names when one exists, for example `Bicycle Crunch`, `Glute Bridge`, `Side Plank Hip Dip`, `Downward-Facing Dog`, `Warrior II`, `Child's Pose`. Use the English name of a yoga pose, not the Sanskrit name. If the move has no standard name, write a short name that describes the movement. Do not use the instructor's pet names alone if they would not make sense to a stranger. Do not put the side, the rep count, the set number or words such as "again" in the name.
- `variation`: Put the difference from the plain move here, for example `with a twist`, `top leg lifted`, `on the forearms`. Leave the field out when there is no difference.
- `kind`: What the move is for. `strength`, `cardio`, `yoga_pose`, `stretch`, `mobility`, `balance`, `breath` or `rest`.
- `mode`: `reps`, `pulse`, `hold` or `flow`. The schema explains each one.
- `position`: The body position the move is done from. Choose the closest value in the schema. A lunge and a squat are `standing`.
- `side`: Use `left` or `right` only when the instructor names the side. When the instructor says only "one side" and later "the other side", use `side_a` for the first side and `side_b` for the second. Use `alternating` when the sides switch on each repetition. Use `both` for all other moves.
- `reps`: A number only when the instructor states or counts it. If the instructor counts up to 10 and back down from 10, that is 20. Otherwise `null`.
- `targets`: The body areas that do the work. Use only the values in the schema. List the main area first.
- `description`: One to three short sentences that tell a person who has not seen the video how to do the move, from the starting position. Write it in your own words. Do not copy the instructor's sentences.
- `cues`: At most four short technique reminders that the instructor gives for this segment, in your own words. No motivation talk. An empty list is correct when there are none.
- `confidence`: `high` when the narration makes the move clear. `medium` when you had to infer part of it. `low` when the narration does not really describe the move.
- `style`, `focus`, `equipment`, `notes` on the routine: `style` is the best single match. `focus` lists the main body areas of the whole routine. `equipment` is an empty list when only a mat is used. Use `notes` for facts a reader needs, for example "The main circuit runs three times" or "No narration from 5:10 to 6:40".

## Rules for accuracy

- The transcript is your only source. You cannot see the video. Do not invent moves.
- Many transcripts come from automatic speech recognition. They have wrong words and no reliable punctuation. Read for meaning. For example, "shatter anga" or "chaturanga" is the yoga push-up position, and "tabletop" can mean the all-fours position or the supine position with the knees bent to 90 degrees. Decide from the context.
- Chapter marks in the header can help you find sections. They are coarse and sometimes wrong. The narration decides.
- If a part of the workout has no narration for more than about 45 seconds and you cannot tell what happens, do not guess. Extend the last move only if the narration before and after supports that. Otherwise leave a gap and record the time range in `notes`.

## Check your work

After you write the files, run this command from the project root. Fix every error it reports, and run it again until all your files pass.

```
uv run scripts/validate_routines.py <video_id> <video_id> ...
```

Then compare each file with its transcript one more time. Check that no led move is missing, that the times match the transcript rows, and that the same move has the same `name` everywhere in the file.
