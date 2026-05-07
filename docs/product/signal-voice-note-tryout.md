# Signal voice-note tryout for Fond Chef

Status: draft runbook for a narrow hands-on trial. This is Signal voice-note wiring through existing Hermes gateway behavior plus the current local Fond CLI/API/Postgres path. It is not live WebRTC, not a new app surface, and not a production deploy.

## Current safety/readiness notes

- The migration journal now registers `0006_add-local-setup-pantries-recipes` and includes the matching snapshot metadata. Verify with `bun run db:check` before applying migrations.
- Fresh or existing local Postgres volumes can use the normal migration path.
- If `setup status`, `recipes list`, or `pantry list` fails with missing table/migration errors, stop and inspect the local database before trialing voice.
- No helper script is required. The lowest-risk path for this trial is still a manual runbook over the existing CLI/API/Postgres path.

## Hermes/Signal voice-note prerequisites

Observed on 2026-05-07 from the default Hermes profile:

- Signal is configured.
- Default gateway service is running under launchd.
- STT is enabled with local provider in `/Users/clyde/.hermes/config.yaml`:
  - `stt.enabled: true`
  - `stt.provider: local`
  - `stt.local.model: base`
- TTS provider is Edge in `/Users/clyde/.hermes/config.yaml`:
  - `tts.provider: edge`
  - `tts.edge.voice: en-US-AriaNeural`
- The Hermes venv has both Python packages installed:
  - `faster_whisper`
  - `edge_tts`

Verification commands:

```sh
hermes -p default gateway status
hermes -p default status --all
/Users/clyde/.hermes/hermes-agent/venv/bin/python - <<'PY'
import importlib.util, json
mods = ["faster_whisper", "edge_tts"]
print(json.dumps({m: importlib.util.find_spec(m) is not None for m in mods}, indent=2))
PY
```

If the gateway is not running or was just reconfigured:

```sh
hermes -p default gateway restart
hermes -p default gateway status
```

In Signal, Brendan can enable spoken mode with one of these slash commands:

```text
/voice on
```

Use `/voice on` for voice-in/voice-out behavior. If only spoken replies are desired after text prompts, use:

```text
/voice tts
```

Turn it off after the trial:

```text
/voice off
```

## Start the local Fond stack

From the repo root:

```sh
cd /Users/clyde/dev/fond
```

Start Postgres on this Mac/Clyde environment:

```sh
docker-compose up -d postgres
```

If Docker Compose v2 is installed elsewhere, `docker compose up -d postgres` is equivalent; this machine currently uses the `docker-compose` binary.

Set the local DB URL for this shell:

```sh
export DATABASE_URL=postgresql://fond:fond@localhost:5432/fond
```

Check and apply migrations:

```sh
bun run db:check
DATABASE_URL=postgresql://fond:fond@localhost:5432/fond bun run db:migrate
```

Start the API on the CLI default URL (`http://127.0.0.1:3000`) with local dev auth enabled:

```sh
DATABASE_URL=postgresql://fond:fond@localhost:5432/fond \
FOND_API_ALLOW_LOCAL_DEV_AUTH=1 \
PORTLESS=0 \
PORT=3000 \
./bin/nx run @repo/api:dev
```

Leave that API process running in one terminal. In a second terminal:

```sh
cd /Users/clyde/dev/fond
export FOND_API_BASE_URL=http://127.0.0.1:3000
```

## Bootstrap/check local Fond context

Check whether the local user/household/pantry/session already exists:

```sh
bun apps/cli/src/main.ts setup status
```

If not bootstrapped, create the local trial context:

```sh
bun apps/cli/src/main.ts setup bootstrap \
  --user-email brendan@eggers.dev \
  --user-name "Brendan" \
  --household "Brendan and Emina" \
  --pantry "Home Pantry"
```

Re-check:

```sh
bun apps/cli/src/main.ts setup status
```

## Exact Fond CLI commands currently available for this trial

Use the repo-local CLI launcher:

```sh
bun apps/cli/src/main.ts <command>
```

Setup:

```sh
bun apps/cli/src/main.ts setup status
bun apps/cli/src/main.ts setup bootstrap --user-email brendan@eggers.dev --user-name "Brendan" --household "Brendan and Emina" --pantry "Home Pantry"
```

Pantry:

```sh
bun apps/cli/src/main.ts pantry
bun apps/cli/src/main.ts pantry list
bun apps/cli/src/main.ts pantry list --query salmon
bun apps/cli/src/main.ts pantry list --use-soon
bun apps/cli/src/main.ts pantry list --expired
bun apps/cli/src/main.ts pantry list --unknown-freshness
bun apps/cli/src/main.ts pantry list --low-confidence
bun apps/cli/src/main.ts pantry list --stale
bun apps/cli/src/main.ts pantry add "salmon" --category protein.fish --quantity "2 fillets" --purchased 2026-05-07
bun apps/cli/src/main.ts pantry add "rice" --category pantry.grain --quantity "2 cups"
bun apps/cli/src/main.ts pantry use "salmon"
bun apps/cli/src/main.ts pantry discard "salmon"
bun apps/cli/src/main.ts pantry remove "salmon"
```

Read-only pantry cooking helpers still exist, but they are cluttered. For this trial, prefer `pantry cook` and only use deeper helpers if Brendan asks why:

```sh
bun apps/cli/src/main.ts pantry cook
bun apps/cli/src/main.ts pantry cookable --limit 5 --include-risky
bun apps/cli/src/main.ts pantry cookable why "salmon"
```

Recipes:

```sh
bun apps/cli/src/main.ts recipes create "Soy-Garlic Salmon Bowl" \
  --description "Salmon over rice with soy garlic sauce" \
  --ingredient "salmon fillet" \
  --ingredient "cooked rice" \
  --ingredient "soy sauce" \
  --ingredient "garlic" \
  --ingredient "ginger" \
  --step "Cook rice if needed." \
  --step "Sear salmon until just cooked through." \
  --step "Simmer soy sauce, garlic, and ginger into a quick glaze." \
  --step "Serve salmon over rice with glaze."

bun apps/cli/src/main.ts recipes list
bun apps/cli/src/main.ts recipes list --limit 10
bun apps/cli/src/main.ts recipes show "Soy-Garlic Salmon Bowl"
bun apps/cli/src/main.ts recipes cook "Soy-Garlic Salmon Bowl"
bun apps/cli/src/main.ts recipes check "Soy-Garlic Salmon Bowl"
```

## Five voice prompts Brendan can try

Send these as Signal voice notes after `/voice on`:

1. "What can I cook with salmon and rice?"
2. "Check whether I can cook Soy-Garlic Salmon Bowl."
3. "Show me the cooking steps for Soy-Garlic Salmon Bowl."
4. "Add two salmon fillets to my pantry, purchased today."
5. "What pantry items should I use soon?"

## Manual translation rules for Clyde during the trial

For now, Clyde should listen/transcribe via Hermes, run the matching local CLI command manually, then respond with a short spoken/text summary. Do not imply Fond is doing freeform recipe generation; the current product path is saved recipes plus pantry checks.

Prompt: "What can I cook with salmon and rice?"

Commands:

```sh
bun apps/cli/src/main.ts pantry list --query salmon
bun apps/cli/src/main.ts pantry list --query rice
bun apps/cli/src/main.ts pantry cook
```

Reply shape:

```text
I found salmon and rice in the pantry. Fond can suggest a pantry cooking entry, but it does not generate a new recipe yet. If you want the saved Soy-Garlic Salmon Bowl, I can check that next.
```

Prompt: "Check whether I can cook Soy-Garlic Salmon Bowl."

Command:

```sh
bun apps/cli/src/main.ts recipes check "Soy-Garlic Salmon Bowl"
```

Reply shape:

```text
You have X of Y ingredients in the pantry. Missing: [short list]. Matched: [short list].
```

Prompt: "Show me the cooking steps for Soy-Garlic Salmon Bowl."

Command:

```sh
bun apps/cli/src/main.ts recipes cook "Soy-Garlic Salmon Bowl"
```

Reply shape:

```text
Here is the compact cooking card: [one-sentence summary]. First steps: [step 1]; [step 2].
```

Prompt: "Add two salmon fillets to my pantry, purchased today."

Command, replacing the date with today's date:

```sh
bun apps/cli/src/main.ts pantry add "salmon" --category protein.fish --quantity "2 fillets" --purchased YYYY-MM-DD
```

Reply shape:

```text
Added salmon to the pantry as 2 fillets, purchased today.
```

Prompt: "What pantry items should I use soon?"

Commands:

```sh
bun apps/cli/src/main.ts pantry list --use-soon
bun apps/cli/src/main.ts pantry list --expired
```

Reply shape:

```text
Use soon: [items]. Expired/check first: [items].
```

## Trial boundaries

Do:

- Keep replies short enough for Signal voice.
- Use exact saved recipe names for `recipes show`, `recipes cook`, and `recipes check`.
- Say when the current CLI cannot do something yet.
- Stop if the local DB shows migration/table errors.

Do not:

- Build or promise live WebRTC/LiveKit.
- Deploy anything.
- Add credentials or external services.
- Generate grocery persistence/checklists from `recipes check` without Brendan's explicit approval.
- Touch health, weight, accountability, or life-planning scope.
- Use Claude/Anthropic/Archon.

## Fast smoke path once API is running

```sh
export FOND_API_BASE_URL=http://127.0.0.1:3000
bun apps/cli/src/main.ts setup status
bun apps/cli/src/main.ts pantry list
bun apps/cli/src/main.ts recipes list
bun apps/cli/src/main.ts recipes check "Soy-Garlic Salmon Bowl"
```

If those commands return coherent output, the Signal voice-note trial can run tonight/tomorrow by manually mapping voice prompts to the CLI commands above.
