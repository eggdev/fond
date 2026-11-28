#!/usr/bin/env bash
# Fetch metadata and English captions for every video in a YouTube playlist.
# No video or audio is downloaded.
#
# Usage: scripts/fetch_playlist.sh [playlist-url]
# Output: data/raw/<video_id>/<video_id>.info.json
#         data/raw/<video_id>/<video_id>.<lang>.json3   (timed captions)
set -euo pipefail

PLAYLIST_URL="${1:-https://www.youtube.com/playlist?list=PLb09q0R7gAwRdT0XuHUe3STBK0Zib4WZp}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/data/raw"
mkdir -p "$OUT"

uvx yt-dlp \
  --skip-download \
  --write-info-json \
  --write-subs --write-auto-subs \
  --sub-langs "en,en-orig,en-US,en-GB" \
  --sub-format json3 \
  --sleep-requests 1 --sleep-subtitles 2 \
  --retries 5 --ignore-errors --no-overwrites \
  --download-archive "$OUT/.fetched.txt" --force-write-archive \
  -o "$OUT/%(id)s/%(id)s.%(ext)s" \
  "$PLAYLIST_URL"
