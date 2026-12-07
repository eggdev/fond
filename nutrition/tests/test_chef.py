"""The chef's instruction files: prompts/chef.md and the /chef command. Every kitchen.py command the chef is
told to run must parse."""
import re
import shlex

from conftest import ROOT, load

kitchen = load("kitchen")
CHEF = (ROOT / "prompts" / "chef.md").read_text()
COMMAND = (ROOT.parent / ".claude" / "commands" / "chef.md").read_text()
DUMMY = {"<today>": "2026-12-07", "<start>": "2026-12-08", "<days>": "7", "<id>": "chef-test",
         "<date>": "2026-12-08", "<meal>": "dinner"}


def chef_commands():
    for line in CHEF.splitlines():
        match = re.search(r"python3 -I scripts/kitchen\.py ([^`]+)", line)
        if match:
            text = match.group(1).strip()
            for key, value in DUMMY.items():
                text = text.replace(key, value)
            yield shlex.split(text)


def test_every_command_in_the_prompt_parses():
    commands = list(chef_commands())
    names = {args[0] for args in commands}
    assert {"brief", "check", "build", "recipe"} <= names
    parser = kitchen.build_parser()
    for args in commands:
        parser.parse_args(args)


def test_prompt_states_the_hard_rules():
    for part in ["recipe check", '"source": "chef"', "allergies", "avoid", "At most 5 rounds", "kitchen/profile.json",
                 "Never edit an existing recipe", "command mkdir plans/<start>", "Recipe mode", "gaps"]:
        assert part in CHEF, part


def test_slash_command_points_at_the_prompt():
    assert "nutrition/prompts/chef.md" in COMMAND and "$ARGUMENTS" in COMMAND and "cd nutrition" in COMMAND
