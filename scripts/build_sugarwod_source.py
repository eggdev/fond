#!/usr/bin/env python3
"""Build the SugarWOD source (the Catalyst gym's programming) from its raw copy.

Reads only data/sources/sugarwod-catalyst/raw/sugarwod-raw.json (written in a
signed-in browser by scripts/sugarwod_crawl.js) and the hand-curated name list
data/sources/sugarwod-catalyst/exercise_names.json. It uses no network and
never changes the raw file. Writes into data/sources/sugarwod-catalyst/:

  workouts.json   every workout part, structured: format, blocks, items, and an
                  accounting of every description line
  exercises.json  the unique exercises that the workout parts combine
  report.txt      counts and everything the parser did not understand

This source stands alone. It does not refer to the project's other exercise
libraries. Fields whose names end in _source hold the gym's own words, verbatim.

Run:  python3 -I scripts/build_sugarwod_source.py [--raw FILE] [--out DIR] [--names FILE]
"""
import argparse
import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "sources" / "sugarwod-catalyst"
RAW_FILE = SOURCE / "raw" / "sugarwod-raw.json"
NAMES_FILE = SOURCE / "exercise_names.json"
ID_NAMESPACE = "sugarwod-catalyst"

LINE_ROLES = ("format", "block_label", "item", "set_spec", "rest", "note", "unparsed")
KINDS = ("warm_up", "strength", "conditioning", "accessory", "extra_work", "skill", "video", "other")
FORMAT_TYPES = ("for_time", "amrap", "emom", "intervals", "tabata", "max_effort", "sets_for_load",
                "rounds_for_quality", "not_timed", "unknown")
CATEGORIES = ("barbell", "dumbbell", "kettlebell", "gymnastics", "bodyweight", "monostructural", "machine",
              "band", "medicine_ball", "sandbag_sled_carry", "core", "mobility", "other")

# Characters that are not visible. A line made only of these and spaces is blank.
INVISIBLE_RE = re.compile(r"[\u200b\u200c\u200d\u2060\ufeff\ufe0f]")


# --- Small text helpers ------------------------------------------------------------

def is_blank(line: str) -> bool:
    return not INVISIBLE_RE.sub("", line).strip()


def description_lines(text: str) -> list[str]:
    """The non-blank lines of a description, each stripped of surrounding spaces."""
    return [line.strip() for line in (text or "").splitlines() if not is_blank(line)]


def tidy(text: str) -> str:
    """Spacing and invisible characters removed. Letters, digits and punctuation stay."""
    text = INVISIBLE_RE.sub("", text).replace("\xa0", " ")
    return re.sub(r"\s+", " ", text).strip()


def ascii_fold(text: str) -> str:
    text = (text.replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"')
            .replace("″", '"').replace("–", "-").replace("—", "-").replace("‒", "-").replace("−", "-")
            .replace("×", "x"))
    return unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", ascii_fold(text).lower()).strip("-")


def clock_seconds(text: str) -> int | None:
    """'1:30' -> 90, ':20' -> 20, '10:00' -> 600, '1:00:00' -> 3600."""
    match = re.fullmatch(r"(?:(\d{1,2}):)?(\d{0,3}):(\d\d)", text.strip())
    if not match:
        return None
    hours, minutes, seconds = match.group(1), match.group(2), match.group(3)
    return int(hours or 0) * 3600 + int(minutes or 0) * 60 + int(seconds)


TIME_UNIT = r"(?:seconds?|secs?|sec|s|minutes?|mins?|min|m(?=\s*(?:rest|$))|hours?|hrs?)"


def unit_seconds(amount: float, unit: str) -> int:
    unit = unit.lower()
    if unit.startswith("h"):
        return round(amount * 3600)
    if unit.startswith("m"):
        return round(amount * 60)
    return round(amount)


TIME_ANY_RE = re.compile(r"(\d{0,2}:\d\d(?::\d\d)?)|(\d+(?:\.\d+)?)\s*-?\s*(" + TIME_UNIT + r")\b", re.I)


def first_time(text: str) -> int | None:
    """The first time written in a text, as seconds."""
    match = TIME_ANY_RE.search(text)
    if not match:
        return None
    if match.group(1):
        return clock_seconds(match.group(1))
    return unit_seconds(float(match.group(2)), match.group(3))


def rest_range(text: str) -> tuple[int, int] | None:
    """'Rest 60-90 seconds' -> (60, 90); 'rest 1:30-2:00' -> (90, 120); 'Rest 2-3 min' -> (120, 180)."""
    match = re.search(r"(\d{0,2}:\d\d|\d+)\s*(?:-|–|to)\s*(\d{0,2}:\d\d|\d+)\s*(sec(?:ond)?s?|s\b|min(?:ute)?s?|m\b)?", text, re.I)
    if not match:
        return None
    unit = (match.group(3) or "").lower()

    def seconds(value: str) -> int:
        if ":" in value:
            return clock_seconds(value)
        return int(value) * 60 if unit.startswith("m") else int(value)
    if ":" not in match.group(1) + match.group(2) and not unit:
        return None
    low, high = seconds(match.group(1)), seconds(match.group(2))
    return (low, high) if 0 < low < high else None


def number(text: str) -> int | float:
    value = float(text)
    return int(value) if value.is_integer() else value


# --- Name normaliser ------------------------------------------------------------------

# Abbreviations, applied to whole words after lower-casing. Longer forms first.
ABBREVIATIONS = [
    ("c&j", "clean and jerk"), ("c+j", "clean and jerk"), ("l+r", ""),
    ("db", "dumbbell"), ("dbs", "dumbbell"), ("kb", "kettlebell"), ("kbs", "kettlebell"),
    ("bb", "barbell"), ("mb", "medicine ball"), ("medball", "medicine ball"), ("med", "medicine"),
    ("sa", "single arm"), ("dp", "devil press"), ("du", "double under"), ("dus", "double under"), ("su", "single under"),
    ("t2b", "toes to bar"), ("ttb", "toes to bar"), ("k2e", "knees to elbow"), ("kte", "knees to elbow"),
    ("c2b", "chest to bar"), ("ctb", "chest to bar"),
    ("hspu", "handstand push up"), ("hspus", "handstand push up"), ("shspu", "strict handstand push up"),
    ("hsw", "handstand walk"), ("hs", "handstand"),
    ("bmu", "bar muscle up"), ("rmu", "ring muscle up"), ("mu", "muscle up"), ("mus", "muscle up"),
    ("ohs", "overhead squat"), ("oh", "overhead"), ("s2oh", "shoulder to overhead"), ("stoh", "shoulder to overhead"),
    ("sto", "shoulder to overhead"), ("g2oh", "ground to overhead"), ("gtoh", "ground to overhead"),
    ("rdl", "romanian deadlift"), ("rdls", "romanian deadlift"), ("sdhp", "sumo deadlift high pull"),
    ("sdlhp", "sumo deadlift high pull"), ("dlhp", "deadlift high pull"),
    ("hpc", "hang power clean"), ("hsc", "hang squat clean"), ("hps", "hang power snatch"),
    ("hcj", "hang clean and jerk"), ("pc", "power clean"), ("sc", "squat clean"), ("pj", "push jerk"),
    ("pp", "push press"), ("fs", "front squat"), ("bs", "back squat"), ("btn", "behind the neck"),
    ("bbjo", "burpee box jump over"), ("bbj", "burpee box jump"), ("bj", "box jump"), ("bjo", "box jump over"),
    ("sb", "sandbag"), ("ez", "ez bar"), ("ghds", "ghd"), ("abmat", "abmat"), ("wb", "wall ball"),
    ("wallball", "wall ball"), ("wallballs", "wall ball"), ("wallwalk", "wall walk"), ("wallwalks", "wall walk"),
    ("pushup", "push up"), ("pushups", "push up"), ("pullup", "pull up"), ("pullups", "pull up"),
    ("situp", "sit up"), ("situps", "sit up"), ("chinup", "chin up"), ("chinups", "chin up"),
    ("stepup", "step up"), ("stepups", "step up"), ("stepover", "step over"), ("stepovers", "step over"),
    ("vup", "v up"), ("vups", "v up"), ("inchworm", "inch worm"), ("inchworms", "inch worm"),
    ("c2", "concept2"), ("assault", "assault"), ("airdyne", "air dyne"), ("dbl", "double"), ("dual", "double"),
    ("bentover", "bent over"), ("deadbug", "dead bug"), ("deadbugs", "dead bug"), ("thrus", "through"),
    ("thru", "through"), ("w", "with"), ("pushdown", "pushdown"), ("hamstrings", "hamstring"),
    ("kettlbell", "kettlebell"), ("handstnad", "handstand"), ("cleanz", "clean"), ("bulgatian", "bulgarian"),
    ("ovh", "overhead"), ("rev", "reverse"), ("gto", "ground to overhead"), ("empy", "empty"),
]
ABBREVIATION_MAP = dict(ABBREVIATIONS)

# Phrases that describe load or manner only. They move to the item's modifiers.
MODIFIER_PHRASES = [
    # Longer phrases first, so that 'easy pace' is not cut into 'easy' and 'pace'.
    (r"as (?:hard|fast|heavy) as possible", None),
    (r"(?:easy|moderate|hard|max|all out|sprint) effort", None),
    (r"build pace|workout pace|race pace|easy pace|moderate pace|hard pace", None),
    (r"with full recovery|full recovery", "full recovery"), (r"zone 2|steady zone|steady", None),
    (r"after each (?:sets?|rounds?|rest)", None), (r"perfect", "perfect"),
    (r"with (?:an )?empty (?:bar|barbell)", "empty barbell"), (r"empty (?:bar|barbell)s?", "empty barbell"),
    (r"alternating|alt", "alternating"), (r"unbroken|ub", "unbroken"),
    (r"light(?:er)?", "light"), (r"heavy|heavier", "heavy"), (r"slow", "slow"), (r"fast", "fast"),
    (r"easy", "easy"), (r"moderate", "moderate"), (r"hard", "hard"), (r"together", "together"),
    (r"synchro(?:nized)?", "synchro"), (r"building", "building"), (r"controlled", "controlled"),
    (r"tempo", "tempo"), (r"touch and go|tng", "touch and go"), (r"partner", "partner"),
    (r"(?:\d+\s+)?position", "position work"), (r"time trial", "time trial"),
]
TEMPO_RE = re.compile(r"\b(?:tempo\s*\(?\s*(\d{1,2}(?:[-.]\d{1,2}|[-.]x){2,3})\s*\)?|(\d{1,2}(?:-\d{1,2}|-x){2,3})\s*tempo)\b")

# Measure words. They tell how the item is counted, so they leave the name.
MEASURE_WORDS = {"calorie": "calories", "calories": "calories", "cal": "calories", "cals": "calories",
                 "meter": "distance", "meters": "distance", "metre": "distance", "metres": "distance",
                 "rep": "reps", "reps": "reps", "second": "time", "seconds": "time", "sec": "time",
                 "secs": "time"}

def singular(word: str) -> str:
    if len(word) <= 2 or word in {"press", "cross", "pass", "plus", "bus", "abs"} or word.endswith("ss"):
        return word
    if word.endswith("ies") and len(word) > 4:
        return word[:-3] + "y"
    if word.endswith(("ches", "shes", "sses", "xes", "zes")):
        return word[:-2]
    if word.endswith("s") and not word.endswith(("us", "is")):
        return word[:-1]
    return word


def normalise_name(name: str) -> tuple[str, list[str], str | None]:
    """Fold a written name into a lookup key.

    Returns (key, modifiers, measure). The key is lower case, singular, with
    abbreviations written out and load or manner words removed. 'Double DB Box
    Step Overs' -> 'double dumbbell box step over'.
    """
    text = ascii_fold(name).lower()
    modifiers, measure = [], None
    tempo = TEMPO_RE.search(text)
    if tempo:
        modifiers.append("tempo " + (tempo.group(1) or tempo.group(2)).replace(".", "-"))
        text = text[:tempo.start()] + " " + text[tempo.end():]
    text = re.sub(r"[`'\"*#]", "", text)
    text = text.replace("&", " & ").replace("+", " + ")
    text = re.sub(r"[-_/.,;:!?()\[\]{}|~]", " ", text)
    words = text.split()
    expanded = []
    for word in words:
        expanded.extend(ABBREVIATION_MAP.get(word, word).split())
    text = " " + " ".join(expanded) + " "
    for pattern, label in MODIFIER_PHRASES:
        regex = re.compile(r"(?<= )(?:" + pattern + r")(?= )")
        found = regex.search(text)
        if found:
            label = label or found.group(0)
            if label not in modifiers and not (label == "tempo" and any(m.startswith("tempo") for m in modifiers)):
                modifiers.append(label)
            text = regex.sub(" ", text)
    words = []
    for word in text.split():
        if word in MEASURE_WORDS:
            measure = measure or MEASURE_WORDS[word]
            continue
        if word in {"&", "+"}:
            word = "and"
        words.append(singular(word))
    # Drop filler words and stray counts at the edges ('of', 'and', 'with', 'Pendlay Rows - 4').
    edge_start = {"of", "and", "with", "then", "x", "a", "the", "on", "at", "distance", "max"}
    edge_end = {"of", "and", "with", "x", "a", "the", "for", "each", "per", "pace"}
    while words and (words[0] in edge_start or re.fullmatch(r"\d+(?:x\d+)?", words[0])):
        words.pop(0)
    while words and (words[-1] in edge_end or re.fullmatch(r"\d+(?:x\d+)?", words[-1])):
        words.pop()
    return " ".join(words), modifiers, measure


def token_key(key: str) -> str:
    """Word-order-free key: 'step up box' and 'box step up' give the same."""
    return " ".join(sorted(key.split()))


class Resolver:
    """Maps normalised names to exercise ids, from exercise_names.json."""

    def __init__(self, names: dict | None = None):
        names = names or {"exercises": {}, "names": {}}
        self.exercises = names.get("exercises", {})
        self.names = names.get("names", {})
        # {modifier: {exercise_id: variant_id}}: 'Alternating Devil Press' is the single arm devil press.
        self.modifier_variants = names.get("modifier_variants", {})
        # {key: {"exercise": id, "modifiers": [...]}}: a written name that is a variant of a more general exercise
        self.generic = names.get("generic_names", {})
        # {key: line role}: written text that is not an exercise ('M/F Teams =', '9 - The Month')
        self.not_exercise = names.get("not_exercise", {})
        self.doubtful = names.get("doubtful", [])
        by_tokens = defaultdict(set)
        for key, exercise_id in self.names.items():
            by_tokens[token_key(key)].add(exercise_id)
        self.by_tokens = {k: next(iter(v)) for k, v in by_tokens.items() if len(v) == 1}

    def resolve(self, key: str) -> str | None:
        if not key:
            return None
        if key in self.names:
            return self.names[key]
        return self.by_tokens.get(token_key(key))

    def equipment(self, exercise_id: str | None) -> list[str]:
        if not exercise_id:
            return []
        return self.exercises.get(exercise_id, {}).get("equipment", [])


# --- Quantities, loads and items --------------------------------------------------------

NUM = r"\d+(?:\.\d+)?"
DIST_UNITS = {"m": 1.0, "meter": 1.0, "meters": 1.0, "metre": 1.0, "metres": 1.0, "km": 1000.0, "k": 1000.0,
              "mi": 1609.344, "mile": 1609.344, "miles": 1609.344, "ft": 0.3048, "feet": 0.3048, "foot": 0.3048,
              "'": 0.3048, "yd": 0.9144, "yds": 0.9144, "yard": 0.9144, "yards": 0.9144}
DIST_UNIT = r"(?:meters?|metres?|miles?|mi|km|k|m|(?:feet|foot|ft)(?!\s*elevated)|yards?|yds?|')"
CAL_UNIT = r"(?:calories?|cals?)"
REP_UNIT = r"(?:reps?)"
SIDE_WORD = r"(?:side|arm|leg|hand|direction|way)s?"
UNIT_RE = r"(?P<unit>" + DIST_UNIT + "|" + CAL_UNIT + "|" + REP_UNIT + "|" + TIME_UNIT + r")"


def apply_unit(item: dict, value, unit: str | None, field_default: str = "reps") -> None:
    """Store a stated amount on the item in the field its unit names."""
    if unit is None:
        item[field_default] = value
        if field_default == "reps":
            item["measure"] = "reps"
        return
    low = unit.lower()
    if value is None:  # a unit without an amount: 'Max Calorie Row', '21-15-9 Calories'
        if low in DIST_UNITS or re.fullmatch(DIST_UNIT, low):
            item["measure"] = "distance"
        elif re.fullmatch(CAL_UNIT, low):
            item["measure"] = "calories"
        elif re.fullmatch(REP_UNIT, low):
            item["measure"] = "reps"
        else:
            item["measure"] = "time"
        return
    if low in DIST_UNITS or re.fullmatch(DIST_UNIT, low):
        item["distance_m"] = round(value * DIST_UNITS.get(low, 1.0), 1)
        item["distance_m"] = number(str(item["distance_m"]))
        item["distance_stated"] = {"value": value, "unit": "ft" if low == "'" else low}
        item["measure"] = "distance"
    elif re.fullmatch(CAL_UNIT, low):
        item["calories"] = value
        item["measure"] = "calories"
    elif re.fullmatch(REP_UNIT, low):
        item["reps"] = value
        item["measure"] = "reps"
    else:
        item["duration_s"] = unit_seconds(value, low)
        item["measure"] = "time"


LEAD_PATTERNS = [
    # 1RM, 3 Rep Max
    ("repmax", re.compile(r"^(\d+)\s*-?\s*(?:rep\s*max|rm)\b\s*", re.I)),
    # 135-pound (a load written first, as in the classic benchmark lists)
    ("pound", re.compile(r"^(\d+)(?:\s*/\s*(\d+))?\s*-?\s*(?:pounds?|lbs?\.?)\s+(?=[a-z])", re.I)),
    # 5L/5R
    ("lr", re.compile(r"^(\d+)\s*L\s*/\s*(\d+)\s*R\b\s*", re.I)),
    # 12/Side, 10/arm, 5 each side
    ("side", re.compile(r"^(" + NUM + r")\s*(?:/|per|each|ea\.?)\s*" + SIDE_WORD + r"\b\s*", re.I)),
    # 3×12–15, 4 x 6-8, 4 x :30–:45
    ("setsxrange", re.compile(r"^(\d+)\s*[x×]\s*(:?\d+(?::\d\d)?)\s*[-–]\s*(:?\d+(?::\d\d)?)\s*(reps?|sec(?:onds?)?|s\b)?\s*", re.I)),
    # 10x300m, 4×12, 3 x 10
    ("setsx", re.compile(r"^(\d+)\s*[x×]\s*(" + NUM + r")\s*" + UNIT_RE + r"?(?![a-z])\s*", re.I)),
    # 21-15-9
    ("scheme", re.compile(r"^(\d+(?:\s*[-–]\s*\d+){2,})\s*" + UNIT_RE + r"?(?![a-z])\s*", re.I)),
    # 15/12 Calorie, 500/400m
    ("mf", re.compile(r"^(?P<a>" + NUM + r")\s*" + UNIT_RE.replace("unit", "unit1") + r"?\s*/\s*(?P<b>" + NUM + r")\s*"
                      + UNIT_RE + r"?(?![a-z0-9])\s*", re.I)),
    # 8-10, 8–10 reps
    ("range", re.compile(r"^(\d+)\s*[-–]\s*(\d+)\s*" + UNIT_RE + r"?(?![a-z0-9:])\s*", re.I)),
    # :30–:45
    ("clockrange", re.compile(r"^(\d{0,2}:\d\d)\s*[-–]\s*(\d{0,2}:\d\d)\b\s*", re.I)),
    # :20, 1:00, 1:30
    ("clock", re.compile(r"^(\d{0,2}:\d\d)\b\s*(?:(?:sec(?:ond)?s?|min(?:ute)?s?)\b\.?\s*)?(?:of\s+)?", re.I)),
    # 200m, 1 Mile, 20 Second, 10 Cal, 100-calorie
    ("unit", re.compile(r"^(" + NUM + r")\s*-?\s*" + UNIT_RE + r"(?![a-z])\.?\s*(?:of\s+)?", re.I)),
    # Max
    ("max", re.compile(r"^max(?:imum)?\b\s*(?:" + UNIT_RE + r"(?![a-z])\s*)?", re.I)),
    # 5x (no number after the x)
    ("nx", re.compile(r"^(\d+)\s*[x×](?!\s*\d)\s*", re.I)),
    # 15
    ("reps", re.compile(r"^(?!(?:19|20)\d\d\b)(\d+)(?![\d:/.%])(?!(?:st|nd|rd|th)\b)\s*", re.I)),
]

TRAIL_PATTERNS = [
    ("xrange", re.compile(r"\s*[x×]\s*(\d+)\s*[-–]\s*(\d+)\s*(?:reps?)?(?:\s*(?:/|per|each)\s*(?:side|arm|leg))?$", re.I)),
    ("xtime", re.compile(r"\s*[x×]\s*(\d{0,2}:\d\d)$", re.I)),
    ("repmax", re.compile(r"\s*[-–:]?\s*(\d+)\s*-?\s*(?:rm|rep max)$", re.I)),
    ("count_word", re.compile(r"\s+(single|double|triple)s?$", re.I)),
    ("setsx_tail", re.compile(r"\s+(?:[x×]\s*)?(\d+)\s*[x×]\s*(\d+)\s*(?:reps?)?$", re.I)),
    ("x", re.compile(r"\s*[x×]\s*(\d+)\s*(?:reps?)?(?:\s*(?:/|per|each)\s*(?:side|arm|leg))?$", re.I)),
    ("x", re.compile(r"\s+[-–:]\s+(\d+)\s*(?:reps?)?$", re.I)),
    ("clock", re.compile(r"\s*(?:[-–:]|for)\s*(\d{0,2}:\d\d)$", re.I)),
    ("unit", re.compile(r"\s+(?:[-–:]\s*|for\s+)?(" + NUM + r")\s*-?\s*(?!s\.?$)" + UNIT_RE + r"\.?$", re.I)),
]

LOAD_UNIT = r"(?:lbs?|#|kgs?|pood|kg)"
LOAD_PAIR_RE = re.compile(
    r"^(?:(?P<count>\d)\s*x\s*)?(?P<m>" + NUM + r")\s*(?P<s1>'?s)?\s*(?P<u1>" + LOAD_UNIT + r")?\s*/\s*(?P<f>" + NUM
    + r")\s*(?P<s2>'?s)?\s*(?P<u2>" + LOAD_UNIT + r"|in|\"|ft)?\s*(?P<impl>(?:lb\s+)?(?:dbs?|kbs?|dumbbells?|kettlebells?))?$",
    re.I)
LOAD_ONE_RE = re.compile(r"^(?:(?P<count>\d)\s*x\s*)?(?P<v>" + NUM + r")\s*(?P<s>'?s)?\s*(?P<u>" + LOAD_UNIT + r"|in|\")$", re.I)
PERCENT_RE = re.compile(r"^@?\s*(\d+(?:\.\d+)?)\s*(?:[-–]\s*(\d+(?:\.\d+)?))?\s*%(?:\s*(?:of\s+)?(?:1\s*rm|max|1-rep max))?$", re.I)
SIDE_PAREN_RE = re.compile(r"^(?:(\d+)\s*)?(?:/|each|per|ea\.?)\s*(?:side|arm|leg|hand|direction|way)?s?$|^(\d+)\s*/\s*(\d+)$|^l\s*(?:\+|and|&)\s*r$|^each$|^left and right$", re.I)
# Words in brackets that change the movement: they join the name.
MOVE_WORDS = {"lateral", "facing", "bar facing", "strict", "kipping", "split", "sumo", "deficit", "supinated",
              "pronated", "overhead", "weighted", "db", "dbs", "kb", "kbs", "dumbbell", "dumbbells", "kettlebell",
              "barbell", "medball", "med ball", "single arm", "double", "standing only", "standing",
              "seated", "elevated", "banded", "step down", "top down", "hang", "high hang", "below knee",
              "from the floor", "power", "squat", "bodyweight"}
# Words in brackets that only describe load or manner.
MANNER_WORDS = {"light", "heavy", "heavier", "moderate", "easy", "hard", "unbroken", "alternating", "alt",
                "empty bar", "empty barbell", "with empty bar", "building", "build", "increasing", "together",
                "light/moderate", "moderate-heavy", "light to moderate", "touch and go", "slow", "fast",
                "controlled", "heavy, controlled", "as heavy as possible", "increasing weight",
                "increasing in weight", "weightless", "any style", "vested", "easy pace", "moderate pace"}


PACE_WORDS = {"mod": "moderate", "moderate": "moderate", "easy": "easy", "hard": "hard"}
PACE_RE = re.compile(r"(?:^|\s+)(?:at|@)\s+((?:an?\s+)?(?:easy|moderate|mod|hard|rpe\s*\d+(?:\s*-\s*\d+)?|workout pace|race pace|"
                     r"threshold|max effort|sprint pace|\d+%\s*effort|conversational pace|steady pace)\b.*)$", re.I)


def parse_load(text: str, equipment: list[str]) -> dict | None:
    """'95/65' -> lb pair; '50s/35s' -> lb per dumbbell; '2x50/35' -> two implements; '24/20' on a box -> height."""
    clean = ascii_fold(text).strip().rstrip(".").replace("|", "/")
    clean = re.sub(r"(^|/)\s*\+\s*", r"\1", clean)
    clean = re.sub(r"\s+", " ", clean)
    match = LOAD_PAIR_RE.match(clean)
    single = None if match else LOAD_ONE_RE.match(clean)
    if not match and not single:
        return None
    if match:
        male, female = number(match.group("m")), number(match.group("f"))
        units = " ".join(filter(None, [match.group("u1"), match.group("u2")])).lower()
        per_implement = bool(match.group("s1") or match.group("s2") or match.group("impl") or match.group("count"))
        count = int(match.group("count")) if match.group("count") else None
    else:
        male = female = number(single.group("v"))
        units = (single.group("u") or "").lower()
        per_implement = bool(single.group("s") or single.group("count"))
        count = int(single.group("count")) if single.group("count") else None
    if "in" in units.split() or '"' in units or ("box" in equipment and not re.search(r"lb|#|kg|pood", units)
                                                  and isinstance(male, int) and male <= 36):
        return {"height_in": {"male": male, "female": female}}
    if "ft" in units.split():
        return {"target_ft": {"male": male, "female": female}}
    unit = "kg" if "kg" in units else "pood" if "pood" in units else "lb"
    load = {"rx_male": male, "rx_female": female, "unit": unit}
    if per_implement or ({"dumbbell", "kettlebell"} & set(equipment) and male < 150):
        load["per_implement"] = True
    if count:
        load["implements"] = count
    return {"load": load}


def split_parentheses(text: str) -> tuple[str, list[str]]:
    """Remove bracketed parts (one level) and return them separately."""
    parts, depth, outside, current = [], 0, [], []
    for char in text:
        if char == "(":
            if depth == 0:
                current = []
            else:
                current.append(char)
            depth += 1
        elif char == ")" and depth:
            depth -= 1
            if depth == 0:
                parts.append("".join(current).strip())
                outside.append(" ")
            else:
                current.append(char)
        elif depth:
            current.append(char)
        else:
            outside.append(char)
    if depth:  # an unclosed bracket: keep its text as a part
        parts.append("".join(current).strip())
    return re.sub(r"\s+", " ", "".join(outside)).strip(), [p for p in parts if p]


def parse_quantity(text: str, item: dict) -> str:
    """Take the leading amount off an item text and store it. Returns the rest."""
    for kind, regex in LEAD_PATTERNS:
        match = regex.match(text)
        if not match:
            continue
        if kind == "repmax":
            item["rep_max"] = int(match.group(1))
            text = text[match.end():]
            text = re.sub(r"^max\b\s*", "", text, flags=re.I)
            return text
        if kind == "pound":
            value = int(match.group(1))
            item["load"] = {"rx_male": value, "rx_female": int(match.group(2)) if match.group(2) else value, "unit": "lb"}
            text = text[match.end():]
            return parse_quantity(text, item)
        if kind == "nx":
            item["reps"] = int(match.group(1))
            item["measure"] = "reps"
        elif kind == "lr":
            item["reps"] = int(match.group(1))
            item["measure"] = "reps"
            item["per_side"] = True
        elif kind == "side":
            item["reps"] = number(match.group(1))
            item["measure"] = "reps"
            item["per_side"] = True
        elif kind == "setsxrange":
            item["sets"] = int(match.group(1))
            item["reps_scheme"] = tidy(match.group(0))
            low, high = match.group(2), match.group(3)
            if ":" in low or ":" in high or (match.group(4) or "").lower().startswith("s"):
                to_s = lambda v: clock_seconds(v if ":" in v[1:] or v.startswith(":") else v + ":00") if ":" in v else int(v)
                item["duration_s_range"] = [to_s(low), to_s(high)]
                item["measure"] = "time"
            else:
                item["reps_range"] = [int(low), int(high)]
                item["measure"] = "reps"
        elif kind == "setsx":
            item["sets"] = int(match.group(1))
            item["reps_scheme"] = match.group(0).strip()
            apply_unit(item, number(match.group(2)), match.group("unit"))
        elif kind == "scheme":
            item["reps_scheme"] = re.sub(r"\s+", "", match.group(1))
            if match.group("unit"):
                apply_unit(item, None, match.group("unit"))
            else:
                item["measure"] = "reps"
        elif kind == "mf":
            unit = match.group("unit") or match.group("unit1")
            male, female = number(match.group("a")), number(match.group("b"))
            apply_unit(item, male, unit)
            field = {"distance": "distance_m", "calories": "calories", "time": "duration_s"}.get(item["measure"], "reps")
            female_value = female
            if field == "distance_m":
                female_value = number(str(round(female * DIST_UNITS.get(unit.lower(), 1.0), 1)))
            elif field == "duration_s":
                female_value = unit_seconds(female, unit)
            if male == female and unit is None:
                item["per_side"] = True  # '10/10 Single Arm Thrusters' is 10 each side
            else:
                item["male_female"] = {"field": field, "male": item[field], "female": female_value}
        elif kind == "range":
            low, high = int(match.group(1)), int(match.group(2))
            if low >= high:  # '10-8' is a scheme, not a range
                item["reps_scheme"] = f"{low}-{high}"
                item["measure"] = "reps"
            else:
                apply_unit(item, low, match.group("unit"))
                field = {"distance": "distance_m", "calories": "calories", "time": "duration_s"}.get(item["measure"], "reps")
                if field == "duration_s":
                    upper = unit_seconds(high, match.group("unit"))
                elif field == "distance_m":
                    # '25-50ft': the unit applies to both ends
                    upper = number(str(round(high * DIST_UNITS.get(match.group("unit").lower(), 1.0), 1)))
                else:
                    upper = high
                item[field + "_range"] = [item.pop(field), upper]
                item.pop("distance_stated", None)
        elif kind == "clock":
            item["duration_s"] = clock_seconds(match.group(1))
            item["measure"] = "time"
        elif kind == "clockrange":
            item["duration_s_range"] = [clock_seconds(match.group(1)), clock_seconds(match.group(2))]
            item["measure"] = "time"
        elif kind == "unit":
            apply_unit(item, number(match.group(1)), match.group("unit"))
        elif kind == "max":
            item["max"] = True
            if match.group("unit"):
                apply_unit(item, None, match.group("unit"))
        elif kind == "reps":
            item["reps"] = int(match.group(1))
            item["measure"] = "reps"
        text = text[match.end():]
        # A side marker right after the amount: '10/Side', '5 each side', '20 Per Arm'
        side = re.match(r"^(?:/|per|each|ea\.?)\s*(?:" + SIDE_WORD + r")?\b\s*", text, re.I)
        if side and (side.group(0).strip().startswith("/") is False or re.match(r"^/\s*" + SIDE_WORD, text, re.I)):
            if re.match(r"^(?:per|each|ea\.?)\s*(?:" + SIDE_WORD + r")\b|^/\s*" + SIDE_WORD, text, re.I):
                item["per_side"] = True
                text = text[side.end():]
        return text
    return text


def parse_trailing_quantity(text: str, item: dict) -> str:
    for kind, regex in TRAIL_PATTERNS:
        match = regex.search(text)
        if not match or match.start() == 0:
            continue
        if kind in ("x", "xrange") and re.search(r"(?:/|per|each)\s*(?:side|arm|leg)\s*$", match.group(0), re.I):
            item["per_side"] = True
        if kind == "setsx_tail":
            item["sets"], item["reps"], item["measure"] = int(match.group(1)), int(match.group(2)), "reps"
            item["reps_scheme"] = tidy(match.group(0)).lstrip("x× ")
        elif kind == "xrange":
            item["reps_range"] = [int(match.group(1)), int(match.group(2))]
            item["measure"] = "reps"
        elif kind == "xtime":
            item["duration_s"] = clock_seconds(match.group(1))
            item["measure"] = "time"
        elif kind == "repmax":
            item["rep_max"] = int(match.group(1))
        elif kind == "count_word":
            item["reps"] = {"single": 1, "double": 2, "triple": 3}[match.group(1).lower()]
            item["measure"] = "reps"
        elif kind == "x":
            item["reps"] = int(match.group(1))
            item["measure"] = "reps"
        elif kind == "clock":
            item["duration_s"] = clock_seconds(match.group(1))
            item["measure"] = "time"
        elif kind == "unit":
            apply_unit(item, number(match.group(1)), match.group("unit"))
        return text[:match.start()].strip()
    return text


def strip_side_words(text: str, item: dict) -> str:
    both = re.search(r"\s*\b(?:r\s*/\s*l|l\s*/\s*r|left\s*/\s*right|right\s*/\s*left|right\s+and\s+left|left\s+and\s+right)\b\.?", text, re.I)
    if both:
        item["per_side"] = True
        text = (text[:both.start()] + " " + text[both.end():]).strip()
    direction = re.search(r"\s*\b(?:(?:lateral|forward|backwards?|both\s+sides?)\s*/\s*)+(?:lateral|forward|backwards?|both\s+sides?)\b", text, re.I)
    if direction:
        item.setdefault("details_source", []).append(direction.group(0).strip())
        text = (text[:direction.start()] + " " + text[direction.end():]).strip()
    partner = re.search(r"\s*\b(?:for\s+)?each\s+(?:partner|person|athlete|team\s*mate)\b", text, re.I)
    if partner:
        item.setdefault("modifiers", []).append("each partner")
        text = (text[:partner.start()] + " " + text[partner.end():]).strip()
    side = re.search(r"[\s,\-–]+(left|right|l|r)$", text, re.I)
    if side and len(text[:side.start()].split()) >= 1:
        word = {"l": "left", "r": "right"}.get(side.group(1).lower(), side.group(1).lower())
        item.setdefault("modifiers", []).append(word + " side")
        text = text[:side.start()].strip()
    # '/Leg' marks per side only at the end of the name: 'Lunges/Leg', but not 'TTB/Leg Raises'.
    match = re.search(r"\s*(?:[-,]\s*)?/\s*(?:side|arm|leg|hand|direction|way)s?\b\.?(?=\s*$|\s*[,(@\-–]|\s+reps?\b)"
                      r"|\s*(?:[-,]\s*)?\b(?:each|per|ea\.?)\s+(?:side|arm|leg|hand|direction|way)s?\b\.?|\s+each$", text, re.I)
    if match:
        item["per_side"] = True
        text = (text[:match.start()] + " " + text[match.end():]).strip()
    return text


def resolve_name(name: str, item: dict, resolver: Resolver) -> None:
    key, modifiers, measure = normalise_name(name)
    item["name_source"] = name
    item["exercise_id"] = resolver.resolve(key)
    if item["exercise_id"] is None and key in resolver.generic:
        # 'Wide Grip Strict Pull Up': the strict pull up, with 'wide grip' kept as a modifier
        item["exercise_id"] = resolver.generic[key]["exercise"]
        item["generic_match"] = True
        modifiers = list(resolver.generic[key].get("modifiers", [])) + list(modifiers)
    if key == "single" and item.get("exercise_id") is None and (item.get("reps") or 0) >= 15 and "single-under" in resolver.exercises:
        item["exercise_id"] = "single-under"  # '60 Singles' is jump rope; lifting singles are few
    if item["exercise_id"] is None and re.search(r"\b(\w+) \1\b", key):
        key = re.sub(r"\b(\w+) \1\b", r"\1", key)  # 'Hollow Hold hold after each round'
        item["exercise_id"] = resolver.resolve(key)
    if item["exercise_id"] is None and key == "hang" and item.get("duration_s") and "reps" not in item:
        item["exercise_id"] = resolver.resolve("dead hang")  # ':15 Hang' is held on the bar; lift positions have no time
    for modifier in modifiers:
        variant = resolver.modifier_variants.get(modifier, {}).get(item["exercise_id"])
        if variant:
            item["exercise_id"] = variant
    item["key"] = key
    if item["exercise_id"] is None:
        item["unresolved"] = True
    if modifiers:
        item.setdefault("modifiers", [])
        item["modifiers"].extend(m for m in modifiers if m not in item["modifiers"])
    if measure == "calories" and "reps" in item and "calories" not in item:
        item["calories"] = item.pop("reps")  # '+10 Bike Cals': the number counts calories
        item["measure"] = "calories"
    if measure and "measure" not in item:
        item["measure"] = measure


def split_alternatives(name: str, resolver: Resolver) -> list[str]:
    """'Bar Muscle-Ups or Burpee Pull Ups' -> two names. 'Double or Single Unders' -> 'Double Unders', 'Single Unders'."""
    if not re.search(r"\bor\b|,|(?<=[a-z])/(?=[a-z])", name, re.I):
        return [name]
    if not re.search(r"\bor\b", name, re.I) and not re.search(r"(?<=[a-z])/(?=[a-z])", name, re.I):
        return [name]
    def known(text):
        return resolver.resolve(normalise_name(text)[0]) is not None

    if known(name):
        return [name]
    slash_only = not re.search(r"\bor\b", name, re.I)
    parts = [p.strip() for p in re.split(r"\s*,\s*(?:or\s+)?|\s+or\s+|(?<=[a-zA-Z])\s*/\s*(?=[a-zA-Z])", name, flags=re.I)]
    parts = [p for p in parts if p]
    if len(parts) < 2:
        return [name]
    pair_words = {"r", "l", "left", "right", "forward", "backward", "backwards", "toes", "shins", "up", "down", "in",
                  "out", "front", "back", "over", "under", "on", "off", "push", "pull", "lateral", "both", "side"}
    if slash_only and any(len(p.split()) == 1 and p.lower() in pair_words for p in parts):
        return [name]

    # Shared words: 'Double or Single Unders', 'Ring or Box Dips'
    last = parts[-1].split()
    if last and re.match(r"^:?\d", last[0]):
        last = last[1:]  # '20 Double or 40 Single Unders': the shared word is 'Unders', not 'Single Unders'
    if len(last) >= 2:
        for i, part in enumerate(parts[:-1]):
            if len(part.split()) == 1 and not known(part):
                parts[i] = part + " " + " ".join(last[1:])
    first = parts[0].split()
    if len(first) >= 2:
        for i, part in enumerate(parts[1:], start=1):
            if len(part.split()) == 1 and not known(part) and known(part + " " + first[-1]):
                parts[i] = part + " " + first[-1]
    if slash_only and not known(parts[0]):
        return [name]  # a slash between words that are not exercises is not a choice
    return parts


def merge_dose_into(item: dict, dose: dict, block: dict | None) -> None:
    """Copy the amounts of a dose line onto an item that has none."""
    for key, value in dose.items():
        if key in ("dose_source",) or key.startswith("_"):
            continue
        if key in ("modifiers", "details_source"):
            item.setdefault(key, [])
            for v in value:
                if v not in item[key]:
                    item[key].append(v)
        elif key == "load":
            item["load"] = {**value, **(item.get("load") or {})}
        elif key not in item:
            item[key] = value
    if "measure" not in item:
        for field, measure in (("reps", "reps"), ("reps_range", "reps"), ("duration_s", "time"),
                               ("duration_s_range", "time"), ("calories", "calories")):
            if field in item:
                item["measure"] = measure
                break
    if block is not None and dose.get("sets") and not (block["format"] or {}).get("sets"):
        block["format"] = {**(block["format"] or {}), "sets": dose["sets"]}
        block["format"].setdefault("type", "not_timed")


def has_amount_fields(item: dict) -> bool:
    return any(k in item for k in ("rep_max", "reps", "reps_range", "reps_scheme", "calories", "calories_range", "distance_m",
                                   "distance_m_range", "duration_s", "duration_s_range", "max", "sets"))


QUANTITY_FIELDS = ("rep_max", "reps", "reps_range", "reps_scheme", "sets", "calories", "calories_range", "distance_m",
                   "distance_m_range", "distance_stated", "duration_s", "duration_s_range", "max", "per_side",
                   "measure", "male_female", "load", "height_in")


def clean_name_start(text: str, item: dict) -> str:
    """Remove words before the name that are not part of it: '& 15 Wall Walks', '\"PERFECT\" Clean', '1.5 pood',
    '4in Deficit', '2-Legged'."""
    text = text.strip(" -–")
    if re.match(r"^p-bar\b", text, re.I):
        item.setdefault("modifiers", []).append("p-bar")  # '100 P-Bar Facing Burpees': the bar may be a parallette
    text = re.sub(r"^p-(?=[a-z])", "", text, flags=re.I)
    text = re.sub(r"\bez\s+pace\b", "easy pace", text, flags=re.I)
    text = re.sub(r"\bKBS\b", "Kettlebell Swings", text)  # '10 KBS' (KBS alone would fold to plain kettlebell)
    if re.match(r"^(?:max\s+)?effort\s+(?=\d+\s*minutes?\s+of)", text, re.I):
        item["max"] = True  # 'Max Effort 3 minutes of Wall Walks'
        text = re.sub(r"^(?:max\s+)?effort\s+", "", text, flags=re.I)
    if re.match(r"^max\s+(?:effort|distance)\s+", text, re.I):
        item["max"] = True  # 'Max Effort ...', '-Max Distance Handstand Walk'
        text = re.sub(r"^max\s+(?:effort|distance)\s+", "", text, flags=re.I)
    text = re.sub(r"^(?:&|and|or)\s+(?=\d)", "", text, flags=re.I)  # '(115/70) & 15 Wall Facing HSPU'
    text = re.sub(r"^[\"“]([^\"”]+)[\"”]$", r"\1", text.strip())  # '"Band Hip Hinges"'
    quoted = re.match(r"^[\"“]([^\"”]{1,15})[\"”]\s+(?=[a-z])", text, re.I)
    if quoted:
        # '"PERFECT" Clean', '"21's" Barbell Curls': a word in quotes says how, not which exercise
        item.setdefault("modifiers", []).append(quoted.group(1).lower().replace("'", ""))
        text = text[quoted.end():]
    pood = re.match(r"^(\d+(?:\.\d+)?)\s*-?\s*pood\s+(?=[a-z])", text, re.I)
    if pood:
        item["load"] = {"rx_male": number(pood.group(1)), "rx_female": number(pood.group(1)), "unit": "pood"}
        text = text[pood.end():]
    deficit = re.match(r"^(\d+)\s*(?:in\.?|inch(?:es)?|\")\s+(?=deficit\b)", text, re.I)
    if deficit:
        item.setdefault("details_source", []).append(f"{deficit.group(1)} in deficit")
        text = text[deficit.end():]
    text = re.sub(r"^(?:2|two)[\s-]+legged\s+", "", text, flags=re.I)
    return text


def read_mixed_bracket(part: str, item: dict, equipment: list[str]) -> str:
    """Read the pieces of a bracket that mixes amounts: '10/10-50/35' (per side, then load), '50/35, alt arms',
    '50/35x1' (one dumbbell). Gives back the pieces it could not read."""
    pieces = [p for p in re.split(r"\s*[,;]\s*|\s+-\s+|(?<=\d)\s*-\s*(?=\d+\s*/)", part.strip()) if p.strip()]
    if len(pieces) == 1 and not re.search(r"\d\s*x\s*\d$", pieces[0], re.I):
        return part
    if re.match(r"^\s*(?:mod|modified|scaled?|beg|beginner|int|intermediate|adv|advanced|rx|women|men|f|m)\b", part, re.I):
        return part  # '(mod - 5/5)': the amounts of another version, not of this item
    left = []
    for piece in pieces:
        low = ascii_fold(piece).lower().strip().rstrip(".")
        count = re.fullmatch(r"(.+?)\s*x\s*(\d)", low)
        loaded = parse_load(count.group(1) if count else low, equipment)
        side = re.fullmatch(r"(\d+)\s*/\s*(\d+)", low)
        if side and side.group(1) == side.group(2) and (item.get("reps") in (None, int(side.group(1)), 2 * int(side.group(1)))) \
                and not ("load" in item or loaded and "load" in loaded and loaded["load"]["rx_male"] != loaded["load"]["rx_female"]):
            item["per_side"] = True
            item["reps"] = int(side.group(1))
            item.setdefault("measure", "reps")
        elif loaded and not any(k in item for k in loaded):
            if count and "load" in loaded:
                loaded["load"]["implements"] = int(count.group(2))
                loaded["load"]["per_implement"] = True
            item.update(loaded)
        elif low in {"alt arms", "alt", "alternating", "alternating arms", "alt. arms", "alt legs", "alternating legs"}:
            item.setdefault("modifiers", [])
            if "alternating" not in item["modifiers"]:
                item["modifiers"].append("alternating")
        elif SIDE_PAREN_RE.match(low):
            item["per_side"] = True
        else:
            left.append(piece.strip())
    if len(left) == len(pieces):
        return part
    return ", ".join(left)


def parse_one_item(text: str, resolver: Resolver) -> dict | None:
    """Parse an item text without '+' joins. Returns None when no name is left."""
    item: dict = {}
    text = re.sub(r"\b[wW]/\s*", "with ", text.strip().strip(",;").strip())
    text = re.sub(r"^[+&|/’'\s]+(?=\S)", "", text)
    text = re.sub(r"(?<![\d.])1\s*(?:&|and)\s*(?:a\s+)?(?:1/4|¼|quarter)\s*", "one and a quarter ", text, flags=re.I)
    text = re.sub(r"^(\d+)\s*x\s*(?=one and a quarter)", r"\1 ", text)
    text = re.sub(r"(?:¼|\b1/4)\s*", "quarter ", text)
    # Footnote marks on the name: 'Wallwalks*'
    text = re.sub(r"\*+", "", text).strip()
    text = text.replace("[", "(").replace("]", ")")
    text = re.sub(r"(?<=\d)\s*\|\s*(?=\d)", "/", text)  # '50|40 Calories' is male/female, like '50/40'
    text = re.sub(r"(?<=\d)[’‘]", "'", text)  # "150’ Sled Push": feet
    text = re.sub(r"^max\s+(?=\d)", "Max ", text, flags=re.I)
    text = clean_name_start(text, item)
    sets_side = re.match(r"^(\d+)\s*[x×]\s*(\d+)\s*/\s*(\d+)\s+(?=[a-z])", text, re.I)
    if sets_side and sets_side.group(2) == sets_side.group(3):
        # '3x12/12 Banded Strict Press': sets of 12 each side
        item.update({"sets": int(sets_side.group(1)), "reps": int(sets_side.group(2)), "per_side": True, "measure": "reps"})
        text = text[sets_side.end():]
    lead = re.match(r"^([1-9])\s+(?=\d+\s*(?:ft|m|meters?|cal\w*|')?\s+[a-z])", text, re.I)
    if lead:
        text = text[lead.end():]  # '1 250 Meter Row', '3 15 T2B': a list number, then the amount
    if re.match(r"^max\s+\d", text, re.I):
        item["max"] = True  # 'Max 50ft Shuttle Runs in remaining time'
        text = text[4:]
    sets_time = re.match(r"^(\d+)\s*[x×]\s*(?:(\d{0,2}):(\d\d)\b(?!\s*[-–])|(\d+)\s*-?\s*sec(?:ond)?s?\b)\s*", text, re.I)
    if sets_time:
        # '3x1:00 Plank/side', '3x30-sec Deadbug Hold', '3x :30 Crossovers': sets of a time
        item["sets"] = int(sets_time.group(1))
        item["duration_s"] = (int(sets_time.group(2) or 0) * 60 + int(sets_time.group(3))) if sets_time.group(3) else int(sets_time.group(4))
        item["measure"] = "time"
        text = text[sets_time.end():]
    sets_complex = re.match(r"^(\d+)\s*[x×]\s*(?=1-1-2\b)", text)
    if sets_complex:
        item["sets"] = int(sets_complex.group(1))  # '10x1-1-2 DB Bench Press': 1-1-2 is part of the name
        text = text[sets_complex.end():]
    side_time = re.match(r"^(\d{0,2}:\d\d)\s*/\s*\1\b\s*", text)
    if side_time:
        item["duration_s"] = clock_seconds(side_time.group(1))  # ':45/:45 Couch Stretch': each side
        item["measure"] = "time"
        item["per_side"] = True
        text = text[side_time.end():]
    slash_scheme = re.match(r"^(\d+(?:\s*/\s*\d+){2,})\s+(?=[a-z])", text, re.I)
    dot_scheme = re.match(r"^(\d+(?:\.\d+){2,})\s+(?=[a-z])", text, re.I)
    x_scheme = re.match(r"^(\d+(?:\s*-\s*\d+){2,})\s*[x×]\s+(?=[a-z])", text, re.I)
    if slash_scheme or dot_scheme or x_scheme:
        # '9/15/21 Thrusters', '3.3.3 Ring Muscle Ups', '15-10-5 x Hammer Curls': a rep scheme
        found = slash_scheme or dot_scheme or x_scheme
        item["reps_scheme"] = re.sub(r"\s*[/.]\s*|\s+", "-", found.group(1)) if not dot_scheme else found.group(1)
        item["measure"] = "reps"
        text = text[found.end():]
    sets_of = re.match(r"^(\d+)\s*sets?\s+of\s+(?=[a-z])", text, re.I)
    if sets_of and not re.match(r"^\d+\s*sets?\s+of\s+(?:heavy\s+)?(?:singles?|doubles?|triples?)\b", text, re.I):
        item["sets"] = int(sets_of.group(1))  # '3 Sets of Barbell Bicep Curl 21s'
        text = text[sets_of.end():]
    minutes_of = re.match(r"^(\d+)\s*(?:minutes?|mins?)\s+of\s+(?=[a-z])", text, re.I)
    if minutes_of:
        # '1 minute of Wall Walks': the exercise for that time
        item["duration_s"] = int(minutes_of.group(1)) * 60
        item["measure"] = "time"
        text = text[minutes_of.end():]
    accumulate = re.match(r"^(?:accumulate|complete|perform)\s+(?=\d|:\d|max\b)", text, re.I)
    if accumulate:
        if accumulate.group(0).lower().startswith("accumulate"):
            item.setdefault("modifiers", []).append("accumulate")
        text = text[accumulate.end():]
    text, parens = split_parentheses(text)
    text = clean_name_start(text, item)
    explained = re.search(r"\s*=\s*(round\s*\d+)\s*$", text, re.I)
    if explained and re.search(r"[a-z]", text[:explained.start()], re.I):
        item["label_source"] = explained.group(1).title()  # '10 swings = Round 1'
        text = text[:explained.start()]
    text = re.sub(r"\s+(?:-\s*)?(?:buy[\s-]*in|cash[\s-]*out)\s*$|^(?:buy[\s-]*in|cash[\s-]*out)\s+(?=\d)", "", text, flags=re.I)  # '2000m Row - Buy In'
    for pattern, modifier in ((r"\s+-\s*building(?:\s+over\s+sets)?\s*$", "building"), (r"\s+[-–]\s*alternating\s+arms\s*$", "alternating"),
                              (r"\s+until\s+(?:\d{1,2}:\d\d\s+)?(?:clock\s+)?expires\s*$", "until the clock expires"),
                              (r",\s*(?:light|moderate|heavy)\s+load\s*$", "load as written"),
                              (r"\s+(?:each\s+person\s+)?after\s+last\s+\w+\s*$", "after the last piece"),
                              (r"\s+while\s+partner\s+works\s*$", "while partner works"), (r"\s+-\s*drop\s+bar\.?\s*$", "drop the bar"),
                              (r"(?<!after)\s+each\s+round\s*$", "added each round"), (r"\s+to\s+rpe\s*\d+\s*$", "to RPE"),
                              (r"(?<=\w)\s+(?:in\s+)?remaining\s+time\s*$", "in remaining time")):
        found = re.search(pattern, text, re.I)
        if found:
            item.setdefault("modifiers", []).append(modifier if modifier != "load as written" else found.group(0).strip(" ,").lower())
            if modifier == "added each round":
                item.setdefault("details_source", []).append(tidy(text[:found.start()].split()[0]) + " more each round")
            text = text[:found.start()]
    rest_tail = re.search(r"\s*/\s*:?(\d+)\s*(?:sec(?:ond)?s?|s)?\s*rest\s*$", text, re.I)
    if rest_tail:
        item.setdefault("details_source", []).append(f"{rest_tail.group(1)} sec rest")  # '300m Run Moderate/45 Rest'
        text = text[:rest_tail.start()]
    pace = re.search(r"\s*(?:@|\bat)\s*(~?\d+\+?\s*(?:rpm|cadence|watts?)\b.*)$", text, flags=re.I)
    if pace:
        # ':30 at 70+ RPM', '0:30 Sprint @ 110+ RPM': a pace target, kept as a manner word
        item.setdefault("modifiers", []).append(re.sub(r"\s+", " ", tidy(pace.group(1))).strip(" .").lower())
        text = text[:pace.start()]
    # '@ 75%', '@ 135/95', '@ RPE 8'
    at_parts = []
    at = re.search(r"\s*@\s*(.+)$", text) or re.search(r"\s+at\s+(~?\d+(?:\.\d+)?\s*(?:[-–]\s*\d+(?:\.\d+)?)?\s*\+?\s*%.*)$", text, re.I)
    if at:
        at_parts.append(at.group(1).strip())
        text = text[:at.start()].strip()
    max_reps = re.search(r"\bmax(?:imum)?\s+(?:unbroken\s+)?(?:reps?|set)\b(?:\s+of)?", text, re.I)
    if max_reps:
        item["max"] = True
        text = (text[:max_reps.start()] + " " + text[max_reps.end():]).strip()
    attempts = re.search(r"\s*(?:\bor\b|/)\s*attempts?\b", text, re.I)
    if attempts:
        item.setdefault("modifiers", []).append("attempts count")
        text = (text[:attempts.start()] + " " + text[attempts.end():]).strip()
    comma_load = re.search(r",\s*(\d+(?:\.\d+)?)(?:\s*/\s*(\d+(?:\.\d+)?))?\s*-?\s*(lb\.?|lbs\.?|pounds?|kg|pood|in\.?|inch(?:es)?|\"+|″)\s*(barbell|ball|box|dumbbells?|kettlebells?)?\s*$", text, re.I)
    if comma_load:
        value = number(comma_load.group(1))
        other = number(comma_load.group(2)) if comma_load.group(2) else value
        if re.match(r"in|\"|″", comma_load.group(3), re.I):
            item["height_in"] = {"male": value, "female": other}
        else:
            unit = comma_load.group(3).lower()
            item["load"] = {"rx_male": number(comma_load.group(1)), "rx_female": number(comma_load.group(2) or comma_load.group(1)),
                            "unit": "kg" if unit == "kg" else "pood" if unit == "pood" else "lb"}
        text = text[:comma_load.start()].strip()
    text = re.sub(r"\s+(?:for\s+the\s+day|-\s+this\s+is\s+.*|today)\.?$", "", text, flags=re.I)
    weight_n = re.search(r",\s*(weight\s*\d+)\s*$", text, re.I)
    if weight_n:
        # '10 thrusters, weight 1' (Open workouts): the load is given by a separate line for 'weight 1'
        item.setdefault("details_source", []).append(weight_n.group(1).lower())
        text = text[:weight_n.start()].strip()
    # '24" box jump, 30 reps' (the benchmark style): the reps come last, a box height first.
    tail_reps = re.search(r",\s*(\d+)\s*reps?\.?$", text, re.I)
    if tail_reps and re.search(r"[a-z]", text[:tail_reps.start()], re.I):
        item["reps"] = int(tail_reps.group(1))
        item["measure"] = "reps"
        text = text[:tail_reps.start()].strip()
    height = re.match(r"^(\d{2})(?:\s*/\s*(\d{2}))?\s*(?:\"|″|''|in\.?\b|inch(?:es)?\b)\s*(?=[a-z][^(]*\b(?:box|jump|step))", text, re.I)
    if height:
        item["height_in"] = {"male": int(height.group(1)), "female": int(height.group(2) or height.group(1))}
        text = text[height.end():]
    reps_at_height = re.search(r"\s+at\s+(\d{2})(?:\s*/\s*(\d{2}))?\s*(?:\"|″|in\.?|inch(?:es)?)\s*$", text, re.I)
    if reps_at_height:
        item["height_in"] = {"male": int(reps_at_height.group(1)), "female": int(reps_at_height.group(2) or reps_at_height.group(1))}
        text = text[:reps_at_height.start()].strip()
    # '50% of Max Ring Muscle Ups': a share of the athlete's own max reps, not a load
    share = re.match(r"^(\d+)\s*%\s*of\s+(?:your\s+|week\s*\d+'?s?\s+)?max(?:imum)?\s+(?:effort\s+)?(?:reps?\s+(?:of\s+)?)?", text, re.I)
    if share:
        item["percent_of_max_reps"] = int(share.group(1))
        text = text[share.end():]
    # '1 Unbroken Set of Wall Walks', '1 Unbroken of Wall Walks': one set, not one rep
    one_set = re.match(r"^(\d+)\s+unbroken\s+(?:sets?\s+)?of\s+", text, re.I)
    if one_set:
        item["sets"] = int(one_set.group(1))
        item.setdefault("modifiers", []).append("unbroken")
        text = text[one_set.end():]
    find = re.match(r"^(?:find|establish|test|hit|build(?:ing)?\s+(?:up\s+)?to|work(?:ing)?\s+(?:up\s+)?to)\s+(?:a|an|your|the)?\s*"
                    r"(?:(?:heavy|technical|touch[\s-]*and[\s-]*go|tng)\s+)*(?:(\d+)\s*-?\s*(?:rm|rep\s*max)\s+|(single|double|triple)\s+|set\s+of\s+(\d+)\s+)?"
                    r"(?:of\s+|for\s+|in\s+)?(?:the\s+)?", text, re.I)
    if find and find.end() > 0:
        if find.group(1) or find.group(3):
            item["rep_max"] = int(find.group(1) or find.group(3))
        elif find.group(2):
            item["rep_max"] = {"single": 1, "double": 2, "triple": 3}[find.group(2).lower()]
        text = text[find.end():]
        tail = re.search(r"\s+(single|double|triple)\.?$", text, re.I)
        if tail:
            item["rep_max"] = {"single": 1, "double": 2, "triple": 3}[tail.group(1).lower()]
            text = text[:tail.start()]
        item.setdefault("rep_max", 1) if not item.get("rep_max") and re.search(r"\bheavy\b", find.group(0), re.I) else None
    text = parse_quantity(text, item)
    arrow = re.match(r"^\s*(?:→|->)\s*(\d+)\s*%\s*\+?\s*(?:effort)?\s*$", text)
    if arrow:
        # '5:00–10:00 → 70%': from minute 5 to minute 10 at 70% effort
        item.setdefault("modifiers", []).append(f"{arrow.group(1)}% effort")
        if item.get("duration_s_range") and item["duration_s_range"][0] < item["duration_s_range"][1]:
            start, end = item.pop("duration_s_range")
            item["duration_s"] = end - start
            item.setdefault("details_source", []).append(f"from {start // 60}:{start % 60:02d} to {end // 60}:{end % 60:02d}")
        text = ""
    text = clean_name_start(text.strip(), item)
    verb = re.match(r"^(?:complete|perform|accumulate|do)\s+(?=\d|max)", text, re.I)
    if verb and has_amount_fields(item):
        inner: dict = {}
        rest_text = parse_quantity(text[verb.end():], inner)
        for key, value in inner.items():
            item.setdefault(key, value)
        text = rest_text
    dash_tail = re.search(r"\s+[-–]\s+(\d+)\s*[x×]\s*(\d+)(?:\s*[-–]\s*(\d+))\s*$", text)
    if dash_tail and not has_amount_fields(item):
        item["reps_scheme"] = re.sub(r"\s+", "", dash_tail.group(0).strip(" -–"))
        # 'Feet-Elevated Pike Push-Ups – 3x8-10': sets and reps after a dash
        item["sets"] = int(dash_tail.group(1))
        if dash_tail.group(3):
            item["reps_range"] = [int(dash_tail.group(2)), int(dash_tail.group(3))]
        else:
            item["reps"] = int(dash_tail.group(2))
        item["measure"] = "reps"
        text = text[:dash_tail.start()]
    had_lead = has_amount_fields(item)
    if not had_lead:
        text = parse_trailing_quantity(text, item)
    elif not any(k in item for k in ("reps", "reps_range", "duration_s", "calories", "distance_m")):
        # '1-1-2 DB Bench x10': a scheme first, the reps at the end
        for kind, regex in TRAIL_PATTERNS:
            match = regex.search(text) if kind in ("setsx_tail", "xrange", "xtime", "x") else None
            if match and match.start() > 0:
                text = parse_trailing_quantity(text, item)
                break
    text = strip_side_words(text, item)
    within = re.search(r"\s+in\s+(\d+)\s*(?:minutes?|mins?|min)\b\.?$", text, re.I)
    if within and item.get("max") and "duration_s" not in item:
        # 'Max Rope Climbs in 3 Minutes': as many as possible in that time
        item["duration_s"] = int(within.group(1)) * 60
        text = text[:within.start()].strip()
    remaining = re.search(r"\s*\b(?:in|for)\s+(?:the\s+)?remaining\s+time\b", text, re.I)
    if remaining:
        item.setdefault("modifiers", []).append("in remaining time")
        text = (text[:remaining.start()] + " " + text[remaining.end():]).strip()
    pace = PACE_RE.search(text)
    if pace:
        words = [w.strip() for w in re.split(r",", pace.group(1)) if w.strip()]
        item.setdefault("modifiers", []).append(PACE_WORDS.get(words[0].lower(), words[0].lower()))
        if len(words) > 1:
            item.setdefault("details_source", []).append(", ".join(words[1:]))
        text = text[:pace.start()].strip()
    # Load written after the name without brackets: 'Thrusters 95/65', 'Deadlift 225/155#'
    loose_load = re.search(r"\s+(\+?\d+\s*(?:'?s)?\s*[/|]\s*\+?\d+\s*(?:'?s)?\s*(?:lbs?|#|kg)?)$", text, re.I)
    if loose_load:
        parens.insert(0, loose_load.group(1))
        text = text[:loose_load.start()].strip()
    text = text.strip(" -–:,.")
    alternatives_text, details, moves, manner = [], [], [], []
    for part in parens:
        low = ascii_fold(part).lower().strip().rstrip(".")
        if re.match(r"^or\b", low):
            alternatives_text.extend(split_alternatives(re.sub(r"^or\s+", "", part.strip(), flags=re.I), resolver))
        elif SIDE_PAREN_RE.match(low) and not (SIDE_PAREN_RE.match(low).group(2) and
                                                SIDE_PAREN_RE.match(low).group(2) != SIDE_PAREN_RE.match(low).group(3)):
            item["per_side"] = True
            m = SIDE_PAREN_RE.match(low)
            if m.group(1) and "reps" not in item:
                item["reps"] = int(m.group(1))
                item["measure"] = "reps"
            elif m.group(1) and item.get("reps") == 2 * int(m.group(1)):
                item["reps"] = int(m.group(1))  # '14 Single Arm Rows (7 each side)': 14 in total, 7 per side
            if m.group(2) and item.get("reps") == 2 * int(m.group(2)):
                item["reps"] = int(m.group(2))  # '12 ... (6/6)': 12 in total, so 6 per side
        elif PERCENT_RE.match(low):
            at_parts.append(part)
        elif low == "split" and not re.search(r"jerk|squat|lunge|stance", text, re.I):
            manner.append("split between partners")  # '100 Burpee Over Bar (split)'
        elif low in MOVE_WORDS:
            moves.append(part)
        elif low in MANNER_WORDS:
            manner.append(low)
        elif re.fullmatch(r"(\d+\s*)?(each|per)\s+(side|arm|leg)s?(\s*\d+)?", low):
            item["per_side"] = True
        elif (re.fullmatch(r"(?:\d{0,2}:\d\d|:?\d+\s*(?:seconds?|secs?|sec|s))(?:\s*(?:hold|each|per side|/side))?", low)
              and not has_amount_fields(item)):
            # 'Ring Row Hold (:25 sec)': the time of the hold
            clock = re.match(r"(\d{0,2}):(\d\d)", low)
            item["duration_s"] = (int(clock.group(1) or 0) * 60 + int(clock.group(2))) if clock else int(re.match(r"\d+", low).group(0))
            item["measure"] = "time"
            if re.search(r"each|side", low):
                item["per_side"] = True
        else:
            details.append(part)
    if not text:
        if moves:
            text = " ".join(moves)
            moves = []
        elif any(k in item for k in ("reps", "reps_range", "calories", "calories_range", "distance_m",
                                       "distance_m_range", "duration_s", "duration_s_range", "max")):
            # An amount with no name ('400m at Moderate'): the block label may name the exercise.
            item.update({"name_source": "", "exercise_id": None, "key": "", "unresolved": True})
            for word in manner:
                item.setdefault("modifiers", []).append(word)
            for part in at_parts:
                plain = re.fullmatch(r"~?(\d+(?:\.\d+)?)\s*(?:[-–]\s*(\d+(?:\.\d+)?))?\s*%(?:\s*(?:of\s+)?(?:your\s+)?(?:1\s*rm|1rm|max))?",
                                     ascii_fold(part).strip().lower())
                if plain and "load" not in item and ("reps" in item or "reps_range" in item):
                    item["load"] = {"percent": number(plain.group(1))}  # '1 Set: 4-6 Reps @ 75%'
                    if plain.group(2):
                        item["load"]["percent_max"] = number(plain.group(2))
            if details:
                item["details_source"] = details
            return item
        else:
            return None
    early_level = re.search(r"\s*\bfor\s+(?:adv|advanced|rx|scaled|intermediate|beginners?)\b", text, re.I)
    if early_level:
        item.setdefault("modifiers", []).append(early_level.group(0).strip().lower())  # '(or 20 Bar Muscle-Ups for ADV)'
        text = (text[:early_level.start()] + " " + text[early_level.end():]).strip()
    if text.strip().lower() in {"at", "@"}:
        text = ""  # 'Round 1 = 15 Reps at 135/95': the load is read, no name is left
    text = re.sub(r"^(?:on|at|of|x|or|&)\s+(?=\S)", "", text, flags=re.I)  # 'Max Calorie on Row', '& 9 Wall Walks'
    if (any(re.search(r"\b(?:dumbbells?|dbs?)\b", p, re.I) for p in parens) and not re.search(r"\b(?:dumbbells?|db|kettlebell|kb|barbell|bb)\b", text, re.I)
            and resolver.resolve(normalise_name(text)[0]) is None and resolver.resolve(normalise_name("dumbbell " + text)[0])):
        text = "Dumbbell " + text  # '10 Front Rack Forward Lunges (per leg - dumbbells)'
    names = split_alternatives(text, resolver)
    main_name = " ".join(moves + [names[0]]) if moves else names[0]
    resolve_name(main_name, item, resolver)
    if item.get("per_side") and resolver.modifier_variants.get("per side", {}).get(item.get("exercise_id")):
        # '12/Side Heavy DB Rows': one side at a time is the single arm row
        item["exercise_id"] = resolver.modifier_variants["per side"][item["exercise_id"]]
    with_tail = re.search(r"\s+with\s+.+$", main_name, re.I)
    if item.get("exercise_id") is None and with_tail and resolver.resolve(normalise_name(main_name[:with_tail.start()])[0]):
        # 'Wall Walks with 2 Shoulder Taps at the Top': the exercise, and how it is done
        modifiers_before = list(item.get("modifiers", []))
        item.pop("unresolved", None)
        resolve_name(main_name[:with_tail.start()], item, resolver)
        item["modifiers"] = modifiers_before + [m for m in item.get("modifiers", []) if m not in modifiers_before]
        if not item["modifiers"]:
            item.pop("modifiers")
        details.append(with_tail.group(0).strip())
    for word in manner:
        word = {"empty bar": "empty barbell", "with empty bar": "empty barbell", "alt": "alternating"}.get(word, word)
        item.setdefault("modifiers", [])
        if word not in item["modifiers"]:
            item["modifiers"].append(word)
    equipment = resolver.equipment(item["exercise_id"])
    for part in list(details):
        loaded = parse_load(part, equipment)
        if loaded and not any(k in item for k in loaded):
            item.update(loaded)
            details.remove(part)
            continue
        left = read_mixed_bracket(part, item, equipment)
        if left != part:
            details.remove(part)
            if left:
                details.append(left)
        elif re.fullmatch(r"rpe\s*\d+(?:\s*-\s*\d+)?|\d+(?:\s*-\s*\d+)?\s*rpe", ascii_fold(part).lower()):
            item.setdefault("modifiers", []).append(ascii_fold(part).upper().replace("RPE", "RPE ").replace("  ", " ").strip())
            details.remove(part)
    for part in at_parts:
        low = ascii_fold(part).lower()
        percent = re.match(r"^~?(\d+(?:\.\d+)?)\s*(?:[-–=]\s*(\d+(?:\.\d+)?))?\s*\+?\s*(?:%|(?=\s*of\s+\d*\s*(?:rm|rep)))", low)
        loaded = parse_load(part, equipment)
        if percent and re.search(r"^\s*(?:effort|pace|speed|intensity|of\s+(?:max\s+)?(?:effort|pace|speed|heart\s*rate))\b|\bftp\b|\bhr\b", low[percent.end():]):
            # '500m Row @ 90% effort', '@ 60-65% FTP': how hard, not a load
            item.setdefault("modifiers", []).append(re.sub(r"\s+", " ", low.strip()))
        elif percent and re.match(r"\s*(?:heavier|lighter|more|less|up|down)\b", low[percent.end():]):
            # '@ 5% heavier than last week': a change from another load, not a share of the 1RM
            details.append("@ " + part)
        elif percent and re.search(r"\bmax(?:imum)?\s+(?:effort|reps?|set)|\bnumber\b|\bmax\s+(?:unbroken|reps)|of\s+(?:your\s+)?reps",
                                 low[percent.end():]):
            # '35% of week 1 max effort number': a share of max reps, not a load
            item["percent_of_max_reps"] = number(percent.group(1))
            details.append("@ " + part)
        elif percent and re.match(r"of\s+(?!.*\b(?:1\s*-?\s*rm|max(?:imum)?|one[\s-]*rep[\s-]*max|\d+\s*-?\s*rm|\d+\s*-?\s*rep\s*max)\b)",
                                  low[percent.end():].strip()):
            # '@70% of Complex Weight', '% of the heavy triple': a share of another weight, not of the 1RM.
            # '@90-100% of Mile Pace', '~75% of sprint': how hard, a manner word
            if re.search(r"\b(?:pace|watts?|effort|speed|sprint|heart\s*rate|ftp)\b", low[percent.end():]):
                item.setdefault("modifiers", []).append(re.sub(r"\s+", " ", low.strip()))
            else:
                details.append("@ " + part)
        elif percent:
            rm = re.match(r"of\s+(?:your\s+|the\s+|a\s+|today'?s\s+)?(\d+)\s*-?\s*(?:rm|rep\s*max)\b", low[percent.end():].strip())
            item.setdefault("load", {})
            if rm and int(rm.group(1)) != 1:
                item["load"]["percent_of_rm"] = int(rm.group(1))  # '@ 85% of 3RM'
            item["load"]["percent"] = number(percent.group(1))
            if percent.group(2):
                item["load"]["percent_max"] = number(percent.group(2))
            rest = low[percent.end():].strip()
            if rest and not re.fullmatch(r"(of\s+)?(your\s+)?(1\s*rm|1rm|max|1-rep max|one rep max)", rest):
                details.append(part)
        elif loaded and "load" not in item and "height_in" not in item:
            item.update(loaded)
        elif re.match(r"^rpe\s*\d", low):
            item.setdefault("modifiers", []).append(part.strip())
        elif re.match(r"^(?:an?\s+)?(?:easy|moderate|mod|hard|sprint|max|workout|race|threshold|steady|conversational)\b", low):
            words = re.split(r"\s*[,(]\s*", low.strip(" )"), maxsplit=1)
            item.setdefault("modifiers", []).append(re.sub(r"\s+", " ", words[0]).replace("mod ", "moderate "))
            if len(words) > 1:
                item.setdefault("details_source", []).append(words[1])
        else:
            details.append("@ " + part)
    for_level = re.search(r"\s*\bfor\s+(?:adv|advanced|rx|scaled|intermediate|beginners?)\b", text, re.I)
    if for_level:
        item.setdefault("modifiers", []).append(for_level.group(0).strip().lower())
        text = (text[:for_level.start()] + " " + text[for_level.end():]).strip()
    alternatives = []
    implement_re = r"\b(?:ez[\s-]*bar|barbell|dumbbells?|db'?s?|kettlebells?|kb'?s?|sandbag|med[\s-]*ball|medicine ball|banded|band|weighted|bodyweight)\b"
    for index, alt_text in enumerate(list(alternatives_text)):
        # '(or barbell)': the alternative names only another implement for the same movement
        if re.fullmatch(r"\s*" + implement_re + r"\s*", alt_text, re.I):
            base = re.sub(implement_re, " ", main_name, flags=re.I)
            alternatives_text[index] = tidy(alt_text + " " + base)
    for alt_text in names[1:] + alternatives_text:
        alt = parse_one_item(alt_text, resolver)
        if not alt:
            continue
        if not has_amount_fields(alt):  # '25-50ft HSW' has its own amount: it does not take '5-10' reps
            for field in ("reps", "reps_range", "reps_scheme", "calories", "calories_range", "distance_m",
                          "distance_stated", "duration_s", "max", "per_side", "male_female", "measure"):
                if field in item and field not in alt:
                    alt[field] = json.loads(json.dumps(item[field]))
        alt.pop("alternatives", None)
        if alt.get("exercise_id") is None and alt.get("key") in {"set", "sets"} and has_amount_fields(alt) and item.get("exercise_id"):
            alt["exercise_id"] = item["exercise_id"]  # '8-10 Handstand Walk Attempts or 25ft Sets': sets of the same walk
            alt["exercise_from_label"] = True
            alt.pop("unresolved", None)
        if alt.get("key") == "single" and item.get("exercise_id") == "double-under":
            alt["exercise_id"] = "single-under"  # '(or 40 Singles)' beside double unders is single unders
            alt.pop("unresolved", None)
        if alt.get("exercise_id") is None and len(alt_text.split()) <= 3 and not re.match(r"^\s*\d", alt_text):
            # '(or tuck)', '(or incline)', '(or attempts)': a manner, not another exercise
            item.setdefault("modifiers", []).append("or " + tidy(alt_text).strip(" ]").lower())
            continue
        alternatives.append(alt)
    if alternatives:
        item["alternatives"] = alternatives
    if details:
        item["details_source"] = details
    return item


def split_top_level(text: str, sep: str) -> list[str]:
    """Split on a character that is not inside brackets."""
    parts, depth, current = [], 0, []
    for char in text:
        if char == "(":
            depth += 1
        elif char == ")" and depth:
            depth -= 1
        if char == sep and depth == 0:
            parts.append("".join(current))
            current = []
        else:
            current.append(char)
    parts.append("".join(current))
    return parts


def parse_item_text(text: str, resolver: Resolver) -> list[dict]:
    """Parse one item line. A line joined with '+' gives several items."""
    text = tidy(text)
    text = re.sub(r"^\(\s*including[^)]*\)\s*[-–:]?\s*", "", text, flags=re.I)  # 'Every 3:00 (including 0:00) - 15 HSPU'
    text = re.sub(r"(?<=\d),(?=\d{3}(?!\d))", "", text).rstrip(",; ")  # 1,000m -> 1000m
    text = re.sub(r"^(?:buy[\s-]*in|cash[\s-]*out)\s*[:\-–]?\s*(?=\d)", "", text, flags=re.I)  # 'Buy In 20 Devils Press + ...'
    # 'Double DB/KB Deadlifts': two implements are a choice, not one exercise
    text = re.sub(r"\b(double\s+|single[\s-]+arm\s+)?(?:db|dumbbell)s?\s*/\s*(?:kb|kettlebell)s?\s+([a-z][a-z' -]*[a-z])",
                  lambda m: f"{m.group(1) or ''}DB {m.group(2)} or {m.group(1) or ''}KB {m.group(2)}", text, flags=re.I)
    recovery = re.search(r"\s+with\s+full\s+recovery(?:\s+rest)?(?:\s+between)?\s*$", text, re.I)
    if recovery:
        text = text[:recovery.start()]  # '5x (8 seconds at full sprint) with full recovery rest between'
    repeat = re.fullmatch(r"(\d+)\s*[x×]\s*\((.+)\)(\s*@.*)?", text) or re.fullmatch(r"(\d+)\s*[x×]\s*\(([^()]+)()", text)
    if repeat and not re.search(r"[a-z]", repeat.group(2), re.I):
        repeat = None  # '4 × (1 + 1) @ 75%': counts only; the names are in the heading
    if repeat:
        # '4x (100m at Hard, 15 Sec Rest)': the pieces in brackets, done 4 times; '3x (1 Clean Pull + 1 Power Clean) @ 70%'
        inner = parse_item_text(repeat.group(2) + (repeat.group(3) or ""), resolver)
        if inner and all(has_amount_fields(item) for item in inner):
            joined = "+" in repeat.group(2) and "," not in repeat.group(2)
            for item in inner:
                item["sets"] = int(repeat.group(1))
                if not joined:
                    item["_sequence"] = True  # '5x (1 Good Morning + 2 Cossack Squats)' stays one complex
                if recovery:
                    item.setdefault("modifiers", []).append("full recovery")
            return inner
    parts = [text]
    if re.search(r",\s*\d", re.sub(r"\([^()]*\)", "", text)) and re.match(r"^\d", text):
        # Split on commas outside brackets only: '(5 sec up, 5 sec down)' stays one detail.
        candidate = []
        for piece in split_top_level(text, ","):
            if candidate and not re.match(r"\s*\d", piece):
                candidate[-1] += "," + piece
            else:
                candidate.append(piece)
        candidate = [p.strip() for p in candidate if p.strip()]
        rest_parts = [i for i, p in enumerate(candidate) if i and re.fullmatch(r"\d+(?::\d\d)?\s*(?:sec(?:ond)?s?|min(?:ute)?s?|s)?\s*(?:rest|recovery|off)", p, re.I)]
        if rest_parts and len(candidate) - len(rest_parts) >= 1:
            pieces, items = [], []
            for index, part in enumerate(candidate):
                if index in rest_parts:
                    if items:
                        items[-1].setdefault("details_source", []).append(part)
                    continue
                items.extend(parse_item_text(part, resolver))
            if items and all(has_amount_fields(item) for item in items):
                for item in items:
                    item["_sequence"] = True
                return items
        if (len(candidate) > 1 and all(re.match(r"^\d", p) for p in candidate)
                and not any(re.search(r"\b(?:rest|recovery|off)\s*$", p, re.I) for p in candidate[1:])
                and not all(re.fullmatch(r"\d+", p) for p in candidate)
                and not any(re.fullmatch(r"\d+\s*(?:reps?|cals?|calories|m|meters?)\.?", p, re.I) for p in candidate)
                and not any(re.match(r"\d+(?:\.\d+)?(?:/\d+)?\s*-?\s*(?:lbs?\b|pounds?\b|kg\b|pood\b|in\b|inch|\"|″)", p, re.I) for p in candidate[1:])):
            items = []
            for part in candidate:
                items.extend(parse_item_text(part, resolver))
            for item in items:
                item.pop("complex_group", None)
                item["_sequence"] = True
            return items
    if re.search(r"\s(?:and|&)\s+\d", text, re.I) and re.match(r"^\d", text):
        candidate = [p.strip() for p in re.split(r"\s+(?:and|&)\s+(?=\d)", text, flags=re.I) if p.strip()]
        if len(candidate) > 1 and all(resolver.resolve(normalise_name(re.sub(r"^\d+\s*", "", p))[0]) for p in candidate):
            parts = candidate
    text = re.sub(r"(?<![a-z] or)(?<=[a-z])\s*:(?=\d\d\s+[a-z])", " + :", text, flags=re.I)  # '8 Push-Ups:15 Hang': two items
    whole_name = re.sub(r"^\s*\d+\s*|\([^)]*\)|\s*@.*$", " ", text)
    if "+" in whole_name and resolver.resolve(normalise_name(whole_name.replace("+", " and "))[0]):
        pass  # 'DB Hang Clean + Jerk' is the clean and jerk, one movement
    elif "+" in re.sub(r"\([^()]*\)", "", text):
        candidate = []
        for piece in split_top_level(text, "+"):
            if candidate and re.match(r"\s*\d+(?:\s*-\s*\d+)?\s*sec(?:ond)?s?\s*/\s*\d+\s*m\b", piece, re.I):
                candidate[-1] += "+" + piece  # '500m Row @ Row Test + 2-5 sec/500m': a pace
            elif candidate and (not re.search(r"[a-z]", piece, re.I)
                              or (not re.match(r"^\s*(\d|max\b|:\d)", piece, re.I)
                                  and not resolver.resolve(normalise_name(re.sub(r"\s*@.*$|\([^)]*\)", "", piece))[0]))):
                candidate[-1] += "+" + piece  # '@90-90+%' stays with its part
            elif piece.strip():
                candidate.append(piece)
        candidate = [p.strip() for p in candidate if p.strip()]
        # Join only when every part starts with an amount or is a known exercise.
        good = all(re.match(r"^(\d|max\b|:\d)", p, re.I)
                   or resolver.resolve(normalise_name(re.sub(r"\s*(?:@|\bat\s+\d).*$|\([^)]*\)", "", p))[0]) for p in candidate)
        if len(candidate) > 1 and good:
            parts = candidate
    pieces = [p.strip() for p in re.split(r"(?<=[a-z])\s*[/-]\s*(?=\d)", text, flags=re.I) if p.strip()]
    if len(parts) == 1 and len(pieces) >= 2:
        # '45/35 Calorie Echo Bike/800m Run', '20 BBJO/30 PC/40TTB/50 Cal', '30/24 Calorie Echo Bike-40/34 Bike Erg Calories'
        split_items = [parse_one_item(p, resolver) for p in pieces]
        if (all(i and has_amount_fields(i) for i in split_items) and sum(1 for i in split_items if i.get("exercise_id")) >= 2):
            machines = [resolver.exercises.get(i.get("exercise_id") or "", {}).get("category") in {"machine", "monostructural"}
                        for i in split_items]
            if all(machines):
                main = split_items[0]  # machines with equal work: one or the other
                for alt in split_items[1:]:
                    nested = alt.pop("alternatives", [])
                    main.setdefault("alternatives", []).extend([alt] + nested)
                return [main]
            for i in split_items:
                i["_sequence"] = True
            return split_items
    items = []
    if len(parts) == 1 and re.search(r"\s(?:and|&)\s", text, re.I):
        whole = parse_one_item(text, resolver)
        if whole and whole.get("exercise_id") is None and whole.get("name_source"):
            halves = re.split(r"\s+(?:and|&)\s+", whole["name_source"], maxsplit=1)
            # 'Single Arm Dumbbell Clean and Jerk' is one movement, never a clean plus a barbell jerk.
            if len(halves) == 2 and not re.fullmatch(r"(?:split\s+|push\s+)?jerks?", halves[1].strip(), re.I) \
                    and all(resolver.resolve(normalise_name(h)[0]) for h in halves):
                # 'Find a 1RM Front Squat and Back Squat': two lifts with the same amount
                out = []
                for half in halves:
                    one = {k: json.loads(json.dumps(v)) for k, v in whole.items()
                           if k not in ("name_source", "exercise_id", "key", "unresolved")}
                    resolve_name(half, one, resolver)
                    one["_sequence"] = True
                    out.append(one)
                return out
    for part in parts:
        item = parse_one_item(part, resolver) if part else None
        if item:
            items.append(item)
    for before, item in zip(items, items[1:]):
        if item.get("exercise_id") is None and re.match(r"hold\b", item.get("key", "")) and before.get("exercise_id"):
            # '5 Deadlift + 30 Second Hold after last rep + 5 Deadlift': the hold is of the lift before it
            item["exercise_id"] = before["exercise_id"]
            item["generic_match"] = True
            item.pop("unresolved", None)
            item.setdefault("modifiers", []).append("hold")
    if (len(items) > 1 and "+" in text and (items[-1].get("load") or {}).get("percent") is not None
            and not any(item.get("load") for item in items[:-1])):
        # '1 Power Snatch + 1 Snatch Balance + 1 Overhead Squat @65-75%': the percent is the load of the whole complex
        for item in items[:-1]:
            item["load"] = {k: v for k, v in items[-1]["load"].items() if k in ("percent", "percent_max", "percent_of_rm")}
    return items


# --- Dose lines ----------------------------------------------------------------------

REPS_PART = (r"(?P<r1>:?\d+(?::\d\d)?)(?:\s*[-–]\s*(?P<r2>:?\d+(?::\d\d)?))?\s*"
             r"(?P<unit>reps?|steps?|sec(?:ond)?s?|s\b|min(?:ute)?s?|cal(?:orie)?s?|m\b|meters?|km\b|ft\b|feet|miles?)?")
DOSE_PREFIXES = [
    ("scheme", re.compile(r"^(?P<scheme>\d+(?:\s*[,\-–]\s*\d+){2,})\s*(?:reps?\b)?", re.I)),
    ("sets_of", re.compile(r"^(?P<sets>\d+)\s*(?:working\s+|total\s+|unbroken\s+)?(?:sets?|rounds?)\s*(?:of|x|×)\s*" + REPS_PART, re.I)),
    ("sets_x", re.compile(r"^(?P<sets>\d+)\s*[x×]\s*" + REPS_PART, re.I)),
    ("x_reps", re.compile(r"^[x×]\s*" + REPS_PART, re.I)),
    ("rep_max", re.compile(r"^(?:(?:work(?:ing)?|build(?:ing)?)\s+(?:up\s+)?to\s+(?:a\s+)?(?:heavy\s+|technical\s+)?|find\s+(?:a\s+)?)?"
                           r"(?P<rm>\d+)\s*-?\s*(?:rm|rep max)\b", re.I)),
    ("reps", re.compile(r"^(?P<r1>\d+)(?:\s*[-–]\s*(?P<r2>\d+))?\s*(?P<unit>reps?)\b(?!\s*max)", re.I)),
    ("heavy", re.compile(r"^(?:(?:work(?:ing)?|build(?:ing)?)\s+(?:up\s+)?to\s+(?:a\s+)?|find\s+(?:a\s+)?)?(?:heavy|technical|max)\s+"
                         r"(?P<word>single|double|triple|\d+(?:\s*-\s*\d+)*)(?:\s*-?\s*(?:rm|rep max))?(?:\s+reps?)?", re.I)),
    ("singles", re.compile(r"^(?P<sets>(?:[1-9]|1[0-2]))\s*(?:heavy\s+|technical\s+)?(?P<word>singles|doubles|triples)\b", re.I)),
]
# Words that may follow a dose without naming an exercise.
DOSE_WORDS = set("""
of at to a an the your my in on from for with and or per each side sides leg legs arm arms hand total working work
reps rep sets set rounds round max rm 1rm rep-max one-rep tested todays today week weeks last number above same
weight load heavy heavier light moderate building build increasing increase over across all is as possible
not hold pause paused negative eccentric second seconds sec secs tempo bottom top box floor off up down slow fast
controlled touch go tng unbroken alternating alt rest between minute minutes min mins focus quality strict
technical then back recent most cap rpe effort percent percentage based this should feel like
phase less than s approximately about around up to dead stop no quick hard moderate-hard easy pump seated smooth
accumulate weighted if double single triple""".split())


# Dose words that carry no meaning of their own once the amounts are read.
DOSE_PLAIN_WORDS = set("""
of at to a an the your my in on from for with and or per each side sides leg legs arm arms hand total working work
reps rep sets set rounds round rm 1rm rep-max one-rep is as s x then load weight""".split())


def word_count(word: str) -> int:
    return {"single": 1, "double": 2, "triple": 3, "singles": 1, "doubles": 2, "triples": 3}[word.lower()]


def dose_seconds(value: str, unit: str | None) -> int:
    if ":" in value:
        return clock_seconds(value if not value.startswith(":") else value)
    if unit and unit.lower().startswith("min"):
        return int(value) * 60
    return int(value)


def parse_dose_line(text: str) -> dict | None:
    """Read a line that only gives a dose for an exercise named elsewhere.

    '5 Sets of 4 Reps @ 80% of 1RM', '4 x 6-8', '3×12–15', 'x10', '8-12 Reps', 'Heavy 3', 'Work to a Heavy Double',
    '5 Rep Max', '4 x :30–:45'. Returns None when the line names something else.
    """
    original = tidy(text).strip(" -*:")
    t = ascii_fold(original)
    if not t or not re.match(r"^(?:\d|x|heavy|technical|max|work|build|find)", t, re.I):
        return None
    as_written = (lambda a, b: original[a:b]) if len(original) == len(t) else (lambda a, b: t[a:b])
    for kind, regex in DOSE_PREFIXES:
        match = regex.match(t)
        if not match:
            continue
        groups = match.groupdict()
        if kind == "reps" and not groups.get("unit"):
            continue
        if kind == "scheme" and not re.search(r"\breps?\b|%|@", t, re.I):
            continue  # a plain '21-15-9' line is the scheme of the lines below
        dose: dict = {"dose_source": tidy(text)}
        if groups.get("sets"):
            dose["sets"] = int(groups["sets"])
        if kind == "scheme":
            dose["reps_scheme"] = re.sub(r"\s*[,–]\s*|\s*-\s*", "-", groups["scheme"])
        elif kind in ("sets_of", "sets_x", "x_reps", "reps"):
            r1, r2, unit = groups["r1"], groups.get("r2"), groups.get("unit")
            low_unit = (unit or "").lower()
            timed = ":" in r1 or (r2 and ":" in r2) or (low_unit.startswith(("s", "min")) and not low_unit.startswith("step"))
            if low_unit in DIST_UNITS or low_unit in ("meters", "meter", "feet", "miles", "mile"):
                dose["distance_m"] = number(str(round(int(r1) * DIST_UNITS.get(low_unit, DIST_UNITS.get(low_unit.rstrip("s"), 1.0)), 1)))
                dose["distance_stated"] = {"value": int(r1), "unit": low_unit}
                dose["measure"] = "distance"
            elif low_unit.startswith("cal"):
                dose["calories"] = int(r1)
            elif timed:
                if r2:
                    dose["duration_s_range"] = [dose_seconds(r1, unit), dose_seconds(r2, unit)]
                else:
                    dose["duration_s"] = dose_seconds(r1, unit)
            elif r2:
                dose["reps_range"] = [int(r1), int(r2)]
            else:
                dose["reps"] = int(r1)
            if kind in ("sets_x",) or (kind == "sets_of" and dose.get("sets")):
                dose["reps_scheme"] = tidy(as_written(match.start(), match.end()))
        elif kind == "heavy":
            word = groups["word"]
            if word.isdigit():
                dose["reps"] = int(word)
            elif re.fullmatch(r"\d+(?:\s*-\s*\d+)+", word):
                dose["reps_scheme"] = re.sub(r"\s+", "", word)
            else:
                dose["reps"] = word_count(word)
            dose["modifiers"] = ["heavy"]
        elif kind == "singles":
            dose["reps"] = word_count(groups["word"])
        elif kind == "rep_max":
            dose["rep_max"] = int(groups["rm"])
        rest = t[match.end():]
        # '@ 85% of 1 RM Clean': the lift after the max is only the base of the percent
        rest = re.sub(r"\b(?:of\s+)?(?:your\s+|the\s+|tested\s+|week\s+\d+'?s?\s+|last\s+week'?s?\s+)*"
                      r"(?:\d+\s*-?\s*(?:rm|rep\s*max)|max(?:imum)?)\s+(?:of\s+)?[a-z][a-z &'-]*$", " ", rest, flags=re.I)
        # Percent, side, brackets and manner words may follow.
        percent = re.search(r"(?:@|\bat\b)\s*~?\s*(\d+(?:\.\d+)?)\s*(?:[-–]\s*(\d+(?:\.\d+)?))?\s*\+?\s*%\+?", rest, re.I)
        other = percent and re.match(r"\s*of\s+(?!.*\b(?:1\s*-?\s*rm|max(?:imum)?|one[\s-]*rep[\s-]*max|\d+\s*-?\s*rm|\d+\s*-?\s*rep\s*max)\b)",
                                     rest[percent.end():], re.I)
        if other:
            # '@75% of last weeks number': a share of another weight, kept as text, not as a load
            dose.setdefault("details_source", []).append(tidy(rest[percent.start():]).strip(" .,"))
            rest = rest[:percent.start()]
            percent = None
        if percent:
            dose["load"] = {"percent": number(percent.group(1))}
            if percent.group(2):
                dose["load"]["percent_max"] = number(percent.group(2))
            of_rm = re.match(r"\s*of\s+(?:your\s+|the\s+|tested\s+|today'?s\s+|week\s+\d+'?s?\s+|last\s+weeks?'?s?\s+)*(\d+)\s*-?\s*(?:rm|rep\s*max)\b", rest[percent.end():], re.I)
            if of_rm and int(of_rm.group(1)) != 1:
                dose["load"]["percent_of_rm"] = int(of_rm.group(1))  # '3 Reps @ 75-80% of 3RM'
            rest = rest[:percent.start()] + " " + rest[percent.end():]
        if re.search(r"(?:/|\bper\b|\beach\b)\s*(?:side|leg|arm)|\(\s*(\d+)\s*/\s*\1\s*\)|\(\s*each\s*\)|\beach\s+side\b", rest, re.I):
            dose["per_side"] = True
            pair = re.search(r"\(\s*(\d+)\s*/\s*\1\b", rest)
            if pair and dose.get("reps") == 2 * int(pair.group(1)):
                dose["reps"] = int(pair.group(1))  # '20 Reps (10/10)' is 10 each side
        details = re.findall(r"\(([^()]*)\)", rest)
        rest = re.sub(r"\([^()]*\)", " ", rest)
        tempo = TEMPO_RE.search(rest.lower())
        if tempo:
            dose.setdefault("modifiers", []).append("tempo " + (tempo.group(1) or tempo.group(2)))
            rest = rest[:tempo.start()] + " " + rest[tempo.end():]
        for word in ("building", "heavy", "unbroken", "alternating", "touch and go", "light", "moderate", "pause", "tempo",
                     "weighted", "strict"):
            if re.search(r"\b" + word + r"\b", rest, re.I):
                dose.setdefault("modifiers", [])
                if word not in dose["modifiers"]:
                    dose["modifiers"].append(word)
        words = re.findall(r"[a-z][a-z'-]*", rest.lower())
        leftover = [w for w in words if w not in DOSE_WORDS and not re.fullmatch(r"\d*rm", w)]
        if leftover:
            # Something else follows: it may be an exercise ('4 x 6 Strict Press'); not a dose line.
            return None
        if details:
            dose["details_source"] = details
        over = re.search(r"\bover\s+(\d+)\s*(?:working\s+)?sets\b", rest, re.I)
        if over and not dose.get("sets"):
            dose["sets"] = int(over.group(1))  # 'Find a Heavy 3 Reps Over 7 Sets'
            rest = rest[:over.start()] + " " + rest[over.end():]
        # Words that no field took ('10 x 2 Weighted', 'weighted if possible') are kept, not dropped
        kept = {w for m in dose.get("modifiers", []) for w in m.lower().split()}
        plain = re.sub(r"%*\s*\bof\s+(?:your\s+|the\s+|tested\s+|today'?s\s+|week\s+\d+'?s?\s+|last\s+weeks?'?s?\s+)*(?:\d+\s*-?\s*rm|\d+\s*-?\s*rep\s*max|1\s*-?\s*rep\s*max|max(?:imum)?|rep\s*max|one[\s-]*rep\s*max)\b",
                       " ", rest, flags=re.I)
        plain = re.sub(r"(?:/|\\bper\\b|\\beach\\b)\\s*(?:side|leg|arm)s?\\b", " ", plain, flags=re.I)
        meaning = [w for w in re.findall(r"[a-z][a-z'-]*", plain.lower())
                   if w not in DOSE_PLAIN_WORDS and w not in kept and not re.fullmatch(r"\d*rm", w)]
        if meaning:
            text_left = re.sub(r"\s+", " ", re.sub(r"^[\s\-–—:,]+|[\s\-–—:,.]+$", "", plain)).strip()
            if text_left and text_left not in dose.get("details_source", []):
                dose.setdefault("details_source", []).append(text_left)
        if dose.get("sets") and not any(k in dose for k in ("reps", "reps_range", "duration_s", "duration_s_range", "calories")):
            if kind in ("sets_of",):
                return None
        return dose
    return None


QUALIFIER_POSITION_RE = re.compile(r"^(?:high\s+hang|mid\s+hang|low\s+hang|hang|below\s+(?:the\s+)?knees?|above\s+(?:the\s+)?knees?|"
                                   r"floor|from\s+(?:the\s+)?floor|knee|hip|mid[\s-]*thigh|mid[\s-]*shin|power\s+position|"
                                   r"blocks?|full|power|squat)$", re.I)


def parse_qualifier_line(text: str, resolver: "Resolver") -> dict | None:
    """A line that only qualifies the item above it: a load '(135/95)', positions '(High Hang + Hang)', a tempo
    '2 sec up / 2 sec down', a pause '(4 second negative, 2 second pause in bottom)', or an alternative '(or strict HSPU)'."""
    t = tidy(text).strip(" -*")
    inner = t[1:-1].strip() if t.startswith("(") and t.endswith(")") and t.count("(") == 1 else None
    if inner is not None:
        if re.match(r"^or\b", inner, re.I):
            return {"alternatives_text": re.sub(r"^or\s+", "", inner, flags=re.I)}
        loaded = parse_load(inner, [])
        if loaded:
            return loaded
        parts = [p.strip() for p in re.split(r"\s*[+,]\s*|\s+to\s+", inner) if p.strip()]
        if parts and all(QUALIFIER_POSITION_RE.match(p) for p in parts):
            return {"positions_source": inner}
        if re.search(r"\b(?:negative|pause|tempo|eccentric|second|sec|hold|controlled)\b", inner, re.I) and len(inner.split()) <= 12:
            return {"modifiers": [inner.lower()]}
        if re.match(r"^\d+\s*(?:/|each|per)", inner, re.I) or re.fullmatch(r"(?:each|per)\s+(?:side|leg|arm)", inner, re.I):
            return {"per_side": True}
        return None
    manner = t.strip(" -–—*").lower()
    if manner in MOVE_WORDS or manner in MANNER_WORDS or manner in {"standing only", "unbroken", "no kipping", "strict",
                                                                     "dead stop", "touch and go", "slow and controlled"}:
        return {"modifiers": [manner]}
    bare = re.fullmatch(r"(\d+\s*/\s*\d+\s*(?:lbs?|#|kg)?)\s*(?:[-–]\s*)?(?:\(([^()]*)\))?", t, re.I)
    if bare:
        loaded = parse_load(bare.group(1), [])
        if loaded:
            if bare.group(2):
                loaded["details_source"] = [bare.group(2)]
            return loaded
    fold = ascii_fold(t).lower()
    if re.fullmatch(r"(?:tempo\s*[:\-]?\s*)?\d+\s*(?:sec(?:ond)?s?|s)\s+(?:up|down|lower(?:ing)?|negative|eccentric|hold|pause)\b.*", fold) \
            and len(fold.split()) <= 10 and not re.search(r"\b(?:row|run|bike|plank)\b", fold):
        return {"modifiers": [tidy(t).lower()]}
    if re.fullmatch(r"tempo\s*[:\-]?\s*\d{1,2}(?:[-.]\d{1,2}|[-.]x){2,3}", fold):
        return {"modifiers": [tidy(t).lower()]}
    if TEMPO_RE.fullmatch(fold.strip()):
        return {"modifiers": [tidy(t).lower()]}
    return None


# --- Line classification -------------------------------------------------------------

BULLET_RE = re.compile(r"^(?:[-•·▪◦●*]+\s*(?=\S)|\d{1,2}-\s+(?=\d|:\d)|\d{1,2}[).]\s+(?=\D)|\d{1,2}[).:]\s+(?=\d+(?:[-–/]\d+)?\s*[a-z'’])|\d{1,2}[).]\s+(?=\d{0,2}:\d\d))", re.I)
SET_SPEC_RE = re.compile(
    r"^(?:(?:#|set\s*)(?P<set>\d+)\s*[:.)\-]?\s*)?(?P<reps>\d+)\s*(?:reps?)?\s*(?:@|at)\s*(?P<pct>\d+(?:\.\d+)?)"
    r"(?:\s*[-–]\s*(?P<pct2>\d+(?:\.\d+)?))?\s*\+?\s*%\+?\s*(?:of\s+)?(?:1\s*rm|max|1-rep max)?\s*\.?$", re.I)
SET_SPEC_NOPCT_RE = re.compile(r"^(?:#|set\s*)(?P<set>\d+)\s*[:.)\-]?\s*(?P<reps>\d+)\s*reps?\b(?P<rest>.*)$", re.I)
SETSX_AT_RE = re.compile(r"^(?P<sets>\d+)\s*[x×]\s*(?P<reps>\d+)\s*(?:reps?)?\s*@\s*(?P<pct>\d+(?:\.\d+)?)(?:\s*[-–]\s*(?P<pct2>\d+(?:\.\d+)?))?\s*%.*$", re.I)
SEX_LOAD_RE = re.compile(r"^(♀|♂|women|woman|men|man|female|male|f|m|w)\s*[:\-]?\s*(?:use\s+(?:a\s+)?)?(\d+(?:\.\d+)?)\s*-?\s*"
                         r"(lbs?|pounds?|kgs?|pood)\.?(?:\s*\([^)]*\))?\s*([a-z ]*?)\s*\.?$", re.I)
SET_PCT_RE = re.compile(r"^(?:sets?\s*(\d+)(?:\s*(?:and|&|-|–|to)\s*(\d+))?\s*[:.\-–]\s*|@\s*)"
                        r"(\d+(?:\.\d+)?)\s*(?:[-–]\s*(\d+(?:\.\d+)?))?\s*\+?\s*%\+?(?:\s*(?:of\s+)?(?:1\s*rm|max))?\.?$", re.I)
REPS_ONLY_RE = re.compile(r"^(?P<reps>\d+)\s*(?:reps?|@\s*max)\.?$", re.I)
SETS_AT_RE = re.compile(r"^(?P<count>\d+)\s*sets?\s*(?:of\s*(?P<reps>\d+)\s*(?:reps?)?\s*)?@\s*(?P<pct>\d+(?:\.\d+)?)\s*%\.?$", re.I)
REST_RE = re.compile(
    r"^[-*(\s]*(?:then\s+)?(?:rest|recover|recovery|break)\b(?P<rest>.*)$|^[-*(\s]*(?P<time>\d{0,2}:\d\d|\d+\s*(?:seconds?|secs?|minutes?|mins?|min|s))\s*(?:of\s+)?(?:rest|recovery|off)\b(?P<rest2>.*)$",
    re.I)
NOTE_START_RE = re.compile(
    r"^(?:\*|%|→|➡|>|=|\u2705|✅|note|notes|score|scoring|goal|goals|click|rules?|compare|formally|formerly|coach|"
    r"scale|scaled|scaling|stimulus|tip|tips|reminder|focus|objective|intent|purpose|athletes?|for example|"
    r"rx\b|rx\+|beginner|intermediate|advanced|post\b|log\b|record\b|if\b|please|remember|aim\b|goal:|why|when|how|"
    r"looking|we\b|we'|you\b|you'|your\b|this\b|these\b|today|the goal|keep\b|make sure|start\b|each\b.*\bshould|"
    r"\*\*|\"|week\s+\d+\b|cycle\b|welcome|happy|congrat|time\s*cap|cap\s*:|target|\(?\s*every\s+set\s|"
    r"pick\b|choose\b|use\b|try\b|don't|do not|no\s|not\s|be\b|want\b|total\s*:|example\b)",
    re.I)
NOTE_HEADER_RE = re.compile(r"^(?:\*\*.*\*\*|notes?|coach'?s? notes?|goal|goals|scaling|scaled|stimulus|rules|"
                            r"strategy|objectives?|how long\??|when\??|why\??|target(?: time)?|cap)\s*:?\s*\**$", re.I)
WEEK_RE = re.compile(r"^week\s+\d+\b.*$", re.I)
TIME_WINDOW_RE = re.compile(r"^(?:from\s+|at\s+|@\s*)?(\d{1,2}:\d\d)\s*(?:[-–]|to)\s*(\d{1,2}:\d\d)\s*:?\s*(?P<rest>.*)$|^(?:at|@)\s*(\d{0,2}:\d\d)\s*:?\s*(?P<rest2>.*)$", re.I)

# Labels that start a new block.
BLOCK_LABEL_RE = re.compile(
    r"^(?P<label>(?:part|block|section|station|phase|piece|chipper|stage)\s*[a-z0-9]{1,2}\b\s*[:).\-–—]?|[A-H]\d?\s*[.):]|[A-H]\d\b|"
    r"(?:then|into|directly into|immediately into|followed by|rest then|and then)\b|buy[\s-]*in\b|cash[\s-]*out\b|finisher\b|"
    r"(?:super\s*set|superset|tri[\s-]*set|triset|giant\s*set|circuit|complex|main set|strength|"
    r"conditioning|metcon|accessory|cool[\s-]*down|warm[\s-]*up|barbell prep|skill|gymnastics|core|"
    r"swap|switch|stretch|mobility|primer|activation|bonus|optional|finish(?:er)?)(?:\s+[a-z0-9]{1,2}\b)?|option\s*[a-z0-9]{1,2}\b)"
    r"\s*[:).\-–—]*\s*", re.I)
# Labels that belong to one item ('Minute 1: ...', 'Partner 2: ...').
ITEM_LABEL_RE = re.compile(
    r"^(?P<label>(?:intervals?|rounds?|sets?|minutes?|min)\s+\d+(?:\s*[,&\-]\s*\d+)+\s*(?==)|(?:minute|min|round|rd|partner|p|station|athlete|person|odd|even|odds|evens|interval|set)\s*\d{0,2}\b(?:\s*[-–&,]\s*\d{1,2}\b(?!\s*-?\s*(?:sec|s\b|min|cal|reps?|m\b))(?!\s*[-–]\s*\d))?|partner\s+[ab]\b|"
    r"(?:odd|even)\s+minutes?|ladies|men|women|male|female|both(?:\s+partners)?|all|everyone|day\s*\d{1,2})\s*[:.)\-–—=]+\s*|^(?P<label2>partner\s+(?:\d|[ab]))\s+(?=\d)", re.I)
JOINER_RE = re.compile(r"^[-\s]*(?:\+|and|&)[-\s]*$", re.I)
TRANSITION_RE = re.compile(r"^[-\s*]*(?:then|into|directly into|immediately into|followed by|swap|switch|rest then|"
                           r"and then|stretch|then:|then,)\s*[-:*\s]*$", re.I)

FILLER_WORDS = {"of", "in", "with", "and", "for", "a", "an", "the", "x", "on", "every", "complete", "perform",
                "then", "each", "total", "score", "rounds", "sets", "round", "set", "as", "possible", "many",
                "reps", "rep", "time", "minutes", "minute", "min", "mins", "clock", "running", "your", "is", "etc",
                "ascending", "descending", "style", "including", "partner", "partners", "teams", "alternating", "build",
                "building", "over", "course", "gradually", "increase", "increasing", "you", "will", "do", "stations", "max",
                "warm", "up"}


NUMBER_WORDS = {w: i for i, w in enumerate(
    "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen "
    "eighteen nineteen twenty".split())}
NUMBER_WORDS.update({"thirty": 30, "forty": 40, "fifty": 50})
NUMBER_WORD_RE = re.compile(r"\b(" + "|".join(sorted(NUMBER_WORDS, key=len, reverse=True)) +
                            r")\s+(rounds?|sets?|times|supersets?)\b", re.I)


NUMBER_RANGE_WORD_RE = re.compile(r"\b(" + "|".join(NUMBER_WORDS) + r")\s+(?:to|-|or)\s+(" + "|".join(NUMBER_WORDS) +
                                  r")\s+(rounds?|sets?)\b", re.I)  # 'One to Two sets of'


def extract_format(text: str) -> tuple[dict, str]:
    """Find the format phrases in a line. Returns (values, what is left)."""
    fmt: dict = {}
    t = " " + ascii_fold(text) + " "
    t = re.sub(r"(?<=\d)\s*(?:ses|serts|setts)\b", " sets", t, flags=re.I)  # '3 Ses:', '4 Serts:' are sets
    t = re.sub(r"(?<=rounds)(?=warm)", " ", t, flags=re.I)  # '2 RoundsWarm Up'
    t = re.sub(r"every\s+minute\s*,\s*on\s+the\s+minute\s*,?", "every minute on the minute", t, flags=re.I)
    # 'Five rounds of:', 'One to Two sets of:': a count word that starts the line (not one inside prose)
    lead = re.match(r"^[\W_]*(?:(?:into|then)\s+)?", t, re.I).end()
    t = t[:lead] + NUMBER_RANGE_WORD_RE.sub(
        lambda m: f"{NUMBER_WORDS[m.group(1).lower()]}-{NUMBER_WORDS[m.group(2).lower()]} {m.group(3)}", t[lead:], count=1) \
        if NUMBER_RANGE_WORD_RE.match(t[lead:]) else t
    t = t[:lead] + NUMBER_WORD_RE.sub(lambda m: f"{NUMBER_WORDS[m.group(1).lower()]} {m.group(2)}", t[lead:], count=1) \
        if NUMBER_WORD_RE.match(t[lead:]) else t

    def take(regex, fn):
        nonlocal t
        match = re.search(regex, t, re.I)
        if match:
            fn(match)
            t = t[:match.start()] + " " + t[match.end():]
            return True
        return False

    def minutes_or_clock(value: str | None) -> int | None:
        if not value:
            return None
        if ":" in value:
            return clock_seconds(value)
        return int(float(value) * 60)

    def set_type(name):
        order = {"amrap": 0, "emom": 1, "tabata": 2, "intervals": 3, "for_time": 4, "max_effort": 5,
                 "sets_for_load": 6, "rounds_for_quality": 7, "not_timed": 8}
        if "type" not in fmt or order[name] < order[fmt["type"]]:
            fmt["type"] = name

    # 'After 5 Rounds, Complete:' says when, not how many rounds
    take(r"\bafter\s+(?:the\s+)?(?:\d+(?:st|nd|rd|th)?\s+|every\s+|each\s+|all\s+)?(?:rounds?|sets?)\b(?:\s*,?\s*complete\b)?",
         lambda m: fmt.__setitem__("_position", True))
    # Time cap first, so that its time is not read as a duration.
    take(r"\(?\s*(?:time\s*cap|cap)\s*(?:of|:|=|-)?\s*(\d{0,2}:\d\d|\d+\s*(?:minutes?|mins?|min))\s*\)?",
         lambda m: fmt.__setitem__("time_cap_s", first_time(m.group(1))))
    take(r"\(?\s*(\d{0,2}:\d\d|\d+\s*(?:minutes?|mins?|min)?)\s*(?:time\s*)?(?:cap|max)\s*\)?(?!\s*(?:reps?|cal|effort|distance|weight|load|set))",
         lambda m: fmt.__setitem__("time_cap_s", first_time(m.group(1)) if ":" in m.group(1) or re.search("[a-z]", m.group(1), re.I) else int(m.group(1)) * 60))
    # AMRAP
    if take(r"\bas many (?:rounds|reps)(?: (?:and|\+) reps)? (?:as )?possible\b(?:\s*(?:in|for))?\s*(?:(\d{0,2}:\d\d)|(\d+)\s*(?:minutes?|mins?|min)\b)?",
            lambda m: (set_type("amrap"), fmt.__setitem__("duration_s", minutes_or_clock(m.group(1) or m.group(2))) if (m.group(1) or m.group(2)) else None)):
        pass
    take(r"\bas many (?:rounds|reps|calories|cals|meters)(?: (?:and|\+) (?:reps|calories|cals|meters))? as possible\b\s*(?:in|for)\s*(?:(\d{0,2}:\d\d)|(\d+)\s*(?:minutes?|mins?|min)\b)",
         lambda m: (set_type("amrap"), fmt.__setitem__("duration_s", minutes_or_clock(m.group(1) or m.group(2)))))
    take(r"^\s*(\d+)\s*(?:minutes?|mins?)\s+of\s+(?:as many rounds(?: and reps)? as possible|amrap)\b(?:\s+of)?",
         lambda m: (set_type("amrap"), fmt.__setitem__("duration_s", int(m.group(1)) * 60)))
    take(r"\b(\d{1,2}(?::\d\d)?)\s*(?:minutes?|mins?|min|-minute|-min)?\s*(?:ascending|descending|partner|team|chipper)?\s*amraps?\b",
         lambda m: (set_type("amrap"), fmt.__setitem__("duration_s", minutes_or_clock(m.group(1)))))
    take(r"(?<!last set )(?<!last round )\bamraps?\s*(?:x\s*|in\s*|-\s*|for\s*)?(?:(\d{1,2}(?::\d\d)?)\s*(?:minutes?|mins?|min)?\b)?",
         lambda m: (set_type("amrap"), fmt.__setitem__("duration_s", minutes_or_clock(m.group(1))) if m.group(1) else None))
    take(r"\barmap\s*(\d{1,2})?", lambda m: (set_type("amrap"), fmt.__setitem__("duration_s", int(m.group(1)) * 60) if m.group(1) else None))
    # EMOM and 'every'
    take(r"^\s*(\d+)\s*(?:minutes?|mins?)\s+to\b(?=\s+(?:build|find|establish|work))", lambda m: fmt.__setitem__("duration_s", int(m.group(1)) * 60))
    take(r"^\s*(\d{1,2}:\d\d)\s+to\s+establish\b", lambda m: fmt.__setitem__("duration_s", clock_seconds(m.group(1))))
    take(r"\bemom\s*\(\s*(\d{1,2}):00\s*\)", lambda m: (set_type("emom"), fmt.__setitem__("duration_s", int(m.group(1)) * 60)))
    # 'build to a heavy triple', 'build to a heavy set of 2 Power Snatch', 'find 1RM of Complex': a rep max to reach
    take(r"\bbuild(?:ing)?\s+(?:up\s+)?to\s+(?:a\s+)?heavy\s+(single|double|triple|set\s+of(?=\s+\d)|complex\s+of)\b",
         lambda m: (set_type("sets_for_load"), fmt.__setitem__("_rep_max", {"single": 1, "double": 2, "triple": 3}.get(m.group(1).lower(), 0))))
    take(r"\bto\s+find\s+(?:a\s+)?1\s*rm\s+of\s+(?:the\s+)?complex\b", lambda m: (set_type("sets_for_load"), fmt.__setitem__("_rep_max", 1)))
    take(r"\be(\d)mom\s*(\d{1,2})\b(?!\s*(?:sets|rounds|x))",
         lambda m: (set_type("emom"), fmt.__setitem__("interval_s", int(m.group(1)) * 60),
                    fmt.__setitem__("duration_s", int(m.group(2)) * 60),
                    fmt.__setitem__("rounds", int(m.group(2)) // int(m.group(1)))))
    take(r"\be(\d)mom\b\s*(?:x\s*(\d+)\s*(?:sets|rounds)?)?(?:\s*(?:for)\s*(\d+)\s*(?:minutes?|mins?))?",
         lambda m: (set_type("emom"), fmt.__setitem__("interval_s", int(m.group(1)) * 60),
                    fmt.__setitem__("rounds", int(m.group(2))) if m.group(2) else None,
                    fmt.__setitem__("duration_s", int(m.group(3)) * 60) if m.group(3) else
                    (fmt.__setitem__("duration_s", int(m.group(1)) * 60 * int(m.group(2))) if m.group(2) else None)))
    take(r"\b(\d{1,2})(?::00)?\s*(?:minutes?|mins?|min|-minute|-min)?\s*emom\b",
         lambda m: (set_type("emom"), fmt.__setitem__("duration_s", int(m.group(1)) * 60)))
    take(r"\bemom\s*(?:x\s*|for\s*|-\s*)?(?:(\d{1,2})(?::00)?\s*(?:minutes?|mins?|min|rounds|sets)?\b)?",
         lambda m: (set_type("emom"), fmt.__setitem__("duration_s", int(m.group(1)) * 60) if m.group(1) else None))
    take(r"\b(?:1 set )?every minute on the minute\b(?:\s*(?:for|x)\s*(\d+)\s*(?:minutes?|mins?)?)?:?",
         lambda m: (set_type("emom"), fmt.__setitem__("interval_s", 60),
                    fmt.__setitem__("duration_s", int(m.group(1)) * 60) if m.group(1) else None))
    def every(m):
        set_type("emom")
        if m.group(1):
            interval = clock_seconds(m.group(1))
        elif m.group(2):
            interval = unit_seconds(float(m.group(2)), m.group(3))
        else:
            interval = 120 if m.group(4) == "other minute" else 60
        fmt["interval_s"] = interval
        if m.group(5):
            count = int(m.group(5))
            if m.group(6) and m.group(6).lower().startswith("min"):
                fmt["duration_s"] = count * 60
                fmt["rounds"] = count * 60 // interval if interval else None
            else:
                fmt["rounds"] = count
                fmt["duration_s"] = count * interval
    if fmt.get("interval_s") is None:
        # 'Every 10:00 x 40:00': every ten minutes, for forty minutes
        take(r"\bevery\s+(\d{1,2}:\d\d)\s*(?:x|for)\s*(\d{1,2}:\d\d)\b",
             lambda m: (set_type("emom"), fmt.__setitem__("interval_s", clock_seconds(m.group(1))),
                        fmt.__setitem__("duration_s", clock_seconds(m.group(2))),
                        fmt.__setitem__("rounds", clock_seconds(m.group(2)) // max(clock_seconds(m.group(1)), 1))))
    if fmt.get("interval_s") is None:
        take(r"\bevery\s+(?:(\d{0,2}:\d\d)|(\d+)\s*(seconds?|secs?|minutes?|mins?|min)|(minute|other minute))\s*(?:on the \w+)?\s*"
             r"(?:(?:x|for)\s*(\d+)\s*(sets?|rounds?|minutes?|mins?|intervals?)?)?", every)
    take(r"\bon an?\s+(\d{1,2}:\d\d|\d+[- ]minutes?)\s+(?:running\s+)?clock\b",
         lambda m: fmt.__setitem__("duration_s", first_time(m.group(1).replace("-", " "))))
    take(r"\b(\d{1,2}:\d\d|\d+\s*(?:minutes?|mins?|min))\s+(?:running\s+)?clock\b",
         lambda m: fmt.setdefault("duration_s", first_time(m.group(1))))
    take(r"\bas\s+far\s+as\s+possible\b(?:\s*(?:in|for)\s*(?:(\d{1,2}:\d\d)|(\d+)\s*(?:minutes?|mins?|min)\b))?",
         lambda m: (set_type("max_effort"), fmt.__setitem__("duration_s", minutes_or_clock(m.group(1) or m.group(2)))
                    if (m.group(1) or m.group(2)) else None))
    take(r"^\s*(\d{1,2}:00|\d+\s*(?:minutes?|mins?|min))\s+(?:of\s+)?(?:continuous|non[\s-]*stop)\b",
         lambda m: fmt.__setitem__("duration_s", first_time(m.group(1))))
    take(r"\buntil\s+(\d+)(?:/\d+)?\s*(?:total\s+)?(?:calories|cals?)\b", lambda m: fmt.__setitem__("until_calories", int(m.group(1))))
    take(r"\buntil\s+(\d+)\s*(?:total\s+)?reps?\b(?:\s+(?:are|is)\s+(?:completed?|done))?",
         lambda m: fmt.__setitem__("until_reps", int(m.group(1))))
    # '3x 1:00/Station': rounds, and the time at each station
    take(r"\b(\d+)\s*(?:x|rounds?(?:\s+of)?)\s*(\d{0,2}:\d\d|\d+\s*(?:seconds?|secs?|minutes?|mins?|min))\s*(?:/|per|at\s+each|each)\s*stations?\b",
         lambda m: (fmt.__setitem__("rounds", int(m.group(1))), fmt.__setitem__("station_s", first_time(m.group(2)))))
    take(r"\b(\d{1,2}:\d\d|\d+\s*(?:minutes?|mins?|min))\s*(?:-?\s*minute\s*)?tabata\b",
         lambda m: (set_type("tabata"), fmt.__setitem__("duration_s", first_time(m.group(1)))))
    take(r"\btabata\b", lambda m: set_type("tabata"))
    take(r"\bmax\s+rounds\b(?:\s+(?:of|in remaining time))?", lambda m: set_type("amrap"))
    interval_time = r"(\d{0,2}:\d\d(?:\s*(?:sec(?:ond)?s?|min(?:ute)?s?)\b)?|\d+\s*(?:s|sec|secs|seconds?|m|min|mins|minutes?)\b)"
    # '1:00/Work - :20 Rest Between Stations', '1:00 Work/:20 Transition', '7:00/1:30 Rest Per Station', ':20 Work/Station'
    take(interval_time + r"\s*/?\s*work\s*[-/]\s*" + interval_time + r"\s*(?:rest|transition)\b(?:\s+between\s+stations)?",
         lambda m: (set_type("intervals"), fmt.__setitem__("work_s", first_time(m.group(1)) or clock_seconds(m.group(1))),
                    fmt.__setitem__("rest_s", first_time(m.group(2)) or clock_seconds(m.group(2)))))
    take(r"(\d{1,2}:\d\d)\s*/\s*(\d{1,2}:\d\d)\s*rest\s+per\s+station\b",
         lambda m: (set_type("intervals"), fmt.__setitem__("work_s", clock_seconds(m.group(1))), fmt.__setitem__("rest_s", clock_seconds(m.group(2)))))
    take(interval_time + r"\s*work\s*/\s*station\b", lambda m: fmt.__setitem__("station_s", first_time(m.group(1)) or clock_seconds(m.group(1))))
    take(interval_time + r"\s+(?:at|on)\s+each\s+(?:spot|station)\b(?:\s*-?\s*then\s+rotate)?",
         lambda m: fmt.__setitem__("station_s", first_time(m.group(1)) or clock_seconds(m.group(1))))
    take(r"\b(\d+)\s*times?\s+through\b", lambda m: fmt.__setitem__("rounds", int(m.group(1))))
    take(interval_time + r"\s*(?:on|work)\s*[/|,:\-]?\s*no\s+rest\b",
         lambda m: (set_type("intervals"), fmt.__setitem__("work_s", first_time(m.group(1)) if re.search(r"[:a-z]", m.group(1), re.I) else int(m.group(1))),
                    fmt.__setitem__("rest_s", 0)))
    take(interval_time + r"\s*(?:on|work)\s*[/|,:\-]?\s*" + interval_time + r"\s*(?:off|rest)\b",
         lambda m: (set_type("intervals"), fmt.__setitem__("work_s", first_time(m.group(1)) if re.search(r"[:a-z]", m.group(1), re.I) else int(m.group(1))),
                    fmt.__setitem__("rest_s", first_time(m.group(2)) if re.search(r"[:a-z]", m.group(2), re.I) else int(m.group(2)))))
    if fmt.get("work_s") is not None:
        take(r"\bx\s*(\d+)\s*stations?\b", lambda m: fmt.__setitem__("stations", int(m.group(1))))  # one interval per station
        take(r"\bx\s*(\d+)\b(?:\s*(?:sets?|rounds?|intervals?))?", lambda m: fmt.__setitem__("rounds", int(m.group(1))))
    take(r"\bintervals?\b", lambda m: set_type("intervals"))
    take(r"\bfor quality\b|\bnot for time\b|\(not for time\)", lambda m: set_type("rounds_for_quality"))
    take(r"\bfor\s+(?:total\s+)?time\b", lambda m: set_type("for_time"))
    take(r"\bfor\s+(?:load|weight)\b|\bbuild(?:ing)?\s+(?:up\s+)?(?:to\s+)?(?:a\s+)?heavy\b", lambda m: set_type("sets_for_load"))
    take(r"\bfor\s+max\s+(?:reps|calories|cals|distance|meters|rounds)\b(?:\s+on\s+(?:the\s+)?[a-z ]{2,15}?)?\s+in\s+(?:(\d{0,2}:\d\d)|(\d+)\s*(?:minutes?|mins?|min)\b)",
         lambda m: (set_type("max_effort"), fmt.__setitem__("duration_s", minutes_or_clock(m.group(1) or m.group(2)))))
    take(r"\bfor\s+(?:max\s+)?(?:reps|calories|cals|distance|meters|max reps|max calories|max distance)\b|\bmax reps\b",
         lambda m: set_type("max_effort"))
    take(r"\b(?:in\s+)?teams?\s+of\s+(\d)\b|\bin\s+(\d)s\b",
         lambda m: fmt.__setitem__("team_size", int(m.group(1) or m.group(2))))
    take(r"\b(?:you\s+go,?\s+i\s+go|i\s+go,?\s+you\s+go)\b(?:\s+style)?", lambda m: fmt.__setitem__("team_size", 2))
    take(r"\((\d+)\s*(?:rounds?\s+)?each\)", lambda m: fmt.__setitem__("rounds_each", int(m.group(1))))
    # '10 Rounds Each', '6 Sets Each' in a team part: what each partner does
    take(r"\b(\d+)\s*rounds?\s+each\b", lambda m: fmt.__setitem__("rounds_each", int(m.group(1))))
    take(r"\b(\d+)\s*sets?\s+each\b", lambda m: fmt.__setitem__("sets_each", int(m.group(1))))
    # '(1:1)', '(Rest 1:1)': work and rest in turn, as long as the partner works
    take(r"\(\s*(?:rest\s+)?(\d)\s*:\s*(\d)\s*\)", lambda m: fmt.__setitem__("work_rest_ratio", f"{m.group(1)}:{m.group(2)}"))
    take(r"\bwith\s+a\s+partner\b|\bpartner\s+(?:wod|workout)\b|\bin\s+pairs\b|(?<!each )\bpartners?\b(?=\s*[,:]?\s*(?:for|amrap|emom|$))",
         lambda m: fmt.__setitem__("team_size", 2))
    take(r"^\s*(\d+)\s*[-–]\s*(\d+)\s*(?:easy\s+|light\s+|quick\s+|working\s+|hard\s+)?(sets|rounds)\b",
         lambda m: fmt.__setitem__(m.group(3).lower()[:-1] + "s_range", [int(m.group(1)), int(m.group(2))]))
    take(r"^\s*(?:in|take)\s+(?:a\s+total\s+of\s+)?(\d+)(?:\s*-\s*\d+)?\s*(?:minutes?|mins?|min)\b(?:\s+to\b)?", lambda m: fmt.__setitem__("duration_s", int(m.group(1)) * 60))
    take(r"^\s*in\s+(\d{1,2}:00)\b(?:\s*[-–,:]\s*(?:complete)?)?", lambda m: fmt.__setitem__("duration_s", clock_seconds(m.group(1))))
    take(r"^\s*in\s+(\d+)\s*(?:working\s+)?(?:sets|singles|attempts)(?:\s+or\s+less)?\b", lambda m: fmt.__setitem__("sets", int(m.group(1))))
    take(r"\b(\d+)\s*sets?\s*of\s*(\d+)(?:\s*-\s*(\d+))?\s*(?:reps?)?\b",
         lambda m: (fmt.__setitem__("sets", int(m.group(1))), fmt.__setitem__("reps", int(m.group(2))),
                    fmt.__setitem__("reps_max", int(m.group(3))) if m.group(3) else None))
    take(r"\bas many (?:calories|cals|meters|reps|burpees|wall ?balls|\w+) as possible\b(?:\s*(?:in|for))?\s*(?:(\d{0,2}:\d\d)|(\d+)\s*(?:minutes?|mins?|min)\b)?",
         lambda m: (set_type("max_effort"), fmt.__setitem__("duration_s", minutes_or_clock(m.group(1) or m.group(2))) if (m.group(1) or m.group(2)) else None))
    take(r"\bfind\s+a\s+heavy\s+(\d+)\s*reps?\s+over\s+(\d+)\s*(?:working\s+)?sets\b",
         lambda m: (set_type("sets_for_load"), fmt.__setitem__("reps", int(m.group(1))), fmt.__setitem__("sets", int(m.group(2)))))
    take(r"\bfind\s+(?:a\s+)?heavy\b", lambda m: set_type("sets_for_load"))
    take(r"\b(\d+)\s*(?:super\s*sets?|tri\s*sets?|giant\s*sets?|waves?)\b", lambda m: fmt.setdefault("sets", int(m.group(1))))
    take(r"\b(\d+)\s*(?:total\s+)?(?:rounds?|rds?)\b(?!\s*(?:of\s+)?(?:rest|off))",
         lambda m: fmt.__setitem__("rounds", int(m.group(1))))
    for _ in range(2):  # '5 Sets (1 Set every minute)': the second count is part of the first
        take(r"\b(\d+)\s*(?:unbroken\s+|working\s+|total\s+|quick\s+|easy\s+|light\s+|hard\s+|heavy\s+|moderate\s+)?(?:sets?)\b(?!\s*(?:of\s+)?(?:rest|off))",
             lambda m: fmt.setdefault("sets", int(m.group(1))))
    take(r"^\s*(\d+)\s*x\s*(\d+)\s*(?:reps?)?\s*$",
         lambda m: (fmt.__setitem__("sets", int(m.group(1))), fmt.__setitem__("reps", int(m.group(2)))))
    take(r"^\s*(\d+(?:\s*[-,]\s*\d+){2,})(?:\s*[-,]?\s*(?:etc\.?|\.\.\.|…))?\s*(?:reps?|rep scheme)?\s*(?:of|:)?\s*$",
         lambda m: fmt.__setitem__("reps_scheme", re.sub(r"\s+", "", m.group(1))))
    take(r"^\s*rep scheme\s*:?\s*(\d+(?:\s*-\s*\d+){1,})\s*$",
         lambda m: fmt.__setitem__("reps_scheme", re.sub(r"\s+", "", m.group(1))))
    take(r"(?:^|[/,\s])\s*(\d{0,2}:\d\d|\d+\s*(?:seconds?|secs?|minutes?|mins?|min))\s+rest(?:\s+between(?:\s+(?:sets|rounds|each))?)?\b",
         lambda m: fmt.__setitem__("rest_s", first_time(m.group(1))))
    take(r"\brest\s+(\d{0,2}:\d\d|\d+\s*(?:seconds?|secs?|minutes?|mins?|min))\s*(?:between\s+(?:sets|rounds|each)|b/t\s+\w+)?",
         lambda m: fmt.__setitem__("rest_s", first_time(m.group(1))))
    if fmt.get("type") == "emom" and fmt.get("duration_s") and not fmt.get("interval_s") and not fmt.get("rounds"):
        fmt["interval_s"] = 60  # 'EMOM 24': 24 rounds of one minute
        fmt["rounds"] = fmt["duration_s"] // 60
    if "type" not in fmt and any(k in fmt for k in ("rounds", "sets", "sets_range", "rounds_range", "rounds_each", "sets_each")):
        fmt["type"] = "not_timed"
    count = fmt.get("rounds") or fmt.get("sets")
    if "duration_s" not in fmt and (count or fmt.get("stations")):
        if fmt.get("type") == "intervals" and fmt.get("work_s") is not None and fmt.get("rest_s") is not None:
            fmt["duration_s"] = interval_count(fmt) * (fmt["work_s"] + fmt["rest_s"])
        elif fmt.get("type") == "emom" and fmt.get("interval_s"):
            fmt["duration_s"] = count * fmt["interval_s"]
    rest = t.strip()
    return fmt, rest


def is_erg(exercise_id: str, category: str | None) -> bool:
    """A rower, bike or ski machine, where a bare count is not a rep count."""
    return category == "machine" and bool(re.search(r"row|bike|ski|erg|cardio-machine", exercise_id))


def interval_count(fmt: dict) -> int:
    """How many work intervals: the sets when both sets and rounds are given ('4 Sets', '4:00 on/2:00 off', then
    '2 Rounds' done inside each interval), else the rounds, else the stations ('10:00 on/3:00 off x 3 Stations')."""
    if fmt.get("sets") and fmt.get("rounds"):
        return fmt["sets"]
    return fmt.get("rounds") or fmt.get("sets") or fmt.get("stations") or 1


def fill_duration(fmt: dict) -> None:
    """Duration that follows from numbers stated on separate lines ('4 Sets:' then '5:00 on/2:00 off')."""
    if not fmt or fmt.get("duration_s"):
        return
    count = fmt.get("rounds") or fmt.get("sets")
    if not count and not fmt.get("stations"):
        return
    if fmt.get("type") == "intervals" and fmt.get("work_s") is not None and fmt.get("rest_s") is not None:
        fmt["duration_s"] = interval_count(fmt) * (fmt["work_s"] + fmt["rest_s"])
    elif fmt.get("type") == "emom" and fmt.get("interval_s") and fmt["interval_s"] >= 30:
        fmt["duration_s"] = count * fmt["interval_s"]


def leftover_is_empty(rest: str) -> bool:
    """True when what is left of a format line is only filler, or a per-side count like '(4 each)'."""
    words = re.sub(r"[^a-z0-9]+", " ", rest.lower()).split()
    if all(w in FILLER_WORDS for w in words):
        return True
    side_words = {"each", "per", "side", "sides", "leg", "legs", "arm", "arms"}
    return (any(w in side_words for w in words)
            and all(w in FILLER_WORDS or w in side_words or w.isdigit() for w in words))


def is_sentence(text: str) -> bool:
    words = text.split()
    if len(words) >= 9:
        return True
    if len(words) >= 4 and (re.search(r"[.!?]\s*$", text) or re.search(r"[a-z][.!?]\s+[A-Z]", text)):
        return True
    if re.search(r"\b(is|are|will|should|must|can|you|your|we|our|it's|don't|if|until|when|this|that)\b", text, re.I) and len(words) >= 5:
        return True
    return False


LABEL_WORDS_RE = re.compile(
    r"(?:super\s*set|superset|tri\s*set|triset|giant\s*set|circuit|complex|finisher|accessory|accessories|strength|"
    r"conditioning|metcon|core|skill|skills|gymnastics|warm[\s-]*up|cool[\s-]*down|pump|bodybuilding|"
    r"option\s+\w+|part\s+\w+|bonus|optional|mobility|primer|engine|aerobic capacity)(?:\s+[a-z0-9]{1,2})?\s*(?:work)?", re.I)

# Names that are words for a part of a workout, not exercises ('3 Complex', '4 Supersets').
NOT_EXERCISE_KEYS = {"complex", "barbell complex", "empty barbell complex", "superset", "super set", "triset",
                     "giant set", "set", "round", "total round", "wave", "station", "circuit", "cool down", "warm up",
                     "dynamic warm up", "banded warm up", "core circuit", "finisher", "arm finisher", "block"}

# Item names that only say how hard or which piece; the exercise comes from the block label.
CONTEXT_FILL_KEYS = {"", "sprint", "recovery", "effort", "interval", "piece", "rep", "pace", "surge"}
# Words of an effort or pace line ('1:15 Easy', '100m Sprint at All Out', ':40 ON'): no exercise is named.
EFFORT_WORDS = {"easy", "east", "ez", "full", "toward", "towards", "moderate", "mod", "hard", "hardest", "harder", "sprint", "sprints", "recovery", "recover", "all",
                "out", "max", "on", "effort", "pace", "steady", "continuous", "surge", "at", "fast", "faster", "build",
                "building", "cruise", "spin", "zone", "2", "conversational", "interval", "piece", "very",
                "race", "workout", "threshold"}


class WorkoutParser:
    """Turns one description into blocks, items, set specs and a line accounting."""

    def __init__(self, resolver: Resolver, kind_hint: str | None = None):
        self.resolver = resolver
        self.kind_hint = kind_hint

    def parse(self, description: str, title: str = "") -> dict:
        self.title = title
        self.title_context = self.context_exercise(title) if title else None
        self.title_exercise = self.title_exercise_of(title) if title else None
        self.blocks: list[dict] = []
        self.lines: list[dict] = []
        self.set_specs: list[dict] = []
        self.formats: list[dict] = []
        self.complex_count = 0
        self.join_next = False
        self.note_mode = False
        self.last_item: dict | None = None
        self.last_item_block: dict | None = None
        self.pending_doses: list[dict] = []
        self.last_context = None
        self.sex_loads: list[tuple] = []
        self.choice_group = 0
        self.dose_above = False
        self.starred_items: list[dict] = []
        self.current_text = ""
        n = 0
        for raw_line in (description or "").splitlines():
            if is_blank(raw_line):
                self.note_mode = False
                continue
            n += 1
            text = raw_line.strip()
            role = self.classify(n, text)
            self.lines.append({"n": n, "role": role, "text_source": text})
        self.drop_heading_items()
        self.apply_sex_loads()
        for block in self.blocks:
            specs = block.get("set_specs") or []
            count = (block["format"] or {}).get("sets") or (block["format"] or {}).get("rounds")
            if len(specs) == 1 and specs[0].get("_implicit") and count and count > 1:
                # '5 Sets:' then '5 Reps at 80% of 1RM': one line for every set
                block["set_specs"] = [{**specs[0], "set": k + 1} for k in range(min(count, 30))]
                self.set_specs.extend({**specs[0], "set": k + 2, "block": None} for k in range(min(count, 30) - 1))
            for spec in block.get("set_specs") or []:
                spec.pop("_implicit", None)
            specs = block.get("set_specs") or []
            if specs and len(block["items"]) == 1 and len({(s["reps"], s["percent"], s.get("percent_max")) for s in specs}) == 1:
                item = block["items"][0]
                if specs[0]["reps"] is not None and not any(k in item for k in ("reps", "reps_range", "reps_scheme")):
                    item["reps"] = specs[0]["reps"]
                    item["measure"] = "reps"
                if specs[0]["percent"] is not None and not (item.get("load") or {}).get("percent"):
                    item.setdefault("load", {})["percent"] = specs[0]["percent"]
                    if specs[0].get("percent_max") is not None:
                        item["load"]["percent_max"] = specs[0]["percent_max"]
                if count and "sets" not in item:
                    item["sets"] = count
        for spec in self.set_specs:
            spec.pop("_implicit", None)
        title_complex = bool(re.search(r"\bcomplex\b", self.title or "", re.I)) and len([b for b in self.blocks if b["items"]]) == 1
        for block in self.blocks:
            # A block labelled 'Complex', or the one block of a part titled '... Complex', holds the parts of one complex
            if title_complex and block["items"] and all((i.get("reps") or 99) <= 5 for i in block["items"]) and len(block["items"]) >= 2 \
                    and not any("complex_group" in i for i in block["items"]):
                self.complex_count += 1
                for item in block["items"]:
                    item["complex_group"] = self.complex_count
            if (re.fullmatch(r"\W*(?:barbell\s+|the\s+)?complex\W*", block.get("label_source") or "", re.I)
                    and len(block["items"]) >= 2 and not any("complex_group" in item for item in block["items"])):
                self.complex_count += 1
                for item in block["items"]:
                    item["complex_group"] = self.complex_count
        self.fill_effort_items()
        self.fill_from_headings()
        self.split_odd_even()
        self.fold_increments()
        for block in self.blocks:
            for item in block["items"]:
                for one in [item] + item.get("alternatives", []):
                    load = one.get("load") or {}
                    if (one.get("exercise_id") and self.category(one["exercise_id"]) in {"machine", "monostructural"}
                            and load.get("percent") is not None and load.get("rx_male") is None and load.get("rx_female") is None):
                        # '10:00 Easy (50–60%)' on a BikeErg, '1000m Row @ 80–85% of Week 1's pace': how hard, not a load
                        span = f"{number(load['percent'])}" + (f"-{number(load['percent_max'])}" if load.get("percent_max") is not None else "")
                        one.setdefault("modifiers", []).append(f"{span}% effort")
                        one.pop("load")
                pieces = [item] + item.get("alternatives", [])
                for one in pieces:
                    if (one.get("male_female") or {}).get("field") == "reps" and "calories" in one and "reps" not in one:
                        one["male_female"]["field"] = "calories"  # '20/16 Echo Bike Calories': the split is of calories
                if any("calories" in one for one in pieces):
                    for one in pieces:
                        if (one.get("exercise_id") and is_erg(one["exercise_id"], self.category(one["exercise_id"]))
                                and "reps" in one and "calories" not in one and one.get("measure") == "reps"
                                and not re.search(r"\bstrokes?\b", one.get("name_source") or "", re.I)):
                            # '10 Row or 10 Cal Ski', '20/16 Calorie Echo Bike*' with the option '*30/25 Bike Erg':
                            # the choices share the unit
                            one["calories"] = one.pop("reps")
                            one["measure"] = "calories"
                            if (one.get("male_female") or {}).get("field") == "reps":
                                one["male_female"]["field"] = "calories"
        for index in range(len(self.blocks) - 1, 0, -1):
            block, before = self.blocks[index], self.blocks[index - 1]
            fmt = block["format"] or {}
            # 'Build over 5 Sets' after the items: it belongs to the block above, not to a new empty block
            last_item_line = max((item["line"] for item in before["items"]), default=0)
            heading_between = any(line["role"] == "unparsed" and last_item_line < line["n"] < block.get("_line", 0)
                                  for line in self.lines)  # 'Track 2 — Barbell/Rig Flow' then '3 Rounds': a new piece
            if (not block["items"] and not block.get("set_specs") and not block.get("label_source") and fmt
                    and not heading_between
                    and before["items"] and set(fmt) <= {"sets", "rounds", "type", "sets_range", "rounds_range"}
                    and not any((before["format"] or {}).get(k, v) != v for k, v in fmt.items() if k != "type")):
                merged = dict(before["format"] or {})
                for key, value in fmt.items():
                    if key != "type" or "type" not in merged:
                        merged[key] = value
                before["format"] = merged
                del self.blocks[index]
        for block in self.blocks:
            fmt = block["format"] or {}
            count = fmt.get("sets") or fmt.get("rounds")
            if (fmt.get("type") in {"amrap", "max_effort"} and fmt.get("duration_s") and count and count > 1
                    and not fmt.get("interval_s") and not fmt.get("work_s") and not fmt.get("_total")):
                # '6 Sets:' + 'AMRAP 5': the time is for each set
                fmt["work_s"] = fmt["duration_s"]
                fmt["duration_s"] = count * fmt["duration_s"] + (count - 1) * (block.get("rest_s") or fmt.get("rest_s") or 0)
            team = fmt.get("team_size") or next((b["format"].get("team_size") for b in self.blocks if b["format"] and b["format"].get("team_size")), None)
            for each, total in (("rounds_each", "rounds"), ("sets_each", "sets")):
                if fmt.get(each) and team and (not fmt.get(total) or fmt[total] == fmt[each]):
                    fmt[total] = fmt[each] * team  # '10 Rounds Each' for a team of 2: 20 rounds, taken in turn
            fmt.pop("_total", None)
        stations = sum(1 for line in self.lines if re.match(r"^\W*station\s*\d", line["text_source"], re.I))
        for block in self.blocks:
            fmt = block["format"] or {}
            if fmt.get("station_s") and fmt.get("rounds") and stations and not fmt.get("duration_s"):
                fmt["duration_s"] = fmt["rounds"] * stations * fmt["station_s"]
            sets = {item.get("sets") for item in block["items"]}
            if fmt.get("interval_s") and not fmt.get("rounds") and not fmt.get("duration_s") and len(sets) == 1 and None not in sets:
                # 'Every 0:45' with '20x100ft Shuttle Runs': 20 intervals
                fmt["rounds"] = sets.pop()
                fmt["duration_s"] = fmt["rounds"] * fmt["interval_s"]
            fill_duration(fmt)
            if (fmt.get("type") == "intervals" and fmt.get("work_s") and fmt.get("rest_s") is not None and len(block["items"]) > 1
                    and not any(has_amount_fields(item) for item in block["items"])):
                # '2 Rounds' + '1 Min Work/ 20s Rest' over five movements with no amounts: one interval per movement
                fmt["duration_s"] = (fmt.get("rounds") or fmt.get("sets") or 1) * len(block["items"]) * (fmt["work_s"] + fmt["rest_s"])
        for block in self.blocks:
            if block["format"] is not None and not block["format"]:
                block["format"] = None
        return {"blocks": [b for b in self.blocks if b["items"] or b.get("label_source") or b["format"] or b.get("set_specs")],
                "set_specs": self.set_specs, "lines": self.lines, "formats": self.formats,
                "pending_doses": self.pending_doses}

    # -- blocks --
    def new_block(self, label: str | None = None) -> dict:
        block = {"label_source": label, "format": None, "items": [], "_line": getattr(self, "current_n", 0)}
        self.blocks.append(block)
        return block

    def current(self) -> dict:
        if not self.blocks:
            return self.new_block()
        return self.blocks[-1]

    def open_block(self, label: str | None = None, fmt: dict | None = None) -> dict:
        """Start a new block, unless the current one is still empty and can take the label or format."""
        option = re.match(r"^option\s*([a-z0-9]{1,2})\b", label or "", re.I)
        if option:
            # Options are choices: only one block of a choice group is done.
            if option.group(1).lower() in {"a", "1"} or not self.choice_group:
                self.choice_group += 1
            block = self.new_block(label)
            block["choice"] = True
            block["choice_group"] = self.choice_group
            if fmt:
                block["format"] = dict(fmt)
                self.formats.append(fmt)
            context = self.context_exercise(label)
            if context:
                block["context_exercise"] = context
            return block
        block = self._open_block(label, fmt)
        context = self.context_exercise(label) if label else None
        if context:
            block["context_exercise"] = context
            self.last_context = context
        elif getattr(self, "last_context", None) and not block.get("context_exercise"):
            block["context_exercise"] = self.last_context  # 'Bike Erg Option 1:' ... 'then' ... '1:00 @ 70%'
        return block

    def title_exercise_of(self, title: str) -> str | None:
        """The exercise a title names as a whole: 'Back Squat 5x5' -> back-squat."""
        words = [w for w in normalise_name(re.sub(r"\S*\d\S*", " ", title))[0].split()
                 if w not in {"progression", "pyramid", "position", "work", "complex", "cycle", "test", "day", "week",
                              "build", "heavy", "max", "wave", "for", "load", "strength", "accessory", "development",
                              "optional", "extra", "work", "volume"}]
        return self.resolver.resolve(" ".join(words)) if words else None

    def context_exercise(self, label: str) -> str | None:
        """A machine or run named in a block label ('Row Sprint Intervals - 4 Sets')."""
        words = normalise_name(re.sub(r"\d+", " ", label))[0].split()
        for size in (3, 2, 1):
            for start in range(len(words) - size + 1):
                exercise_id = self.resolver.resolve(" ".join(words[start:start + size]))
                if exercise_id and self.resolver.exercises.get(exercise_id, {}).get("category") in {"monostructural", "machine"}:
                    return exercise_id
        return None

    def _open_block(self, label: str | None = None, fmt: dict | None = None) -> dict:
        block = self.blocks[-1] if self.blocks else None
        if (block is not None and fmt and not label and len(block["items"]) == 1 and not has_amount_fields(block["items"][0])
                and block.get("label_source") and re.fullmatch(r"[A-H]\d?[.):]?", block["label_source"].strip())
                and not block["format"]):
            block["format"] = dict(fmt)
            self.formats.append(fmt)
            return block
        if (block is not None and fmt and not label and len(block["items"]) == 1 and not has_amount_fields(block["items"][0])
                and not block["format"] and not block.get("label_source") and not block.get("set_specs")
                and not block["items"][0].get("label_source") and not block["items"][0].get("alternatives")):
            # 'Rowing' then '14 Sets': the bare name heads the block that the format line starts
            block["format"] = dict(fmt)
            self.formats.append(fmt)
            return block
        if block is not None and not block["items"] and not block.get("set_specs"):
            if label and block.get("label_source") and TRANSITION_RE.match(block["label_source"]) and not block["format"]:
                block["label_source"] = label  # 'Then' followed by 'Cash Out:' is one block
            elif label and block.get("label_source"):
                block = self.new_block(label)
            elif label and block["format"] and self.pending_doses and TRANSITION_RE.match(label):
                block = self.new_block(label)  # '5 Sets of 5 Reps @ 80-85%' waits for the title's lift; 'Then' is the next piece
            elif label:
                block["label_source"] = label
            if fmt and block["format"]:
                # Two format lines in a row merge, unless the second one restates a value.
                if any(k in block["format"] and block["format"][k] != v for k, v in fmt.items() if k != "type"):
                    block = self.new_block(label)
        else:
            block = self.new_block(label)
        if fmt:
            merged = dict(block["format"] or {})
            for key, value in fmt.items():
                if key == "type" and "type" in merged and merged["type"] != value:
                    order = FORMAT_TYPES
                    merged["type"] = value if order.index(value) < order.index(merged["type"]) else merged["type"]
                elif key not in merged:
                    merged[key] = value
            block["format"] = merged
            self.formats.append(fmt)
        return block

    def add_items(self, items: list[dict], n: int, label: str | None) -> None:
        for item in items:
            for one in [item] + item.get("alternatives", []):
                role = self.resolver.not_exercise.get(re.sub(r"\s+", " ", one.get("name_source") or "").strip().lower())
                if role and one.get("exercise_id") is None:
                    # '9 - The Month', 'M/F Teams = 135 Cals': not an exercise; the whole line takes the listed role
                    self.line_role = role
                    return
        block = self.current()
        if len(items) == 1 and items[0].get("exercise_id") is None and items[0].get("key", "") == "":
            parts = next((re.fullmatch(r"\s*(\d+)(?:\s*\+\s*(\d+))+\s*", d) and re.findall(r"\d+", d)
                          for d in items[0].get("details_source", []) if re.fullmatch(r"\s*\d+(?:\s*\+\s*\d+)+\s*", d)), None)
            members = block["items"][-len(parts):] if parts and len(block["items"]) >= len(parts) else []
            if (members and len({m.get("complex_group") for m in members}) == 1 and members[0].get("complex_group")
                    and not any(has_amount_fields(m) for m in members) and all(m.get("exercise_id") for m in members)):
                # '(1+1) x 5 Reps @ 70%' under 'Snatch Pull + Power Snatch': 1 of each, 5 times, at that load
                expanded = []
                for member, count in zip(members, parts):
                    one = {"exercise_id": member["exercise_id"], "name_source": member.get("name_source", ""),
                           "key": member.get("key", ""), "reps": int(count), "measure": "reps", "exercise_from_label": True}
                    if items[0].get("reps"):
                        one["sets"] = items[0]["reps"]
                    if items[0].get("load"):
                        one["load"] = dict(items[0]["load"])
                    expanded.append(one)
                items = expanded
        context = block.get("context_exercise") or self.title_context
        heading = block["items"][-1] if block["items"] else None
        if (heading and heading.get("exercise_id") and not has_amount_fields(heading) and context and context != heading["exercise_id"]
                and self.resolver.exercises.get(heading["exercise_id"], {}).get("category") in {"machine", "monostructural"}):
            context = heading["exercise_id"]  # 'Echo Bike Conditioning' heads the lines below it
        for item in items:
            if item.get("exercise_id") is not None:
                continue
            fill = None
            if context and (item.get("key", "") in CONTEXT_FILL_KEYS
                            or item.get("measure") in {"time", "distance", "calories"} and "reps" not in item
                            and all(w in EFFORT_WORDS for w in item.get("key", "").split())):
                fill = context
            elif item.get("key", "") == "" and self.title_exercise:
                fill = self.title_exercise
            if fill:
                item["exercise_id"] = fill
                item["exercise_from_label"] = True
                item.pop("unresolved", None)
        if self.join_next and block["items"]:
            previous = block["items"][-1]
            if "complex_group" not in previous:
                self.complex_count += 1
                previous["complex_group"] = self.complex_count
            group = previous["complex_group"]
        elif len(items) > 1 and not any(item.get("_sequence") for item in items):
            self.complex_count += 1
            group = self.complex_count
        else:
            group = None
        self.join_next = False
        if (len(items) > 1 and items[-1].get("per_side") and group is not None
                and re.search(r"(?:/\s*|\beach\s+)(?:side|arm|leg)s?\W*$", self.current_text, re.I)):
            # '5 Single Arm KB Front Squats + 5 Single arm KB Push Press/side': the side count is for the whole complex
            for item in items:
                if (self.resolver.exercises.get(item.get("exercise_id") or "") or {}).get("unilateral"):
                    item["per_side"] = True
        for item in items:
            item["line"] = n
            if label:
                item["label_source"] = label
            if group is not None:
                item["complex_group"] = group
            block["items"].append(item)
        for item in items:
            for detail in item.get("details_source", []):
                every = re.fullmatch(r"\s*every\s+(\d{0,2}:\d\d|\d+\s*(?:sec(?:ond)?s?|min(?:ute)?s?))\s*", detail, re.I)
                if every and not (block["format"] or {}).get("interval_s"):
                    interval = first_time(every.group(1))
                    fmt = {**(block["format"] or {}), "type": "emom", "interval_s": interval}
                    if item.get("sets") and not fmt.get("rounds"):
                        fmt["rounds"] = item["sets"]
                        fmt["duration_s"] = item["sets"] * interval
                    block["format"] = fmt
                    self.formats.append(fmt)
        if items and re.search(r"[\w)]\s?\*+\s*(?:\(|$)", self.current_text) and not self.current_text.lstrip().startswith("*"):
            self.starred_items.extend(items)  # '15/12 Calorie Echo Bike*': a footnote below refers to it
        if items:
            if self.pending_doses and not has_amount_fields(items[0]):
                merge_dose_into(items[0], self.pending_doses.pop(0), block)
                self.dose_above = True  # this part writes each dose above its exercise
            self.last_item, self.last_item_block = items[-1], block

    # -- lines --
    def classify(self, n: int, text: str) -> str:
        self.current_text = text
        self.current_n = n
        self.line_role = None
        text = re.sub(r"(?<=\d)(\s*)(?:ses|serts|setts)\b", r"\1Sets", text, flags=re.I)  # '2 Ses @ 73%' is '2 Sets @ 73%'
        role = self._classify_line(n, text)
        self.previous_role = self.line_role or role
        if self.line_role:
            if self.line_role == "block_label":
                self.open_block(tidy(text).strip(" :-–"))
            return self.line_role
        return role

    def _classify_line(self, n: int, text: str) -> str:
        in_notes = self.note_mode
        fold = ascii_fold(tidy(text)).strip(" *:")
        turns = re.search(r"\balternating\s+rounds?\s+until\s+you\s+(?:have\s+)?both\s+(?:done|completed)\s+(\d+|[a-z]+)\s+each\b", fold, re.I)
        if turns and (turns.group(1).isdigit() or turns.group(1).lower() in NUMBER_WORDS) and self.blocks:
            # 'Alternating Rounds Until You have BOTH done 5 Each:': 5 rounds each, taken in turn
            each = int(turns.group(1)) if turns.group(1).isdigit() else NUMBER_WORDS[turns.group(1).lower()]
            block = self.current() if not self.current()["items"] else self.open_block(None)
            block["format"] = {"type": "not_timed", **(block["format"] or {}), "rounds_each": each}
            self.formats.append({"rounds_each": each})
            return "format"
        if re.fullmatch(r"max(?:imum)?(?:\s+effort)?(?:\s+unbroken)?\s*:", ascii_fold(tidy(text)).strip(" *"), re.I):
            self.open_block(tidy(text).strip(" :*"))  # 'Max Effort UNBROKEN:' heads the max lines below; it names nothing
            return "block_label"
        complex_count = re.fullmatch(r"\d+\s+(?:barbell\s+|dumbbell\s+|db\s+|kb\s+|kettlebell\s+)?complex(?:es)?", fold, re.I)
        if complex_count and self.blocks and self.current()["items"] and (
                (self.current()["format"] or {}).get("sets") or (self.current()["format"] or {}).get("rounds")):
            # '1 Barbell Complex' inside '3 Sets:': one more item of the set, written on the next line
            return "format"
        role = self._classify(n, text)
        if role in ("note", "unparsed") and not in_notes:
            if self.rescue(n, text, role):
                return "item"
        return role

    def rescue(self, n: int, text: str, role: str) -> bool:
        """A note or unparsed line that is really an item: '*200m Run after each round', 'Rack Jerk',
        'Back Squat 5RM'. Coaching sentences, scores and rules stay notes."""
        clean = tidy(text)
        footnote = clean.startswith("*") or role == "note"
        body = clean.strip("*").strip()
        body = BULLET_RE.sub("", body, count=1).strip()
        body = re.sub(r"^week\s*\d+\s*:\s*", "", body, flags=re.I)
        body = re.sub(r"\s+-\s+record\s+(?:result|time|score)s?\.?$", "", body, flags=re.I)
        fold = ascii_fold(body).lower()
        if clean.startswith("*") and len(self.starred_items) == 1:
            # '*21/18 Calorie Bike Erg if all Echos are taken', '*Advanced - 25-50ft Handstand Walk': another option
            # for the one item marked with '*'
            option = re.sub(r"^(?:adv(?:anced)?|scaled?|sub(?:stitute)?|option(?:al)?|alt(?:ernative)?|or)\b\.?\s*[-:–]?\s*", "", body, flags=re.I)
            condition = re.search(r"\s+(?:if|when|for)\s+.*$|\s*[-–(]\s*(?:if|when)\b.*$", option, re.I)
            core_option = option[:condition.start()] if condition else option
            alt = parse_one_item(core_option.strip(" .,"), self.resolver)
            if (alt and alt.get("exercise_id") and not re.search(r"\b(?:score|rules?)\b|=", fold)
                    and len(core_option.split()) <= 8 and alt.get("exercise_id") != self.starred_items[0].get("exercise_id")):
                alt["footnote"] = True
                if condition:
                    alt.setdefault("details_source", []).append(tidy(condition.group(0)).strip(" -–()"))
                if option != body:
                    alt.setdefault("modifiers", []).append(tidy(body[:len(body) - len(option)]).strip(" -–:.").lower())
                alt.pop("alternatives", None)
                self.starred_items[0].setdefault("alternatives", []).append(alt)
                return True
        lead = re.match(r"^((?:\d|:\d|max\b)[^,;]{2,40}?)\s*[,;]\s+(\S.*)$", body, re.I)
        if lead and not clean.startswith("*"):
            # '1:00 Row, Starting @ Average Pace from last week...': the exercise first, then coaching prose
            items = parse_item_text(lead.group(1), self.resolver)
            if (len(items) == 1 and items[0].get("exercise_id") and has_amount_fields(items[0])
                    and len(lead.group(1).split()) <= 5):
                items[0].setdefault("details_source", []).append(tidy(lead.group(2)))
                self.add_items(items, n, None)
                return True
        if not body or re.search(r"\b(?:score|scoring|rules?|scale|scaled|scaling|goal|target|note|if|should|must|try|"
                                 r"aim|focus|record|log|compare|click|http|www|cap|=)\b|=|\?", fold):
            return False
        body = re.sub(r"^(?:complete|perform|do)\s+(?=\d)", "", body, flags=re.I)
        body = re.sub(r"\s+in\s+\d+\s*(?:minutes?|mins?|min)\b", "", body, flags=re.I)
        core = re.sub(r"\s*\b(?:after|before)\s+(?:each|every)\s+(?:set|round|interval|minute)s?\b.*$", "", body, flags=re.I)
        core = re.sub(r"\s*\b(?:at|on)\s+the\s+(?:start|end|beginning)\b.*$", "", core, flags=re.I)
        limit = 10 if re.match(r"^(?:\d|max\b)", core, re.I) else 8
        if len(re.sub(r"\([^)]*\)", "", core).split()) > limit or is_sentence(re.sub(r"\([^)]*\)", "", core)) and len(core.split()) > limit:
            return False
        items = parse_item_text(core, self.resolver)
        if not items or not all(item.get("exercise_id") for item in items):
            return False
        if not any(has_amount_fields(item) for item in items):
            # With no amount, the whole line must be the name of an exercise.
            if len(items) != 1 or normalise_name(core)[0] not in self.resolver.names:
                return False
        if footnote:
            for item in items:
                item["footnote"] = True
        self.add_items(items, n, None)
        return True

    def _classify(self, n: int, text: str) -> str:
        clean = tidy(text)
        body = BULLET_RE.sub("", clean, count=1).strip() if not clean.startswith("**") else clean
        body_fold = ascii_fold(body)

        if self.note_mode:
            return "note"
        if JOINER_RE.match(clean):
            self.join_next = True
            return "format"
        if re.fullmatch(r"[-\s*]*(?:directly\s+|immediately\s+)?into[-:*\s]*", clean, re.I):
            block = self.current()
            if block["items"] and ((block["format"] or {}).get("sets") or (block["format"] or {}).get("rounds")):
                # '5 Sets: 5 Deadlifts, into 3 Seated Box Jumps': the same set goes on
                return "format"
        if TRANSITION_RE.match(clean):
            label = re.sub(r"^[-\s*]+|[-:*\s]+$", "", clean)
            self.open_block(label)
            return "block_label"

        # '1x', '2x:' alone: one or two rounds of what follows
        match = re.fullmatch(r"(\d+)\s*[x×]\s*:?", body_fold.strip())
        if match:
            self.open_block(None, {"rounds": int(match.group(1)), "type": "not_timed"})
            return "format"
        # 'Time Cap - 45:00', 'You Go, I Go Style:' state the format even when written like a note
        if re.match(r"^[\W_]*(?:time\s*cap|cap)\b", body_fold, re.I) or re.search(r"\b(?:you\s+go,?\s+i\s+go|i\s+go,?\s+you\s+go)\b", body_fold, re.I):
            fmt, left = extract_format(body_fold.strip("*-_ "))
            if (fmt.get("time_cap_s") or fmt.get("team_size")) and len(left.split()) <= 3:
                self.formats.append(fmt)
                block = self.current()
                block["format"] = {**fmt, **(block["format"] or {})}
                return "format"

        # '3 Second Descent', '3 sec descent, fast up': the tempo of the lift above, or of the lift the title names
        match = re.fullmatch(r"\W*(\d+)\s*-?\s*(?:seconds?|secs?|s)\s+(descent|lowering|eccentric)(?:\s*,\s*(fast\s+up))?\W*", body_fold, re.I)
        if match:
            modifier = f"{match.group(1)} second {match.group(2).lower()}" + (", fast up" if match.group(3) else "")
            if self.last_item is not None:
                self.last_item.setdefault("modifiers", []).append(modifier)
            else:
                self.pending_doses.append({"modifiers": [modifier]})
            return "format"
        # 'Partner 1:1 Work To Rest': work and rest in turn with a partner
        match = re.fullmatch(r"\W*partner\s+(\d)\s*:\s*(\d)\s+work\s+(?:to|:)\s+rest\W*", body_fold, re.I)
        if match:
            block = self.current()
            block["format"] = {**(block["format"] or {}), "work_rest_ratio": f"{match.group(1)}:{match.group(2)}", "team_size": 2}
            return "format"
        # '6th Set = Max Set at same weight', '1 Max Set at same weight to failure', '1 x Max Reps to failure': one more set
        # of the lift the title names, for max reps
        if re.fullmatch(r"\W*(?:\d+(?:st|nd|rd|th)\s+set\s*=\s*max\s+set|1\s*x?\s*max\s+(?:set|reps)).*?(?:same\s+weight|failure).*", body_fold, re.I) \
                and self.title_exercise:
            cap = re.search(r"cap\s+at\s+(\d+)", body_fold, re.I)
            item = {"exercise_id": self.title_exercise, "name_source": "", "max": True, "sets": 1, "from_title": True,
                    "modifiers": ["same weight"]}
            if cap:
                item["details_source"] = [f"cap at {cap.group(1)} reps"]
            block = self.current()
            if block["items"] or (block["format"] or {}).get("sets", 1) != 1 or (self.pending_doses and not block.get("label_source")):
                block = self.new_block(None)
            block["format"] = {"type": "not_timed", **(block["format"] or {}), "sets": 1}  # one set, after the main sets
            self.add_items([item], n, None)
            return "item"
        # 'Squat or Power is okay. Base this off ...': advice, not an exercise
        if re.search(r"\b(?:is|are)\s+(?:okay|ok|fine)\b", body_fold, re.I) and len(body.split()) >= 5:
            return "note"
        if re.fullmatch(r"\W*warm\s*up\s+to\s+\d+(?:\s*-\s*\d+)?\s*%\W*", body_fold, re.I):
            return "note"  # 'Warm up to 60-65%': how to reach the working weight
        if re.fullmatch(r"\W*max\s+set\s*:\W*", body_fold, re.I):
            self.open_block("Max Set")  # 'Max Set:' heads the items below
            return "block_label"
        # 'Repeat', 'Repeat 2x', 'Repeat x10', 'Repeat 3 times': the block above is done that many times in total
        rotation = re.fullmatch(r"\W*(?:min(?:ute)?|station)\s*\d+\s*[:\-–]\s*repeat\W*", body_fold, re.I)
        if rotation and (self.current()["format"] or {}).get("type") in {"emom", "intervals"}:
            return "format"  # 'Min 6: Repeat' in an EMOM: the rotation starts again; the EMOM already counts the minutes
        match = re.fullmatch(r"[\W_]*repeat(?:\s+(?:x\s*)?(\d+)\s*(?:x|times?|rounds?|(more)\s+times?)?|\s+(once|twice))?"
                             r"(?:\s+(?:for\s+)?(?:the\s+)?(?:above|sequence|circuit))?[\W_]*", body_fold, re.I)
        if match:
            # 'Repeat' and 'Repeat once' mean twice in total; 'Repeat 2 more times' means three times.
            count = (int(match.group(1)) + (1 if match.group(2) else 0) if match.group(1)
                     else {"once": 2, "twice": 2}.get((match.group(3) or "").lower(), 2))
            block = self.last_item_block or self.current()
            fmt = dict(block["format"] or {})
            if fmt.get("rounds") or fmt.get("sets"):
                fmt["repeat"] = count
            else:
                fmt["rounds"] = count
                fmt.setdefault("type", "not_timed")
            block["format"] = fmt
            self.formats.append({"repeat": count})
            return "format"

        # Set specs: '#1: 2 reps @ 65%', '5 @ 40%', '2 Sets @ 81%'
        match = SET_SPEC_RE.match(body_fold)
        if match:
            block = self.current()
            number_in_block = len(block.setdefault("set_specs", [])) + 1
            spec = {"set": int(match.group("set")) if match.group("set") else number_in_block,
                    "reps": int(match.group("reps")), "percent": number(match.group("pct"))}
            if match.group("pct2"):
                spec["percent_max"] = number(match.group("pct2"))
            if not match.group("set"):
                spec["_implicit"] = True
            block["set_specs"].append(spec)
            self.set_specs.append({**spec, "block": None})
            return "set_spec"
        match = SET_SPEC_NOPCT_RE.match(body_fold)
        if match and (not match.group("rest").strip(" .,") or match.group("rest").strip().startswith("@")
                      or re.fullmatch(r"\s*\([^()]*\)\s*\.?", match.group("rest"))):
            block = self.current()
            spec = {"set": int(match.group("set")), "reps": int(match.group("reps")), "percent": None}
            block.setdefault("set_specs", []).append(spec)
            self.set_specs.append({**spec, "block": None})
            return "set_spec"
        match = SETSX_AT_RE.match(body_fold)
        if match and self.last_item is not None and self.last_item_block is self.current() and not has_amount_fields(self.last_item):
            # '4x2 @ 90%' under 'Snatch Pull': the dose of that exercise
            dose = {"sets": int(match.group("sets")), "reps": int(match.group("reps")), "reps_scheme": tidy(body),
                    "load": {"percent": number(match.group("pct"))}}
            if match.group("pct2"):
                dose["load"]["percent_max"] = number(match.group("pct2"))
            merge_dose_into(self.last_item, dose, None)
        if match:
            block = self.current()
            first = len(block.setdefault("set_specs", [])) + 1
            for k in range(int(match.group("sets"))):
                spec = {"set": first + k, "reps": int(match.group("reps")), "percent": number(match.group("pct"))}
                if match.group("pct2"):
                    spec["percent_max"] = number(match.group("pct2"))
                block["set_specs"].append(spec)
            return "set_spec"
        match = REPS_ONLY_RE.match(body_fold)
        if match and (self.current().get("set_specs") or self.current()["format"] and self.current()["format"].get("type") == "sets_for_load"):
            block = self.current()
            spec = {"set": len(block.setdefault("set_specs", [])) + 1, "reps": int(match.group("reps")), "percent": None}
            block["set_specs"].append(spec)
            return "set_spec"
        match = SETS_AT_RE.match(body_fold)
        if match:
            block = self.current()
            first = len(block.setdefault("set_specs", [])) + 1
            for k in range(int(match.group("count"))):
                spec = {"set": first + k, "reps": int(match.group("reps")) if match.group("reps") else None,
                        "percent": number(match.group("pct"))}
                block["set_specs"].append(spec)
                self.set_specs.append({**spec, "block": None})
            return "set_spec"

        # 'Build to 85-90%': the top load of the exercise above
        match = re.fullmatch(r"\W*build(?:ing)?\s+(?:up\s+)?to\s+(?:~\s*)?(\d+(?:\.\d+)?)\s*(?:[-–]\s*(\d+(?:\.\d+)?))?\s*%\W*", body_fold, re.I)
        if match and self.last_item is not None:
            load = {"percent": number(match.group(1))}
            if match.group(2):
                load["percent_max"] = number(match.group(2))
            self.last_item["load"] = {**load, **(self.last_item.get("load") or {})}
            block = self.last_item_block or self.current()
            block["format"] = {"type": "sets_for_load", **(block["format"] or {})}
            return "format"
        # '@ 85-87% of Week 1's 5RM': the load of the exercise above, as a share of a rep max
        match = re.fullmatch(r"\W*@?\s*(\d+(?:\.\d+)?)\s*(?:[-–]\s*(\d+(?:\.\d+)?))?\s*%\s*of\s+(?:(?:your|week\s*\d+'?s?|last\s+week'?s?|"
                             r"today'?s?|the|tested|new)\s+)*(\d+)\s*-?\s*(?:rm|rep\s*max)\b\W*", body_fold, re.I)
        if match:
            load = {"percent": number(match.group(1)), "percent_of_rm": int(match.group(3))}
            if match.group(2):
                load["percent_max"] = number(match.group(2))
            if self.last_item is not None:
                self.last_item["load"] = {**load, **(self.last_item.get("load") or {})}
            else:
                self.pending_doses.append({"load": load})
            return "format"
        # 'Each Set at 78-78-81-81-85-90%': one percent per set
        match = re.match(r"^\W*(?:each\s+set\s+at|sets?\s+at|@)\s*(\d+(?:\s*-\s*\d+){2,})\s*%", body_fold, re.I)
        if match:
            block = self.last_item_block or self.current()
            specs = block.setdefault("set_specs", [])
            for value in re.findall(r"\d+", match.group(1)):
                specs.append({"set": len(specs) + 1, "reps": None, "percent": int(value)})
            return "set_spec"
        # '1 Set: 73%', '2 Sets @ 86%+': sets at a percent, the reps as before
        match = re.fullmatch(r"\W*(\d+)\s*sets?\s*[:@]\s*(\d+(?:\.\d+)?)\s*(?:[-–]\s*(\d+(?:\.\d+)?))?\s*\+?\s*%\+?\W*", body_fold, re.I)
        if match:
            block = self.current()
            specs = block.setdefault("set_specs", [])
            for _ in range(min(int(match.group(1)), 20)):
                spec = {"set": len(specs) + 1, "reps": None, "percent": number(match.group(2))}
                if match.group(3):
                    spec["percent_max"] = number(match.group(3))
                specs.append(spec)
            return "set_spec"
        # 'Set 2: 74%', 'Sets 4 and 5: 77+%', '@ 85+%'
        match = SET_PCT_RE.match(body_fold)
        if match:
            block = self.current()
            specs = block.setdefault("set_specs", [])
            first = int(match.group(1)) if match.group(1) else len(specs) + 1
            last = int(match.group(2)) if match.group(2) else first
            for k in range(first, min(last, first + 20) + 1):
                spec = {"set": k, "reps": None, "percent": number(match.group(3))}
                if match.group(4):
                    spec["percent_max"] = number(match.group(4))
                specs.append(spec)
            return "set_spec"

        # A line that qualifies the item above it: '(135/95)', '(High Hang + Hang)', '2 sec up / 2 sec down'
        if self.last_item is None and self.pending_doses:
            qualifier = parse_qualifier_line(body, self.resolver)
            if qualifier and "modifiers" in qualifier:
                self.pending_doses[-1].setdefault("modifiers", []).extend(qualifier["modifiers"])
                return "format"
        if self.last_item is not None:
            qualifier = parse_qualifier_line(body, self.resolver)
            if qualifier:
                target = self.last_item
                if "alternatives_text" in qualifier:
                    alt = parse_one_item(qualifier["alternatives_text"], self.resolver)
                    if alt:
                        target.setdefault("alternatives", []).append(alt)
                        return "item"
                elif "positions_source" in qualifier:
                    target.setdefault("details_source", []).append(qualifier["positions_source"])
                    return "format"
                else:
                    for key, value in qualifier.items():
                        if key in ("modifiers", "details_source"):
                            target.setdefault(key, []).extend(v for v in value if v not in target.get(key, []))
                        elif key not in target:
                            target[key] = value
                    return "format"

        # 'Complex = 1 Squat Clean + 1 Hang Squat Clean': the parts of the complex
        match = re.match(r"^(?:the\s+)?complex\s*[=:]\s*(.+)$", body_fold, re.I)
        if match:
            items = parse_item_text(body[len(body) - len(match.group(1)):], self.resolver)
            if items and all(item.get("exercise_id") for item in items):
                self.add_items(items, n, None)
                return "item"
        # '1st Rep = 3 Sec Negative', '2+3 Rep = Regular': how each rep is done
        if re.match(r"^\d+(?:st|nd|rd|th)?(?:\s*[+&-]\s*\d+(?:st|nd|rd|th)?)*\s*reps?\s*=", body_fold, re.I):
            if self.last_item is not None:
                self.last_item.setdefault("details_source", []).append(tidy(body))
            return "note"
        # 'DBs in Farmer Position', 'DB held goblet style': how the implement is held
        if (re.match(r"^(?:dbs?'?s?|dumbbells?|kbs?'?s?|kettlebells?|sandbag|barbell|plates?)\s+(?:held\s+(?:in\s+)?|in\s+)(?:the\s+)?"
                     r"(?:farmer'?s?|front[\s-]*rack|goblet|overhead|suitcase|back[\s-]*rack|bear[\s-]*hug)\b[\w\s'-]*$", body_fold, re.I)
                or re.match(r"^(?:farmer'?s?|front[\s-]*rack|goblet|suitcase)\s+(?:position|style|hold)\s+(?:dbs?'?s?|dumbbells?|kbs?'?s?|kettlebells?)$", body_fold, re.I)):
            modifier = tidy(body).lower()
            if self.pending_doses:
                self.pending_doses[-1].setdefault("modifiers", []).append(modifier)
            elif self.last_item is not None:
                self.last_item.setdefault("modifiers", []).append(modifier)
            return "format"

        # A dose line for the exercise above (or below, or in the title)
        dose = parse_dose_line(body)
        machine = self.current().get("context_exercise") or self.title_context
        if (dose and machine and any(k in dose for k in ("distance_m", "calories", "distance_m_range", "duration_s"))
                and (self.last_item is None or has_amount_fields(self.last_item))):
            dose = None  # '2x 200m at Easy' in a run part: the run itself, two times, not the dose of the line above
        if dose:
            self.attach_dose(dose)
            return "format"

        # Rest lines
        match = REST_RE.match(body_fold.strip("-* "))
        rest_tail = (match.group("rest") if match and match.group("rest") is not None else (match.group("rest2") if match else "")) or ""
        if match and len(body.split()) <= 10 and not re.search(r"\b(then(?! repeat)|row|run|bike|plank|hold)\b", rest_tail, re.I):
            seconds = first_time(body_fold)
            block = self.current()
            ratio = re.search(r"\b(\d)\s*:\s*(\d)\b(?!\d)", body_fold)
            if seconds is None and ratio and re.fullmatch(r"\W*rest\s+\d\s*:\s*\d\W*", body_fold, re.I):
                block["format"] = {**(block["format"] or {}), "work_rest_ratio": f"{ratio.group(1)}:{ratio.group(2)}"}
            between = re.search(r"\bbetween\b|\bb/t\b|after\s+each\s+(?:set|round)|\bper\s+(?:set|round)\b", body_fold, re.I)
            again = re.search(r"\brepeat\b(?:\s+for)?(?:\s+a)?(?:\s+total\s+of)?\s*(\d+|[a-z]+)?\s*(?:total\s+)?(sets?|rounds?|cycles?|times)?",
                              body_fold, re.I)
            if again:
                # 'Rest 2:00 and repeat', 'Rest 1 minute. Repeat for a total of 5 cycles.': the block is done again
                word = (again.group(1) or "").lower()
                stated = int(word) if word.isdigit() else NUMBER_WORDS.get(word)
                count = stated if stated and again.group(2) else 2
                fmt_now = dict(block["format"] or {})
                if count not in (fmt_now.get("sets"), fmt_now.get("rounds")):
                    if fmt_now.get("rounds") or fmt_now.get("sets"):
                        fmt_now["repeat"] = count
                    else:
                        # an AMRAP done again is sets of that AMRAP ('Max rounds in 3 minutes', 'Repeat for a total of 5
                        # cycles'): the time then counts once per set
                        as_sets = (again.group(2) or "").lower().startswith("set") or fmt_now.get("type") in {"amrap", "max_effort"}
                        fmt_now["sets" if as_sets else "rounds"] = count
                        fmt_now.setdefault("type", "not_timed")
                    block["format"] = fmt_now
                    self.formats.append({"repeat": count})
            total = re.search(r"\bcomplete\s+(\d+)\s+total\s+(sets|rounds)\b", body_fold, re.I)
            if total and not (block["format"] or {}).get(total.group(2).lower()):
                # 'Rest 1:00 Between Sets - Complete 10 Total Sets': the set count of the block
                field = total.group(2).lower()
                block["format"] = {"type": "not_timed", **(block["format"] or {}), field: int(total.group(1))}
                block[field] = int(total.group(1))
            span = rest_range(body_fold)
            if span and seconds is not None:
                seconds = span[0]  # a range keeps both ends; rest_s is always the low end
            if seconds is not None:
                # rest_s is the first rest. A second, different rest is kept too: the one written as
                # 'between sets' goes to rest_between_s.
                if block.get("rest_s") is None:
                    block["rest_s"] = seconds
                    block["rest_s_is_between"] = bool(between)
                    if span:
                        block["rest_s_range"] = list(span)
                elif block["rest_s"] != seconds and block.get("rest_between_s") is None:
                    if between or not block.get("rest_s_is_between"):
                        block["rest_between_s"] = seconds
                    else:
                        block["rest_between_s"], block["rest_s"] = block["rest_s"], seconds
            return "rest"

        # Time windows: '0:00 - 10:00', 'At 0:00'
        match = TIME_WINDOW_RE.match(body_fold)
        if match and not (self.note_mode):
            start = clock_seconds(match.group(1) or match.group(4))
            end = clock_seconds(match.group(2)) if match.group(2) else None
            remainder = (match.group("rest") or match.group("rest2") or "").strip()
            fmt, left = extract_format(remainder) if remainder else ({}, "")
            window = {"start_s": start}
            if end is not None:
                window["end_s"] = end
            remainder = remainder.strip(" -–—:")
            if not remainder or leftover_is_empty(left) or remainder.startswith(("→", "->")):
                if end is not None:
                    fmt = dict(fmt)
                    fmt.setdefault("duration_s", end - start)
                block = self.open_block(body.rstrip(":").strip(), fmt or None)
                block["window"] = window
                return "block_label"
            # '5:00 - 7:00 - Rest', '0:00 - 5:00 - Max Calorie Echo Bike': a window holding a rest or an item
            label = body[:len(body) - len(remainder)].strip(" -–—:")
            if re.fullmatch(r"rest\b.*", remainder, re.I) and len(remainder.split()) <= 4:
                block = self.open_block(label)
                block["window"] = window
                if end is not None:
                    block["rest_s"] = end - start
                return "rest"
            items = parse_item_text(remainder, self.resolver)
            if items and all(item.get("exercise_id") for item in items):
                block = self.open_block(label)
                block["window"] = window
                self.add_items(items, n, None)
                return "item"

        # Clear notes
        if WEEK_RE.match(body_fold) and len(body.split()) <= 4:
            return "note"
        if re.match(r"^\d+[-\s]*(?:seconds?|sec|s)\s+(?:(?:bottom|top)\s+)?(?:pause|hold)\b", body_fold, re.I) and len(body.split()) <= 8:
            return "note"
        header = re.fullmatch(r"\*\*\s*((?:set|round|part|station|week|day|option)\s*[a-z0-9]{1,2})\s*:?\s*\*\*\s*:?", clean, re.I)
        if header:
            self.open_block(header.group(1).strip().title())
            return "block_label"
        if NOTE_START_RE.match(clean) or NOTE_START_RE.match(body):
            # A heading such as 'Notes:' makes the following lines notes, up to the next blank line.
            if (NOTE_HEADER_RE.match(clean) or re.match(r"^\*\*[^*]+\*\*\s*$", clean)
                    or re.match(r"^(?:notes?|goal|goals|coach'?s? notes?|rules|scaling|scaled(?: version)?|stimulus|"
                                r"target(?: time| score)?|time cap)\s*:?\s*$", body, re.I)):
                self.note_mode = True
            return "note"

        # '♀ 35-lb (15-kg) dumbbell', 'Women: 105 lb.': the load for the part, by sex
        match = re.match(r"^(♀|♂|women|men|female|male)\s*[:\-]?\s*(\d+(?:\.\d+)?\s*(?:lbs?|kg)?(?:\s*,?\s*then\s+\d+(?:\.\d+)?\s*(?:lbs?|kg)?)+)\s*\.?$",
                         tidy(body), re.I)
        if match:
            sex = "rx_female" if match.group(1).lower() in {"♀", "women", "female"} else "rx_male"
            values = [number(v) for v in re.findall(r"\d+(?:\.\d+)?", match.group(2))]
            unit = "kg" if "kg" in match.group(2).lower() else "lb"
            for index, value in enumerate(values, start=1):
                self.sex_loads.append((sex, value, unit, f"weight {index}"))
            return "format"
        match = SEX_LOAD_RE.match(tidy(body))
        if match:
            sex = "rx_female" if match.group(1).lower() in {"♀", "women", "woman", "female", "f", "w"} else "rx_male"
            unit = "kg" if match.group(3).lower().startswith("k") else "pood" if match.group(3).lower() == "pood" else "lb"
            self.sex_loads.append((sex, number(match.group(2)), unit,
                                   (match.group(4) or "").lower()))
            return "format"
        # 'Men: 155 lb.' states the load for the part
        if re.fullmatch(r"(?:men|women|male|female|rx|scaled|m|f)\s*[:\-]\s*\d+(?:/\d+)?\s*(?:lbs?|#|kg|pounds?)?\.?", body_fold.strip(), re.I):
            return "format"

        # Labels at the start
        label = None
        item_label = None
        rest = body
        match = ITEM_LABEL_RE.match(rest)
        if match and len(rest) > match.end():
            item_label = (match.group("label") or match.group("label2")).strip()
            rest = rest[match.end():].strip()
        else:
            match = BLOCK_LABEL_RE.match(rest)
            if match:
                label = match.group("label").strip(" :.-–—")
                rest = rest[match.end():].strip()
                if label.lower() in {"strength", "conditioning", "accessory", "core", "skill", "gymnastics",
                                     "mobility", "stretch", "complex", "optional", "bonus", "warm up", "warm-up",
                                     "warmup", "primer", "activation"} and rest and not re.match(r"^[:\-–—(]", body[len(label):].strip() or ":"):
                    # 'Core Rows' is a name, not a label
                    if not (body[len(label):].strip().startswith((":", "-", "–", "—", "("))):
                        label, rest = None, body
        rest_clean = re.sub(r"^[\s\-–—]+|^:(?!\d)|[\s:\-–—]+$", "", rest)
        if item_label and re.fullmatch(r"(?:rest|off|recover|recovery)\b.*", rest_clean, re.I) and len(rest_clean.split()) <= 4:
            # 'Minute 5: Rest' keeps its place in the rotation
            block = self.current()
            turns = len({(item.get("label_source"), item["line"]) for item in block["items"]})
            block.setdefault("rest_slots", []).append({"label_source": item_label, "position": turns + 1})
            return "rest"
        fmt, left = extract_format(rest_clean) if rest_clean else ({}, "")
        if fmt.pop("_position", None) and not fmt and leftover_is_empty(left):
            # 'After 5 Rounds, Complete:': a new block after the rounds, with no round count of its own
            self.open_block(label or body.rstrip(":").strip())
            return "block_label"
        fmt.pop("_position", None)
        rep_max = fmt.pop("_rep_max", None)
        if rep_max is not None and leftover_is_empty(left.strip(" .")):
            if rep_max:
                self.attach_dose({"rep_max": rep_max})  # '12 minutes to build to a heavy triple': the lift of the title
            block = self.last_item_block
            if block is not None and block is self.current() and not block["format"] and not label:
                block["format"] = dict(fmt)
                self.formats.append(fmt)
            else:
                self.open_block(label, fmt)
            return "format"
        fmt_only = bool(fmt) and leftover_is_empty(left)
        if not fmt_only and "(" in rest_clean:
            # '50-40-30-20-10 (Females = 40-32-24-16-8 Bike Only)': a format line with a note in brackets
            bare_fmt, bare_left = extract_format(re.sub(r"\([^)]*\)?", " ", rest_clean))
            if bare_fmt and leftover_is_empty(bare_left):
                fmt, left, fmt_only = bare_fmt, "(" + rest_clean.split("(", 1)[1], True
        if fmt and not fmt_only and "(" in left and leftover_is_empty(re.sub(r"\([^)]*\)?", " ", left)):
            # '5 Rounds (Split as you like):', 'Every 10:00 x 3 Sets (Score = Total Meters):'
            fmt_only = True

        if not rest_clean:
            if label:
                self.open_block(label)
                return "block_label"
            if item_label:
                return "unparsed"
        if (fmt_only and set(fmt) <= {"reps_scheme"} and self.last_item is not None and not has_amount_fields(self.last_item)
                and self.last_item_block is self.current() and len(self.last_item_block["items"]) == 1
                and not (self.last_item_block["format"] or {}).get("reps_scheme")):
            self.last_item["reps_scheme"] = fmt["reps_scheme"]
            self.last_item["measure"] = "reps"
            return "format"
        if (fmt_only and not label and set(fmt) == {"type"} and fmt["type"] in {"sets_for_load", "rounds_for_quality"}
                and self.current()["items"]):
            # 'Build heavy' after the items: how the block is done, not a new block
            block = self.current()
            block["format"] = {**fmt, **(block["format"] or {})}
            return "format"
        if fmt_only:
            if not label and re.match(r"^\d+\s*[x×]\s*\d+", rest_clean):
                dose_items = parse_item_text(rest_clean, self.resolver)
                if len(dose_items) == 1 and dose_items[0].get("name_source") == "" and self.merge_dose(dose_items[0], None):
                    return "format"
            block = self.open_block(label, fmt)
            context = self.context_exercise(left) if "(" in left else None
            if context:
                # '10 Rounds (Echo bike or Bike Erg)': the machine for the lines below
                block["context_exercise"] = context
                self.last_context = context
            return "format" if not label else "block_label"

        # 'BikeErg 30:00 Total', 'Zone 2 Machine Effort': a machine that heads the effort lines below it
        machine = (self.context_exercise(rest_clean) if not label and not item_label and not re.match(r"^\W*[\d:]", rest_clean)
                   else None)
        if machine:
            words = [w for w in re.sub(r"[^a-z0-9: ]+", " ", ascii_fold(left if fmt else rest_clean).lower()).split()]
            names_left = normalise_name(" ".join(w for w in words if not re.fullmatch(r"[\d:]+", w)))[0].split()
            machine_words = set(normalise_name(self.resolver.exercises[machine]["name"])[0].split()) | {"bikeerg", "erg", "skierg", "machine"}
            if names_left and set(names_left) & machine_words and set(names_left) & {"total", "continuous", "conditioning", "effort", "zone"} and all(
                    w in machine_words or w in EFFORT_WORDS or w in {"total", "continuous", "zone", "2", "conditioning", "effort"} for w in names_left):
                clock = re.search(r"(?<![\d:])(\d{1,2}:\d\d)(?![\d:])", rest_clean)
                if clock and not (fmt or {}).get("duration_s"):
                    fmt = {**(fmt or {}), "duration_s": clock_seconds(clock.group(1))}  # 'BikeErg 30:00 Total'
                block = self.open_block(None, fmt or None)
                block["context_exercise"] = machine
                self.last_context = machine
                return "format"
        # An item: from what is left after the format phrases, or the whole rest.
        candidates = []
        if fmt:
            if left.strip(" :-–—,"):
                candidates.append(("fmt", left.strip(" :-–—,")))
        else:
            candidates.append(("plain", rest_clean))
        for mode, candidate in candidates:
            if label and LABEL_WORDS_RE.fullmatch(candidate.strip(" :-–—,")):
                label = f"{label}. {candidate.strip(' :-–—,')}" if re.fullmatch(r"[A-H]\d?", label) else f"{label} {candidate.strip(' :-–—,')}"
                self.open_block(label, fmt or None)
                return "block_label"
            items = parse_item_text(candidate, self.resolver)
            if not items:
                continue
            ends = re.search(r"\b(cash[\s-]*out|buy[\s-]*in)\b", ascii_fold(candidate), re.I)
            block_now = self.current()
            if (len(items) == 1 and items[0].get("sets") and not label and block_now["items"]
                    and (block_now["format"] or {}).get("sets")
                    and getattr(self, "previous_role", None) in {"rest", "unparsed"}):
                # '5 Sets: ...', 'Rest 90 seconds', '-Full Recovery-', then '5x (8 seconds at full sprint)': a new piece
                self.new_block(None)
                block_now = self.current()
            if (ends and not label and not item_label and block_now["items"]
                    and ((block_now["format"] or {}).get("rounds") or (block_now["format"] or {}).get("sets"))):
                # '90/75 Calorie Row Cash Out' after '6 Rounds': done once, after the rounds, not in each round
                self.new_block("Cash Out" if ends.group(1).lower().startswith("cash") else "Buy In")["format"] = {
                    "rounds": 1, "type": "not_timed"}
            if rep_max and mode == "fmt" and len(items) == 1 and not has_amount_fields(items[0]):
                items[0]["rep_max"] = rep_max  # 'In 10 Sets, Build to a Heavy Single Front Squat'
            elif rep_max == 0 and mode == "fmt" and len(items) == 1 and items[0].get("reps") and not items[0].get("sets"):
                items[0]["rep_max"] = items[0].pop("reps")  # 'build to a heavy set of 2 Power Snatch': a 2-rep max
                items[0].pop("measure", None)
            if any(item.get("key") in NOT_EXERCISE_KEYS for item in items):
                self.open_block(body.rstrip(":").strip(), fmt or None)
                return "block_label"
            # An unknown name with only a rep max or a percent ('% is based on...', 'Find a 1RM') is not an item.
            has_amount = any(has_amount_fields({k: v for k, v in it.items() if k != "rep_max"}) or
                             (it.get("rep_max") and it.get("exercise_id")) for it in items)
            context = self.current().get("context_exercise") or self.title_context or self.title_exercise
            resolved = all(it["exercise_id"] or (context and it.get("key", "") in CONTEXT_FILL_KEYS and has_amount_fields(it))
                           for it in items)
            lettered = bool(label and re.fullmatch(r"[A-H]\d?", label.strip(" .):")))
            # A dose line under a lettered part: 'A. DB Bench Press' then '4×12'
            if (len(items) == 1 and items[0].get("name_source") == "" and not label and not item_label
                    and self.merge_dose(items[0], fmt if mode == "fmt" else None)):
                return "format"
            # '30:00 Easy:', '40:00 Continuous', '30–35 min Easy Effort', '3:00' heading 'Max Rope Climbs', with no machine
            # anywhere in the label or title: a duration for what follows, not an item
            header_words = EFFORT_WORDS | {"completed", "as", "flow", "engine", "test", "ez", "conversational", "sustainable",
                                           "total", "minute", "minutes", "zone"}
            first = items[0] if len(items) == 1 else {}
            lists_machines = sum(1 for d in first.get("details_source", []) for p in re.split(r"\s*,\s*|\s+or\s+|/", d)
                                 if self.resolver.exercises.get(self.resolver.resolve(normalise_name(p)[0]) or "", {}).get("category")
                                 in {"machine", "monostructural"}) >= 2 if first else False
            if (first and not first.get("exercise_id") and not label and not item_label and not lists_machines
                    and (not context or first.get("key") in {"continuous flow", "completed as", "engine test"})
                    and (first.get("duration_s") or first.get("duration_s_range"))
                    and not any(k in first for k in ("reps", "reps_range", "distance_m", "calories", "sets"))
                    and all(w in header_words for w in first.get("key", "").split())):
                ends_open = bool(re.search(r"[:–-]\s*$", body.rstrip(" ,")))
                no_items_yet = not any(b["items"] for b in self.blocks)
                long_or_bare = (first.get("duration_s") or (first.get("duration_s_range") or [0])[0]) >= 600 or re.fullmatch(r"\d{1,2}:\d\d", body.strip())
                if ends_open or (no_items_yet and long_or_bare) or first.get("key") in {"continuous", "steady", "zone 2", "total", "continuous flow", "engine test", "completed as"}:
                    if first.get("duration_s_range"):
                        low, high = first["duration_s_range"]
                        self.open_block(None, {"duration_s": (low + high) // 2, "duration_s_range": [low, high]})
                    else:
                        self.open_block(None, {"duration_s": first["duration_s"]})
                    return "format"
            # Prose in brackets does not make an item line a sentence: '12 Dumbbell Arnold Rows (elbow out, wide grip row)'
            outside = re.sub(r"\([^)]*\)?", " ", candidate)
            if (resolved or has_amount or (lettered and len(candidate.split()) <= 8)) \
                    and not (not any(it.get("exercise_id") for it in items) and not resolved
                             and is_sentence(outside) and len(outside.split()) >= 7):
                if mode == "fmt" or label:
                    if label or fmt:
                        self.open_block(label, fmt if mode == "fmt" else None)
                if mode == "fmt" and fmt.get("reps") and len(items) == 1 and not any(
                        k in items[0] for k in ("reps", "reps_range", "duration_s", "distance_m", "calories")):
                    # '4 Sets of 5 - Weighted Pull Ups': the reps belong to the exercise of the line
                    if fmt.get("reps_max"):
                        items[0]["reps_range"] = [fmt["reps"], fmt["reps_max"]]
                    else:
                        items[0]["reps"] = fmt["reps"]
                    items[0]["measure"] = "reps"
                    if fmt.get("sets"):
                        items[0].setdefault("sets", fmt["sets"])
                self.add_items(items, n, item_label)
                return "item"
        if label or fmt or (rest_clean.endswith(":") or body.endswith(":")) and len(body.split()) <= 7:
            if is_sentence(body) and not label:
                return "note"
            self.open_block(label or body.rstrip(":").strip(), fmt or None)
            return "block_label"
        if is_sentence(body) or NOTE_START_RE.match(body):
            return "note"
        return "unparsed"

    def apply_sex_loads(self) -> None:
        """Give the loads of lines such as '♀ 35-lb dumbbell' / '♂ 50-lb dumbbell' to the items that use that implement."""
        if not self.sex_loads:
            return
        implements = {"dumbbell": "dumbbell", "kettlebell": "kettlebell", "barbell": "barbell", "ball": "medicine ball",
                      "medicine ball": "medicine ball", "wall ball": "medicine ball", "sandbag": "sandbag", "plate": "plate"}
        for sex, value, unit, implement in self.sex_loads:
            wanted = next((v for k, v in implements.items() if k in implement), None)
            numbered = re.fullmatch(r"weight \d+", implement)
            for block in self.blocks:
                for item in block["items"]:
                    if numbered:
                        if any(d.strip().lower() == implement for d in item.get("details_source", [])):
                            item.setdefault("load", {}).setdefault(sex, value)
                            item["load"].setdefault("unit", unit)
                        continue
                    equipment = self.resolver.equipment(item.get("exercise_id"))
                    if item.get("exercise_id") is None or (wanted and not any(wanted in e for e in equipment)):
                        continue
                    if not wanted and not ({"barbell", "dumbbell", "kettlebell"} & set(equipment)):
                        continue
                    load = item.setdefault("load", {})
                    if "percent" in load and len(load) == 1:
                        continue
                    load.setdefault(sex, value)
                    load.setdefault("unit", unit)
                    if wanted in ("dumbbell", "kettlebell"):
                        load["per_implement"] = True

    def is_effort_item(self, item: dict) -> bool:
        return (item.get("exercise_id") is None and item.get("measure") in {"time", "distance", "calories"}
                and not any(k in item for k in ("reps", "reps_range", "load"))
                and not set(item.get("modifiers", [])) & {"empty barbell"}
                and all(word in EFFORT_WORDS for word in item.get("key", "").split()))

    def category(self, exercise_id: str | None) -> str | None:
        return self.resolver.exercises.get(exercise_id or "", {}).get("category")

    def fill_effort_items(self) -> None:
        """Give an exercise to an item that names none, only when the part names one candidate without doubt:
        - an effort line ('1:00 Easy', '15 Calorie Sprint') takes the machine or run on the line above it in its block,
          else the one machine or run that the part names, else the machine that the part opens with as a heading line
          (two different ones and no such heading: it stays unresolved);
        - an effort line that lists machines in brackets ('30:00 Easy Pace (Bike, Row or Ski)') is the machine of choice;
        - 'Sprint' with a distance, in a part that names no machine at all, is a run;
        - an amount with no name under a heading line ('Squat Cleans', then 'Round 1 = 15 Reps at 135/95') takes the
          exercise of that heading."""
        machines = {item["exercise_id"] for block in self.blocks for item in block["items"]
                    if item.get("exercise_id") and not item.get("exercise_from_label")
                    and self.category(item["exercise_id"]) in {"monostructural", "machine"}}
        machines |= {block["context_exercise"] for block in self.blocks if block.get("context_exercise")}
        if self.title_context:
            machines.add(self.title_context)
        first_items = [item for block in self.blocks for item in block["items"]][:1]
        part_heading = first_items[0]["exercise_id"] if first_items and first_items[0].get("exercise_id") \
            and not has_amount_fields(first_items[0]) and self.category(first_items[0]["exercise_id"]) in {"monostructural", "machine"} else None
        for block in self.blocks:
            previous = None
            for item in block["items"]:
                if item.get("exercise_id") is None:
                    filled = None
                    # a sprint is never a walk: '200m Sprint' then '200m Recovery Walk back to start' is a run
                    candidates = machines - {"walk"} if "sprint" in item.get("key", "") else machines
                    machine_list = [p for d in item.get("details_source", []) for p in re.split(r"\s*,\s*|\s+or\s+|/", d)
                                    if self.category(self.resolver.resolve(normalise_name(p)[0])) in {"machine", "monostructural"}]
                    if self.is_effort_item(item) and previous and previous.get("exercise_id") and \
                            self.category(previous["exercise_id"]) in {"monostructural", "machine"} and previous.get("line") != item.get("line") \
                            and not (previous["exercise_id"] == "walk" and "sprint" in item.get("key", "")):
                        filled = previous  # ':30 building toward workout pace' under '1:00 easy on BikeErg or SkiErg'
                    elif self.is_effort_item(item) and len(machine_list) >= 2 and "cardio-machine-of-choice" in self.resolver.exercises:
                        filled = {"exercise_id": "cardio-machine-of-choice"}
                    elif self.is_effort_item(item) and len(candidates) == 1:
                        filled = {"exercise_id": next(iter(candidates))}
                    elif self.is_effort_item(item) and part_heading and not (part_heading == "walk" and "sprint" in item.get("key", "")):
                        filled = {"exercise_id": part_heading}  # the part opens with 'Echo Bike' and later cools down on another machine
                    elif (not candidates and item.get("key") == "sprint" and item.get("distance_m")
                          and "run" in self.resolver.exercises):
                        filled = {"exercise_id": "run"}  # '200m Sprint' with no machine anywhere in the part
                    elif (item.get("key", "") in {"", "total"} and has_amount_fields(item) and previous and previous.get("exercise_id")
                          and not has_amount_fields(previous) and previous.get("line") != item.get("line")):
                        filled = previous  # 'Squat Cleans' then 'Round 1 = 15 Reps at 135/95'
                    if filled:
                        item["exercise_id"] = filled["exercise_id"]
                        item["exercise_from_label"] = True
                        item.pop("unresolved", None)
                        if filled.get("alternatives") and not item.get("alternatives"):
                            item["alternatives"] = [{"exercise_id": a.get("exercise_id"), "name_source": a.get("name_source", ""),
                                                     "exercise_from_label": True} for a in filled["alternatives"]]
                        continue
                if has_amount_fields(item) or previous is None or item.get("exercise_id"):
                    previous = item if not (previous is not None and not has_amount_fields(previous) and item.get("exercise_from_label")) else previous

    def fold_increments(self) -> None:
        """'+10 Box Jump Overs each round' under 'Then:' after an AMRAP: an increase of the item above, not more work.
        The increase goes to that item's details_source; the line is a format line."""
        def same(a: str, b: str) -> bool:
            if a == b:
                return True
            family = lambda e: next((w for w in ("bike", "row", "ski", "run") if w in e.split("-")), None)
            return bool(a and b and family(a) and family(a) == family(b))
        roles = {line["n"]: line for line in self.lines}
        for index, block in enumerate(self.blocks):
            if index == 0 or not block["items"]:
                continue
            if not all("added each round" in item.get("modifiers", []) for item in block["items"]):
                continue
            earlier = [item for b in self.blocks[:index] for item in b["items"]]
            targets = []
            for item in block["items"]:
                target = next((e for e in reversed(earlier) if same(e.get("exercise_id") or "", item.get("exercise_id") or "")), None)
                if target is None:
                    break
                targets.append((item, target))
            else:
                for item, target in targets:
                    amount = next((f"{item[k]} {unit}" for k, unit in (("reps", "reps"), ("calories", "calories"),
                                                                       ("distance_m", "m"), ("duration_s", "s")) if k in item), "")
                    target.setdefault("details_source", []).append(f"+{amount} each round".replace("+ ", "+"))
                    roles[item["line"]]["role"] = "format"
                block["items"] = []
                if block.get("label_source") and TRANSITION_RE.match(block["label_source"]):
                    block["label_source"] = None  # 'Then:' only led to the increases

    def split_odd_even(self) -> None:
        """'45/35 Calorie Echo Bike/800m Run' with 'Odd rounds: Bike' and 'Even rounds: Run' below: the two are done
        in turn, round by round, not as a choice. Both stay items, each with its rule in details_source."""
        rules = []
        for line in self.lines:
            match = re.fullmatch(r"\W*(odd|even)\s+(?:rounds?|sets?)\s*:\s*([a-z][a-z ]*?)\W*", ascii_fold(line["text_source"]), re.I)
            if match and line["role"] in {"unparsed", "note"}:
                rules.append((line, match.group(1).lower(), normalise_name(match.group(2))[0]))
        if len(rules) < 2:
            return
        for block in self.blocks:
            for index, item in enumerate(list(block["items"])):
                if not item.get("alternatives"):
                    continue
                pieces = [item] + item["alternatives"]
                matched = {}
                for line, parity, word in rules:
                    for piece in pieces:
                        exercise = piece.get("exercise_id") or ""
                        if word and (word in exercise.replace("-", " ").split() or self.resolver.resolve(word) == exercise):
                            matched[id(piece)] = (piece, parity, line)
                if len(matched) == len(pieces) == 2:
                    alternative = item.pop("alternatives")[0]
                    alternative.pop("exercise_from_label", None)
                    alternative["line"] = item["line"]
                    block["items"].insert(block["items"].index(item) + 1, alternative)
                    for piece, parity, line in matched.values():
                        piece.setdefault("details_source", []).append(f"{parity} rounds")
                        line["role"] = "note"

    def title_phrase_exercise(self) -> str | None:
        """The one exercise that the title names as a phrase ('Murph Push Up Challenge' -> push-up), or None."""
        words = normalise_name(re.sub(r"\d+", " ", self.title or ""))[0].split()
        found = set()
        for size in (3, 2):
            for start in range(len(words) - size + 1):
                exercise_id = self.resolver.resolve(" ".join(words[start:start + size]))
                if exercise_id:
                    found.add(exercise_id)
        return next(iter(found)) if len(found) == 1 else None

    def fill_from_headings(self) -> None:
        """Items whose name is only a variant word of a lift ('1 Regular Squat', '1 Tempo Squat' under 'Back Squat'; a
        pause squat is kept apart, as for every main lift),
        or that name nothing ('10 Empty Bar' under 'Then Bench Build:', 'Day 1 - 10 Reps' in 'Murph Push Up Challenge',
        '5 Kipping' in 'Handstand Push Up'), take the exercise of the heading, the block label or the title."""
        heading = None
        last_heading = None
        for block in self.blocks:
            label_exercise = self.title_exercise_of(re.sub(r"^\W*then\b", " ", block.get("label_source") or "", flags=re.I)) \
                if block.get("label_source") else None
            for item in block["items"]:
                key = item.get("key", "")
                if item.get("exercise_id") and not has_amount_fields(item):
                    last_heading = item["exercise_id"]
                    if "squat" in item["exercise_id"]:
                        heading = item["exercise_id"]
                    continue
                qualifier = re.fullmatch(r"((?:regular|tempo|double bounce|normal)\s*)+squat", ascii_fold(item.get("name_source") or "").lower().strip())
                if qualifier and heading and heading.endswith("squat") and heading != "air-squat":
                    # '1 Double Bounce Squat' in a back squat complex: the back squat, done that way
                    item["exercise_id"] = heading
                    item["generic_match"] = True
                    item.pop("unresolved", None)
                    words = re.sub(r"\s*squat$", "", ascii_fold(item["name_source"]).lower()).strip()
                    item["modifiers"] = [m for m in item.get("modifiers", []) if m != "tempo"] + [words]
                    continue
                if item.get("exercise_id") is None and has_amount_fields(item) and (
                        key == "" or key in {"kipping", "strict", "heavy attempt", "attempt", "set"}):
                    label_line = next((line["text_source"] for line in reversed(self.lines)
                                       if line["n"] < item["line"] and line["role"] == "block_label"), None)
                    if not label_exercise and label_line:
                        # 'Then Bench Build:' keeps only 'Then' as the block label; the line still names the lift
                        label_exercise = self.title_exercise_of(re.sub(r"^\W*then\b|:\s*$", " ", label_line, flags=re.I))
                    target = label_exercise or (last_heading if key in {"heavy attempt", "attempt", "kipping", "strict"} else None) \
                        or self.title_exercise or self.title_phrase_exercise()
                    if target:
                        item["exercise_id"] = target
                        item["exercise_from_label"] = True
                        item.pop("unresolved", None)
                        if key in {"kipping", "strict"}:
                            item.setdefault("modifiers", []).append(key)

    def drop_heading_items(self) -> None:
        """A bare exercise name followed by lines of the same exercise with amounts is a heading, not an item."""
        roles = {line["n"]: line for line in self.lines}
        for block in self.blocks:
            items = block["items"]
            keep = []
            for index, item in enumerate(items):
                following = items[index + 1] if index + 1 < len(items) else None
                if (following is not None and item.get("exercise_id") and not has_amount_fields(item)
                        and following["exercise_id"] == item["exercise_id"] and has_amount_fields(following)
                        and following["line"] != item["line"] and not item.get("label_source")
                        and not item.get("alternatives") and roles.get(item["line"], {}).get("role") == "item"
                        and not re.match(r"^[A-H]\d?[.)]", roles[item["line"]]["text_source"])):
                    roles[item["line"]]["role"] = "block_label"
                    for later in items[index + 1:]:
                        # 'Kettlebell Swings (53/35)' heads '10 swings = Round 1': the load goes to the rounds
                        if later.get("exercise_id") == item["exercise_id"]:
                            for key in ("load", "height_in"):
                                if key in item and key not in later:
                                    later[key] = dict(item[key])
                    if not block.get("label_source"):
                        block["label_source"] = roles[item["line"]]["text_source"].strip(" :")
                    continue
                keep.append(item)
            block["items"] = keep

    def attach_dose(self, dose: dict) -> None:
        """A dose line gives the amount of the exercise above it. With no exercise yet, it waits for the next
        exercise or for the title's exercise."""
        target, block = self.last_item, self.last_item_block
        if (target is not None and not has_amount_fields(target) and block is not None and dose.get("sets")
                and (block["format"] or {}).get("sets") and block["format"]["sets"] != dose["sets"]
                and len(block["items"]) > 1 and block["items"][-1] is target and block is self.current()
                and any(has_amount_fields(item) for item in block["items"][:-1]) and not target.get("complex_group")):
            # 'In 10 Sets, Build to a Heavy Single Front Squat', then 'Front Foot Elevated Split Squats' with its own
            # '5x10/leg': a new piece with its own sets, not a member of the 10 sets
            block["items"].remove(target)
            block = self.new_block(None)
            block["items"].append(target)
            self.last_item_block = block
        if target is not None and not has_amount_fields(target):
            merge_dose_into(target, dose, block)
        elif target is not None and block is self.current() and not self.dose_above:
            # The exercise already has an amount: the line adds sets ('then 1 Set of 6 reps at 70%').
            specs = block.setdefault("set_specs", [])
            count = dose.get("sets") or 1
            if not specs and target.get("sets") and (dose.get("reps") or (dose.get("load") or {}).get("percent")):
                # '2 sets x 3 reps @ 75%' then '3 sets x 3 reps @ 80%': list the first sets too, then all of them
                first = (target.get("load") or {})
                for _ in range(min(target["sets"], 30)):
                    spec = {"set": len(specs) + 1, "reps": target.get("reps"), "percent": first.get("percent")}
                    if first.get("percent_max") is not None:
                        spec["percent_max"] = first["percent_max"]
                    specs.append(spec)
                total = target["sets"] + count
                target["sets"] = total
                block["format"] = {**(block["format"] or {}), "sets": total}
                percents = [p for p in (first.get("percent"), (dose.get("load") or {}).get("percent")) if p is not None]
                if len(set(percents)) == 2:
                    target["load"] = {**first, "percent": min(percents), "percent_max": max(percents)}
                target.pop("reps_scheme", None)
            for _ in range(min(count, 30)):
                spec = {"set": len(specs) + 1, "reps": dose.get("reps"),
                        "percent": (dose.get("load") or {}).get("percent")}
                if (dose.get("load") or {}).get("percent_max") is not None:
                    spec["percent_max"] = dose["load"]["percent_max"]
                specs.append(spec)
        else:
            dose["_block"] = self.current()  # where the dose was written: a later piece ('Then' ...) gets its own item
            self.pending_doses.append(dose)
            block = self.current()
            if dose.get("sets") and not (block["format"] or {}).get("sets"):
                block["format"] = {**(block["format"] or {}), "sets": dose["sets"]}
                block["format"].setdefault("type", "not_timed")

    def merge_dose(self, dose: dict, fmt: dict | None) -> bool:
        """Put a nameless amount on the block's only item when that item has no amount yet."""
        if not self.blocks:
            return False
        block = self.blocks[-1]
        if len(block["items"]) != 1 or has_amount_fields(block["items"][0]) or not block.get("label_source"):
            return False
        item = block["items"][0]
        for key in QUANTITY_FIELDS:
            if key in dose and key not in item:
                item[key] = dose[key]
        for key in ("modifiers", "details_source"):
            for value in dose.get(key, []):
                item.setdefault(key, [])
                if value not in item[key]:
                    item[key].append(value)
        if dose.get("sets") and not (block["format"] or {}).get("sets"):
            block["format"] = {**(block["format"] or {}), "sets": dose["sets"]}
            block["format"].setdefault("type", "not_timed")
        if fmt:
            block["format"] = {**fmt, **(block["format"] or {})}
        return True


# --- Workout level ---------------------------------------------------------------------

def parse_target_value(text: str) -> list | None:
    """'Sub 25:00' -> [None, 1500]; '12:00 - 15:00' -> [720, 900]; '12-15 Minutes' -> [720, 900]."""
    t = ascii_fold(text).lower().replace("*", "").strip(" :-=")
    if re.search(r"round|rep|cal|meter|\bm\b|load|lb|kg|finish|per set|each set|set \d|\+|\d\s*/\s*[a-z]|\bper\b|pace|split|interval|machine|each\b", t):
        return None
    sub = bool(re.match(r"^(sub|under|less than|<)\s*", t))
    t = re.sub(r"^(sub|under|less than|<)\s*", "", t)
    match = re.match(r"^(\d{1,2}:\d\d)\s*(?:-|to)\s*(\d{1,2}:\d\d)\b", t)
    if match:
        return [clock_seconds(match.group(1)), clock_seconds(match.group(2))]
    match = re.match(r"^(\d{1,2})\s*(?:-|to)\s*(\d{1,2}):(\d\d)\b", t)
    if match:
        return [int(match.group(1)) * 60, int(match.group(2)) * 60 + int(match.group(3))]
    match = re.match(r"^(\d{1,2})\s*(?:-|to)\s*(\d{1,2})\s*(?:minutes?|mins?|min)\b", t)
    if match:
        return [int(match.group(1)) * 60, int(match.group(2)) * 60]
    match = re.match(r"^(\d{1,2}:\d\d)\b", t)
    if match:
        value = clock_seconds(match.group(1))
        return [None, value] if sub else [value, value]
    match = re.match(r"^(\d{1,3})\s*(?:minutes?|mins?|min)\b", t)
    if match:
        value = int(match.group(1)) * 60
        return [None, value] if sub else [value, value]
    return None


def parse_cap_value(text: str) -> int | None:
    t = ascii_fold(text).lower().replace("*", "").strip(" :-=")
    if re.search(r"per set|each set|set \d|for each|per round|per interval|/\s*(?:round|set|interval|rd)\b|each round", t):
        return None  # '4:45/round' is a cap per round, not for the whole part
    match = re.match(r"^(\d{1,2}:\d\d)\b", t)
    if match:
        return clock_seconds(match.group(1))
    match = re.match(r"^(\d{1,3})\s*(?:minutes?|mins?|min)\b", t)
    if match:
        return int(match.group(1)) * 60
    match = re.match(r"^(\d{1,2})\s*(?:hours?|hrs?)\b", t)
    if match:
        return int(match.group(1)) * 3600
    return None


NOTE_SECTION_RE = re.compile(r"^\s*(?:[-*]\s*)?\*\*\s*([^*]{1,60}?)\s*:?\s*\*\*\s*:?\s*(.*)$|^\s*([A-Z][A-Z &/]{3,60})\s*:?\s*$")


def parse_athlete_notes(text: str) -> dict:
    """Target time, time cap, stimulus and scaling text, where the notes mark them clearly."""
    out = {}
    if not text:
        return out
    lines = text.splitlines()
    # Sections by header lines: '**Stimulus:**', 'STIMULUS AND GOALS'
    sections = []
    for index, line in enumerate(lines):
        match = NOTE_SECTION_RE.match(line)
        if match:
            name = (match.group(1) or match.group(3) or "").strip()
            sections.append((index, name, (match.group(2) or "").strip()))
    stimulus, scaling = [], []
    for k, (index, name, inline) in enumerate(sections):
        end = sections[k + 1][0] if k + 1 < len(sections) else len(lines)
        body = "\n".join(([inline] if inline else []) + lines[index + 1:end]).strip()
        low = name.lower()
        if not body:
            continue
        if "scal" in low:
            scaling.append(body)
        elif "stimulus" in low:
            stimulus.append(body)
    if stimulus:
        out["stimulus_source"] = "\n\n".join(stimulus)
    if scaling:
        out["scaling_source"] = "\n\n".join(scaling)
    # Target and cap: a label, then the value on the same line or on the next non-empty line.
    clean_lines = [ascii_fold(l).replace("*", "").strip(" -•\t") for l in lines]
    for index, line in enumerate(clean_lines):
        low = line.lower()
        if "scal" in low:
            continue
        label = re.match(r"^(?:target(?:\s+time|\s+score)?|time\s+target|goal(?:\s+time)?)\s*[:=-]?\s*(.*)$", low)
        if label and "target_time_s" not in out:
            value = label.group(1).strip()
            if not value:
                value = next((l for l in clean_lines[index + 1:index + 3] if l), "")
            parsed = parse_target_value(value)
            if parsed:
                out["target_time_s"] = parsed
                if low.startswith("goal"):
                    out["target_from_goal"] = True
        cap = re.match(r"^(?:time\s+cap|cap)\s*[:=-]?\s*(.*)$", low)
        if cap and "time_cap_s" not in out:
            value = cap.group(1).strip()
            if not value:
                value = next((l for l in clean_lines[index + 1:index + 3] if l), "")
            parsed = parse_cap_value(value)
            if parsed:
                out["time_cap_s"] = parsed
    return out


GENERIC_TITLE_WORDS = set("""
warm up warmup accessory accessories extra work optional strength conditioning core midline skill skills gymnastics
gymnastic bodybuilding body building functional hypertrophy pump engine builder build aerobic capacity cycling cycle
complex development workout wod score amrap emom for time partner team teams test testing retest max day week part
a b c d e upper lower pulling pushing pressing posterior chain lift lifts lifting olympic oly weightlifting
running rowing options option finisher cool down mobility stretch stretching recovery rest active new the of and
with into on in to x interval intervals benchmark heavy light single double session prep primer volume work
tempo pause power hang split push pull strict endurance threshold sprint sprints long short chipper ladder ladders
density back front overhead arm arms leg legs glute glutes hamstring hamstrings quad quads chest grip carry carries
unilateral gym movement movements machine machines monostructural metcon metcons mixed modal sets reps rep set total
scores load loading quality results result mile meters calories calorie cal superset supersets super triset trisets
circuit circuits level levels scaled rx fitness practice drill drills technique positional position positions
stability progression progressions focus durability cash out buy crossfit open nutrition challenge baseline two three
movement waves wave combo hero monday tuesday wednesday thursday friday saturday sunday weekend db kb hspu ttb
upper-body lower-body full shoulder shoulders bench squat squats clean cleans snatch snatches jerk jerks press
presses deadlift deadlifts run row bike erg ski burpee burpees box jump handstand muscle up ups toes bar rope lunge
lunges step pulls holds hold plank abs ab dumbbell barbell kettlebell sandbag sled wall ball balls swing swings
hyrox banded weighted deficit below knee floor incline rack in-house house event week day test trial time
wattage watts rpm pace zone threshold tempo progression progressions capacity aerobic anaerobic option options
dynamic static general specific session min program current phase deload minor variation focus perform or ring
rings mini""".split())


def title_words(title: str) -> list[str]:
    text = ascii_fold(title).lower()
    text = re.sub(r"\b\d+\s*x\s*\d+\b|\S*\d\S*", " ", text).replace("-", " ")
    return re.findall(r"[a-z][a-z']*", text)


GENERIC_TITLE_RE = re.compile(r"\b(?:progr?ess?ion|program|hyrox|test|retest|week\s*\d+|day\s*\d+|phase|deload|cycle|"
                              r"\d+\s*rm|rep\s*max|max\s+test)\b", re.I)


def is_named(title: str, resolver: Resolver) -> bool:
    """True when the title is a proper name ('Midnight Kiss', 'Fran', 'Open 25.2') and not a generic label.

    Whole exercise names are removed from the title first ('Back Squat 5x5' -> nothing left). The title is a
    name when a word is left that is not on the list of generic words above.
    """
    if re.match(r"^\s*(?:crossfit\s+)?(?:open|games|quarterfinals?|semifinals?)\s+\d{2}\.\d", title, re.I):
        return True  # CrossFit Open workouts are named benchmarks
    if GENERIC_TITLE_RE.search(title):
        return False
    if re.match(r'^\s*["“].+["”]\s*$', title):
        return True  # a title in quotation marks is a name
    words = normalise_name(" ".join(title_words(title)))[0].split()
    if not words:
        return False
    left, i = [], 0
    while i < len(words):
        for size in range(min(6, len(words) - i), 0, -1):
            phrase = " ".join(words[i:i + size])
            if phrase in resolver.names:
                i += size
                break
        else:
            left.append(words[i])
            i += 1
    return any(w not in GENERIC_TITLE_WORDS and singular(w) not in GENERIC_TITLE_WORDS for w in left)


OTHER_TITLE_RE = re.compile(r"\b(rest day|welcome|new cycle|cycle breakdown|cycle announcement|announcement|"
                            r"retest week|reminder|program notes|cycle overview|read me|readme)\b", re.I)
WARM_UP_RE = re.compile(r"^\s*(?:general\s+|specific\s+|barbell\s+|partner\s+|team\s+|dynamic\s+)?warm[\s-]*ups?\b", re.I)
EXTRA_RE = re.compile(r"^\s*extra\s+work\b|^\s*extra\b", re.I)
ACCESSORY_RE = re.compile(r"\b(accessory|accessories|bodybuilding|body building|hypertrophy|pump|core|midline|abs|"
                          r"posterior chain|upper body|upper-body|lower body|lower-body|back builder|arm|arms|shoulder armor|"
                          r"unilateral|glute|hamstring|finisher|grip|carry|carries|isometric|prehab|mobility|stretch|"
                          r"cool[\s-]*down|durability)\b", re.I)
SKILL_RE = re.compile(r"\b(skill|skills|gymnastics|technique|drill|drills|practice|handstand practice|positional)\b", re.I)
AEROBIC_RE = re.compile(r"\b(aerobic|engine|hyrox|running|run|row|rowing|bike|machine|cardio|intervals?|cash[\s-]*out|buy[\s-]*in)\b", re.I)
STRENGTH_TITLE_RE = re.compile(
    r"\b(\d+\s*x\s*\d+|\d+(?:-\d+){2,}|1rm|\d\s*rm|strength|complex|back squats?|front squats?|overhead squats?|"
    r"deadlifts?|bench press|shoulder press|strict press|push press|push jerks?|split jerks?|jerks?|cleans?|snatch(?:es)?|"
    r"thrusters?|squats?|press|pull|lifts?|weightlifting|olympic)\b", re.I)
TIMED_TYPES = {"for_time", "amrap", "emom", "intervals", "tabata", "max_effort"}


def decide_kind(record: dict, named: bool, fmt_type: str, set_spec_count: int, item_count: int = 0,
                lift_share: float = 0.0) -> str:
    """The kind of a workout part, from its title, SugarWOD flags, format and score type (rules in SOURCE.md)."""
    title = record.get("title") or ""
    timed = fmt_type in TIMED_TYPES
    if record.get("type") == "video":
        return "video"
    if WARM_UP_RE.search(title):
        return "warm_up"
    if EXTRA_RE.search(title):
        return "extra_work"
    if OTHER_TITLE_RE.search(title) and not (item_count and timed):
        return "other"
    if record.get("isBarbellLift"):
        return "strength"
    if SKILL_RE.search(title) and fmt_type not in {"for_time", "amrap"}:
        return "skill"
    if ACCESSORY_RE.search(title) and not (named and timed):
        return "accessory"
    if (record.get("resultTypeName") == "Load" and lift_share >= 0.5
            and not (named and fmt_type in {"for_time", "amrap"})):
        return "strength"  # a lifting EMOM or complex scored by load
    if named or timed:
        if not named and (set_spec_count or fmt_type == "sets_for_load") and STRENGTH_TITLE_RE.search(title):
            return "strength"
        return "conditioning"
    if not item_count and not set_spec_count and not STRENGTH_TITLE_RE.search(title) and record.get("resultTypeName") != "Load":
        return "other"
    if AEROBIC_RE.search(title):
        return "conditioning"
    if STRENGTH_TITLE_RE.search(title) or set_spec_count or fmt_type == "sets_for_load" or record.get("resultTypeName") == "Load":
        return "strength"
    if record.get("resultTypeName") in {"Rounds + Reps", "Reps", "Calories", "Meters"}:
        return "conditioning"
    if record.get("track") == "Build - Accessory":
        return "accessory"
    if item_count:
        # Items with no other clue: a timed piece is conditioning, an untimed one accessory work.
        return "conditioning" if timed or re.search(r"\bcash[\s-]*out\b|\bbuy[\s-]*in\b", title, re.I) else "accessory"
    return "other"


def team_size_of(text: str) -> int | None:
    """Team size from partner and team words: 'Teams of 3', 'Partner 1:', 'You Go, I Go', 'synchro'."""
    fold = ascii_fold(text).lower()
    match = re.search(r"\bteams?\s+of\s+(\d)\b|\bin\s+(\d)s\b", fold)
    if match:
        return int(match.group(1) or match.group(2))
    if re.search(r"\btrios?\b|\bgroups?\s+of\s+3\b|\bin\s+threes\b", fold):
        return 3
    if re.search(r"\bpartners?\b|\byou\s+go,?\s+i\s+go\b|\bi\s+go,?\s+you\s+go\b|\bp[12]\s*[:\-]|\bsynchro|\bin\s+pairs\b|"
                 r"\bwith\s+a\s+partner\b", fold) or re.search(r"^[\W_]*(?:swap|switch)[\W_]*$", fold, re.M):
        return 2
    return None


def workout_format(parsed: dict, notes: dict, description: str = "", title: str = "") -> dict:
    """The format of the whole part: the first block format with a type, plus caps and targets."""
    fmt = {"type": "unknown", "rounds": None, "sets": None, "reps_scheme": None, "duration_s": None,
           "interval_s": None, "work_s": None, "time_cap_s": None, "target_time_s": None, "rest_s": None,
           "rest_between_s": None, "team_size": None}
    first = next((b["format"] for b in parsed["blocks"] if b["format"] and b["format"].get("type")), None)
    if first:
        for key in fmt:
            if key in first:
                fmt[key] = first[key]
    elif parsed["set_specs"]:
        fmt["type"] = "sets_for_load"
    elif not any(b["items"] for b in parsed["blocks"]):
        fmt["type"] = "unknown"
    # Values stated anywhere in the format lines fill gaps (a team size or a cap on its own line).
    for values in parsed["formats"]:
        for key in ("time_cap_s", "team_size", "reps_scheme"):
            if fmt[key] is None and values.get(key) is not None:
                fmt[key] = values[key]
    if fmt["duration_s"] is None:
        fill_duration(fmt)
    if fmt["duration_s"] is None:
        # A duration stated at the top ('In 25 Minutes:', '40:00 Continuous') or by time windows ('0:00 - 8:00')
        top = next((b["format"] for b in parsed["blocks"] if b["format"]), None)
        if top and top.get("duration_s") and parsed["blocks"] and parsed["blocks"][0]["format"] is top:
            fmt["duration_s"] = top["duration_s"]
        ends = [b["window"]["end_s"] for b in parsed["blocks"] if (b.get("window") or {}).get("end_s")]
        if fmt["duration_s"] is None and ends:
            fmt["duration_s"] = max(ends)
    if fmt["rest_s"] is None:
        rest = next((b.get("rest_s") for b in parsed["blocks"] if b.get("rest_s") is not None), None)
        fmt["rest_s"] = rest
    fmt["rest_between_s"] = next((b.get("rest_between_s") for b in parsed["blocks"] if b.get("rest_between_s") is not None), None)
    if fmt["type"] in ("unknown", "not_timed"):
        title_fmt, _ = extract_format(title)
        if title_fmt.get("type") in TIMED_TYPES:
            fmt["type"] = title_fmt["type"]
            for key in ("duration_s", "interval_s", "time_cap_s"):
                if fmt[key] is None and title_fmt.get(key) is not None:
                    fmt[key] = title_fmt[key]
    if fmt["team_size"] is None and description and any(b["items"] for b in parsed["blocks"]):
        fmt["team_size"] = team_size_of(description)
    if notes.get("time_cap_s") and fmt["time_cap_s"] is None:
        fmt["time_cap_s"] = notes["time_cap_s"]
    # A 'Goal: 3:00' over sets with rest between them is a goal for each set, not for the part
    per_set = bool((fmt["sets"] or fmt["rounds"] or 0) > 1 and (fmt["rest_s"] or fmt["rest_between_s"]))
    if notes.get("target_time_s") and not (notes.get("target_from_goal") and per_set):
        fmt["target_time_s"] = notes["target_time_s"]
    if description and (fmt["target_time_s"] is None or fmt["time_cap_s"] is None):
        # 'Target Time: 24:00–30:00' written in the description itself
        stated = parse_athlete_notes(description)
        if fmt["target_time_s"] is None and stated.get("target_time_s") and not (stated.get("target_from_goal") and per_set):
            fmt["target_time_s"] = stated["target_time_s"]
        if fmt["time_cap_s"] is None and stated.get("time_cap_s"):
            fmt["time_cap_s"] = stated["time_cap_s"]
    if fmt["duration_s"] and fmt["time_cap_s"] and fmt["time_cap_s"] < fmt["duration_s"]:
        fmt["time_cap_s"] = None  # 'EMOM 10' with a '40 sec cap': a cap per round, not for the part
    return fmt


def estimate_minutes(fmt: dict) -> tuple[float | None, str | None]:
    """Stated duration; else the middle of the target time; else the time cap; else nothing.
    An estimate is never above the time cap."""
    minutes, basis = _estimate_minutes(fmt)
    cap = fmt.get("time_cap_s")
    if minutes is not None and cap and minutes * 60 > cap:
        return round(cap / 60, 1), "time_cap"
    return minutes, basis


def _estimate_minutes(fmt: dict) -> tuple[float | None, str | None]:
    if fmt.get("duration_s"):
        return round(fmt["duration_s"] / 60, 1), "duration"
    target = fmt.get("target_time_s")
    if target:
        low, high = target
        if low is not None and high is not None:
            return round((low + high) / 2 / 60, 1), "target_time"
        value = high if high is not None else low
        return round(value / 60, 1), "target_time"
    if fmt.get("time_cap_s"):
        return round(fmt["time_cap_s"] / 60, 1), "time_cap"
    return None, None


YOUTUBE_THUMB_RE = re.compile(r"(?:i\.ytimg\.com|img\.youtube\.com)/vi/([A-Za-z0-9_-]{11})/")


def date_of(value: int) -> str:
    text = str(value)
    return f"{text[:4]}-{text[4:6]}-{text[6:8]}"


def clean_item(item: dict) -> dict:
    """Output order for an item; drop helper keys."""
    order = ["line", "label_source", "exercise_id", "unresolved", "name_source", "reps", "reps_range", "reps_scheme",
             "sets", "rep_max", "calories", "calories_range", "distance_m", "distance_m_range", "distance_stated", "duration_s",
             "duration_s_range", "max", "percent_of_max_reps", "per_side", "measure", "male_female", "load", "height_in", "target_ft",
             "modifiers", "complex_group", "generic_match", "exercise_from_label", "from_title", "from_note", "footnote", "details_source",
             "alternatives"]
    out = {}
    for key in order:
        if key in item and item[key] is not None:
            if key == "alternatives":
                out[key] = [clean_item({k: v for k, v in alt.items() if k != "line"}) for alt in item[key]]
            else:
                out[key] = item[key]
    if "exercise_id" not in out:
        out["exercise_id"] = None
    return out


NOTE_EXERCISE_RE = re.compile(r"(?:based\s+on|of)\s+(?:your\s+|the\s+|tested\s+|today'?s\s+|last\s+week'?s\s+)*"
                              r"(?:\d+\s*-?\s*(?:rm|rep\s*max)|max)\s+(?:of\s+)?(?:the\s+)?([a-z][a-z &'-]{2,40}?)\s*[.!)]*$", re.I)


def add_title_item(parsed: dict, parser: WorkoutParser, title: str) -> None:
    """A part whose text gives only doses ('5 Sets of 5 Reps') names its exercise in the title ('Back Squat 5x5')
    or in a note ('% is based on 1RM Clean'). Then one item is added for that exercise, marked from_title or
    from_note, and the waiting doses go onto it."""
    has_items = any(block["items"] for block in parsed["blocks"])
    if has_items:
        # Items exist, but a dose waits for an exercise only the title names ('Deadlift 5x5' with a superset below).
        # the 'Max Set at same weight' item that the title gave does not count: the main sets still need their item
        title_used = any(item.get("exercise_id") == parser.title_exercise and not item.get("from_title")
                         and not item.get("exercise_from_label")
                         for block in parsed["blocks"] for item in block["items"])
        if not parsed["pending_doses"] or parser.title_exercise is None or title_used:
            return
    dose_lines = [line["n"] for line in parsed["lines"] if line["role"] in {"format", "set_spec"}]
    if not dose_lines and not parsed["pending_doses"]:
        return
    exercise_id, flag = parser.title_exercise, "from_title"
    if exercise_id is None:
        for line in parsed["lines"]:
            match = NOTE_EXERCISE_RE.search(ascii_fold(line["text_source"]))
            if match:
                exercise_id = parser.resolver.resolve(normalise_name(match.group(1))[0])
                if exercise_id:
                    flag = "from_note"
                    break
    if exercise_id is None:
        return
    target = next((block for block in parsed["blocks"] if block["format"] or block.get("set_specs")), None)
    if has_items:
        target = next((block for block in parsed["blocks"] if not block["items"] and (block["format"] or block.get("set_specs"))), None)
    if target is None:
        target = {"label_source": None, "format": None, "items": []}
        parsed["blocks"].insert(0, target)
    item = {"line": dose_lines[0] if dose_lines else parsed["lines"][0]["n"], "exercise_id": exercise_id,
            "name_source": title if flag == "from_title" else "", flag: True}
    pending = list(parsed["pending_doses"])
    first_block = pending[0].get("_block") if pending else None
    for dose in list(pending[1:]):
        later = dose.get("_block")
        if later is not None and later is not first_block and later in parsed["blocks"] and not later["items"]:
            # '5 Sets: 3 Reps @ 75-80%', then 'Then' and '1 Sets x 5 Reps @ 70%': a second item, in its own block
            extra = {"line": next((line["n"] for line in parsed["lines"] if line["role"] in {"format", "set_spec"}
                                   and line["text_source"].strip() and tidy(line["text_source"]) == dose.get("dose_source")),
                                  item["line"]),
                     "exercise_id": exercise_id, "name_source": item["name_source"], flag: True}
            merge_dose_into(extra, dose, later)
            later["items"].append(extra)
            pending.remove(dose)
    if pending:
        merge_dose_into(item, pending.pop(0), target)
        for dose in list(pending):
            if {k for k in dose if not k.startswith("_")} <= {"load", "modifiers", "details_source"}:
                merge_dose_into(item, dose, None)  # '@ 85-87% of Week 1's 5RM' is the load of the same sets
                pending.remove(dose)
        for dose in pending:
            specs = target.setdefault("set_specs", [])
            for _ in range(min(dose.get("sets") or 1, 30)):
                specs.append({"set": len(specs) + 1, "reps": dose.get("reps"), "percent": (dose.get("load") or {}).get("percent")})
    else:
        fmt = target["format"] or {}
        if fmt.get("sets"):
            item["sets"] = fmt["sets"]
        if fmt.get("reps"):
            item["reps"] = fmt["reps"]
            item["measure"] = "reps"
        specs = target.get("set_specs") or []
        if specs and len({(s["reps"], s["percent"], s.get("percent_max")) for s in specs}) == 1:
            # Every set is the same: '5 Sets:' then '5 Reps at 80% of 1RM'
            if specs[0]["reps"] is not None and "reps" not in item:
                item["reps"] = specs[0]["reps"]
                item["measure"] = "reps"
            if specs[0]["percent"] is not None:
                item["load"] = {"percent": specs[0]["percent"]}
                if specs[0].get("percent_max") is not None:
                    item["load"]["percent_max"] = specs[0]["percent_max"]
    parsed["pending_doses"] = []
    if has_items:
        target["items"].insert(0, item)
    else:
        target["items"].append(item)


# --- Trust flag --------------------------------------------------------------------------

# Why a part needs a reader. Each reason is mechanical. The list comes from the mistakes that two independent
# reviews found: a line the parser could not place, an exercise line left as a note, a structure line left as a note,
# an amount it could not tie to an exercise, and choices or guesses that a program must not take as fact.
PARSE_CHECK_REASONS = {
    "unparsed_line": "a line the parser could not read",
    "unresolved_item": "an item or alternative with no exercise",
    "note_with_exercise": "a note line with a number and a known exercise name",
    "note_with_structure": "a note line that looks like rounds, sets, an interval, a repeat, a time, a cap or a target",
    "label_with_exercise": "a block label with a number and a known exercise name",
    "block_without_items": "a block with a label or a format but no items",
    "no_items": "no items in a part that is not an announcement or a video",
    "item_without_amount": "an item with no amount while other items of the part have one",
    "detail_with_digits": "leftover bracket text with digits on an item",
    "timed_without_duration": "an AMRAP, EMOM, interval or Tabata block with no duration",
    "several_timed_blocks": "more than one timed block, so the part's format holds only the first",
    "estimate_above_cap": "an estimate above the time cap",
    "set_specs_not_tied": "set lines that could not be tied to one item",
    "exercise_from_title": "an item whose exercise comes from the title or a note, not from an item line",
    "choice": "option blocks: only one of them is done",
    "repeat_over_blocks": "a 'Repeat' line in a part with more than one block",
    "rest_inside_sequence": "a rest line between the items of one block",
    "name_with_digits": "an item name that still holds digits or symbols, a sign of a misread amount",
    "distance_on_rep_exercise": "a distance on an exercise that is counted in reps",
    "label_with_structure": "a block label that states rounds, sets or a time, but the block has no format",
    "shared_amount_split": "one line split into several exercises that share one amount",
    "title_exercise_missing": "the title names an exercise that no item uses",
    "no_amount_anywhere": "items, but no amount, rounds, sets or set lines anywhere in the part",
    "format_bracket_with_amounts": "a format line with a bracket that gives other amounts (for women, scaled, Rx)",
    "remaining_time_block": "a block done 'in the remaining time' or 'after each set' of another block; blocks do not nest",
    "scheme_after_items": "a rep scheme that starts a block after other items; the two may be done together, round by round",
    "example_after_items": "item lines after an 'Example:' line; they show the work again, so they are not more work",
    "doubtful_name": "an exercise whose name is doubtful in this text (listed in exercise_names.json 'doubtful')",
    "label_block_after_format": "a labelled block with no format right after a block with rounds, sets or a timed format; it may belong to that block",
    "sets_and_rounds": "a block with both sets and rounds that differ; one of them may be inside the other",
    "sets_inside_rounds": "an item with its own sets inside a block that has rounds or sets, after other items",
    "format_words_dropped": "a format line with a word such as 'Max' or 'Weighted' that no field took",
    "count_on_machine_or_hold": "a bare count on a machine ('15/12 Echo Bike') or on a hold; the unit is not stated",
    "percent_of_other_weight": "a percent of another weight ('70% of complex weight'), kept as text, not as a load",
    "alternation_by_round": "items done in turn by odd and even rounds or sets ('Odd rounds: Bike'); the rule is only in details",
    "superset_split": "a 'Superset' label starts a second block; the blocks are done in turn, not one after the other",
    "bare_time_header": "a bare time line ('8:00') gives the block a duration but not how it is done",
    "same_time_work": "work done at the same time by partners ('Both working at same time') is stored as a sequence",
}
DISTANCE_EXERCISE_RE = re.compile(r"run|^row$|ski|bike|erg|swim|walk|carry|lunge|crawl|sled|shuttle|sprint|push|drag|march|"
                                  r"bear|farmer|yoke|sandbag|broad|jump|hop|skip|bound|plate|wheelbarrow|inchworm|inch-worm|"
                                  r"karaoke|shuffle|side-step|lateral-step|grapevine|backpedal|step|monster|duck|frog|machine|"
                                  r"cardio|assault|echo|rope|handstand|tire|bound|kettlebell-overhead|overhead-walk|waiter", re.I)
# Bracket text and name words with digits that hide no amount: a tempo, a pace, a machine setting
HARMLESS_DIGITS_RE = re.compile(
    r"\d+\s*-?\s*s(?:ec(?:ond)?s?)?\.?\s+(?:pause|hold|negative|down|up|lower|eccentric)(?:\s+(?:at|in|on)\s+(?:the\s+)?(?:top|bottom|chest|hole))?|"
    r"\b\d-\d-\d(?:-\d)?(?:'?s)?\b|\b\d-\d-x\b|\b(?:\d+k|\d+:\d\d)\s+pace\b|@\s*~?\s*\d+k\s+pace|\bdamper(?:\s+(?:at|of))?\s+\d+|\bd\d{1,2}\b|"
    r"\bc2b?\b|\barm\s+[12]\b|\b\d+\s*(?:in|inch|\")\s+(?:touch|target)\b|\bfrom\s+\d+:\d\d\s+to\s+\d+:\d\d\b", re.I)
MANNER_AFTER_COMMA_RE = re.compile(r",\s*(?:heavy|moderate|light|building|rebound|controlled|light and controlled|easy|hard|"
                                   r"fast|slow|strict|unbroken)\b.*$", re.I)


def hides_amount(text: str, item: dict) -> bool:
    """True when text with digits may hide a load, reps, sets or a second exercise."""
    if re.search(r"^\s*@?\s*~?\d+(?:\.\d+)?\s*(?:[-–]\s*\d+(?:\.\d+)?)?\s*\+?\s*%\+?\s*(?:of\s+)?(?:\d\s*rm|1\s*rm|max)?\b", text, re.I) \
            and (item.get("load") or {}).get("percent") is not None and not re.search(r"\d\s*(?:x|reps?|sets?)\b", text, re.I):
        return False  # '75-78% 1RM Clean' with the percent already in load
    rest = MANNER_AFTER_COMMA_RE.sub("", HARMLESS_DIGITS_RE.sub(" ", text))
    return bool(re.search(r"\d", rest))


STRUCTURE_NOTE_RE = re.compile(r"\b(?:\d+\s*(?:rounds?|sets?|rds?)\b|every\b|repeat|e\d?mom|amrap|\bon\s*/|/\s*off\b|\d\s*(?:minutes?|mins?)\b|"
                               r"clock|time\s*cap|\bcap\b|target)", re.I)


LABEL_PLAIN_RE = re.compile(r"^\W*(?:then|and\s+then|cash[\s-]*out|buy[\s-]*in|cool[\s-]*down|finisher|rest|after|part\s*\w+|"
                            r"option\s*\w+|[a-h]\d?|[a-h]\d?\s*[.)].*|station\s*\d+|day\s*\d+|week\s*\d+|score.*|notes?)\W*$", re.I)
FORMAT_MEANING_WORDS = {"max", "weighted", "unbroken", "odd", "even", "strict"}
HOLD_ID_RE = re.compile(r"^(?!.*clamshell).*-hold$|^(?:high-|side-|forearm-|low-|copenhagen-|weighted-)?plank$|^dead-hang$|^l-sit$|"
                        r"^wall-sit$|^ring-support$")


def round6_reasons(workout: dict, resolver: Resolver) -> set:
    """Reasons added in round 6, for faults that a removed unresolved item used to hide."""
    reasons = set()
    blocks = workout["blocks"]
    items = [item for block in blocks for item in block["items"]]
    previous = None
    for block in blocks:
        fmt = block.get("format") or {}
        label = block.get("label_source") or ""
        if (previous is not None and label and not fmt and block["items"] and not LABEL_PLAIN_RE.match(label)
                and ((previous.get("format") or {}).get("rounds") or (previous.get("format") or {}).get("sets")
                     or (previous.get("format") or {}).get("type") in {"amrap", "emom", "intervals", "tabata", "for_time"})):
            reasons.add("label_block_after_format")
        if block["items"]:
            previous = block
        if fmt.get("sets") and fmt.get("rounds") and fmt["sets"] != fmt["rounds"] and not (
                fmt.get("type") == "emom" and fmt["rounds"] % fmt["sets"] == 0 and fmt["rounds"] > fmt["sets"]):
            # an EMOM of 16 minutes in 4 sets is one count said twice; other pairs may be nested either way
            reasons.add("sets_and_rounds")
        if (fmt.get("rounds") or fmt.get("sets")) and len(block["items"]) > 1 and any(
                item.get("sets") and item.get("reps_scheme") and item["sets"] not in (fmt.get("sets"), fmt.get("rounds"))
                for item in block["items"][1:]):
            reasons.add("sets_inside_rounds")
    if any(re.match(r"\W*superset\b(?!\s*[a-h]\b)", block.get("label_source") or "", re.I) and not block.get("format") and block["items"]
           and any(b["items"] for b in blocks[:index + 1]) for index, block in enumerate(blocks[1:])):
        reasons.add("superset_split")  # 'Superset With:' starts a block, but the two are done in turn
    if any(line["role"] == "format" and re.fullmatch(r"\W*\d{1,2}:\d\d\W*", line["text_source"]) for line in workout["lines"]) and any(
            (block.get("format") or {}).get("duration_s") and not (block.get("format") or {}).get("type") for block in blocks):
        reasons.add("bare_time_header")  # '8:00' alone: a time for the lines below, but not how they are done
    if re.search(r"\b(?:both|partners?|each)\b[^.;]{0,40}\b(?:same\s+time|simultaneous(?:ly)?)\b(?![^.;]{0,12}drop\s+set)",
                 " ".join(line["text_source"] for line in workout["lines"] if line["role"] in {"item", "note", "format"}), re.I):
        reasons.add("same_time_work")  # 'Both working at same time': not a sequence
    kept = {w for item in items for one in [item] + item.get("alternatives", []) for m in one.get("modifiers", [])
            for w in m.lower().split()}
    kept |= {w for block in blocks for w in re.findall(r"[a-z]+", json.dumps(block.get("format") or {}).lower())}
    for line in workout["lines"]:
        if line["role"] != "format":
            continue
        fmt_line, left = extract_format(line["text_source"])
        left = re.sub(r"%\s*of\s+(?:your\s+|week\s+\d+\s+)?(?:1[\s-]*rep\s+|one[\s-]*rep\s+)?max(?:imum)?(?:\s+effort)?\b", " ",
                      ascii_fold(left), flags=re.I)
        words = set(re.findall(r"[a-z]+", left.lower()))
        if fmt_line and (words & FORMAT_MEANING_WORDS) - kept:
            reasons.add("format_words_dropped")
    if any(re.match(r"\W*(?:odd|even)\s+(?:rounds?|sets?)\b", line["text_source"], re.I) and line["role"] in {"note", "unparsed"}
           for line in workout["lines"]):
        reasons.add("alternation_by_round")  # 'Odd rounds: Bike', 'Even rounds: Run': the items are done in turn
    for item in items:
        for one in [item] + item.get("alternatives", []):
            exercise = one.get("exercise_id") or ""
            category = (resolver.exercises.get(exercise) or {}).get("category")
            if exercise and is_erg(exercise, category) and one.get("measure") == "reps" and (
                    "reps" in one or "reps_range" in one) and not re.search(r"\bstrokes?\b", one.get("name_source") or "", re.I):
                reasons.add("count_on_machine_or_hold")  # '15/12 Echo Bike': calories or something else, not stated
            if exercise and HOLD_ID_RE.search(exercise) and ("reps" in one or "reps_range" in one) and not (
                    "duration_s" in one or "duration_s_range" in one):
                reasons.add("count_on_machine_or_hold")  # '30-45 Wall Facing Handstand Hold': seconds or reps
            for detail in one.get("details_source", []):
                if re.search(r"\d\s*%\s*of\s+(?!.*\b(?:1\s*-?\s*rm|max(?:imum)?|one[\s-]*rep[\s-]*max)\b)", ascii_fold(detail), re.I):
                    reasons.add("percent_of_other_weight")
    return reasons


def parse_check(workout: dict, resolver: Resolver, announcement: bool) -> dict:
    """status 'review' when any reason applies: then the structured data of the part must not be used without
    reading its text. 'clean' only when no reason applies."""
    reasons = set()
    lines = workout["lines"]
    roles = {line["n"]: line["role"] for line in lines}
    fmt = workout["format"]
    items = [item for block in workout["blocks"] for item in block["items"]]
    keys = resolver.names
    multi_word = [k for k in keys if len(k) >= 4]

    def has_exercise(text: str) -> bool:
        words = alias_words(text)
        return any(f" {k} " in words for k in multi_word)

    for line in lines:
        text = line["text_source"]
        if line["role"] == "unparsed":
            reasons.add("unparsed_line")
        if (line["role"] == "note" and re.fullmatch(r"\W*(?:for\s+)?example\s*:?\W*", text, re.I)
                and any(item["line"] > line["n"] for item in items)):
            reasons.add("example_after_items")  # the items below 'Example:' show the work again; they are not more work
        if line["role"] == "note":
            if re.search(r"\d", text) and has_exercise(text):
                reasons.add("note_with_exercise")
            if STRUCTURE_NOTE_RE.search(text):
                value_known = False
                cap = re.search(r"(?:time\s*)?cap\s*[:=-]?\s*(.*)$", ascii_fold(text), re.I)
                target = re.search(r"target(?:\s+time)?\s*[:=-]?\s*(.*)$", ascii_fold(text), re.I)
                if cap and fmt.get("time_cap_s") and parse_cap_value(cap.group(1)) == fmt["time_cap_s"]:
                    value_known = True
                if target and fmt.get("target_time_s") and parse_target_value(target.group(1)) == fmt["target_time_s"]:
                    value_known = True
                if not value_known:
                    reasons.add("note_with_structure")
        if line["role"] in ("format", "block_label") and re.search(
                r"\([^)]*\d[^)]*\b(?:females?|males?|women|men|scaled?|rx|beginners?|intermediate)\b|\([^)]*\b(?:females?|males?|women|men|scaled?|rx)\b[^)]*\d",
                text, re.I):
            reasons.add("format_bracket_with_amounts")
        if line["role"] == "block_label" and re.search(r"\d", text) and has_exercise(text):
            reasons.add("label_with_exercise")
    for block in workout["blocks"]:
        bf = block.get("format") or {}
        if not block["items"] and (block.get("label_source") or bf or block.get("set_specs")):
            reasons.add("block_without_items")
        if bf.get("type") in {"amrap", "emom", "intervals", "tabata"} and not bf.get("duration_s") and not bf.get("until_reps") \
                and not bf.get("until_calories"):
            reasons.add("timed_without_duration")
        if block.get("set_specs") and len(block["items"]) != 1:
            reasons.add("set_specs_not_tied")
        if block.get("choice"):
            reasons.add("choice")
        block_lines = sorted({item["line"] for item in block["items"]})
        if len(block_lines) >= 2 and any(roles.get(n) == "rest" for n in range(block_lines[0] + 1, block_lines[-1])):
            reasons.add("rest_inside_sequence")
    for before, block in zip(workout["blocks"], workout["blocks"][1:]):
        if before["items"] and (block.get("format") or {}).get("reps_scheme") and not (block.get("format") or {}).get("type"):
            reasons.add("scheme_after_items")
    if sum(1 for block in workout["blocks"] if (block.get("format") or {}).get("type") in TIMED_TYPES) >= 2:
        reasons.add("several_timed_blocks")
    if fmt["type"] in {"amrap", "emom", "intervals", "tabata"} and not fmt.get("duration_s") and not workout["blocks"]:
        reasons.add("timed_without_duration")
    if not items and not announcement and workout["kind"] != "video":
        reasons.add("no_items")
    if workout["set_specs"] and not items:
        reasons.add("set_specs_not_tied")
    schemed = {id(item) for block in workout["blocks"] if (block.get("format") or {}).get("reps_scheme") for item in block["items"]}

    def amount_of(item):
        # An item in a block with a rep scheme ('40-30-20-10', then 'Thrusters') takes its reps from the scheme
        return has_amount_fields(item) or item.get("percent_of_max_reps") or id(item) in schemed
    with_amount = [item for item in items if amount_of(item)]
    for item in items:
        for one in [item] + item.get("alternatives", []):
            if one.get("exercise_id") is None:
                reasons.add("unresolved_item")
            if any(re.search(r"\d", d) and hides_amount(d, one) for d in one.get("details_source", [])):
                reasons.add("detail_with_digits")
        if item.get("from_title") or item.get("from_note"):
            reasons.add("exercise_from_title")
        for one in [item] + item.get("alternatives", []):
            for doubt in resolver.doubtful:
                if one.get("exercise_id") == doubt["exercise"] and doubt["modifier"] in one.get("modifiers", []):
                    reasons.add("doubtful_name")
        if with_amount and not amount_of(item):
            reasons.add("item_without_amount")
    if any("repeat" in (block.get("format") or {}) for block in workout["blocks"]) or any(
            re.match(r"^[\W_]*repeat\b", line["text_source"], re.I) for line in lines):
        if sum(1 for block in workout["blocks"] if block["items"]) > 1:
            reasons.add("repeat_over_blocks")
    if workout["estimated_minutes"] is not None and fmt.get("time_cap_s") and workout["estimated_minutes"] * 60 > fmt["time_cap_s"] + 6:
        reasons.add("estimate_above_cap")
    for item in items:
        for one in [item] + item.get("alternatives", []):
            name = one.get("name_source") or ""
            bare = MANNER_AFTER_COMMA_RE.sub("", HARMLESS_DIGITS_RE.sub(" ", name))
            bare = re.sub(r"\bstanding only\b", " ", bare, flags=re.I)
            if re.search(r"[\d\"|=,;]|^\W", bare.strip()) and not re.search(r"\b1-1-2\b|\b21s\b", bare):
                reasons.add("name_with_digits")
            if (one.get("distance_m") or one.get("distance_m_range")) and one.get("exercise_id") \
                    and not DISTANCE_EXERCISE_RE.search(one["exercise_id"]):
                reasons.add("distance_on_rep_exercise")
    for block in workout["blocks"]:
        label = block.get("label_source") or ""
        if (re.search(r"\d+\s*[x×]\b|\d{0,2}:\d\d|\d+\s*(?:rounds?|sets?|min(?:ute)?s?|reps?)\b", label, re.I)
                and not block.get("format") and not block.get("window") and not re.match(r"\W*after\b", label, re.I)):
            reasons.add("label_with_structure")
        if re.search(r"remaining\s+time|\bafter\s+(?:each|every)\s+(?:set|round|interval)", label, re.I):
            reasons.add("remaining_time_block")
    per_line = defaultdict(list)
    for item in items:
        per_line[item["line"]].append(item)
    texts = {line["n"]: line["text_source"] for line in lines}
    for n, line_items in per_line.items():
        if len(line_items) >= 2 and not any(i.get("from_title") or i.get("from_note") for i in line_items):
            text = re.sub(r"\([^)]*\)", " ", texts.get(n, ""))
            text = re.sub(r"^[^:\d]{1,25}\s\d{0,2}\s*:\s*", "", text)  # 'Minute 4: 50 Double Unders + Max Burpees'
            text = re.sub(r"(?<=[a-z])\s*:(?=\d\d\s+[a-z])", " + :", text, flags=re.I)  # '8 Push-Ups:15 Hang'
            pieces = [p for p in re.split(r"\+|,|\band\b|&|/|\bor\b|\bthen\b", text) if p.strip()]
            amounts = sum(1 for p in pieces if re.match(r"\s*(?:\d|:\d|max\b)", p, re.I))
            if amounts < len(line_items) and amounts <= 1:
                reasons.add("shared_amount_split")
    if workout["kind"] in {"strength", "accessory", "extra_work", "skill"} and items and not re.search(
            r"\bcomplex(?:es)?\b|\bcombo\b|\bvariations?\b", workout["title"], re.I):
        title_exercise = WorkoutParser(resolver).title_exercise_of(workout["title"])
        used = [one.get("exercise_id") or "" for item in items for one in [item] + item.get("alternatives", [])]
        # 'Sandbag Carry' over 'Sandbag Bear Hug Carry': the title names the family, and an item of that family is there
        if title_exercise and not any(e == title_exercise or set(title_exercise.split("-")) <= set(e.split("-")) for e in used):
            reasons.add("title_exercise_missing")
    if items and not with_amount and not workout["set_specs"] and not any(
            (block.get("format") or {}).get(k) for block in workout["blocks"]
            for k in ("rounds", "sets", "duration_s", "sets_range", "rounds_range", "interval_s")):
        reasons.add("no_amount_anywhere")
    reasons |= round6_reasons(workout, resolver)
    ordered = [r for r in PARSE_CHECK_REASONS if r in reasons]
    return {"status": "review" if ordered else "clean", "reasons": ordered}


def build_workout(record: dict, track_name: str, parser: WorkoutParser, resolver: Resolver) -> tuple[dict, list[dict]]:
    """One output workout and the list of item dicts (with their keys) for counting."""
    parsed = parser.parse(record.get("description") or "", record.get("title") or "")
    add_title_item(parsed, parser, record.get("title") or "")
    notes = parse_athlete_notes(record.get("athletesNotes") or "")
    fmt = workout_format(parsed, notes, record.get("description") or "", record.get("title") or "")
    named = is_named(record.get("title") or "", resolver) if record.get("type") != "video" else False
    item_count = sum(len(block["items"]) for block in parsed["blocks"])
    resolved = [i["exercise_id"] for block in parsed["blocks"] for i in block["items"] if i.get("exercise_id")]
    lifts = [e for e in resolved if resolver.exercises.get(e, {}).get("category") in {"barbell", "dumbbell", "kettlebell"}
             and re.search(r"squat|deadlift|clean|snatch|jerk|press|bench|thruster", e) and not re.search(r"curl|row|raise|fly", e)]
    lift_share = len(lifts) / len(resolved) if resolved else 0.0
    kind = decide_kind(record, named, fmt["type"], len(parsed["set_specs"]), item_count, lift_share)
    if kind in {"warm_up", "extra_work", "accessory", "video", "other"}:
        named = named and kind not in {"warm_up", "extra_work", "video"} and not OTHER_TITLE_RE.search(record.get("title") or "")
    if kind == "other" and OTHER_TITLE_RE.search(record.get("title") or ""):
        # An announcement or a rest day: prose lines that the parser could not read are notes.
        for line in parsed["lines"]:
            if line["role"] == "unparsed":
                line["role"] = "note"
    minutes, estimated_from = estimate_minutes(fmt)
    all_items = []
    blocks = []
    for index, block in enumerate(parsed["blocks"]):
        out_block = {}
        if block.get("label_source"):
            out_block["label_source"] = block["label_source"]
        if block["format"]:
            bf = block["format"]
            for key in ("rounds", "sets"):
                if key in bf:
                    out_block[key] = bf[key]
            out_block["format"] = {k: v for k, v in bf.items() if v is not None}
        if block.get("rest_s") is not None:
            out_block["rest_s"] = block["rest_s"]
        if block.get("rest_between_s") is not None:
            out_block["rest_between_s"] = block["rest_between_s"]
        if block.get("rest_s_range") and block.get("rest_s") == block["rest_s_range"][0]:
            out_block["rest_s_range"] = block["rest_s_range"]
        if block.get("rest_slots"):
            out_block["rest_slots"] = block["rest_slots"]
        if block.get("choice"):
            out_block["choice"] = True
            out_block["choice_group"] = block["choice_group"]
        if block.get("window"):
            out_block["window"] = block["window"]
        if block.get("set_specs"):
            out_block["set_specs"] = block["set_specs"]
        out_block["items"] = [clean_item(item) for item in block["items"]]
        for item in block["items"]:
            all_items.append(item)
        blocks.append(out_block)
    set_specs = []
    for index, block in enumerate(parsed["blocks"]):
        for spec in block.get("set_specs", []):
            set_specs.append({**spec, "block": index})
    workout = {
        "id": record["id"],
        "date": date_of(record["scheduledDateInteger"]),
        "track": track_name,
        "order": record["whiteboardDisplayOrder"],
        "title": record.get("title") or "",
        "sugarwod_type": record.get("type"),
        "kind": kind,
        "named": named,
        "score_type": record.get("resultTypeName") or None,
        "is_benchmark": bool(record.get("isBenchmark")),
        "is_barbell_lift": bool(record.get("isBarbellLift")),
        "sugarwod_library_id": record.get("libraryId") or None,
        "sugarwod_movement_ids": list(record.get("movementIds") or []),
        "format": fmt,
        "estimated_minutes": minutes,
        "estimated_from": estimated_from,
        "blocks": blocks,
        "set_specs": set_specs,
        "lines": parsed["lines"],
        "description_source": record.get("description") or "",
    }
    if (record.get("athletesNotes") or "").strip():
        workout["athlete_notes_source"] = record["athletesNotes"]
    if (record.get("additionalNotes") or "").strip():
        workout["additional_notes_source"] = record["additionalNotes"]
    if (record.get("coachesNotes") or "").strip():
        workout["coaches_notes_source"] = record["coachesNotes"]
    if {k for k in notes if k != "target_from_goal" and not (k == "target_time_s" and notes.get("target_from_goal")
                                                              and fmt["target_time_s"] != notes[k])}:
        workout["athlete_notes"] = {k: v for k, v in notes.items() if k != "target_from_goal"
                                    and not (k == "target_time_s" and notes.get("target_from_goal") and fmt["target_time_s"] != v)}
    workout["parse_check"] = parse_check(workout, resolver, kind == "other" and bool(OTHER_TITLE_RE.search(record.get("title") or "")))
    if record.get("type") == "video":
        match = YOUTUBE_THUMB_RE.search(record.get("videoThumbnailURL") or "")
        workout["video"] = {"youtube_id": match.group(1) if match else None,
                            "url": f"https://www.youtube.com/watch?v={match.group(1)}" if match else None}
    return workout, all_items


# --- Unique exercises -------------------------------------------------------------------

def iter_uses(workouts: list[dict], items_by_workout: dict[str, list[dict]]):
    """Every item and every alternative, with its workout."""
    for workout in workouts:
        for item in items_by_workout[workout["id"]]:
            yield workout, item, False
            for alt in item.get("alternatives", []):
                yield workout, alt, True


def movement_index(movements: list[dict], resolver: Resolver) -> dict[str, list[dict]]:
    by_exercise = defaultdict(list)
    for movement in movements:
        key, modifiers, _ = normalise_name(movement.get("name") or "")
        if modifiers:  # 'Goblet Squat (tempo)' is a variant, not clearly the same exercise
            continue
        exercise_id = resolver.resolve(key)
        if exercise_id:
            by_exercise[exercise_id].append({"movement": movement, "exact": key in resolver.names})
    return by_exercise


def build_exercises(workouts: list[dict], items_by_workout: dict, resolver: Resolver, movements: list[dict]) -> list[dict]:
    stats = {}
    for workout, item, is_alt in iter_uses(workouts, items_by_workout):
        exercise_id = item.get("exercise_id")
        if not exercise_id:
            continue
        entry = stats.setdefault(exercise_id, {"aliases": Counter(), "measures": Counter(), "loads": Counter(),
                                               "uses": 0, "workouts": set(), "dates": [], "kinds": Counter(),
                                               "alternative_uses": 0})
        if item.get("name_source") and not item.get("from_title") and not item.get("exercise_from_label"):
            entry["aliases"][tidy(item["name_source"])] += 1
        entry["uses"] += 1
        if is_alt:
            entry["alternative_uses"] += 1
        if workout["id"] not in entry["workouts"]:
            entry["workouts"].add(workout["id"])
            entry["kinds"][workout["kind"]] += 1
        entry["dates"].append(workout["date"])
        if item.get("measure"):
            entry["measures"][item["measure"]] += 1
        load = item.get("load")
        if load and load.get("rx_male") is not None:
            entry["measures"]["load"] += 1
            entry["loads"][(load["rx_male"], load["rx_female"], load["unit"], bool(load.get("per_implement")))] += 1
        elif load and load.get("percent") is not None:
            entry["measures"]["load"] += 1
    by_movement = movement_index(movements, resolver)
    exercises = []
    for exercise_id in sorted(stats):
        meta = resolver.exercises.get(exercise_id, {})
        entry = stats[exercise_id]
        loads = sorted(entry["loads"].items(), key=lambda kv: (-kv[1], kv[0]))[:5]
        exercise = {
            "id": exercise_id,
            "name": meta.get("name", exercise_id),
            "aliases": [{"name": name, "count": count} for name, count in sorted(entry["aliases"].items(), key=lambda kv: (-kv[1], kv[0]))],
            "category": meta.get("category", "other"),
            "equipment": meta.get("equipment", []),
            "unilateral": bool(meta.get("unilateral", False)),
            "measures": dict(sorted(entry["measures"].items())),
            "common_loads": [{"rx_male": m, "rx_female": f, "unit": u, **({"per_implement": True} if p else {}), "count": c}
                             for (m, f, u, p), c in loads],
            "use_count": entry["uses"],
            "alternative_use_count": entry["alternative_uses"],
            "workout_count": len(entry["workouts"]),
            "first_date": min(entry["dates"]),
            "last_date": max(entry["dates"]),
            "in_kinds": dict(sorted(entry["kinds"].items())),
            "sugarwod_movement": None,
        }
        override = meta.get("sugarwod_movement_id", "auto")
        candidates = by_movement.get(exercise_id, [])
        chosen = None
        if override is None:
            chosen = None
        elif override != "auto":
            chosen = next((m for m in movements if m.get("id") == override), None)
        elif candidates:
            display_key = normalise_name(exercise["name"])[0]
            ranked = sorted(candidates, key=lambda c: (normalise_name(c["movement"]["name"])[0] != display_key,
                                                       not c["exact"], c["movement"]["name"], c["movement"]["id"]))
            chosen = ranked[0]["movement"]
        if chosen:
            exercise["sugarwod_movement"] = {
                "id": chosen["id"], "name": chosen.get("name"),
                "video_ids": sorted({v for v in (chosen.get("videoIds") or []) if v}
                                    | {v.get("id") for v in (chosen.get("videoItems") or []) if v.get("id")}),
            }
        exercises.append(exercise)
    return exercises


# --- Independent checks ----------------------------------------------------------------

# --- Alias check -------------------------------------------------------------------------

# Words that change which exercise a name means. An alias with one of them, folded into an exercise whose name does
# not have it, is a likely wrong fold ('Alternating Kettlebell Swings' in the two-arm swing).
STRONG_WORDS = ["single arm", "single leg", "single", "double", "alternating", "strict", "kipping", "incline", "decline",
                "seated", "kneeling", "hang", "power", "squat", "weighted", "banded", "deficit", "pause", "landmine",
                "kettlebell", "dumbbell", "barbell", "medicine ball", "sandbag", "ring", "wall facing", "freestanding",
                "sumo", "box", "elevated", "front rack", "overhead", "reverse", "lateral", "split", "goblet", "pistol",
                "bulgarian", "jumping", "walking", "standing", "lying", "plate", "ghd", "rope", "band", "sled", "behind"]
FUNCTION_START_RE = re.compile(r"^(?:of|at|x|sec|secs|or|and|with|for|in|on|the|to|a|an|by|from|into|then|each|per)\b", re.I)
EQUIVALENT_WORDS = {"one arm": "single arm", "1 arm": "single arm", "alt": "alternating", "band": "banded",
                    "rings": "ring", "dumbbells": "dumbbell", "kettlebells": "kettlebell"}


def alias_words(text: str) -> str:
    """Lowercase words of a written name, with abbreviations written out and plurals made singular."""
    words = []
    for word in re.sub(r"[^a-z0-9]+", " ", ascii_fold(text).lower()).split():
        words.extend((ABBREVIATION_MAP.get(word, word) or "").split())
    text = " " + " ".join(singular(w) for w in words) + " "
    for old, new in EQUIVALENT_WORDS.items():
        text = text.replace(f" {old} ", f" {new} ")
    return text


def generic_pairs_of(workouts: list[dict]) -> set:
    """(exercise id, written name) of every item marked generic_match: reviewed folds to a more general exercise."""
    return {(one["exercise_id"], one.get("name_source", "")) for w in workouts for b in w["blocks"] for it in b["items"]
            for one in [it] + it.get("alternatives", []) if one.get("generic_match")}


def alias_check(exercises: list[dict], names: dict, generic_pairs: set | None = None) -> list[tuple[str, str, str]]:
    """(exercise id, alias, reason) for every alias that needs a look. See STRONG_WORDS and FUNCTION_START_RE."""
    implied = names.get("implied_words", {})
    found = []
    for exercise in exercises:
        own = alias_words(exercise["name"] + " " + exercise["id"].replace("-", " "))
        own += " ".join(alias_words(e) for e in exercise.get("equipment", [])) + " "
        own += " ".join(alias_words(w) for w in implied.get(exercise["id"], [])) + " "
        if exercise.get("unilateral"):
            own += " alternating single arm single leg single "
        for alias in exercise["aliases"]:
            written = alias["name"]
            if (not written or normalise_name(written)[0] in names.get("generic_names", {})
                    or (exercise["id"], written) in (generic_pairs or set())):
                continue  # a reviewed fold to a more general exercise ('generic_names')
            if re.match(r"^[\d\W_]", written) or FUNCTION_START_RE.match(written):
                found.append((exercise["id"], written, "starts with a digit, a symbol or a function word"))
                continue
            words = alias_words(written)
            missing = [w for w in STRONG_WORDS if f" {w} " in words and f" {w} " not in own
                       and not any(f" {w} " in f" {longer} " and f" {longer} " in words for longer in STRONG_WORDS if longer != w)]
            if missing:
                found.append((exercise["id"], written, "has " + ", ".join(repr(w) for w in missing) + " that the exercise name does not have"))
    return found


class BuildError(Exception):
    pass


def check_output(raw_records: list[dict], workouts: list[dict], exercises: list[dict], names: dict) -> None:
    """The 'nothing was lost' checks. They read the raw records again, not the parser's state."""
    raw_ids = Counter(r["id"] for r in raw_records)
    out_ids = Counter(w["id"] for w in workouts)
    if raw_ids != out_ids:
        missing = sorted(set(raw_ids) - set(out_ids))[:10]
        extra = sorted(set(out_ids) - set(raw_ids))[:10]
        doubled = sorted(i for i, c in out_ids.items() if c > 1)[:10]
        raise BuildError(f"workout ids differ from the raw file: missing {missing}, extra {extra}, doubled {doubled}")
    by_id = {w["id"]: w for w in workouts}
    for record in raw_records:
        expected = [line.strip() for line in (record.get("description") or "").split("\n")]
        expected = [line.strip() for chunk in expected for line in chunk.splitlines()]
        expected = [line for line in expected if INVISIBLE_RE.sub("", line).strip()]
        got = [line["text_source"] for line in by_id[record["id"]]["lines"]]
        if expected != got:
            raise BuildError(f"workout {record['id']}: the line accounting does not match the raw description")
        numbers = [line["n"] for line in by_id[record["id"]]["lines"]]
        if numbers != list(range(1, len(numbers) + 1)):
            raise BuildError(f"workout {record['id']}: line numbers are not 1..n")
        if any(line["role"] not in LINE_ROLES for line in by_id[record["id"]]["lines"]):
            raise BuildError(f"workout {record['id']}: unknown line role")
        if by_id[record["id"]]["description_source"] != (record.get("description") or ""):
            raise BuildError(f"workout {record['id']}: description_source differs from the raw description")
    ids = [e["id"] for e in exercises]
    if len(ids) != len(set(ids)):
        raise BuildError("two exercises share an id")
    known = set(ids)
    for workout in workouts:
        for block in workout["blocks"]:
            for item in block["items"]:
                for one in [item] + item.get("alternatives", []):
                    if one["exercise_id"] is not None and one["exercise_id"] not in known:
                        raise BuildError(f"workout {workout['id']}: exercise id {one['exercise_id']} is not in exercises.json")
    for exercise in exercises:
        if exercise["use_count"] < 1:
            raise BuildError(f"exercise {exercise['id']} has no use")
        if exercise["id"] not in names["exercises"]:
            raise BuildError(f"exercise {exercise['id']} is not described in exercise_names.json")
    for key, exercise_id in names["names"].items():
        if exercise_id not in names["exercises"]:
            raise BuildError(f"exercise_names.json: name '{key}' points to unknown exercise '{exercise_id}'")
    for exercise_id, meta in names["exercises"].items():
        if meta.get("category") not in CATEGORIES:
            raise BuildError(f"exercise_names.json: exercise '{exercise_id}' has unknown category {meta.get('category')!r}")
        if exercise_id != slugify(exercise_id):
            raise BuildError(f"exercise_names.json: id '{exercise_id}' is not a lowercase slug")


def check_schema(instance, schema: dict, path: str = "$", root: dict | None = None) -> list[str]:
    """A small validator for the subset of JSON Schema used by schema/sugarwod_source.schema.json."""
    root = root or schema
    errors = []
    if "$ref" in schema:
        target = root
        for part in schema["$ref"].lstrip("#/").split("/"):
            target = target[part]
        return check_schema(instance, target, path, root)
    types = schema.get("type")
    if types is not None:
        types = types if isinstance(types, list) else [types]
        ok = False
        for t in types:
            if (t == "object" and isinstance(instance, dict)) or (t == "array" and isinstance(instance, list)) \
                    or (t == "string" and isinstance(instance, str)) or (t == "null" and instance is None) \
                    or (t == "boolean" and isinstance(instance, bool)) \
                    or (t == "integer" and isinstance(instance, int) and not isinstance(instance, bool)) \
                    or (t == "number" and isinstance(instance, (int, float)) and not isinstance(instance, bool)):
                ok = True
        if not ok:
            return [f"{path}: expected {types}, got {type(instance).__name__}"]
    if "enum" in schema and instance not in schema["enum"]:
        errors.append(f"{path}: {instance!r} is not one of {schema['enum']}")
    if "const" in schema and instance != schema["const"]:
        errors.append(f"{path}: must be {schema['const']!r}")
    if isinstance(instance, str) and "pattern" in schema and not re.search(schema["pattern"], instance):
        errors.append(f"{path}: {instance!r} does not match {schema['pattern']}")
    if isinstance(instance, (int, float)) and not isinstance(instance, bool) and "minimum" in schema and instance < schema["minimum"]:
        errors.append(f"{path}: below minimum")
    if isinstance(instance, dict):
        for key in schema.get("required", []):
            if key not in instance:
                errors.append(f"{path}: missing '{key}'")
        props = schema.get("properties", {})
        for key, value in instance.items():
            if key in props:
                errors.extend(check_schema(value, props[key], f"{path}.{key}", root))
            elif schema.get("additionalProperties") is False:
                errors.append(f"{path}: unexpected '{key}'")
            elif isinstance(schema.get("additionalProperties"), dict):
                errors.extend(check_schema(value, schema["additionalProperties"], f"{path}.{key}", root))
    if isinstance(instance, list):
        if "minItems" in schema and len(instance) < schema["minItems"]:
            errors.append(f"{path}: fewer than {schema['minItems']} items")
        if "maxItems" in schema and len(instance) > schema["maxItems"]:
            errors.append(f"{path}: more than {schema['maxItems']} items")
        if "items" in schema:
            for index, value in enumerate(instance):
                errors.extend(check_schema(value, schema["items"], f"{path}[{index}]", root))
                if len(errors) > 50:
                    break
    return errors


# --- Report ---------------------------------------------------------------------------

def percent(part: int, whole: int) -> str:
    return f"{100 * part / whole:.1f}%" if whole else "0.0%"


def line_pattern(text: str) -> str:
    """A short shape of a line: digits become 9, so lines that differ only in numbers group together."""
    return re.sub(r"\d+", "9", tidy(text))[:80]


def write_report(path: Path, data: dict, exercises: list[dict], uses: list[tuple], summary: dict) -> str:
    out = []
    say = out.append
    workouts = data["workouts"]
    say("SugarWOD source (Catalyst gym): build report")
    say("Private copy of the gym's programming. Do not publish or share.")
    say("")
    say(f"Raw file pulled: {data['source']['pulled_at']}")
    say(f"Dates: {data['source']['first_date']} to {data['source']['last_date']}")
    say(f"Workout parts: {len(workouts)}  Days (date and track): {len(data['days'])}  "
        f"Different dates: {len({w['date'] for w in workouts})}")
    for track in data["tracks"]:
        say(f"  track '{track['name']}': {track['workout_count']} parts, {track['first_date']} to {track['last_date']}")
    say("Tracks that could not be read:")
    for track in data["source"]["refused_tracks"]:
        say(f"  - {track['name']} ({track['id']}): {track['reason']}")
    for track in data["source"]["empty_tracks"]:
        say(f"  - {track['name']} ({track['id']}): readable, but has no workouts")
    say("")
    say("Kinds:")
    kinds = Counter(w["kind"] for w in workouts)
    named = Counter(w["kind"] for w in workouts if w["named"])
    for kind in KINDS:
        say(f"  {kind:<13} {kinds[kind]:>5}   named {named[kind]}")
    say(f"  named in total: {sum(named.values())}")
    say("Formats:")
    for name, count in Counter(w["format"]["type"] for w in workouts).most_common():
        say(f"  {name:<19} {count:>5}")
    est = Counter(w["estimated_from"] for w in workouts)
    say(f"Estimated duration: {sum(v for k, v in est.items() if k)} of {len(workouts)} parts "
        f"(duration {est['duration']}, target time {est['target_time']}, time cap {est['time_cap']})")
    say("")
    roles = Counter(line["role"] for w in workouts for line in w["lines"])
    total_lines = sum(roles.values())
    say(f"Description lines (non-blank): {total_lines}")
    for role in LINE_ROLES:
        say(f"  {role:<12} {roles[role]:>6}  {percent(roles[role], total_lines)}")
    say("")
    resolved = sum(1 for _, item, _ in uses if item.get("exercise_id"))
    say(f"Items (exercise uses, alternatives included): {len(uses)}")
    say(f"  resolved to an exercise: {resolved}  {percent(resolved, len(uses))}")
    say(f"  unresolved:              {len(uses) - resolved}  {percent(len(uses) - resolved, len(uses))}")
    main_items = [u for u in uses if not u[2]]
    main_resolved = sum(1 for _, item, _ in main_items if item.get("exercise_id"))
    say(f"  main items only (no alternatives): {main_resolved} of {len(main_items)} resolved, {percent(main_resolved, len(main_items))}")
    say(f"Unique exercises: {len(exercises)}")
    for category, count in sorted(Counter(e["category"] for e in exercises).items(), key=lambda kv: (-kv[1], kv[0])):
        say(f"  {category:<19} {count:>4}")
    say(f"Exercises linked to a SugarWOD movement: {sum(1 for e in exercises if e['sugarwod_movement'])}")
    say("")
    say("Most used exercises:")
    for exercise in sorted(exercises, key=lambda e: (-e["use_count"], e["id"]))[:40]:
        say(f"  {exercise['use_count']:>5}  {exercise['name']} [{exercise['id']}]")
    say("")
    unresolved = Counter()
    unresolved_written = defaultdict(Counter)
    for _, item, _ in uses:
        if not item.get("exercise_id"):
            unresolved[item.get("key") or ""] += 1
            unresolved_written[item.get("key") or ""][tidy(item.get("name_source") or "")] += 1
    say(f"Unresolved names (normalised name: count; one written form; why it stays unresolved): {len(unresolved)} different, "
        f"{sum(unresolved.values())} uses")
    reasons = summary.get("unresolved_reasons", {})
    for key, count in sorted(unresolved.items(), key=lambda kv: (-kv[1], kv[0])):
        example = unresolved_written[key].most_common(1)[0][0]
        say(f"  {count:>4}  {key!r}  (as written: {example!r})")
        say(f"        why: {reasons.get(key, 'no reason recorded yet')}")
    say("")
    unparsed = Counter()
    for w in workouts:
        for line in w["lines"]:
            if line["role"] == "unparsed":
                unparsed[line_pattern(line["text_source"])] += 1
    say(f"Unparsed lines by shape (digits shown as 9): {sum(unparsed.values())} lines, {len(unparsed)} shapes")
    for shape, count in sorted(unparsed.items(), key=lambda kv: (-kv[1], kv[0])):
        say(f"  {count:>4}  {shape}")
    say("")
    checks_by_kind = Counter((w["kind"], w["parse_check"]["status"]) for w in workouts)
    review_total = sum(1 for w in workouts if w["parse_check"]["status"] == "review")
    say(f"Trust flag (parse_check): {len(workouts) - review_total} clean, {review_total} review")
    say("  'review' means: do not use the structured data of the part without reading its text.")
    for kind in KINDS:
        say(f"  {kind:<13} clean {checks_by_kind[(kind, 'clean')]:>5}   review {checks_by_kind[(kind, 'review')]:>5}")
    reasons = Counter(r for w in workouts for r in w["parse_check"]["reasons"])
    say("  Reasons (parts; a part can have several):")
    for reason in PARSE_CHECK_REASONS:
        if reasons[reason]:
            say(f"    {reasons[reason]:>5}  {reason}: {PARSE_CHECK_REASONS[reason]}")
    say("")
    flagged = summary.get("alias_check", [])
    say(f"Alias check: {len(flagged)} written names to look at")
    say("  An alias is listed when it has a word that changes the exercise (single arm, double, strict, hang, an")
    say("  implement and similar) that the exercise's name, equipment or implied_words do not have, or when it starts")
    say("  with a digit, a symbol or a function word. Each listed case was read; the ones left are explained in SOURCE.md.")
    for exercise_id, written, reason in sorted(flagged):
        say(f"  {exercise_id}: {written!r} {reason}")
    say("")
    say("Notes on counting:")
    for note in summary["counting_notes"]:
        say(f"  - {note}")
    say("")
    say("Checks run by the build (all passed, or the build would have stopped):")
    for check in summary["checks"]:
        say(f"  - {check}")
    text = "\n".join(out) + "\n"
    path.write_text(text)
    return text


# --- Main --------------------------------------------------------------------------------

def load_raw(path: Path) -> dict:
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


def raw_records(raw: dict) -> list[dict]:
    return [record for week in raw.get("weeks", []) for record in (week.get("response") or {}).get("data", [])]


def build(raw_path: Path, out_dir: Path, names_path: Path, schema_path: Path | None = None) -> dict:
    raw = load_raw(raw_path)
    names = json.loads(names_path.read_text(encoding="utf-8")) if names_path.exists() else {"exercises": {}, "names": {}}
    resolver = Resolver(names)
    records = raw_records(raw)
    tracks_meta = {t["id"]: t for t in ((raw.get("aux", {}).get("tracks") or {}).get("response") or {}).get("data", [])}
    parser = WorkoutParser(resolver)
    workouts, items_by_workout = [], {}
    for record in records:
        track = tracks_meta.get(record.get("trackId"), {}).get("name") or record.get("track") or ""
        workout, items = build_workout(record, track, parser, resolver)
        workouts.append(workout)
        items_by_workout[workout["id"]] = items
    workouts.sort(key=lambda w: (w["date"], w["track"], w["order"], w["id"]))

    days = defaultdict(list)
    for workout in workouts:
        days[(workout["date"], workout["track"])].append(workout["id"])
    by_id = {workout["id"]: workout for workout in workouts}
    day_list = [{"date": date, "track": track, "workout_ids": ids,
                 "review_count": sum(1 for i in ids if by_id[i]["parse_check"]["status"] == "review")}
                for (date, track), ids in sorted(days.items())]

    movements = ((raw.get("aux", {}).get("movements") or {}).get("response") or {}).get("data", [])
    exercises = build_exercises(workouts, items_by_workout, resolver, movements)

    track_rows = []
    by_track = defaultdict(list)
    for workout in workouts:
        by_track[workout["track"]].append(workout)
    for track_id, meta in sorted(tracks_meta.items(), key=lambda kv: kv[1].get("name", "")):
        rows = by_track.get(meta.get("name"), [])
        if not rows:
            continue
        track_rows.append({"id": track_id, "name": meta.get("name"), "workout_count": len(rows),
                           "first_date": rows[0]["date"] if rows else None,
                           "last_date": max(w["date"] for w in rows) if rows else None})
    refused_ids = {r["trackId"] for r in raw.get("refused", [])}
    refused = []
    for entry in raw.get("refused", []):
        meta = tracks_meta.get(entry["trackId"], {})
        message = entry.get("body") or ""
        try:
            message = json.loads(message).get("message", message)
        except (ValueError, AttributeError):
            pass
        refused.append({"id": entry["trackId"], "name": meta.get("name"), "reason": message.strip() or "refused"})
    refused.sort(key=lambda r: (r["name"] or "", r["id"]))
    empty = [{"id": tid, "name": meta.get("name")} for tid, meta in sorted(tracks_meta.items(), key=lambda kv: kv[1].get("name", ""))
             if tid not in refused_ids and not by_track.get(meta.get("name"))]

    uses = list(iter_uses(workouts, items_by_workout))
    roles = Counter(line["role"] for w in workouts for line in w["lines"])
    resolved = sum(1 for _, item, _ in uses if item.get("exercise_id"))
    data = {
        "source": {
            "name": ID_NAMESPACE,
            "gym": "Catalyst",
            "app": "SugarWOD",
            "pulled_at": raw.get("finishedAt"),
            "pull_started_at": raw.get("startedAt"),
            "first_date": workouts[0]["date"] if workouts else None,
            "last_date": workouts[-1]["date"] if workouts else None,
            "weeks_asked_per_track": raw.get("weeksPerTrack"),
            "counts": {
                "workouts": len(workouts),
                "days": len(day_list),
                "dates": len({w["date"] for w in workouts}),
                "lines": sum(roles.values()),
                "lines_by_role": {role: roles[role] for role in LINE_ROLES},
                "items": len(uses),
                "items_resolved": resolved,
                "exercises": len(exercises),
            },
            "refused_tracks": refused,
            "empty_tracks": empty,
        },
        "tracks": track_rows,
        "days": day_list,
        "workouts": workouts,
    }
    exercises_doc = {
        "id_namespace": ID_NAMESPACE,
        "about": "The unique exercises of the SugarWOD source (Catalyst gym). Ids are plain slugs inside this "
                 "namespace and do not refer to any other exercise library.",
        "pulled_at": raw.get("finishedAt"),
        "exercise_count": len(exercises),
        "exercises": exercises,
    }
    invisible_only = sum(1 for r in records for line in (r.get("description") or "").splitlines()
                         if line.strip() and is_blank(line))
    counting_notes = [
        f"A line counts as blank when it holds only spaces or invisible characters (zero-width space and similar). "
        f"{invisible_only} raw lines hold only invisible characters; they are not in 'lines'.",
        f"Items include alternatives ('or' choices). An item is resolved when it has an exercise_id. "
        f"{sum(1 for _, item, _ in uses if item.get('exercise_from_label'))} items name no exercise themselves; "
        f"their exercise comes from the block label or the title (exercise_from_label). "
        f"{sum(1 for _, item, _ in uses if item.get('from_title'))} items are not in the description at all; "
        f"the title names the exercise (from_title).",
        f"additionalNotes: {sum(1 for r in records if r.get('hasAdditionalNotes'))} records have the flag, "
        f"{sum(1 for r in records if (r.get('additionalNotes') or '').strip())} have text. "
        f"coachesNotes: {sum(1 for r in records if (r.get('coachesNotes') or '').strip())} have text. "
        f"athletesNotes: {sum(1 for r in records if (r.get('athletesNotes') or '').strip())} have text.",
    ]
    checks = []
    check_output(records, workouts, exercises, names)
    checks.append("every raw workout id appears exactly once in workouts.json")
    checks.append("for every workout, the non-blank raw description lines equal the text_source of its lines, in order")
    checks.append("every exercise_id used exists in exercises.json; every exercise has a use; ids are unique")
    if schema_path and schema_path.exists():
        schema = json.loads(schema_path.read_text(encoding="utf-8"))
        errors = check_schema(data, schema)
        if errors:
            raise BuildError("workouts.json does not match the schema:\n  " + "\n  ".join(errors[:20]))
        checks.append(f"workouts.json matches {schema_path.relative_to(ROOT) if schema_path.is_relative_to(ROOT) else schema_path}")
        if "$defs" in schema and "exercises_file" in schema["$defs"]:
            errors = check_schema(exercises_doc, schema["$defs"]["exercises_file"], "$", schema)
            if errors:
                raise BuildError("exercises.json does not match the schema:\n  " + "\n  ".join(errors[:20]))
            checks.append("exercises.json matches the same schema ($defs/exercises_file)")
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "workouts.json").write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    (out_dir / "exercises.json").write_text(json.dumps(exercises_doc, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    write_report(out_dir / "report.txt", data, exercises, uses, {"checks": checks, "counting_notes": counting_notes,
                                                                 "alias_check": alias_check(exercises, names, generic_pairs_of(workouts)),
                                                                 "unresolved_reasons": names.get("unresolved_reasons", {})})
    return {"workouts": len(workouts), "days": len(day_list), "lines": dict(roles), "items": len(uses),
            "resolved": resolved, "exercises": len(exercises)}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--raw", type=Path, default=RAW_FILE)
    parser.add_argument("--out", type=Path, default=SOURCE)
    parser.add_argument("--names", type=Path, default=NAMES_FILE)
    parser.add_argument("--schema", type=Path, default=ROOT / "schema" / "sugarwod_source.schema.json")
    args = parser.parse_args(argv)
    try:
        result = build(args.raw, args.out, args.names, args.schema)
    except BuildError as error:
        print(f"build failed: {error}", file=sys.stderr)
        return 1
    lines = result["lines"]
    total = sum(lines.values())
    print(f"{result['workouts']} workout parts, {result['days']} days, {total} lines "
          f"({lines.get('unparsed', 0)} unparsed, {percent(lines.get('unparsed', 0), total)}), "
          f"{result['items']} items ({result['resolved']} resolved, {percent(result['resolved'], result['items'])}), "
          f"{result['exercises']} exercises. See {args.out / 'report.txt'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
