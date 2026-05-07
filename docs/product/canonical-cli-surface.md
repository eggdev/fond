# Canonical CLI Surface

Fond keeps the CLI as a thin API-backed adapter. The commands below are the public surface shown in default help.

## Setup

- `fond setup bootstrap`
- `fond setup status`

## Pantry

- `fond pantry add <name>`
- `fond pantry list`
- `fond pantry use <name>`
- `fond pantry discard <name>`
- `fond pantry remove <name>`
- `fond pantry cook`
- `fond pantry cook inspect`
- `fond pantry cook handoff`
- `fond pantry cook why <name>`

The pantry cook commands are read-only cooking guidance. They do not generate recipes, suggest groceries, start cooking sessions, or mutate pantry contents.

Legacy `fond pantry cookable ...` commands remain compatibility aliases for existing users and tests, but they are not part of the default public help surface.

## Recipes

- `fond recipes create <name>`
- `fond recipes list`
- `fond recipes show <name>`
- `fond recipes cook <name>`
- `fond recipes check <name>`

## Runtime boundary

All CLI commands route through the API adapter path. Postgres remains the product source of truth. Zero is still a future DB-to-client sync/query layer, not an alternate source of truth.
