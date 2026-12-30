# Fond

Fond helps a household train at home. Open Today, adjust a session for the
equipment or time available, and follow the 3D guide. A second device can join
live playback. Gear & streak tracks progress and exports workout history in
Athletic Standard format.

The [web app](https://fond.eggdev.workers.dev/) and Expo apps for iOS and Android
share Effect 4 models and Effect UI controls. Local development uses a Bun API.
Production uses a Cloudflare Worker, a SQLite Durable Object per household and
a private R2 bucket for sanitized motion data.

## Start from a fresh clone

```sh
mise install
mise exec -- bun install --frozen-lockfile
tools/install-ath-linux-arm64.sh  # Linux ARM64 only, for the official ATH CLI test
mise exec -- bun run dev
```

Open the web URL printed by the command. Linked worktrees have their own
hostnames. The [verification guide](.agents/skills/verify-fond/SKILL.md)
explains how to isolate ports, state and test accounts.

## Check a change

```sh
mise exec -- bun run validate
mise exec -- bun test ./infra/cloudflare-do-sync/tests
mise exec -- bun run journey --all
mise exec -- bun tools/check-primitives-proof.ts
```

The browser suite uses Chromium and WebKit. A browser journey exercises the
local API. The Worker suite separately checks production session and household
boundaries against SQLite. A deployment reports its Git SHA at
[health](https://fond.eggdev.workers.dev/health).

## Documentation

Start with [project intent](docs/contributing/project-intent.md),
[contributing](docs/contributing/index.md), [native setup](docs/contributing/setup/native.md)
and the [agent instructions](AGENTS.md).
