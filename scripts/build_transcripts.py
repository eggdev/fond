#!/usr/bin/env python3
"""Turn the raw yt-dlp output into clean timed transcripts and a video index.

Input:  data/raw/<video_id>/<video_id>.info.json and *.json3 caption files
Output: data/transcripts/<video_id>.txt   one caption line per row: "[m:ss] text"
        data/videos.json                  index of all videos in playlist order

Run:    python3 -I scripts/build_transcripts.py
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data" / "transcripts"

# Caption tracks in order of preference. A human-written "en" track is best.
# "en-orig" is the automatic speech recognition of the original audio.
AUTO_PREFERENCE = ["en-orig", "en", "en-US", "en-GB"]
MANUAL_PREFERENCE = ["en", "en-US", "en-GB"]
# Use the human track only if it has at least this share of the automatic track's words.
MANUAL_MIN_SHARE = 0.8
# Videos shorter than this are trailers, not workouts.
MIN_WORKOUT_S = 180

# Large fields of info.json that hold only expiring download links.
BULKY_KEYS = ["automatic_captions", "formats", "requested_formats", "thumbnails", "heatmap",
              "requested_subtitles", "subtitles"]


def stamp(ms: int) -> str:
    seconds = ms // 1000
    return f"{seconds // 60}:{seconds % 60:02d}"


def caption_lines(path: Path) -> list[tuple[int, str]]:
    events = json.loads(path.read_text())["events"]
    lines = []
    for event in events:
        text = "".join(seg.get("utf8", "") for seg in event.get("segs", []))
        text = re.sub(r"\s+", " ", text).strip()
        if text:
            lines.append((event["tStartMs"], text))
    return lines


def word_count(lines: list[tuple[int, str]]) -> int:
    return sum(len(text.split()) for _, text in lines)


def pick_track(video_dir: Path, video_id: str, manual_langs: set[str]) -> tuple[list[tuple[int, str]], str] | None:
    """Return the caption lines to use and whether they are 'manual' or 'auto'.

    Human-written captions are more accurate, but on many of these videos they
    cover only the intro. So the human track is used only when it is about as
    complete as the automatic track.
    """
    def first(langs: list[str], allowed: set[str] | None) -> list[tuple[int, str]]:
        for lang in langs:
            path = video_dir / f"{video_id}.{lang}.json3"
            if path.exists() and (allowed is None or lang in allowed):
                return caption_lines(path)
        return []

    manual = first(MANUAL_PREFERENCE, manual_langs)
    auto = first([lang for lang in AUTO_PREFERENCE if lang not in manual_langs], None)
    if manual and word_count(manual) >= MANUAL_MIN_SHARE * word_count(auto):
        return manual, "manual"
    if auto:
        return auto, "auto"
    return None


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    videos = []
    for info_path in sorted(RAW.glob("*/*.info.json")):
        info = json.loads(info_path.read_text())
        if info.get("_type") == "playlist":
            continue
        video_id = info["id"]

        # The list of human-written caption languages is lost when the bulky
        # keys are removed, so keep it under a key of our own.
        manual_langs = set(info.get("manual_caption_langs") or (info.get("subtitles") or {}).keys())
        info["manual_caption_langs"] = sorted(manual_langs)
        if any(key in info for key in BULKY_KEYS):
            for key in BULKY_KEYS:
                info.pop(key, None)
            info_path.write_text(json.dumps(info, indent=1, ensure_ascii=False))

        track = pick_track(info_path.parent, video_id, manual_langs)
        lines = track[0] if track else []
        if lines:
            header = [
                f"# {info['title']}",
                f"# video_id: {video_id}  duration: {stamp(info['duration'] * 1000)}  captions: {track[1]}",
            ]
            for chapter in info.get("chapters") or []:
                header.append(f"# chapter [{stamp(int(chapter['start_time'] * 1000))}] {chapter['title']}")
            body = [f"[{stamp(ms)}] {text}" for ms, text in lines]
            (OUT / f"{video_id}.txt").write_text("\n".join(header + [""] + body) + "\n")

        videos.append({
            "video_id": video_id,
            "playlist_index": info.get("playlist_index"),
            "title": info["title"],
            "url": f"https://www.youtube.com/watch?v={video_id}",
            "channel": info.get("channel"),
            "duration_s": info["duration"],
            "is_workout": info["duration"] >= MIN_WORKOUT_S,
            "upload_date": info.get("upload_date"),
            "chapters": [
                {"start_s": int(c["start_time"]), "title": c["title"]}
                for c in info.get("chapters") or []
            ],
            "captions": track[1] if lines else None,
            "caption_lines": len(lines),
            "caption_words": word_count(lines),
        })

    videos.sort(key=lambda v: v["playlist_index"] or 0)
    (ROOT / "data" / "videos.json").write_text(json.dumps(videos, indent=1, ensure_ascii=False) + "\n")

    missing = [v["video_id"] for v in videos if not v["captions"]]
    print(f"videos: {len(videos)}  with captions: {len(videos) - len(missing)}  "
          f"manual: {sum(v['captions'] == 'manual' for v in videos)}  "
          f"words: {sum(v['caption_words'] for v in videos)}")
    if missing:
        print("no captions:", " ".join(missing))
    return 0


if __name__ == "__main__":
    sys.exit(main())
