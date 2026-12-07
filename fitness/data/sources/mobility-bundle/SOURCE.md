# Mobility bundle (second source)

**Private copy. Do not publish or share this directory.** The content is a paid
program's material. It is kept here as a private copy for personal use only.

Text fields whose names end in `_source` (for example `intro_source`,
`caption_source`, `tips_source`, `notes_source`) are the coach's own words.
Do not show them in the app as they are. Reword them first.

## What it is

This is a bundle of 11 mobility programs ("challenges"), published as a public
Notion page tree. Each program is a Notion database. Each database row is one
day, or for four programs one week. Each day lists exercises with a short
Loom demonstration video. Two programs (May and June) have no exercise list;
each of their days links to one YouTube follow-along video instead.

- Root page: https://app.notion.com/p/fitcoach-platform/The-Ultimate-Mobility-Program-Bundle-Lifetime-Access-to-All-Challenges-166c91eab7d880a1bb85c751e9c70ca9
- Root page id: `166c91ea-b7d8-80a1-bb85-c751e9c70ca9`
- Fetched: 2026-11-16 (UTC). The exact times are in `raw/manifest.json`.

## Files

Raw copy, exactly as Notion and the video providers returned it:

- `raw/blocks.jsonl`: every block, one record per line, sorted by id.
- `raw/collections.json`, `raw/collection_views.json`: the databases and their views.
- `raw/queries/<collection_id>.json`: the ordered row ids of each database, and
  the rows in each week group.
- `raw/manifest.json`: fetch times, counts by table and block type, and the
  records that could not be fetched, with the reason.
- `raw/loom/<id>.json`, `raw/youtube/<id>.json`: oEmbed metadata for each video
  (title, duration, size, thumbnail link).
- `raw/_cache/`: every response as it arrived. The fetch script uses it to skip
  what it already has.

Exercise clips (part of the private copy, under the same rule: do not share):

- `videos/<loom_id>.mp4`: each Loom exercise clip, 404x720 portrait, H.264 with
  AAC audio. Loom stores the clips as HLG HDR; frames look normal without colour
  conversion. The 15 YouTube follow-along videos are not downloaded.
- `videos/manifest.json`: per clip the file, bytes, duration, width, height,
  audio, status and error, and the difference from the duration in `videos.json`.
- `frames/<loom_id>.jpg`: a contact sheet per clip, 12 frames (4 columns by 3
  rows, time order, left to right and top to bottom), each 480 pixels wide, with
  its time in seconds in the top left corner. The first and last 3% of the clip
  are left out.
- `frames/index.json`: per clip the 12 frame times, the clip duration and the
  image size.

Built from the raw copy:

- `programs.json`: the programs in page order, their days in order, and each
  day's format, sections, exercises, follow-along videos and round checklist.
  The schema is `schema/mobility_source.schema.json`.
- `exercises.json`: the unique exercises, grouped by normalised name, with
  name variants, videos, captions and where each one is used.
- `videos.json`: one entry per unique video, with its metadata and the
  exercises and days that use it.
- `report.txt`: counts, everything that did not fit the parser, and the overlap
  with the first source (`data/exercises.json`). It also gives the result of an
  independent check: every video, exercise heading, embed and text block on each
  raw page must appear in the built day. Each loss is listed with its block id
  and is also written into that day's `problems`.

Written from the clips, in new words (see "Move cards and animations" below):

- `moves/<exercise_id>.json`: the move card of one exercise. It holds the kind,
  the body position, the body areas, whether the move is done one side at a
  time, the equipment, a description and cues in new words, the clips it was
  written from, and where its animation is. The schema is
  `schema/mobility_move.schema.json`.
- `motions/<exercise_id>.json`: the stick-figure animation of one exercise, in
  the format of `schema/motion.schema.json`. Not every exercise has its own
  file: a card can use the animation of another exercise, or one from the first
  library in `data/motions/`.

## Refetch and rebuild

```sh
python3 -I scripts/fetch_notion_source.py 166c91ea-b7d8-80a1-bb85-c751e9c70ca9 --out data/sources/mobility-bundle/raw
python3 -I scripts/fetch_video_metadata.py data/sources/mobility-bundle/raw
python3 -I scripts/build_mobility_source.py
```

Download the clips and make the contact sheets (uv installs yt-dlp and an
ffmpeg binary for these scripts only):

```sh
uv run scripts/fetch_mobility_videos.py
uv run scripts/extract_video_frames.py
```

For a closer look at one clip, write single full-size frames:
`uv run scripts/extract_video_frames.py --clip LOOM_ID --count 24 --out DIR`
(or `--times 1.5 3 4.5` instead of `--count`).

The fetch scripts send one request at a time with a short pause. They send no
cookies and no personal data. A rerun uses the cache. Add `--refresh` to either
fetch script to fetch everything again. The build script uses no network.

## Move cards and animations

Every exercise has a move card. 324 of the 327 have an animation. A language
model wrote both from frames of the clips, following
`prompts/author_motion_from_video.md`. An independent review of 36 animations
against their clips found none that showed the wrong movement.

A card's `animation.status` says how far to trust the animation:

- `done`: the figure shows the body movement.
- `approximate`: the figure cannot show part of it. `animation.limits` says
  what. The usual reasons are the figure's straight torso (no rounded or arched
  back, no twist inside the spine), its missing neck, hands and toes.
- `none`: there is no animation, because the figure cannot show the point of
  the move (breathing, a toe, the arch of the foot).

Props are not drawn. A wall, band, box or weight is listed in the card's
`equipment`.

Check the cards and the animations:

```sh
uv run scripts/validate_mobility_moves.py
uv run scripts/validate_motions.py --library data/sources/mobility-bundle/moves --motions data/sources/mobility-bundle/motions
```

Look at one animation, and at frames of its clip (both write outside the project):

```sh
uv run scripts/preview_motion.py <exercise_id> --library data/sources/mobility-bundle/moves --motions data/sources/mobility-bundle/motions --out <folder>
uv run scripts/video_frame_sheet.py --clip <loom_id> --count 24 --out <folder>
```

Play one day of a program in the workout player:

```sh
python3 -I scripts/mobility_day_to_workout.py PROGRAM_ID DAY_ID --out workouts/NAME.json
python3 -I scripts/build_player.py workouts/NAME.json --out workouts/NAME.html --library data/sources/mobility-bundle/moves --motions data/sources/mobility-bundle/motions
```

The pages show exercise names and card text only. They never show a `_source`
field. They still come from the private bundle, so do not share them.
