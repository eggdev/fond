#!/usr/bin/env python3
"""Build the normalised mobility-bundle source from its raw Notion copy.

Reads only data/sources/mobility-bundle/raw/ (written by fetch_notion_source.py
and fetch_video_metadata.py); it uses no network. Writes into
data/sources/mobility-bundle/:

  programs.json    every program in page order, its days (workouts) and their exercises
  exercises.json   the unique exercises, grouped by normalised name
  videos.json      one entry per unique video, with its metadata
  report.txt       counts, everything the parser could not place, and the overlap
                   with the first source (data/exercises.json, read only)

Fields whose names end in _source hold the coach's own words, verbatim. They
must be reworded before anything shows them in the app.

Run:  python3 -I scripts/build_mobility_source.py
"""
import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "sources" / "mobility-bundle"
RAW = SOURCE / "raw"
FIRST_SOURCE = ROOT / "data" / "exercises.json"

MONTHS = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST",
          "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"]
# Synced blocks: their children belong where the reference sits on the page.
TRANSPARENT = {"transclusion_container", "transclusion_reference"}
HEADINGS = {"header", "sub_header", "sub_sub_header"}
TEXT_BLOCKS = {"text", "callout", "quote", "bulleted_list", "numbered_list", "to_do", "toggle"} | HEADINGS
# Empty markers that Notion inserts; they hold no content.
IGNORED = {"copy_indicator"}

ROUND_RE = re.compile(r"^round\s+\d+\b", re.I)
GROUP_RE = re.compile(r"^(single|super\s*set|triple\s*set|giant\s*set|circuit)\s*:?$", re.I)
SECTION_WORDS_RE = re.compile(r"\b(warm[\s-]*up|cool[\s-]*down|main workout)\b", re.I)
DAY_HEADING_RE = re.compile(r"^day\s+(\d+)\s*:\s*(.+)$", re.I)
YOUTUBE_RE = re.compile(r"(?:youtu\.be/|youtube\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/|live/))([A-Za-z0-9_-]{11})")
LOOM_RE = re.compile(r"loom\.com/(?:share|embed)/([0-9a-f]{32})")

# --- Exercise headings -------------------------------------------------------

NUMBER_RE = re.compile(r"^\s*(?:exercise\s+(\d+)\s*:|(\d+)\s*[.)])\s*", re.I)
LEVEL_RE = re.compile(r"\s*\((easy|intermediate|medium|difficult|hard|advanced)\)", re.I)
SIDE_PAREN_RE = re.compile(r"\s*\((l|r|left|right)\)", re.I)
SIDE_WORD_RE = re.compile(r"\s+(left|right)\s*$", re.I)
UNIT = r"(reps?|seconds?|secs?|minutes?|mins?)"
# A dose at the end: " - 20 Reps Each Side", " x 10 reps (each side)", ": x 8-10 reps", " 20 Reps Each Side".
DOSE_RE = re.compile(r"\s*(?:[-–:]\s*)?(?:x\s*)?\b(\d+)(?:\s*-\s*(\d+))?\s*" + UNIT + r"\b(.*)$", re.I)
# A dose in brackets: "(30 seconds each movement)".
DOSE_PAREN_RE = re.compile(r"\s*\((\d+)(?:\s*-\s*(\d+))?\s*" + UNIT + r"\b([^)]*)\)", re.I)
SETS_RE = re.compile(r"\b(\d+)\s*x\s*(\d+)(?:\s*-\s*(\d+))?\s*(reps?|seconds?|secs?)?", re.I)


def parse_dose(text: str) -> dict | None:
    """Numbers from a dose phrase such as '10 Reps Each Side' or '3 x 10 reps/side'."""
    text = text.strip()
    if not text:
        return None
    dose = {"text": text, "sets": None, "reps": None, "reps_max": None,
            "seconds": None, "seconds_max": None, "per_side": None}
    sets = SETS_RE.search(text)
    if sets:
        dose["sets"] = int(sets.group(1))
        unit = (sets.group(4) or "rep").lower()
        key = "seconds" if unit.startswith("s") else "reps"
        dose[key] = int(sets.group(2))
        dose[key + "_max"] = int(sets.group(3)) if sets.group(3) else None
    else:
        match = re.search(r"(\d+)(?:\s*-\s*(\d+))?\s*" + UNIT, text, re.I)
        if match:
            unit = match.group(3).lower()
            factor = 60 if unit.startswith("min") else 1
            key = "reps" if unit.startswith("rep") else "seconds"
            dose[key] = int(match.group(1)) * factor
            dose[key + "_max"] = int(match.group(2)) * factor if match.group(2) else None
    if re.search(r"each side|per side|/\s*side|each leg|each arm", text, re.I):
        dose["per_side"] = True
    return dose


def clean_spaces(text: str) -> str:
    return re.sub(r"\s+", " ", text.replace("\xa0", " ")).strip()


def parse_exercise_heading(text: str) -> dict:
    """Split an exercise heading into number, name, side, level and dose.

    '1. Hip Flexor Lunge (L)' -> number 1, name 'Hip Flexor Lunge', side 'left'.
    'ATG Split Squats (box or chair elevated) - 10 Reps Each Side' -> dose 10 reps per side.
    Words in brackets that are not a side, level or dose stay in the name.
    """
    rest = clean_spaces(text)
    number = None
    match = NUMBER_RE.match(rest)
    if match:
        number = int(match.group(1) or match.group(2))
        rest = rest[match.end():]
    level = None
    match = LEVEL_RE.search(rest)
    if match:
        level = match.group(1).lower()
        rest = rest[:match.start()] + rest[match.end():]
    side = None
    match = SIDE_PAREN_RE.search(rest)
    if match:
        side = "left" if match.group(1).lower().startswith("l") else "right"
        rest = rest[:match.start()] + rest[match.end():]
    dose_text = None
    match = DOSE_PAREN_RE.search(rest) or DOSE_RE.search(rest)
    if match:
        dose_text = clean_spaces(rest[match.start():]).lstrip("-–:x ").strip("() ").rstrip(".")
        rest = rest[:match.start()]
    if side is None:
        match = SIDE_WORD_RE.search(rest)
        if match:
            side = match.group(1).lower()
            rest = rest[:match.start()]
    name = clean_spaces(rest).rstrip(" -–:.").strip()
    dose = parse_dose(dose_text) if dose_text else None
    return {"number": number, "name": name, "side": side, "level": level, "dose": dose}


def normalise_name(name: str) -> str:
    """Key for grouping: case, spacing, punctuation, numbering and side markers removed."""
    parsed = parse_exercise_heading(name)
    text = parsed["name"].lower().replace("’", "'").replace("‘", "'")
    text = re.sub(r"['`]", "", text)
    text = re.sub(r"[-–_.,;:!?()\[\]\"]", " ", text)
    text = re.sub(r"\s*/\s*", "/", text)
    text = re.sub(r"\s*\+\s*", " + ", text)
    return clean_spaces(text)


def slugify(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


# --- Workout format ------------------------------------------------------------

FORMAT_PATTERNS = {
    "exercise_count": re.compile(r"(?<!choose )\b(\d+)\s+(?:dynamic\s+|mobility\s+|cool down\s+)?exercises?\b", re.I),
    "rounds": re.compile(r"\b(\d+)\s+rounds?\b", re.I),
    "seconds_per_exercise": re.compile(
        r"\b(\d+)\s*(minutes?|mins?|seconds?|secs?)\s*(?:per exercise|each)\b"
        r"|each (?:exercise for|lasting)\s+(\d+)\s*(minutes?|mins?|seconds?|secs?)", re.I),
    "rest_seconds": re.compile(r"\b(\d+)\s*(seconds?|secs?)\s+(?:break|rest)\b", re.I),
    "total_minutes": re.compile(r"\b(\d+)(?:\s*-\s*(\d+))?\s*minutes?\s+total\b|\((\d+)\s*minutes?\)", re.I),
    "choose": re.compile(r"\bchoose\s+(\d+)\b", re.I),
}


def format_values(line: str) -> dict:
    """Every format number that one line states."""
    values = {}
    for field, pattern in FORMAT_PATTERNS.items():
        match = pattern.search(line)
        if not match:
            continue
        if field == "seconds_per_exercise":
            amount, unit = (match.group(1), match.group(2)) if match.group(1) else (match.group(3), match.group(4))
            values[field] = int(amount) * (60 if unit.lower().startswith("min") else 1)
        elif field == "total_minutes":
            values[field] = int(match.group(1) or match.group(3))
            if match.group(2):
                values["total_minutes_max"] = int(match.group(2))
        else:
            values[field] = int(match.group(1))
    return values


def parse_format(lines: list[str]) -> dict:
    """Combine format lines. The first value for a field wins; later different values are listed."""
    result = {"exercise_count": None, "rounds": None, "seconds_per_exercise": None, "rest_seconds": None,
              "total_minutes": None, "total_minutes_max": None, "choose": None,
              "lines_source": [], "conflicts": []}
    for line in lines:
        values = format_values(line)
        if not values:
            continue
        result["lines_source"].append(line)
        for field, value in values.items():
            if result[field] is None:
                result[field] = value
            elif result[field] != value:
                result["conflicts"].append(f"{field}: {result[field]} and {value}")
    return result


def is_format_only(text: str) -> bool:
    """A heading made only of format words, such as '5 Exercises' or '3 Rounds - 1 Minute Per Exercise'."""
    if not format_values(text):
        return False
    rest = re.sub(r"\d+", " ", text.lower())
    rest = re.sub(r"\b(exercises?|rounds?|minutes?|mins?|seconds?|secs?|per|each|x|total|dynamic)\b", " ", rest)
    return not re.sub(r"[\s,:()|&-]", "", rest)


# --- Day titles and body focus --------------------------------------------------

def parse_day_title(title: str) -> dict:
    """Day number, day range or week number from titles like '8th Day', 'Day 33: Core', 'Days 1 - 7', 'WEEK 4'."""
    text = clean_spaces(title)
    out = {"day_number": None, "day_range": None, "week_in_title": None, "focus": None}
    if match := re.match(r"^(\d+)(?:st|nd|rd|th)\s+day\b", text, re.I):
        out["day_number"] = int(match.group(1))
    elif match := re.match(r"^days?\s+(\d+)\s*[-–]\s*(\d+)\b", text, re.I):
        out["day_range"] = {"first": int(match.group(1)), "last": int(match.group(2))}
    elif match := re.match(r"^day\s+(\d+)\b\s*:?\s*(.*)$", text, re.I):
        out["day_number"] = int(match.group(1))
        out["focus"] = match.group(2).strip() or None
    elif match := re.match(r"^week\s+(\d+)\b\s*:?\s*(.*)$", text, re.I):
        out["week_in_title"] = int(match.group(1))
        out["focus"] = match.group(2).strip() or None
    return out


# Body areas named in short labels (day headings, section titles, titles). Longer
# terms come first so that 'hip flexor' is not also counted as 'hips'.
BODY_TERMS = [
    ("hip flexors", r"hip[\s-]*flexors?|flexors?"), ("inner thighs", r"inner thighs?"),
    ("posterior chain", r"posterior chain"), ("lower back", r"lower back|back pain"),
    ("lower legs", r"lower legs?"), ("lower body", r"lower body"), ("upper body", r"upper body"),
    ("full body", r"full[\s-]*body"), ("thoracic spine", r"thoracic"), ("rotator cuff", r"rotator"),
    ("hips", r"hips?(?: joint)?"), ("hamstrings", r"hamstrings?"), ("ankles", r"ankles?"),
    ("feet", r"foot|feet"), ("knees", r"knees?"), ("shoulders", r"shoulders?"), ("spine", r"spine|spinal"),
    ("elbows", r"elbows?"), ("wrists", r"wrists?"), ("core", r"core"), ("neck", r"neck"),
    ("glutes", r"glutes?"), ("calves", r"calf|calves"), ("pelvis", r"pelvic|pelvis"),
]


def body_terms(text: str) -> list[str]:
    found = []
    text = text.lower()
    for term, pattern in BODY_TERMS:
        regex = re.compile(r"\b(?:" + pattern + r")\b")
        if regex.search(text):
            found.append(term)
            text = regex.sub(" ", text)
    return found


# --- Notion records -------------------------------------------------------------

def plain(block: dict, key: str = "title") -> str:
    value = (block.get("properties") or {}).get(key) or []
    return "".join(chunk[0] for chunk in value if isinstance(chunk, list) and chunk and isinstance(chunk[0], str))


def links(block: dict) -> list[dict]:
    found = []
    for value in (block.get("properties") or {}).values():
        if not isinstance(value, list):
            continue
        for chunk in value:
            if not (isinstance(chunk, list) and len(chunk) > 1):
                continue
            for decoration in chunk[1]:
                if isinstance(decoration, list) and len(decoration) > 1 and decoration[0] == "a":
                    found.append({"text": chunk[0], "url": decoration[1]})
                elif isinstance(decoration, list) and len(decoration) > 1 and decoration[0] == "p":
                    found.append({"text": chunk[0], "notion_page_id": decoration[1]})
    return found


class Tree:
    """The raw records, with synced blocks expanded where they are used."""

    def __init__(self, raw: Path):
        self.blocks = {}
        for line in (raw / "blocks.jsonl").read_text().splitlines():
            record = json.loads(line)
            self.blocks[record["id"]] = record["value"]
        self.collections = {r["id"]: r["value"] for r in json.loads((raw / "collections.json").read_text())}
        self.views = {r["id"]: r["value"] for r in json.loads((raw / "collection_views.json").read_text())}
        self.queries = {p.stem: json.loads(p.read_text()) for p in sorted((raw / "queries").glob("*.json"))}
        self.manifest = json.loads((raw / "manifest.json").read_text())
        self.missing: set[str] = set()

    def get(self, block_id: str) -> dict | None:
        block = self.blocks.get(block_id)
        if block is None:
            self.missing.add(block_id)
        return block

    def children(self, block: dict) -> list[dict]:
        """Children in page order, with synced blocks replaced by what they hold."""
        ids = block.get("content") or []
        if block["type"] == "transclusion_reference":
            pointer = (block.get("format") or {}).get("transclusion_reference_pointer") or {}
            source = self.get(pointer.get("id")) if pointer.get("id") else None
            ids = (source or {}).get("content") or []
        out = []
        for child_id in ids:
            child = self.get(child_id)
            if child is None or not child.get("alive", True):
                continue
            if child["type"] in TRANSPARENT:
                out.extend(self.children(child))
            else:
                out.append(child)
        return out

    def missing_refs(self, block: dict) -> list[str]:
        """Synced-block sources below this block that the raw copy does not hold."""
        found = []
        for child_id in block.get("content") or []:
            child = self.blocks.get(child_id)
            if child is None:
                found.append(child_id)
                continue
            if child["type"] == "transclusion_reference":
                pointer = (child.get("format") or {}).get("transclusion_reference_pointer") or {}
                if pointer.get("id") and pointer["id"] not in self.blocks:
                    found.append(pointer["id"])
                    continue
                source = self.blocks.get(pointer.get("id"))
                if source:
                    found.extend(self.missing_refs(source))
            found.extend(self.missing_refs(child))
        return found

    def text_lines(self, block: dict) -> list[str]:
        """Text of a block and everything below it, one entry per non-empty block."""
        lines = []
        if block["type"] in TEXT_BLOCKS and clean_spaces(plain(block)):
            lines.append(plain(block).strip())
        for child in self.children(block):
            lines.extend(self.text_lines(child))
        return lines

    def all_links(self, block: dict) -> list[dict]:
        found = list(links(block))
        for child in self.children(block):
            found.extend(self.all_links(child))
        return found

    def has_video(self, block: dict) -> bool:
        return any(child["type"] == "video" for child in self.children(block))


# --- Day pages -------------------------------------------------------------------

def video_ref(block: dict) -> dict:
    url = plain(block, "source")
    match = LOOM_RE.search(url) or LOOM_RE.search((block.get("format") or {}).get("display_source") or "")
    if match:
        return {"provider": "loom", "id": match.group(1), "url": f"https://www.loom.com/share/{match.group(1)}"}
    match = YOUTUBE_RE.search(url)
    if match:
        return {"provider": "youtube", "id": match.group(1), "url": f"https://www.youtube.com/watch?v={match.group(1)}"}
    return {"provider": "other", "id": None, "url": url or None}


def section_role(title: str) -> str:
    text = title.lower()
    if re.search(r"warm[\s-]*up", text):
        return "warm_up"
    if re.search(r"cool[\s-]*down", text):
        return "cool_down"
    if re.search(r"main workout|routine|strengthening|mobility -|progressions", text):
        return "main"
    return "other"


class DayParser:
    """Turns one database row page into a day record. Nothing is dropped: text that
    is not part of an exercise, the format or the checklist goes to notes_source."""

    def __init__(self, tree: Tree, page: dict):
        self.tree = tree
        self.page = page
        self.day = {"heading": None, "focus": None, "intro_source": [], "sections": [], "exercises": [],
                    "follow_along_videos": [], "checklist": [], "notes_source": [], "embeds": [], "problems": []}
        self.format_lines: list[tuple[int | None, str]] = []  # (section index, line)
        self.section: int | None = None
        self.group: dict | None = None
        self.group_count = 0
        self.slot = 0
        self.seen_heading = False

    def parse(self) -> dict:
        for block in self.tree.children(self.page):
            self.block(block)
        for ref in self.tree.missing_refs(self.page):
            self.day["problems"].append(f"block {ref} (a synced block or child) is not in the raw copy; the server returned no content for it")
        self.finish()
        return self.day

    # Page-level blocks
    def block(self, block: dict) -> None:
        kind, text = block["type"], clean_spaces(plain(block))
        if kind in IGNORED:
            return
        if kind == "column_list":
            if self.is_checklist(block):
                # A heading with no exercises right before the checklist is the checklist's label.
                label = None
                sections = self.day["sections"]
                if self.section is not None and self.section == len(sections) - 1 and not any(
                        e["_section_index"] == self.section for e in self.day["exercises"]):
                    label = sections.pop()["title"]
                    self.format_lines = [(s, l) for s, l in self.format_lines if s != self.section]
                    self.section = len(sections) - 1 if sections else None
                self.checklist(block, label)
            else:
                for column in self.tree.children(block):
                    for child in self.tree.children(column):
                        self.block(child)
            return
        if kind in HEADINGS:
            self.heading(block, kind, text)
            return
        if kind == "embed":
            self.day["embeds"].append({"block_id": block["id"], "url": plain(block, "source") or None})
            return
        if kind == "video":
            self.day["problems"].append(f"video {video_ref(block)['url']} outside an exercise heading (kept in notes)")
            self.note(block, [f"[video] {video_ref(block)['url']}"])
            return
        if kind in TEXT_BLOCKS:
            lines = self.tree.text_lines(block)
            self.collect_links(block)
            for child in self.walk(block):
                if child["type"] == "embed":
                    self.day["embeds"].append({"block_id": child["id"], "url": plain(child, "source") or None})
            if not lines:
                return
            for line in lines:
                for part in line.splitlines():
                    if format_values(part):
                        self.format_lines.append((self.section, clean_spaces(part)))
            if not self.seen_heading and not self.day["exercises"]:
                self.day["intro_source"].extend(lines)
            else:
                self.note(block, lines)
            return
        self.day["problems"].append(f"block type {kind} ({block['id']}) is not handled; its text is kept in notes")
        self.note(block, self.tree.text_lines(block) or [f"[{kind}]"])

    def walk(self, block: dict):
        for child in self.tree.children(block):
            yield child
            yield from self.walk(child)

    def note(self, block: dict, lines: list[str]) -> None:
        section = self.day["sections"][self.section]["title"] if self.section is not None else None
        self.day["notes_source"].append({"block_type": block["type"], "section": section, "lines": lines,
                                          "links": [l for l in self.tree.all_links(block) if "url" in l]})

    def collect_links(self, block: dict) -> None:
        for link in self.tree.all_links(block):
            match = YOUTUBE_RE.search(link.get("url") or "")
            if match and match.group(1) not in {v["id"] for v in self.day["follow_along_videos"]}:
                self.day["follow_along_videos"].append({
                    "provider": "youtube", "id": match.group(1),
                    "url": f"https://www.youtube.com/watch?v={match.group(1)}",
                    "label_source": clean_spaces(link["text"]), "notion_block_id": block["id"]})

    def heading(self, block: dict, kind: str, text: str) -> None:
        self.seen_heading = True
        self.collect_links(block)
        nested = [c for c in self.tree.children(block) if c["type"] in HEADINGS]
        if kind == "sub_sub_header" and (self.tree.has_video(block) or any(self.tree.has_video(c) for c in nested)):
            self.exercise_heading(block)
            return
        if not text:
            return
        if kind == "sub_sub_header" and GROUP_RE.match(text):
            self.group_count += 1
            self.group = {"label": text.rstrip(":").strip(), "index": self.group_count}
            return
        if ROUND_RE.match(text):
            self.note(block, [text])
            return
        if match := DAY_HEADING_RE.match(text):
            self.day["heading"] = text
            self.day["focus"] = match.group(2).strip()
            return
        if is_format_only(text):
            self.format_lines.append((self.section, text))
            return
        if any(YOUTUBE_RE.search(l.get("url") or "") for l in links(block)):
            return  # the follow-along link itself; collected above
        if kind == "sub_sub_header" and not SECTION_WORDS_RE.search(text):
            # A heading in exercise position with no video below it.
            self.add_exercise(block, slot_title=None, number=None, video=None)
            self.day["problems"].append(f"exercise heading '{text}' has no video")
            return
        self.day["sections"].append({"title": text, "role": section_role(text), "notion_block_id": block["id"]})
        self.section = len(self.day["sections"]) - 1
        self.group = None
        if format_values(text):
            self.format_lines.append((self.section, text))

    def exercise_heading(self, block: dict) -> None:
        children = self.tree.children(block)
        if self.tree.has_video(block):
            self.slot += 1
            self.add_exercise(block, slot_title=None, number=None, video=True)
            for child in children:
                if child["type"] in HEADINGS:
                    if self.tree.has_video(child):
                        self.slot += 1
                        self.add_exercise(child, slot_title=None, number=None, video=True)
                    else:
                        self.day["problems"].append(
                            f"heading '{clean_spaces(plain(child))}' inside exercise '{clean_spaces(plain(block))}' "
                            "has no video; ignored as a repeated label")
            return
        # A slot with options: 'Exercise 1: A | B' holds one heading with a video per option.
        self.slot += 1
        outer = parse_exercise_heading(plain(block))
        for child in children:
            if child["type"] in HEADINGS and self.tree.has_video(child):
                self.add_exercise(child, slot_title=clean_spaces(plain(block)), number=outer["number"], video=True)
            elif child["type"] in HEADINGS:
                self.day["problems"].append(f"option heading '{clean_spaces(plain(child))}' has no video")
                self.add_exercise(child, slot_title=clean_spaces(plain(block)), number=outer["number"], video=None)
            elif child["type"] in TEXT_BLOCKS and self.tree.text_lines(child):
                self.note(child, self.tree.text_lines(child))

    def add_exercise(self, block: dict, slot_title: str | None, number: int | None, video) -> None:
        if video is None and slot_title is None:
            self.slot += 1
        written = clean_spaces(plain(block))
        parsed = parse_exercise_heading(written)
        videos, tips, caption = [], [], None
        for child in self.tree.children(block):
            if child["type"] == "video":
                videos.append(video_ref(child))
                caption = caption or (plain(child, "caption").strip() or None)
            elif child["type"] in HEADINGS and self.tree.has_video(child):
                continue  # its own exercise entry
            elif child["type"] == "embed":
                self.day["embeds"].append({"block_id": child["id"], "url": plain(child, "source") or None})
            else:
                tips.extend(self.tree.text_lines(child))
                for sub in self.walk(child):
                    if sub["type"] == "embed":
                        self.day["embeds"].append({"block_id": sub["id"], "url": plain(sub, "source") or None})
                    elif sub["type"] == "video":
                        videos.append(video_ref(sub))
        # 'Time: 1 Minute' and 'Execution: 3 x 10 each side' lines carry the dose on some pages.
        dose = parsed["dose"]
        for line in tips:
            if dose is None and (match := re.match(r"^\s*(time|execution)\s*:\s*(.+)$", line, re.I)):
                dose = parse_dose(match.group(2))
        section = self.day["sections"][self.section] if self.section is not None else None
        self.day["exercises"].append({
            "_section_index": self.section,  # removed in finish()
            "order": len(self.day["exercises"]) + 1,
            "slot": self.slot,
            "number_as_written": number if number is not None else parsed["number"],
            "name_as_written": written,
            "name": parsed["name"],
            "side": parsed["side"],
            "level": parsed["level"],
            "dose": dose,
            "section": section["title"] if section else None,
            "section_role": section["role"] if section else None,
            "group": dict(self.group) if self.group else None,
            "slot_title": slot_title,
            "exercise_id": None,
            "notion_block_id": block["id"],
            "video": videos[0] if videos else None,
            "more_videos": videos[1:],
            "caption_source": caption,
            "tips_source": tips,
        })

    def is_checklist(self, block: dict) -> bool:
        return any(c["type"] == "to_do" or (c["type"] in HEADINGS and ROUND_RE.match(clean_spaces(plain(c))))
                   for c in self.walk(block))

    def is_exercise_heading(self, block: dict) -> bool:
        return block["type"] == "sub_sub_header" and (
            self.tree.has_video(block)
            or any(c["type"] in HEADINGS and self.tree.has_video(c) for c in self.tree.children(block)))

    def checklist(self, block: dict, label: str | None) -> None:
        """Round headings and to-dos form the checklist. A column can also hold page content
        (a whole cool-down section sits in a column on one page), so everything else goes
        back to the page-level handler."""
        self.checklist_label = label
        for column in self.tree.children(block):
            self.checklist_items(self.tree.children(column))

    def checklist_items(self, items: list[dict]) -> None:
        for index, child in enumerate(items):
            kind, text = child["type"], clean_spaces(plain(child))
            if kind in HEADINGS and ROUND_RE.match(text):
                self.day["checklist"].append({"round": text, "section": self.checklist_label, "items": []})
                self.checklist_items(self.tree.children(child))
            elif kind == "to_do":
                if not self.day["checklist"]:
                    self.day["checklist"].append({"round": None, "section": self.checklist_label, "items": []})
                checked = plain(child, "checked") == "Yes"
                self.day["checklist"][-1]["items"].append({"text": text, "checked": checked})
                self.checklist_items(self.tree.children(child))
            elif kind in HEADINGS and text and not self.is_exercise_heading(child) \
                    and not self.section_follows(items[index + 1:]):
                # A heading followed only by rounds and to-dos labels the checklist part below it.
                self.checklist_label = text
            elif kind == "column_list" and not self.is_checklist(child):
                for column in self.tree.children(child):
                    self.checklist_items(self.tree.children(column))
            else:
                self.block(child)

    def section_follows(self, items: list[dict]) -> bool:
        """True when exercise headings come after this point, before the next round or heading."""
        for item in items:
            text = clean_spaces(plain(item))
            if self.is_exercise_heading(item):
                return True
            if item["type"] in HEADINGS and (ROUND_RE.match(text) or item["type"] != "sub_sub_header"):
                return False
            if item["type"] == "to_do":
                return False
        return False

    def finish(self) -> None:
        day = self.day
        for index, section in enumerate(day["sections"]):
            lines = [line for s, line in self.format_lines if s == index]
            section["format"] = parse_format(lines)
            # By position, not title: two sections on one page can share a title.
            section["exercise_count_found"] = len({e["slot"] for e in day["exercises"] if e["_section_index"] == index})
        main_lines = [line for s, line in self.format_lines
                      if s is None or day["sections"][s]["role"] not in ("warm_up", "cool_down")]
        day["format"] = parse_format(main_lines)
        main_slots = {e["slot"] for e in day["exercises"] if e["section_role"] not in ("warm_up", "cool_down")}
        day["format"]["exercise_count_found"] = len(main_slots)
        stated = day["format"]["exercise_count"]
        if stated is not None and main_slots and stated != len(main_slots):
            day["problems"].append(f"the page states {stated} exercises; the parser found {len(main_slots)}")
        numbers = [e["number_as_written"] for e in day["exercises"] if e["number_as_written"] is not None]
        if numbers and numbers != sorted(numbers):
            day["problems"].append(f"exercise numbers are not in page order: {numbers}")
        for exercise in day["exercises"]:
            del exercise["_section_index"]
        # Embeds can be reached twice through synced blocks.
        seen = set()
        day["embeds"] = [e for e in day["embeds"] if not (e["block_id"] in seen or seen.add(e["block_id"]))]


# --- Programs ------------------------------------------------------------------------

def clean_title(text: str) -> str:
    kept = "".join(ch for ch in text if unicodedata.category(ch) not in ("So", "Cf", "Mn", "Sk"))
    return clean_spaces(kept)


def decode_properties(properties: dict, schema: dict) -> tuple[dict, dict]:
    """Database properties by their schema names. Returns (decoded, values with no schema entry)."""
    decoded = {}
    for key, spec in schema.items():
        raw = properties.get(key)
        text = "".join(c[0] for c in raw if isinstance(c, list) and c) if raw else ""
        kind = spec.get("type")
        if kind == "checkbox":
            value = text == "Yes"
        elif kind == "multi_select":
            value = [part.strip() for part in text.split(",") if part.strip()]
        elif kind == "number":
            value = float(text) if re.fullmatch(r"-?\d+(\.\d+)?", text.strip()) else None
            value = int(value) if value is not None and value.is_integer() else value
        else:
            value = text.strip() or None
        decoded[spec.get("name", key).strip()] = value
    unknown = {key: value for key, value in properties.items() if key not in schema}
    return decoded, unknown


def program_toggles(tree: Tree, root_id: str) -> list[dict]:
    """Program toggles in page order: toggles that hold a database, anywhere below the root."""
    found = []

    def visit(block):
        for child in tree.children(block):
            if child["type"] == "toggle" and any(c["type"] == "collection_view" for c in tree.children(child)):
                found.append(child)
            elif child["type"] not in ("page", "collection_view"):
                visit(child)
    visit(tree.get(root_id))
    return found


def collection_of(tree: Tree, block: dict) -> str | None:
    if block.get("collection_id"):
        return block["collection_id"]
    pointer = (block.get("format") or {}).get("collection_pointer")
    if pointer:
        return pointer["id"]
    for view_id in block.get("view_ids") or []:
        pointer = ((tree.views.get(view_id) or {}).get("format") or {}).get("collection_pointer")
        if pointer:
            return pointer["id"]
    return None


def build_program(tree: Tree, toggle: dict, used_ids: set[str]) -> tuple[dict, list[str]]:
    problems = []
    written = plain(toggle)
    title = clean_title(written)
    month_match = re.search(r"\((" + "|".join(MONTHS) + r")\)\s*$", title, re.I)
    program_id = slugify(title)
    database_blocks = [c for c in tree.children(toggle) if c["type"] == "collection_view"]
    other_blocks = [c for c in tree.children(toggle) if c["type"] != "collection_view"]
    database = database_blocks[0]
    collection_id = collection_of(tree, database)
    collection = tree.collections[collection_id]
    schema = collection.get("schema") or {}
    query = tree.queries[collection_id]

    linked = []
    for block in other_blocks:
        for link in links(block):
            target = tree.blocks.get(link.get("notion_page_id") or "")
            note = None
            if target and target["type"] == "collection_view" and collection_of(tree, target) == collection_id:
                note = "another view of this program's database; it adds no rows"
            linked.append({"notion_block_id": block["id"], "text": link["text"],
                           "notion_page_id": link.get("notion_page_id"), "url": link.get("url"),
                           "target_type": target["type"] if target else None, "note": note})

    days = []
    for index, row_id in enumerate(query["row_ids"]):
        page = tree.get(row_id)
        if page is None:
            problems.append(f"row {row_id} is not in the raw copy")
            continue
        props, unknown = decode_properties(page.get("properties") or {}, schema)
        title_info = parse_day_title(plain(page))
        weeks = [int(m.group(1)) for w in (props.get("Week") or []) if (m := re.search(r"(\d+)", w))]
        parsed = DayParser(tree, page).parse()
        if not page.get("content"):
            parsed["problems"].append("the page is empty")
        focus = title_info["focus"] or parsed["focus"]
        labels = [focus or "", parsed["heading"] or ""] + [s["title"] for s in parsed["sections"]] \
            + [v["label_source"] for v in parsed["follow_along_videos"]]
        days.append({
            "_index": index,
            "id": None,
            "notion_page_id": row_id,
            "title": clean_spaces(plain(page)),
            "day_number": title_info["day_number"],
            "day_number_scope": None,
            "day_range": title_info["day_range"],
            "week": weeks[0] if len(weeks) == 1 else title_info["week_in_title"],
            "properties": props,
            "properties_without_schema": unknown,
            "unit": "week" if title_info["day_range"] or title_info["week_in_title"] else "day",
            "heading": parsed["heading"],
            "focus": focus,
            "body_parts": sorted({t for label in labels for t in body_terms(label)}),
            # Prose mentions a body area for many reasons; kept apart from the labels above.
            "body_parts_in_intro": sorted({t for line in parsed["intro_source"] for t in body_terms(line)}),
            "format": parsed["format"],
            "intro_source": parsed["intro_source"],
            "sections": parsed["sections"],
            "exercises": parsed["exercises"],
            "follow_along_videos": parsed["follow_along_videos"],
            "checklist": parsed["checklist"],
            "notes_source": parsed["notes_source"],
            "embeds": parsed["embeds"],
            "problems": parsed["problems"],
        })

    # Day numbers repeat when they count within a week ('Day 1' .. 'Day 3' each week).
    numbers = [d["day_number"] for d in days if d["day_number"] is not None]
    scope = "week" if len(numbers) != len(set(numbers)) else "program"
    for day in days:
        if day["day_number"] is not None:
            day["day_number_scope"] = scope
    big = 10 ** 6
    days.sort(key=lambda d: (d["week"] if d["week"] is not None else big,
                             d["day_number"] if d["day_number"] is not None
                             else (d["day_range"] or {}).get("first", big), d["_index"]))
    for day in days:
        if day["day_number"] is not None and scope == "program":
            slug = f"day-{day['day_number']:02d}"
        elif day["day_number"] is not None:
            slug = f"week-{day['week']}-day-{day['day_number']}"
        elif day["day_range"]:
            slug = f"days-{day['day_range']['first']:02d}-{day['day_range']['last']:02d}"
        elif day["week"] is not None and day["unit"] == "week":
            slug = f"week-{day['week']}"
        else:
            slug = slugify(day["title"]) or f"untitled-{day['notion_page_id'][:8]}"
        day_id = f"{program_id}--{slug}"
        if day_id in used_ids:
            day_id = f"{day_id}-{day['notion_page_id'][:8]}"
        used_ids.add(day_id)
        day["id"] = day_id
        del day["_index"]

    has = lambda test: any(test(d) for d in days)  # noqa: E731
    layout = {
        "unit": "week" if sum(d["unit"] == "week" for d in days) > len(days) / 2 else "day",
        "has_exercise_videos": has(lambda d: any(e["video"] for e in d["exercises"])),
        "has_follow_along_videos": has(lambda d: d["follow_along_videos"]),
        "has_sections": has(lambda d: any(s["role"] in ("warm_up", "cool_down") for s in d["sections"])),
        "has_options_per_slot": has(lambda d: any(e["slot_title"] for e in d["exercises"])),
        "has_exercise_groups": has(lambda d: any(e["group"] for e in d["exercises"])),
        "has_round_checklist": has(lambda d: d["checklist"]),
    }
    program = {
        "id": program_id,
        "title_as_written": written,
        "title": title,
        "month_label": month_match.group(1) if month_match else None,
        "month": MONTHS.index(month_match.group(1).upper()) + 1 if month_match else None,
        "body_parts": body_terms(title),
        "notion": {
            "toggle_block_id": toggle["id"],
            "database_block_id": database["id"],
            "collection_id": collection_id,
            "collection_name": "".join(c[0] for c in collection.get("name") or []) or None,
            "view_ids": database.get("view_ids") or [],
            "space_id": collection.get("space_id"),
        },
        "schema": {key: {"name": spec.get("name", "").strip(), "type": spec.get("type")} for key, spec in schema.items()},
        "row_count": len(query["row_ids"]),
        "layout": layout,
        "linked_pages": linked,
        "days": days,
    }
    if len(database_blocks) > 1:
        problems.append(f"{len(database_blocks)} databases in one toggle; only the first is read")
    return program, problems


# --- Unique exercises and videos ---------------------------------------------------

def group_exercises(uses: list[dict]) -> tuple[list[dict], dict[str, str]]:
    """Group exercise uses by normalised name. Each use needs name, name_as_written, side,
    level, dose, video, caption_source, tips_source, program_id, day_id.
    Returns (unique exercises, normalised key -> exercise id)."""
    groups: dict[str, list[dict]] = {}
    for use in uses:
        groups.setdefault(normalise_name(use["name"]), []).append(use)
    ids, taken = {}, set()
    for key in groups:
        base = slugify(key) or "unnamed"
        exercise_id, n = base, 2
        while exercise_id in taken:
            exercise_id, n = f"{base}-{n}", n + 1
        taken.add(exercise_id)
        ids[key] = exercise_id

    by_video = defaultdict(set)
    for key, group in groups.items():
        for use in group:
            if use["video"] and use["video"]["id"]:
                by_video[use["video"]["id"]].add(ids[key])

    exercises = []
    for key, group in groups.items():
        names = Counter(use["name"] for use in group)
        top = max(names.values())
        name = next(use["name"] for use in group if names[use["name"]] == top)
        videos = Counter(use["video"]["id"] for use in group if use["video"] and use["video"]["id"])
        places = Counter((use["program_id"], use["day_id"]) for use in group)
        same_video = sorted({other for vid in videos for other in by_video[vid]} - {ids[key]})
        exercises.append({
            "id": ids[key],
            "name": name,
            "normalised_name": key,
            "name_variants": sorted({use["name_as_written"] for use in group}),
            "per_side": any(use["side"] or (use["dose"] or {}).get("per_side") for use in group),
            "sides_seen": sorted({use["side"] for use in group if use["side"]}),
            "levels_seen": sorted({use["level"] for use in group if use["level"]}),
            "doses_seen": sorted({use["dose"]["text"] for use in group if use["dose"]}),
            "videos": [{"provider": "loom", "id": vid, "uses": n} for vid, n in videos.most_common()],
            "multiple_videos": len(videos) > 1,
            "same_video_as": same_video,
            "captions_source": sorted({use["caption_source"] for use in group if use["caption_source"]}),
            "tips_source": list(dict.fromkeys(tip for use in group for tip in use["tips_source"])),
            "use_count": len(group),
            "used_in": [{"program_id": p, "day_id": d, "uses": n} for (p, d), n in places.items()],
            "first_source_matches": [],
        })
    exercises.sort(key=lambda e: (-e["use_count"], e["id"]))
    return exercises, ids


def load_video_metadata(raw: Path, provider: str) -> dict[str, dict]:
    directory = raw / provider
    if not directory.exists():
        return {}
    return {p.stem: json.loads(p.read_text()) for p in sorted(directory.glob("*.json"))}


def first_source_index() -> dict[str, list[str]]:
    """Normalised name or alias -> ids in data/exercises.json."""
    index = defaultdict(list)
    if not FIRST_SOURCE.exists():
        return index
    for entry in json.loads(FIRST_SOURCE.read_text()):
        for name in dict.fromkeys([entry["name"], *entry.get("aliases", [])]):
            key = normalise_name(name)
            if entry["id"] not in index[key]:
                index[key].append(entry["id"])
    return index


def singular_key(key: str) -> str:
    return " ".join(word[:-1] if len(word) > 3 and word.endswith("s") and not word.endswith("ss") else word
                    for word in key.split())


def near_matches(exercises: list[dict]) -> list[tuple[str, str, list[str]]]:
    """Exercises with no exact match whose words match once plural endings are removed. A hint only."""
    index = defaultdict(list)
    for key, ids in first_source_index().items():
        for first_id in ids:
            if first_id not in index[singular_key(key)]:
                index[singular_key(key)].append(first_id)
    return [(e["id"], e["name"], index[singular_key(e["normalised_name"])]) for e in exercises
            if not e["first_source_matches"] and index.get(singular_key(e["normalised_name"]))]


# --- Invariant: nothing in the raw page is lost ----------------------------------------
# This check walks the raw records with its own code on purpose. If it reused the
# parser's traversal, a blind spot in that traversal would hide its own losses.

RAW_VIDEO_RE = re.compile(r"loom\.com/(?:share|embed)/([0-9a-f]{32})|(?:youtu\.be/|[?&]v=|/embed/|/shorts/)([A-Za-z0-9_-]{11})")
CHECK_TEXT_TYPES = {"text", "callout", "quote", "bulleted_list", "numbered_list", "to_do", "toggle",
                    "header", "sub_header", "sub_sub_header"}


def raw_page_blocks(blocks: dict[str, dict], page_id: str) -> list[dict]:
    """Every block reachable from a page through content lists and synced-block pointers,
    without entering other pages or databases. Each block once, in visiting order."""
    found, seen, stack = [], set(), [page_id]
    while stack:
        block_id = stack.pop()
        block = blocks.get(block_id)
        if block_id in seen or block is None or block.get("alive") is False:
            continue
        seen.add(block_id)
        if block_id != page_id and block.get("type") in ("page", "collection_view", "collection_view_page"):
            continue
        found.append(block)
        children = list(block.get("content") or [])
        pointer = (block.get("format") or {}).get("transclusion_reference_pointer") or {}
        if block.get("type") == "transclusion_reference" and pointer.get("id"):
            children.append(pointer["id"])
        stack.extend(reversed(children))
    return found


def raw_text(block: dict, key: str = "title") -> str:
    value = (block.get("properties") or {}).get(key) or []
    return re.sub(r"\s+", " ", "".join(c[0] for c in value if isinstance(c, list) and c and isinstance(c[0], str))
                  .replace("\xa0", " ")).strip()


def raw_video_ids(text: str) -> list[str]:
    return [m.group(1) or m.group(2) for m in RAW_VIDEO_RE.finditer(text or "")]


def unaccounted_raw_content(blocks: dict[str, dict], page_id: str, day: dict) -> list[dict]:
    """Videos, exercise headings and text that the raw page holds but the built day does not.
    Returns [{kind: video|exercise_heading|text, block_id, detail}]. Empty blocks, layout
    blocks (columns, synced-block wrappers, copy markers) and the page title are not checked."""
    built_videos, built_strings, exercise_blocks = set(), [], set()
    for exercise in day["exercises"]:
        exercise_blocks.add(exercise["notion_block_id"])
        for video in ([exercise["video"]] if exercise["video"] else []) + exercise["more_videos"]:
            built_videos.add(video["id"] or video["url"])
        built_strings += [exercise["name_as_written"], exercise["slot_title"] or "", exercise["caption_source"] or ""]
        built_strings += exercise["tips_source"]
        if exercise["group"]:
            built_strings.append(exercise["group"]["label"])
    for video in day["follow_along_videos"]:
        built_videos.add(video["id"])
        built_strings.append(video["label_source"])
    for note in day["notes_source"]:
        built_strings += note["lines"]
        for link in note["links"]:
            built_videos.update(raw_video_ids(link.get("url", "")))
    for round_ in day["checklist"]:
        built_strings += [round_["round"] or "", round_["section"] or ""] + [i["text"] for i in round_["items"]]
    for section in day["sections"]:
        built_strings += [section["title"]] + section["format"]["lines_source"]
    built_strings += day["intro_source"] + day["format"]["lines_source"] + [day["heading"] or ""]
    built_embeds = {e["block_id"] for e in day["embeds"]}
    normalised = [re.sub(r"\s+", " ", s.replace("\xa0", " ")).strip() for s in built_strings if s]
    exact = set(normalised)
    joined = "\n".join(normalised)

    missing = []
    for block in raw_page_blocks(blocks, page_id):
        kind = block.get("type")
        if block["id"] == page_id:
            continue
        if kind == "video":
            source = raw_text(block, "source") or (block.get("format") or {}).get("display_source") or ""
            ids = raw_video_ids(source) or [source]
            for video_id in ids:
                if video_id not in built_videos:
                    missing.append({"kind": "video", "block_id": block["id"], "detail": source})
        elif kind == "embed" and block["id"] not in built_embeds:
            missing.append({"kind": "embed", "block_id": block["id"], "detail": raw_text(block, "source")})
        link_urls = [d[1] for c in (block.get("properties") or {}).get("title") or []
                     if isinstance(c, list) and len(c) > 1 for d in c[1]
                     if isinstance(d, list) and len(d) > 1 and d[0] == "a"]
        for url in link_urls:
            for video_id in raw_video_ids(url):
                if video_id not in built_videos:
                    missing.append({"kind": "video", "block_id": block["id"], "detail": url})
        if kind in ("header", "sub_header", "sub_sub_header"):
            direct = []
            for child_id in block.get("content") or []:
                child = blocks.get(child_id) or {}
                if child.get("type") == "transclusion_reference":
                    pointer = (child.get("format") or {}).get("transclusion_reference_pointer") or {}
                    child = blocks.get(pointer.get("id")) or {}
                if child.get("type") == "transclusion_container":
                    direct += [blocks.get(i) or {} for i in child.get("content") or []]
                else:
                    direct.append(child)
            if any(c.get("type") == "video" for c in direct) and block["id"] not in exercise_blocks:
                missing.append({"kind": "exercise_heading", "block_id": block["id"], "detail": raw_text(block)})
        if kind in CHECK_TEXT_TYPES:
            text = raw_text(block)
            if text and text not in exact and text.rstrip(":").strip() not in exact and text not in joined:
                missing.append({"kind": "text", "block_id": block["id"], "detail": f"[{kind}] {text[:80]}"})
    return missing


def check_days(tree: "Tree", programs: list[dict]) -> Counter:
    """Run the invariant on every day; record losses in the day's problems. Returns counts by kind."""
    counts = Counter()
    for program in programs:
        for day in program["days"]:
            for item in unaccounted_raw_content(tree.blocks, day["notion_page_id"], day):
                counts[item["kind"]] += 1
                counts[(program["id"], item["kind"])] += 1
                day["problems"].append(f"raw {item['kind']} not in the built day: block {item['block_id']}: {item['detail']}")
    return counts


# --- Report ---------------------------------------------------------------------------

def minutes(seconds: float) -> str:
    return f"{int(seconds // 3600)} h {int(seconds % 3600 // 60)} min {int(seconds % 60)} s"


RAW_CHECK_KINDS = ("video", "exercise_heading", "embed", "text")


def write_report(path: Path, bundle: dict, exercises: list[dict], videos: list[dict],
                 overlap: list[tuple[str, str, list[str]]], tree: Tree, program_problems: list[str],
                 raw_check: Counter) -> str:
    out = []
    say = out.append
    programs = bundle["programs"]
    all_days = [d for p in programs for d in p["days"]]
    all_ex = [e for d in all_days for e in d["exercises"]]
    say("Mobility bundle: build report")
    say(f"Raw copy fetched {tree.manifest['run_at']}; built from {RAW.relative_to(ROOT)}")
    say("")
    say(f"Programs: {len(programs)}; days (database rows): {len(all_days)}; exercise entries: {len(all_ex)}")
    say(f"Unique exercises: {len(exercises)}; unique Loom videos used by exercises: "
        f"{sum(1 for v in videos if v['provider'] == 'loom')}; YouTube follow-along videos: "
        f"{sum(1 for v in videos if v['provider'] == 'youtube')}")
    loom = [v for v in videos if v["provider"] == "loom"]
    with_time = [v for v in loom if v["duration_s"] is not None]
    say(f"Total Loom video time (each unique video once): {minutes(sum(v['duration_s'] for v in with_time))} "
        f"from {len(with_time)} of {len(loom)} videos with a known duration")
    say(f"Exercise entries with no video: {sum(1 for e in all_ex if not e['video'])}")
    say(f"Videos not on Loom inside exercises: {sum(1 for e in all_ex if e['video'] and e['video']['provider'] != 'loom')}")
    say("")
    say("Per program")
    for program in programs:
        days = program["days"]
        counts = Counter(len({e["slot"] for e in d["exercises"]}) for d in days)
        unparsed = [d for d in days if d["exercises"] and all(
            d["format"][k] is None for k in ("exercise_count", "rounds", "seconds_per_exercise", "total_minutes"))]
        no_video = sum(1 for d in days for e in d["exercises"] if not e["video"])
        say(f"- {program['title']} [{program['id']}]")
        say(f"    days: {len(days)} (unit: {program['layout']['unit']}); exercise slots per day: "
            + ", ".join(f"{n} slots x {c} days" for n, c in sorted(counts.items())))
        say(f"    exercise entries: {sum(len(d['exercises']) for d in days)}; with no video: {no_video}; "
            f"follow-along videos: {sum(len(d['follow_along_videos']) for d in days)}")
        say(f"    days with exercises whose format could not be parsed: {len(unparsed)}"
            + (f" ({', '.join(d['title'] for d in unparsed)})" if unparsed else ""))
        say(f"    layout: " + ", ".join(k for k, v in program["layout"].items() if v is True))
    say("")
    say("Raw content not in the built days (independent check of every page in the raw copy):")
    say("  total: " + ", ".join(f"{kind} {raw_check[kind]}" for kind in RAW_CHECK_KINDS))
    for program in programs:
        say(f"  {program['id']}: " + ", ".join(f"{kind} {raw_check[(program['id'], kind)]}" for kind in RAW_CHECK_KINDS))
    say("  Not checked on purpose: empty blocks, layout blocks (columns, synced-block wrappers, copy markers),")
    say("  the page title. Each loss found is listed below with its block id.")
    say("")
    say("Things that did not fit the parser (program / page title (Notion page id): what was found)")
    # The same problem on many pages (a shared synced block) is listed once with its pages.
    pages_by_problem = defaultdict(list)
    for program in programs:
        for day in program["days"]:
            label = f"'{day['title']}' ({day['notion_page_id']})"
            for problem in day["problems"]:
                pages_by_problem[(program["id"], problem)].append(label)
            for conflict in day["format"]["conflicts"]:
                pages_by_problem[(program["id"], f"format conflict {conflict}")].append(label)
    for problem in program_problems:
        say(f"- {problem}")
    for (program_id, problem), pages in pages_by_problem.items():
        if len(pages) == 1:
            say(f"- {program_id} / {pages[0]}: {problem}")
        else:
            say(f"- {program_id}, {len(pages)} pages: {problem}")
            say(f"    pages: {', '.join(pages)}")
    if not program_problems and not pages_by_problem:
        say("- nothing")
    say("")
    say("Programs with no exercise videos keep their content in generic form "
        "(follow_along_videos, intro_source, notes_source):")
    for program in programs:
        if not program["layout"]["has_exercise_videos"]:
            say(f"- {program['title']}")
    say("")
    say("Not fetchable in the raw copy (from manifest.json):")
    for item in tree.manifest["not_fetchable"]:
        say(f"- {item['table']} {item['id']}: {item['reason']} (found in {item['found_in']})")
    failed = [v for v in videos if v["metadata_status"] != "ok"]
    say(f"Video metadata missing or failed: {len(failed)}")
    for video in failed:
        say(f"- {video['provider']} {video['id']}: {video['metadata_error']}")
    say("")
    say(f"Overlap with the first source (data/exercises.json), by normalised name or alias: "
        f"{len(overlap)} of {len(exercises)} unique exercises")
    for exercise_id, name, matches in overlap:
        say(f"- {name} [{exercise_id}] -> {', '.join(matches)}")
    near = near_matches(exercises)
    say(f"Possible further matches, NOT counted above (same words once plural endings are removed): {len(near)}")
    for exercise_id, name, matches in near:
        say(f"- {name} [{exercise_id}] ~ {', '.join(matches)}")
    say("")
    shared = [e for e in exercises if e["same_video_as"]]
    say(f"Hints: {len(shared)} exercises share a video with another exercise (same_video_as); "
        f"{sum(1 for e in exercises if e['multiple_videos'])} exercises have more than one video "
        "(often one per side)")
    text = "\n".join(out) + "\n"
    path.write_text(text)
    return text


def main() -> int:
    tree = Tree(RAW)
    root_id = tree.manifest["root_id"]
    root = tree.get(root_id)
    toggles = program_toggles(tree, root_id)
    used_ids: set[str] = set()
    programs, program_problems = [], []
    for toggle in toggles:
        program, problems = build_program(tree, toggle, used_ids)
        programs.append(program)
        program_problems.extend(f"{program['id']}: {p}" for p in problems)

    # The bundle's own text: everything on the root page except the program toggles.
    toggle_ids = {t["id"] for t in toggles}

    def bundle_text(block: dict) -> list[str]:
        lines = []
        for child in tree.children(block):
            if child["id"] in toggle_ids:
                continue
            if child["type"] in TEXT_BLOCKS and clean_spaces(plain(child)):
                lines.append(plain(child).strip())
            lines.extend(bundle_text(child))
        return lines
    intro = bundle_text(root)

    uses = []
    for program in programs:
        for day in program["days"]:
            for exercise in day["exercises"]:
                uses.append({**exercise, "program_id": program["id"], "day_id": day["id"]})
    exercises, ids = group_exercises(uses)
    for program in programs:
        for day in program["days"]:
            for exercise in day["exercises"]:
                exercise["exercise_id"] = ids[normalise_name(exercise["name"])]

    raw_check = check_days(tree, programs)

    first = first_source_index()
    overlap = []
    for exercise in exercises:
        exercise["first_source_matches"] = first.get(exercise["normalised_name"], [])
        if exercise["first_source_matches"]:
            overlap.append((exercise["id"], exercise["name"], exercise["first_source_matches"]))

    loom_meta = load_video_metadata(RAW, "loom")
    youtube_meta = load_video_metadata(RAW, "youtube")
    video_uses = defaultdict(lambda: {"exercise_ids": set(), "day_ids": set(), "uses": 0})
    for program in programs:
        for day in program["days"]:
            for exercise in day["exercises"]:
                for video in ([exercise["video"]] if exercise["video"] else []) + exercise["more_videos"]:
                    entry = video_uses[(video["provider"], video["id"])]
                    entry["exercise_ids"].add(exercise["exercise_id"])
                    entry["day_ids"].add(day["id"])
                    entry["uses"] += 1
            for video in day["follow_along_videos"]:
                entry = video_uses[("youtube", video["id"])]
                entry["day_ids"].add(day["id"])
                entry["uses"] += 1
    videos = []
    for (provider, video_id), use in sorted(video_uses.items()):
        meta = (loom_meta if provider == "loom" else youtube_meta).get(video_id) or {}
        oembed = meta.get("oembed") or {}
        videos.append({
            "provider": provider,
            "id": video_id,
            "url": f"https://www.loom.com/share/{video_id}" if provider == "loom" else f"https://www.youtube.com/watch?v={video_id}",
            "kind": "exercise" if use["exercise_ids"] else "follow_along",
            "title": oembed.get("title"),
            "duration_s": round(oembed["duration"], 2) if isinstance(oembed.get("duration"), (int, float)) else None,
            "width": oembed.get("width"),
            "height": oembed.get("height"),
            "thumbnail_url": oembed.get("thumbnail_url"),
            "author_name": oembed.get("author_name"),
            "metadata_status": meta.get("status", "missing"),
            "metadata_error": meta.get("error") if meta else "no metadata file in raw/",
            "exercise_ids": sorted(use["exercise_ids"]),
            "day_ids": sorted(use["day_ids"]),
            "uses": use["uses"],
        })

    fetched = tree.manifest.get("records_fetched_between") or [tree.manifest["run_at"]]
    bundle = {
        "source": "mobility-bundle",
        "title": clean_title(plain(root)),
        "root_page_id": root_id,
        "source_url": tree.manifest["source_url"],
        "fetched_at": fetched[-1],
        "intro_source": intro,
        "programs": programs,
    }
    (SOURCE / "programs.json").write_text(json.dumps(bundle, indent=1, ensure_ascii=False) + "\n")
    (SOURCE / "exercises.json").write_text(json.dumps(exercises, indent=1, ensure_ascii=False) + "\n")
    (SOURCE / "videos.json").write_text(json.dumps(videos, indent=1, ensure_ascii=False) + "\n")
    write_report(SOURCE / "report.txt", bundle, exercises, videos, overlap, tree, program_problems, raw_check)
    days = sum(len(p["days"]) for p in programs)
    print(f"{len(programs)} programs, {days} days, {len(uses)} exercise entries, {len(exercises)} unique exercises, "
          f"{len(videos)} videos; {len(overlap)} exercises match the first source. See {SOURCE.relative_to(ROOT)}/report.txt")
    print("raw content not in the built days: " + ", ".join(f"{kind} {raw_check[kind]}" for kind in RAW_CHECK_KINDS))
    return 0


if __name__ == "__main__":
    sys.exit(main())
