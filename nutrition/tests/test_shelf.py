"""Shelf life: use-by dates, statuses, priority and drawing food from lots (scripts/pantry.py)."""
import pytest
from conftest import D, add_lot, empty_pantry, pantry_mod as pt

InputError = pt.InputError


def lot_of(item, amount, storage=None, day="2026-12-06", **fields):
    pantry = empty_pantry()
    kwargs = {"storage": storage} if storage else {}
    return add_lot(pantry, item, amount, day, **kwargs, **fields)


def test_use_by_is_since_plus_place_days(cat):
    assert pt.use_by(cat, lot_of("chicken-thigh", 680, "fridge")) == D("2026-12-08")
    assert pt.use_by(cat, lot_of("chicken-thigh", 680, "freezer")) == D("2027-06-04")
    assert pt.use_by(cat, lot_of("lemon", 2, "counter")) == D("2026-12-13")
    assert pt.use_by(cat, lot_of("lemon", 2, "fridge")) == D("2026-12-27")


def test_opened_shortens_only_where_the_class_says(cat):
    yogurt = lot_of("greek-yogurt", 500, "fridge")
    assert pt.use_by(cat, yogurt) == D("2026-12-20")
    yogurt["opened"] = "2026-12-10"
    assert pt.use_by(cat, yogurt) == D("2026-12-17")
    yogurt["opened"] = "2026-12-19"
    assert pt.use_by(cat, yogurt) == D("2026-12-20")
    sauce = lot_of("peanut-butter", 454, "pantry", opened="2026-12-06")
    assert pt.use_by(cat, sauce) == D("2027-03-06")
    eggs = lot_of("eggs", 12, "fridge", opened="2026-12-06")
    assert pt.use_by(cat, eggs) == D("2027-01-10")


def test_printed_date_wins_when_earlier(cat):
    milk = lot_of("milk", 1890, "fridge", use_by="2026-12-09")
    assert pt.use_by(cat, milk) == D("2026-12-09")
    milk["use_by"] = "2027-01-30"
    assert pt.use_by(cat, milk) == D("2026-12-16")


def test_moving_to_the_freezer_starts_a_new_clock_and_drops_the_printed_date(cat):
    chicken = lot_of("chicken-thigh", 680, "fridge", use_by="2026-12-07")
    pt.move(cat, chicken, "freezer", D("2026-12-07"))
    assert chicken["since"] == "2026-12-07" and chicken["use_by"] is None
    assert pt.use_by(cat, chicken) == D("2027-06-05")
    assert pt.status(cat, chicken, D("2026-12-20")) == "frozen"


def test_moving_out_of_the_freezer_uses_thawed_days(cat):
    chicken = lot_of("chicken-thigh", 680, "freezer")
    pt.move(cat, chicken, "fridge", D("2026-12-20"))
    assert chicken["thawed"] is True
    assert pt.use_by(cat, chicken) == D("2026-12-22")
    milk = lot_of("milk", 1890, "freezer")
    pt.move(cat, milk, "fridge", D("2026-12-20"))
    assert pt.use_by(cat, milk) == D("2026-12-30")
    pt.move(cat, chicken, "freezer", D("2026-12-21"))
    assert "thawed" not in chicken


def test_move_checks_the_place(cat):
    eggs = lot_of("eggs", 12)
    with pytest.raises(InputError, match="cannot be kept in the freezer; its places are: fridge"):
        pt.move(cat, eggs, "freezer", D("2026-12-07"))
    with pytest.raises(InputError, match="not a storage place"):
        pt.move(cat, eggs, "garage", D("2026-12-07"))
    with pytest.raises(InputError, match="already in the fridge"):
        pt.move(cat, eggs, "fridge", D("2026-12-07"))
    pantry = empty_pantry()
    leftovers = pt.new_lot(pantry, D("2026-12-07"), recipe="beef-ragu", servings=2, use_by="2026-12-10")
    with pytest.raises(InputError, match="leftovers stay in the fridge"):
        pt.move(cat, leftovers, "freezer", D("2026-12-07"))


@pytest.mark.parametrize("day,expected", [
    ("2026-12-06", "use-soon"), ("2026-12-08", "use-soon"), ("2026-12-09", "expired"),
])
def test_short_lived_food_is_use_soon_from_the_start(cat, day, expected):
    assert pt.status(cat, lot_of("chicken-thigh", 680, "fridge"), D(day)) == expected


@pytest.mark.parametrize("day,expected", [
    ("2026-12-06", "fresh"), ("2026-12-08", "fresh"), ("2026-12-09", "use-soon"), ("2026-12-11", "use-soon"),
    ("2026-12-12", "expired"),
])
def test_use_soon_window_is_two_days(cat, day, expected):
    assert pt.status(cat, lot_of("broccoli", 450, "fridge"), D(day)) == expected


@pytest.mark.parametrize("day,expected", [
    ("2026-12-06", "ripening"), ("2026-12-08", "ripening"), ("2026-12-09", "peak"), ("2026-12-10", "peak"),
    ("2026-12-11", "peak"), ("2026-12-12", "fresh"), ("2026-12-14", "use-soon"), ("2026-12-17", "expired"),
])
def test_ripening_on_the_counter(cat, day, expected):
    assert pt.status(cat, lot_of("avocado", 2, "counter"), D(day)) == expected


def test_fridge_doubles_the_ripening_days(cat):
    avocado = lot_of("avocado", 2, "fridge")
    assert pt.peak(cat, avocado) == D("2026-12-14")
    assert pt.status(cat, avocado, D("2026-12-12")) == "ripening"
    assert pt.status(cat, avocado, D("2026-12-13")) == "peak"
    assert pt.peak(cat, lot_of("eggs", 12)) is None


def test_use_soon_beats_peak(cat):
    banana = lot_of("banana", 3, "counter", use_by="2026-12-10")
    assert pt.peak(cat, banana) == D("2026-12-09")
    assert pt.status(cat, banana, D("2026-12-09")) == "use-soon"


def test_frozen_status(cat):
    berries = lot_of("blueberries", 170, "freezer")
    assert pt.status(cat, berries, D("2026-12-07")) == "frozen"


def test_leftovers_use_their_own_date(cat):
    pantry = empty_pantry()
    lot = pt.new_lot(pantry, D("2026-12-07"), recipe="beef-ragu", servings=2, use_by="2026-12-12")
    assert pt.use_by(cat, lot) == D("2026-12-12")
    assert pt.status(cat, lot, D("2026-12-10")) == "use-soon"
    assert pt.perishable(cat, lot)
    assert pt.lot_name(cat, lot) == "leftovers: Slow beef ragu over rice"
    assert pt.lot_amount(cat, lot) == "2 servings"


def test_priority_sorts_by_use_by_then_perishable_then_name(cat):
    pantry = empty_pantry()
    add_lot(pantry, "lemon", 2, storage="fridge", use_by="2026-12-10")
    add_lot(pantry, "broccoli", 450)
    add_lot(pantry, "spinach", 300)
    add_lot(pantry, "chicken-thigh", 680)
    order = [lot["item"] for lot in pt.priority(cat, pantry["lots"])]
    assert order == ["chicken-thigh", "lemon", "spinach", "broccoli"]
    pantry = empty_pantry()
    add_lot(pantry, "lemon", 2, storage="fridge", use_by="2026-12-11")
    add_lot(pantry, "spinach", 300)
    add_lot(pantry, "broccoli", 450)
    assert [lot["item"] for lot in pt.priority(cat, pantry["lots"])] == ["spinach", "broccoli", "lemon"]


def test_draw_takes_earliest_use_by_first_and_skips_spoiled(cat):
    pantry = empty_pantry()
    old = add_lot(pantry, "spinach", 100, "2026-12-01")
    late = add_lot(pantry, "spinach", 300, "2026-12-06")
    early = add_lot(pantry, "spinach", 200, "2026-12-04")
    taken, short = pt.draw(cat, pantry, "spinach", 250, D("2026-12-07"))
    assert [(lot["id"], part) for lot, part in taken] == [(early["id"], 200), (late["id"], 50)]
    assert short == 0
    assert old in pantry["lots"] and early not in pantry["lots"]
    assert late["amount"] == 250
    taken, short = pt.draw(cat, pantry, "spinach", 400, D("2026-12-07"))
    assert short == 150
    assert [lot["item"] for lot in pantry["lots"]] == ["spinach"] and pantry["lots"][0] is old
    taken, short = pt.draw(cat, pantry, "spinach", 50, D("2026-12-07"), good_only=False)
    assert taken[0][0] is old and short == 0


def test_draw_opens_a_lot_with_an_opened_rule(cat):
    pantry = empty_pantry()
    yogurt = add_lot(pantry, "greek-yogurt", 500)
    eggs = add_lot(pantry, "eggs", 12)
    pt.draw(cat, pantry, "greek-yogurt", 200, D("2026-12-08"))
    pt.draw(cat, pantry, "eggs", 2, D("2026-12-08"))
    assert yogurt["opened"] == "2026-12-08"
    assert pt.use_by(cat, yogurt) == D("2026-12-15")
    assert eggs["opened"] is None


def test_find_lot(cat):
    pantry = empty_pantry()
    lot = add_lot(pantry, "eggs", 12)
    assert pt.find_lot(pantry, "1") is lot and pt.find_lot(pantry, "lot 1") is lot
    with pytest.raises(InputError, match="no lot 7"):
        pt.find_lot(pantry, 7)
    with pytest.raises(InputError, match="not a lot number"):
        pt.find_lot(pantry, "eggs")


def test_state_files(tmp_path, monkeypatch):
    assert pt.load_pantry(tmp_path) == {"next_id": 1, "lots": [], "out": []}
    pantry = empty_pantry()
    add_lot(pantry, "eggs", 12)
    pt.save_pantry(tmp_path, pantry)
    assert pt.load_pantry(tmp_path) == pantry
    assert not list(tmp_path.glob(".*.tmp"))
    pt.append_log(tmp_path, {"event": "rated"})
    pt.append_log(tmp_path, {"event": "ate"})
    assert [e["event"] for e in pt.read_log(tmp_path)] == ["rated", "ate"]
    with pytest.raises(InputError, match="profile.json is missing"):
        pt.load_profile(tmp_path)
    monkeypatch.setenv("FOND_KITCHEN", str(tmp_path))
    assert pt.kitchen_dir() == tmp_path


def test_draw_ignores_a_measuring_noise_shortfall(cat):
    """5 oz of spinach is 141.75 g; a recipe asking for 142 g must not buy another bag."""
    pantry = {"next_id": 1, "lots": [lot_of("spinach", 141.75, "fridge", id=1)], "out": []}
    taken, short = pt.draw(cat, pantry, "spinach", 142, D("2026-12-07"))
    assert short == 0.0 and taken[0][1] == 141.75
    pantry = {"next_id": 1, "lots": [lot_of("spinach", 100, "fridge", id=2)], "out": []}
    _, short = pt.draw(cat, pantry, "spinach", 142, D("2026-12-07"))
    assert short == 42


def test_a_partly_used_pack_is_split_off_as_the_opened_lot(cat):
    pantry = empty_pantry()
    yogurt = add_lot(pantry, "greek-yogurt", 1000)
    pt.draw(cat, pantry, "greek-yogurt", 100, D("2026-12-07"))
    assert yogurt["amount"] == 500 and yogurt["opened"] is None
    opened = pantry["lots"][-1]
    assert opened["item"] == "greek-yogurt" and opened["amount"] == 400 and opened["opened"] == "2026-12-07"
    assert pt.use_by(cat, opened) == D("2026-12-14") and pt.use_by(cat, yogurt) == D("2026-12-20")
    pt.draw(cat, pantry, "greek-yogurt", 500, D("2026-12-08"))
    assert [(lot["amount"], lot["opened"]) for lot in pantry["lots"]] == [(400, "2026-12-08")]


def test_whole_packs_taken_leave_the_lot_unopened_and_a_lone_pack_opens(cat):
    pantry = empty_pantry()
    yogurt = add_lot(pantry, "greek-yogurt", 1000)
    pt.draw(cat, pantry, "greek-yogurt", 500, D("2026-12-07"))
    assert yogurt["amount"] == 500 and yogurt["opened"] is None and len(pantry["lots"]) == 1
    pt.draw(cat, pantry, "greek-yogurt", 50, D("2026-12-07"))
    assert yogurt["amount"] == 450 and yogurt["opened"] == "2026-12-07" and len(pantry["lots"]) == 1


def test_pieces_are_never_opened(cat):
    cat["shelf"]["classes"]["dairy:eggs"]["opened"] = {"fridge": 3}
    pantry = empty_pantry()
    eggs = add_lot(pantry, "eggs", 12)
    pt.draw(cat, pantry, "eggs", 2, D("2026-12-07"))
    assert eggs["opened"] is None and eggs["amount"] == 10 and len(pantry["lots"]) == 1


def test_the_freezer_restarts_the_opened_clock(cat):
    milk = lot_of("milk", 1890, "fridge", opened="2026-12-01")
    assert pt.use_by(cat, milk) == D("2026-12-08")
    pt.move(cat, milk, "freezer", D("2026-12-02"))
    pt.move(cat, milk, "fridge", D("2026-12-20"))
    assert milk["opened"] == "2026-12-20"
    assert pt.use_by(cat, milk) == D("2026-12-27")


def test_add_lot_straight_to_the_freezer_drops_the_printed_date(cat):
    pantry = empty_pantry()
    lot = pt.add_lot(cat, pantry, D("2026-12-07"), "chicken-thigh", 680, "freezer", use_by="2026-12-09")
    assert lot["use_by"] is None and pt.status(cat, lot, D("2026-12-15")) == "frozen"


def test_ripening_keeps_its_peak_through_moves(cat):
    pantry = empty_pantry()
    avocado = pt.add_lot(cat, pantry, D("2026-12-01"), "avocado", 2, "counter")
    assert avocado["peak"] == "2026-12-05"
    pt.move(cat, avocado, "fridge", D("2026-12-03"))
    assert pt.peak(cat, avocado) == D("2026-12-07")
    pt.move(cat, avocado, "counter", D("2026-12-05"))
    assert pt.peak(cat, avocado) == D("2026-12-06")
    pt.move(cat, avocado, "fridge", D("2026-12-08"))
    assert pt.peak(cat, avocado) == D("2026-12-06")
    assert pt.status(cat, avocado, D("2026-12-12")) == "fresh"


def test_the_freezer_pauses_ripening(cat):
    pantry = empty_pantry()
    banana = pt.add_lot(cat, pantry, D("2026-12-01"), "banana", 3, "counter")
    pt.move(cat, banana, "freezer", D("2026-12-02"))
    assert banana["ripen_left"] == 2 and pt.peak(cat, banana) is None
    pt.move(cat, banana, "counter", D("2026-12-20"))
    assert pt.peak(cat, banana) == D("2026-12-22")
    frozen = pt.add_lot(cat, pantry, D("2026-12-01"), "banana", 3, "freezer")
    pt.move(cat, frozen, "fridge", D("2026-12-10"))
    assert pt.peak(cat, frozen) == D("2026-12-16")
