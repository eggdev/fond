"""Level-1 (L1) intake resolver: turns messy shopping lists, receipts and casual pantry notes into
clean, uniform canonical pantry updates with explicit assumptions and confidence levels.

Resolution precedence (always deterministic):
  1. Explicit food input ("chicken breast", "2% greek yogurt")
  2. Household default matrix (kitchen/defaults.json)
  3. Global concept default (data/concepts.json)
  4. Fuzzy / noise-stripped match (flagged as low confidence)
"""
import difflib
import re
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catalog  # noqa: E402
import pantry as pt  # noqa: E402
from catalog import InputError, PLACES, UNIT_WORDS, fmt, number  # noqa: E402

# Volume shortcuts common on grocery receipts / shopping lists, converted to ml
EXTRA_VOLUME_ML = {
    "gal": 3785.4, "gallon": 3785.4, "gallons": 3785.4,
    "qt": 946.35, "quart": 946.35, "quarts": 946.35,
    "pt": 473.18, "pint": 473.18, "pints": 473.18,
    "floz": 29.57, "fl oz": 29.57, "fluid oz": 29.57,
}

PACK_WORDS = {
    "pack", "packs", "pkg", "pkgs", "package", "packages",
    "bag", "bags", "box", "boxes", "can", "cans", "jar", "jars",
    "bottle", "bottles", "tub", "tubs", "carton", "cartons",
    "clamshell", "clamshells", "bunch", "bunches", "head", "heads",
    "loaf", "loaves", "container", "containers", "pouch", "pouches",
    "block", "blocks", "tray", "trays", "case", "cases", "roll", "rolls",
    "tin", "tins", "canister", "canisters", "wedge", "wedges", "knob", "knobs",
    "stick", "sticks", "fillet", "fillets", "crown", "crowns", "heart", "hearts",
}

COUNT_WORDS = {
    "a": 1.0, "an": 1.0, "one": 1.0, "two": 2.0, "three": 3.0, "four": 4.0,
    "five": 5.0, "six": 6.0, "seven": 7.0, "eight": 8.0, "nine": 9.0, "ten": 10.0,
    "couple": 2.0, "few": 3.0,
}

NOISE_WORDS = {
    "organic", "org", "fresh", "raw", "wild", "wild-caught", "farmed", "local", "natural",
    "all-natural", "grass-fed", "grass", "fed", "free-range", "pasture-raised", "cage-free",
    "kirkland", "ks", "costco", "trader", "joes", "joe's", "tj", "tjs", "whole", "foods",
    "365", "great", "value", "kroger", "safeway", "publix", "target", "good", "gather",
    "signature", "select", "store", "brand", "boneless", "skinless", "bnls", "sknls",
    "lean", "extra", "plain", "unsweetened", "unprepared", "sliced", "diced", "chopped",
    "shredded", "crumbled", "grated", "prewashed", "pre-washed", "washed", "trimmed",
    "large", "lg", "medium", "med", "small", "sm", "xl", "jumbo", "family", "club",
    "pack", "size", "grade", "a", "of", "some", "the", "my",
}

SECTION_STORAGE_HINTS = {
    "freezer": "freezer", "frozen": "freezer",
    "fridge": "fridge", "refrigerator": "fridge", "refrigerated": "fridge", "cold": "fridge",
    "pantry": "pantry", "cupboard": "pantry", "cabinet": "pantry", "dry": "pantry", "spices": "pantry",
    "counter": "counter", "countertop": "counter",
}

IGNORE_HEADERS = {
    "produce", "meat", "meat & seafood", "meat and seafood", "seafood", "dairy",
    "dairy & eggs", "dairy and eggs", "bakery", "pantry", "spices", "frozen", "freezer",
    "fridge", "refrigerator", "counter", "countertop", "grocery list", "shopping list",
    "groceries", "staples", "other", "misc", "condiments", "grains", "snacks", "beverages",
}

LEADING_BULLET_RE = re.compile(r"^\s*(?:[-*•+]\s*(?:\[[ xX]\]\s*)?|\[\s*[xX]?\s*\]\s*|\d+[.)]\s+)")
PRICE_RE = re.compile(r"(?:@\s*)?\$\s*\d+(?:\.\d{1,2})?(?:\s*/\s*[a-zA-Z]+)?|\b\d+\.\d{2}\s*[FT]?\s*$")
MIXED_FRAC_RE = re.compile(r"^(\d+)\s+(\d+)/(\d+)\b")
FRAC_RE = re.compile(r"^(\d+)/(\d+)\b")
MULT_PREFIX_RE = re.compile(r"^(\d+(?:\.\d+)?)\s*[x×]\s+(.+)$", re.IGNORECASE)
MULT_SUFFIX_RE = re.compile(r"^(.+?)\s+[x×]\s*(\d+(?:\.\d+)?)$", re.IGNORECASE)
PAREN_NOTE_RE = re.compile(r"\(([^)]*)\)")


def _parse_num_token(text: str):
    """Parse leading number, mixed fraction, simple fraction, or small count word. Returns (float, rest) or None."""
    s = text.strip()
    m = MIXED_FRAC_RE.match(s)
    if m:
        val = int(m.group(1)) + int(m.group(2)) / int(m.group(3))
        return val, s[m.end():].strip()
    m = FRAC_RE.match(s)
    if m and int(m.group(2)) != 0:
        val = int(m.group(1)) / int(m.group(2))
        return val, s[m.end():].strip()
    m = re.match(r"^(\d+(?:\.\d+)?|\.\d+)(?:\s+|(?=[A-Za-z]))(.*)$", s)
    if m:
        return float(m.group(1)), m.group(2).strip()
    parts = s.split(None, 1)
    if parts and parts[0].lower() in COUNT_WORDS:
        return COUNT_WORDS[parts[0].lower()], (parts[1] if len(parts) > 1 else "")
    return None


def _clean_line(raw: str) -> str:
    s = LEADING_BULLET_RE.sub("", raw.strip())
    s = PRICE_RE.sub("", s).strip()
    s = re.sub(r"^(?:365|whole foods 365|ks|kirkland signature|kirkland|trader joe'?s|tj'?s)\s+", "", s, flags=re.IGNORECASE)
    s = re.sub(r"\s+", " ", s)
    return s.strip(" ,;-")


def _detect_header_storage(raw: str):
    """If a line is a section/storage header (e.g. 'Freezer:', '## Existing fridge:'), return (True, storage_or_None)."""
    s = raw.strip()
    if not s or re.fullmatch(r"[-=_*]{3,}", s):
        return True, None
    is_md = s.startswith("#")
    cleaned = s.lstrip("#").strip()
    has_colon = cleaned.endswith(":")
    core = cleaned.rstrip(":").strip().lower()
    if is_md or has_colon:
        if core in SECTION_STORAGE_HINTS:
            return True, SECTION_STORAGE_HINTS[core]
        for word in re.findall(r"[a-z]+", core):
            if word in SECTION_STORAGE_HINTS:
                return True, SECTION_STORAGE_HINTS[word]
        if core in IGNORE_HEADERS or is_md:
            return True, None
    return False, None


def _extract_state_and_storage(text: str):
    """Extract inline storage hints, opened flag, and action cues from text.
    Returns (cleaned_text, action, storage_hint, opened, notes)."""
    action = "add"
    storage = None
    opened = False
    notes = []
    s = text

    # Pull parenthetical hints like (freezer), (opened), (fridge)
    def _paren(match):
        nonlocal storage, opened
        inside = match.group(1).strip().lower()
        tokens = [t.strip() for t in re.split(r"[,;/]", inside) if t.strip()]
        kept = []
        for tok in tokens:
            if tok in SECTION_STORAGE_HINTS:
                storage = SECTION_STORAGE_HINTS[tok]
            elif tok in ("open", "opened"):
                opened = True
            else:
                kept.append(tok)
        return f" ({', '.join(kept)})" if kept else ""

    s = PAREN_NOTE_RE.sub(_paren, s).strip()

    # Action prefixes
    out_m = re.match(r"^(?:out of|ran out of|no more|need|missing)\s+(.+)$", s, re.IGNORECASE)
    if out_m:
        action = "out"
        s = out_m.group(1).strip()
    else:
        use_m = re.match(r"^(?:used|ate|finished|cooked)\s+(?:up\s+)?(?:the\s+)?(.+)$", s, re.IGNORECASE)
        if use_m:
            action = "use"
            s = use_m.group(1).strip()

    # Trailing "in fridge" / "in the freezer" / "on the counter"
    place_m = re.search(r"\b(?:in|on)\s+(?:the\s+)?(fridge|refrigerator|freezer|pantry|counter|countertop)\b", s, re.IGNORECASE)
    if place_m:
        storage = SECTION_STORAGE_HINTS[place_m.group(1).lower()]
        s = (s[:place_m.start()] + " " + s[place_m.end():]).strip()

    # Leading "opened "
    open_m = re.match(r"^(?:open|opened)\s+(.+)$", s, re.IGNORECASE)
    if open_m:
        opened = True
        s = open_m.group(1).strip()

    s = re.sub(r"\s+", " ", s).strip(" ,;-")
    return s, action, storage, opened, notes


def _extract_level(text: str):
    """Detect approximate level cues like 'half tub yogurt', 'low on milk', '3/4 carton eggs'.
    Returns (level_or_None, remaining_text)."""
    s = text.strip()
    patterns = [
        (r"^(?:about\s+)?(?:a\s+)?(mostly[\s-]full|half[\s-]full|half|low|quarter|almost[\s-]empty|almost out|running low|full|3/4|1/2|1/4)\s+(?:of\s+)?(?:a\s+|an\s+|the\s+)?(?:(?:pack|bag|box|can|jar|bottle|tub|carton|clamshell|bunch|head|loaf|container|pouch|gallon|quart|pint)\s+(?:of\s+)?)?(.+)$", True),
        (r"^low\s+on\s+(.+)$", "low"),
        (r"^(.+?)\s+(mostly[\s-]full|half[\s-]full|half|low|quarter|almost[\s-]empty|almost out|full|3/4|1/2|1/4)$", False),
    ]
    # Guard: "half dozen" and "half gallon" are exact quantities, not levels!
    if re.match(r"^half\s+(?:a\s+)?(?:dozen|gallon|gal|lb|pound|kg|cup|pint|quart)\b", s, re.IGNORECASE):
        return None, s
    m = re.match(patterns[1][0], s, re.IGNORECASE)
    if m:
        return "low", m.group(1).strip()
    m = re.match(patterns[0][0], s, re.IGNORECASE)
    if m:
        lvl = pt.parse_level(m.group(1))
        if lvl and m.group(2).strip():
            return lvl, m.group(2).strip()
    m = re.match(patterns[2][0], s, re.IGNORECASE)
    if m:
        lvl = pt.parse_level(m.group(2))
        if lvl and m.group(1).strip():
            return lvl, m.group(1).strip()
    return None, s


def _extract_quantity(text: str):
    """Extract leading or trailing quantity + unit/pack from text.
    Returns (food_text, qty_value_or_None, qty_kind, raw_unit_or_None).
    qty_kind is one of: None, 'unit', 'extra_vol', 'pack', 'dozen', 'count'."""
    s = text.strip()

    # Handle "half dozen eggs" / "half a gallon milk"
    m = re.match(r"^(?:a\s+)?half\s+(?:a\s+)?(dozen|gallon|gal|quart|qt|pint|pt|lb|pound)\s+(?:of\s+)?(.+)$", s, re.IGNORECASE)
    if m:
        u = m.group(1).lower()
        rest = m.group(2).strip()
        if u == "dozen":
            return rest, 6.0, "dozen", "half dozen"
        if u in EXTRA_VOLUME_ML:
            return rest, 0.5, "extra_vol", u
        return rest, 0.5, "unit", UNIT_WORDS.get(u, "lb")

    # Handle "2x greek yogurt" or "greek yogurt x2"
    m = MULT_PREFIX_RE.match(s)
    if m:
        return m.group(2).strip(), float(m.group(1)), "pack", "pack"
    m = MULT_SUFFIX_RE.match(s)
    if m:
        return m.group(1).strip(), float(m.group(2)), "pack", "pack"

    # Handle leading "a dozen eggs" / "dozen eggs"
    m = re.match(r"^(?:a\s+)?dozen\s+(?:of\s+)?(.+)$", s, re.IGNORECASE)
    if m:
        return m.group(1).strip(), 12.0, "dozen", "dozen"

    # Try leading number + optional unit/pack word
    num_parsed = _parse_num_token(s)
    if num_parsed:
        val, rest = num_parsed
        if rest:
            # Handle attached unit like "1.5lb chicken" or "680g chicken"
            m_att = re.match(r"^([a-zA-Z]+\.?)\s+(?:of\s+)?(.+)$", rest)
            # Check two-word unit "fl oz"
            m_floz = re.match(r"^(fl\.?\s*oz\.?|fluid\s+oz\.?)\s+(?:of\s+)?(.+)$", rest, re.IGNORECASE)
            if m_floz:
                return m_floz.group(2).strip(), val, "extra_vol", "fl oz"
            if m_att:
                u_raw = m_att.group(1).lower().rstrip(".")
                after = m_att.group(2).strip()
                if u_raw == "dozen":
                    return after, val * 12.0, "dozen", "dozen"
                if u_raw in UNIT_WORDS:
                    return after, val, "unit", UNIT_WORDS[u_raw]
                if u_raw in EXTRA_VOLUME_ML:
                    return after, val, "extra_vol", u_raw
                if u_raw in PACK_WORDS:
                    return after, val, "pack", u_raw
            # No unit word: check if rest starts with "of " or bare food name
            if rest.lower().startswith("of "):
                rest = rest[3:].strip()
            # Guard against "2% greek yogurt" or "93% ground beef"
            if not rest.startswith("%"):
                return rest, val, "count", None

    # Try trailing amount: "chicken 1.5 lb", "eggs 12", "spinach 2 bags", "milk 1 gal"
    m_trail = re.match(r"^(.+?)\s+(\d+(?:\.\d+)?|\.\d+)\s*([A-Za-z]+\.?)?$", s)
    if m_trail:
        food_part = m_trail.group(1).strip()
        val = float(m_trail.group(2))
        u_raw = (m_trail.group(3) or "").lower().rstrip(".")
        if not u_raw:
            return food_part, val, "count", None
        if u_raw == "dozen":
            return food_part, val * 12.0, "dozen", "dozen"
        if u_raw in UNIT_WORDS:
            return food_part, val, "unit", UNIT_WORDS[u_raw]
        if u_raw in EXTRA_VOLUME_ML:
            return food_part, val, "extra_vol", u_raw
        if u_raw in PACK_WORDS:
            return food_part, val, "pack", u_raw

    return s, None, None, None


def _strip_noise(text: str) -> str:
    tokens = [t for t in re.split(r"[\s,/]+", text.lower()) if t]
    kept = [t for t in tokens if t not in NOISE_WORDS]
    return " ".join(kept)


def _fuzzy_candidates(cat, text: str, limit: int = 3) -> list:
    """Return top [(score, food_id)] candidates using token overlap + difflib."""
    key = " ".join(text.lower().split())
    words = {catalog.singular(w) for w in re.findall(r"[a-z0-9]+", key) if w not in NOISE_WORDS}
    scored = {}
    for name, fid in cat["names"].items():
        n_words = {catalog.singular(w) for w in re.findall(r"[a-z0-9]+", name)}
        overlap = len(words & n_words) / max(len(words), 1) if words else 0.0
        ratio = difflib.SequenceMatcher(None, key, name).ratio()
        score = max(overlap * 0.85 + ratio * 0.15, ratio)
        if score > scored.get(fid, 0.0):
            scored[fid] = score
    for cname, cid in (cat.get("concept_names") or {}).items():
        fid = cat["concepts"][cid]["default"]
        c_words = {catalog.singular(w) for w in re.findall(r"[a-z0-9]+", cname)}
        overlap = len(words & c_words) / max(len(words), 1) if words else 0.0
        ratio = difflib.SequenceMatcher(None, key, cname).ratio()
        score = max(overlap * 0.85 + ratio * 0.15, ratio)
        if score > scored.get(fid, 0.0):
            scored[fid] = score
    ranked = sorted(((sc, fid) for fid, sc in scored.items()), reverse=True)
    return ranked[:limit]


def _resolve_food_l1(cat, food_text: str, defaults=None, storage_hint=None):
    """L1 food resolution with frozen-prefix handling, noise stripping, and fuzzy fallback.
    Returns (resolved_dict_or_None, storage_hint, assumptions, candidates)."""
    assumptions = []
    # 1. Direct deterministic resolve (household matrix > exact > concept default > partial)
    try:
        res = catalog.resolve_detail(cat, food_text, defaults=defaults)
        return res, storage_hint, assumptions, []
    except InputError:
        pass

    # 2. If text starts with "frozen " and wasn't an explicit frozen catalog food (like frozen-shrimp),
    #    strip "frozen " and treat it as a freezer storage hint.
    m_froz = re.match(r"^frozen\s+(.+)$", food_text, re.IGNORECASE)
    if m_froz:
        inner = m_froz.group(1).strip()
        try:
            res = catalog.resolve_detail(cat, inner, defaults=defaults)
            assumptions.append(f'"frozen" -> stored in freezer')
            return res, storage_hint or "freezer", assumptions, []
        except InputError:
            food_text = inner
            storage_hint = storage_hint or "freezer"
            assumptions.append('"frozen" -> stored in freezer')

    # 3. Strip grocery/brand noise words and retry deterministic resolve
    stripped = _strip_noise(food_text)
    if stripped and stripped != food_text.lower():
        try:
            res = catalog.resolve_detail(cat, stripped, defaults=defaults)
            assumptions.append(f'normalized "{food_text}" -> "{stripped}"')
            return res, storage_hint, assumptions, []
        except InputError:
            pass

    # 4. Token-overlap / fuzzy match fallback (only accept confident hits >= 0.72)
    probe = stripped or food_text
    cands = _fuzzy_candidates(cat, probe, limit=3)
    if cands and cands[0][0] >= 0.72 and (len(cands) == 1 or cands[0][0] - cands[1][0] >= 0.12):
        fid = cands[0][1]
        cid = (cat.get("food_concepts", {}).get(fid) or [None])[0]
        assumptions.append(f'fuzzy match "{food_text}" -> {fid} (score {cands[0][0]:.2f})')
        return {"item": fid, "how": "fuzzy", "concept": cid, "alternatives": [f for _, f in cands[1:]]}, \
               storage_hint, assumptions, []

    return None, storage_hint, assumptions, [fid for sc, fid in cands if sc >= 0.45]


def resolve_line(cat, raw: str, defaults=None, context_storage=None) -> dict:
    """Resolve a single human-entered grocery/pantry line into a structured L1 prediction."""
    cleaned = _clean_line(raw)
    if not cleaned:
        return {"raw": raw, "status": "skip"}

    text, action, storage_hint, opened, _ = _extract_state_and_storage(cleaned)
    storage_hint = storage_hint or context_storage

    level, text = _extract_level(text)
    food_text, qty_val, qty_kind, qty_unit = _extract_quantity(text)

    res, storage_hint, assumptions, candidates = _resolve_food_l1(cat, food_text, defaults=defaults,
                                                                storage_hint=storage_hint)
    if res is None:
        return {
            "raw": raw,
            "status": "unresolved",
            "action": action,
            "parsed_food": food_text,
            "candidates": candidates,
            "assumptions": assumptions,
        }

    fid = res["item"]
    food = cat["foods"][fid]
    how = res["how"]
    concept = res.get("concept")
    alternatives = res.get("alternatives") or []

    # Document how the food name resolved
    if how == "household_default":
        assumptions.append(f'"{food_text}" -> {fid} (household default)')
    elif how == "concept_default":
        alt_note = f"; change with `defaults set {concept} <food>`" if concept else ""
        assumptions.append(f'"{food_text}" -> {fid} (catalog default{alt_note})')
    elif how == "partial":
        assumptions.append(f'"{food_text}" -> {fid} (unique match)')

    # Determine confidence
    if how in ("explicit", "household_default"):
        confidence = "high"
    elif how in ("concept_default", "partial"):
        confidence = "medium"
    else:
        confidence = "low"

    # Handle staple vs counted food
    if food.get("staple"):
        if action == "out":
            return {
                "raw": raw, "status": "resolved", "action": "out", "item": fid, "name": food["name"],
                "staple": True, "concept": concept, "how": how, "confidence": confidence,
                "assumptions": assumptions, "alternatives": alternatives,
            }
        if level == "low":
            assumptions.append("staple marked low -> flagging out so the next grocery list restocks it")
            return {
                "raw": raw, "status": "resolved", "action": "out", "item": fid, "name": food["name"],
                "staple": True, "level": "low", "concept": concept, "how": how, "confidence": confidence,
                "assumptions": assumptions, "alternatives": alternatives,
            }
        return {
            "raw": raw, "status": "resolved", "action": "restock", "item": fid, "name": food["name"],
            "staple": True, "concept": concept, "how": how, "confidence": confidence,
            "assumptions": assumptions, "alternatives": alternatives,
        }

    # Resolve storage place (validate against shelf class; auto-refrigerate opened jars when no place was given)
    cls = cat["shelf"]["classes"][food["shelf"]]
    place = storage_hint or pt.default_storage(cat, fid, defaults)
    if opened and not storage_hint and place == "pantry":
        opened_map = cls.get("opened") or {}
        if opened_map.get("fridge", 0) > opened_map.get("pantry", 0) and pt.place_days(cls, "fridge") is not None:
            place = "fridge"
            assumptions.append("opened -> fridge (refrigerate after opening)")
    if pt.place_days(cls, place) is None:
        fallback = pt.default_storage(cat, fid, defaults)
        assumptions.append(f'{food["name"]} cannot be kept in {place}; using {fallback}')
        place = fallback
    elif not storage_hint and ((defaults or {}).get("storage") or {}).get(fid):
        assumptions.append(f"storage -> {place} (household default)")

    # Compute quantity & precision
    pack_amount = pt.default_buy_amount(cat, fid, defaults)
    precision = "exact"
    amount = None

    if level is not None:
        amount = pt.level_amount(cat, fid, level, defaults)
        precision = "estimated"
        assumptions.append(f'level "{level}" -> {fmt(cat, fid, amount)}')
    elif qty_val is None:
        amount = pack_amount
        precision = "estimated"
        if action != "out":
            assumptions.append(f"no amount given -> 1 pack ({fmt(cat, fid, amount)})")
    elif qty_kind == "unit":
        try:
            amount = catalog.convert(cat, fid, qty_val, qty_unit)
        except InputError:
            amount = pack_amount
            precision = "estimated"
            assumptions.append(f'could not convert "{number(qty_val)} {qty_unit}" -> 1 pack ({fmt(cat, fid, amount)})')
    elif qty_kind == "extra_vol":
        ml = qty_val * EXTRA_VOLUME_ML[qty_unit]
        try:
            amount = catalog.convert(cat, fid, ml, "ml")
        except InputError:
            amount = pack_amount
            precision = "estimated"
            assumptions.append(f'could not convert "{number(qty_val)} {qty_unit}" -> 1 pack ({fmt(cat, fid, amount)})')
    elif qty_kind == "dozen":
        if food["unit"] == "each" or food.get("g_each"):
            amount = catalog.convert(cat, fid, qty_val, "each")
        else:
            amount = pack_amount
            precision = "estimated"
            assumptions.append(f"1 pack ({fmt(cat, fid, amount)})")
    elif qty_kind == "pack":
        amount = round(qty_val * pack_amount, 4)
        precision = "estimated"
        assumptions.append(f"{number(qty_val)} {qty_unit} -> {fmt(cat, fid, amount)}")
    elif qty_kind == "count":
        if food["unit"] == "each" or food.get("g_each"):
            amount = catalog.convert(cat, fid, qty_val, "each")
        else:
            amount = round(qty_val * pack_amount, 4)
            precision = "estimated"
            assumptions.append(f"{number(qty_val)} -> {number(qty_val)} pack(s) ({fmt(cat, fid, amount)})")

    if level in ("half", "low", "mostly-full") and not opened and cls.get("opened"):
        opened = True

    return {
        "raw": raw,
        "status": "resolved",
        "action": action,
        "item": fid,
        "name": food["name"],
        "staple": False,
        "amount": round(amount, 4) if amount is not None else None,
        "unit": food["unit"],
        "storage": place,
        "opened": opened,
        "level": level,
        "precision": precision,
        "concept": concept,
        "how": how,
        "confidence": confidence,
        "assumptions": assumptions,
        "alternatives": alternatives,
    }


def parse_entries(cat, raw_lines, defaults=None, default_storage=None) -> list:
    """Resolve a list of raw text lines (supports section headers like 'Freezer:')."""
    results = []
    ctx_storage = default_storage
    for raw in raw_lines:
        is_hdr, hdr_storage = _detect_header_storage(raw)
        if is_hdr:
            if hdr_storage is not None:
                ctx_storage = hdr_storage
            elif raw.strip():
                ctx_storage = default_storage
            continue
        rec = resolve_line(cat, raw, defaults=defaults, context_storage=ctx_storage)
        if rec["status"] != "skip":
            results.append(rec)
    return results


def apply_entries(cat, pantry: dict, defaults: dict, entries: list, day: date):
    """Apply resolved L1 intake entries to `pantry` and `defaults`.
    Returns (lines, events, suggestions, defaults_changed)."""
    lines, events, suggestions = [], [], []
    defaults_changed = False

    for rec in entries:
        if rec["status"] != "resolved":
            continue
        fid = rec["item"]
        food = cat["foods"][fid]
        action = rec["action"]

        # Learn from explicit choices for multi-member concepts
        if rec.get("how") == "explicit" and rec.get("concept"):
            tip = pt.record_choice(cat, defaults, rec["concept"], fid)
            defaults_changed = True
            if tip:
                suggestions.append(tip)

        if rec.get("staple"):
            if action == "out":
                if fid not in pantry["out"]:
                    pantry["out"].append(fid)
                    events.append({"date": day.isoformat(), "event": "out", "item": fid, "source": "intake"})
                lines.append(f"marked out: {food['name']}")
            else:
                if fid in pantry["out"]:
                    pantry["out"].remove(fid)
                    events.append({"date": day.isoformat(), "event": "restocked", "item": fid, "source": "intake"})
                    lines.append(f"restocked staple: {food['name']}")
                else:
                    lines.append(f"staple on hand: {food['name']}")
            continue

        if action == "use":
            taken, short = pt.draw(cat, pantry, fid, rec["amount"], day, good_only=False)
            for lot, part in taken:
                lines.append(f"used {fmt(cat, fid, part)} {food['name']} from lot {lot['id']}")
            if short:
                lines.append(f"short: {fmt(cat, fid, short)} {food['name']} not in pantry")
            events.append({
                "date": day.isoformat(), "event": "used", "item": fid,
                "amount": round(rec["amount"] - short, 4), "unit": food["unit"], "source": "intake",
                "lots": [{"lot": lot["id"], "amount": round(part, 4)} for lot, part in taken],
            })
            continue

        if action == "out":
            # For counted foods, discard existing lots if user said "out of eggs"
            existing = [l for l in pantry["lots"] if not pt.is_leftover(l) and l["item"] == fid]
            for lot in existing:
                pantry["lots"].remove(lot)
                events.append({
                    "date": day.isoformat(), "event": "used", "item": fid,
                    "amount": lot["amount"], "unit": food["unit"], "source": "intake",
                    "lots": [{"lot": lot["id"], "amount": lot["amount"]}],
                })
            lines.append(f"cleared {food['name']} ({len(existing)} lot(s) removed)")
            continue

        # Default: add lot
        extra = {"source": "intake", "raw": rec["raw"]}
        if rec.get("opened"):
            extra["opened"] = day.isoformat()
        if rec.get("precision") == "estimated":
            extra["precision"] = "estimated"
        if rec.get("level"):
            extra["level"] = rec["level"]
        lot = pt.add_lot(cat, pantry, day, fid, rec["amount"], rec["storage"], **extra)
        lines.append(
            f"lot {lot['id']}: {pt.lot_amount(cat, lot)} {food['name']} "
            f"{pt.place_phrase(rec['storage'])}, use by {pt.use_by(cat, lot)}"
        )
        events.append({
            "date": day.isoformat(), "event": "added", "lot": lot["id"], "item": fid,
            "amount": lot["amount"], "unit": food["unit"], "storage": rec["storage"],
            "precision": rec.get("precision", "exact"), "source": "intake",
        })

    return lines, events, suggestions, defaults_changed


def format_preview(cat, entries: list) -> list:
    """Human-readable preview table for L1 intake resolution."""
    resolved = [e for e in entries if e["status"] == "resolved"]
    unresolved = [e for e in entries if e["status"] == "unresolved"]
    lines = [f"L1 Intake Preview: {len(resolved)} resolved, {len(unresolved)} unresolved"]
    for e in resolved:
        if e.get("staple"):
            detail = f"[{e['action']}] {e['item']} (staple)"
        else:
            amt = fmt(cat, e["item"], e["amount"])
            if e.get("level"):
                amt = f"~{amt} ({e['level']})"
            elif e.get("precision") == "estimated":
                amt = f"~{amt}"
            opened = ", opened" if e.get("opened") else ""
            detail = f"[{e['action']}] {e['item']} · {amt} · {e['storage']}{opened}"
        lines.append(f"  {e['confidence']:<6} {e['raw']!r} -> {detail}")
        for note in e.get("assumptions") or []:
            lines.append(f"           note: {note}")
    if unresolved:
        lines.append("Unresolved (nothing changed for these):")
        for e in unresolved:
            cands = ", ".join(e.get("candidates") or []) or "none"
            lines.append(f"  ? {e['raw']!r} (parsed: {e['parsed_food']!r}; close: {cands})")
    return lines
