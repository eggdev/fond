# Request context

Every request carries one request context, whatever reached it: a browser
session, an API token, a scheduled job, a webhook or an inbound message. It
answers these questions in one shape:

| Field         | Question                                   |
| ------------- | ------------------------------------------ |
| `tenant`      | Whose data does this touch?                |
| `actor`       | Who acts? `null` for automation.           |
| `attribution` | Who is the work billed and audited to?     |
| `credential`  | What authenticated it, and does it narrow? |
| `membership`  | Which role does the actor hold?            |

<!-- kickoff: The file that defines the shape, and the project's names for tenant and actor. -->

## Rules

This page applies [one door for each decision](../../principles/one-door-for-each-decision.md).

- **Nothing builds a context by hand.** Each entry point names its source, and
  one function derives the context from that source. The source is a required
  parameter, so a new entry point does not compile until it names itself.
- **Tenant IDs and person IDs are separate types.** A branded type for each
  makes a mix-up a compile error. One function converts a person into their
  personal tenant. Acting in any other tenant goes through a membership check.
- **Automation has no actor.** A scheduled job, a webhook or an inbound
  message runs with `actor: null`, and attribution names the source.
- **Work started by other work inherits its lineage.** The starting actor,
  attribution and credential travel with it. A reader validates lineage again
  when it reads it from storage. Work without lineage runs as automation, which
  can only narrow what the starter could do.
- **The context is derived, never stored.** Stored jobs keep the source. The
  context is derived again when the job runs.
- **Storage keys use the tenant ID.** Public surfaces show a slug, never the
  internal tenant ID.

## Sources

| Source | How the request arrives                           | Actor  |
| ------ | ------------------------------------------------- | ------ |
| `sync` | `Push` on the organization's WebSocket at `/sync` | Person |

The sync server asks the `Actors` service in `packages/identity` for the actor
of each socket and each call. It passes the request headers of the socket.

- In local development, `ActorsDevWithAuth` in `packages/identity/runtime/better-auth.server.ts` checks for a real BetterAuth session cookie first. When none is present, it falls back to `x-dev-user-id` and `x-dev-organization-id` headers, their cookies, or `DEV_USER_ID` and `DEV_ORGANIZATION_ID`.
- Any client can claim any actor with development headers, so production never honors them. The API runs as production unless `APP_ENV=development`. In production, `apps/api/src/main.ts` provides `ActorsLive` backed by `ActorsBetterAuth` over the app's SQLite database and mounts BetterAuth at `/api/auth/*`. Any request without a valid BetterAuth session ends with `SessionEnded`, and `POST /api/auth/sign-out` closes active sync sockets with code `4401`. A product with no sign-in runs in [public mode](#public-mode) instead.

<!-- kickoff: One row for each other entry point from the journeys, and the Live Layer that builds `Actors` from the sign-in vendor. -->

## Public mode

A product with no sign-in runs the API in public mode. `APP_ACCESS=public`
selects it, in production and in development. Only that exact value selects
it: a missing or misspelled variable keeps sign-in mode (`ActorsLive` in
production).

In public mode, `apps/api/src/main.ts` provides `ActorsPublic`. Every request
is an anonymous visitor, with no session, no user and no organization. The
development headers and cookies grant nothing.

- **Each sync load and command refuses a visitor.** Each one is
  tenant-scoped: it reads or writes one organization's records, and a visitor
  has none. `ActorsPublic` answers each request with `SessionEnded`. So the
  sync socket closes with code 4401 at its upgrade. An MCP tool call gets
  HTTP 401 and the JSON-RPC error "Sign in to call a tool." Nothing gives a visitor any tenant's data.
- **A visitor reaches only routes that need no actor.** These are the health
  check, `GET /health`, and each package HTTP route that asks `Actors` for
  nothing, such as a signed webhook. Public content comes from routes like these, or from the
  web app itself.
- **No command is public yet.** A contract cannot mark a command public, and
  the template has none. A product that needs a visitor write decides first
  which tenant the write lands in, then adds that marking to the sync engine.
- **The production proof uses the visitor journeys.** With `APP_ACCESS=public`
  in its environment, `bun run journey --production <url>` runs each web
  journey whose header field `Actor and platform:` names a visitor, instead of
  the core journeys, which sign up. Each one must prove the deployment. Its
  first step opens a path such as `/`, and each `open` step opens a path, not
  a full URL. At least one step asserts what the page shows, such as `see`.
  So each page comes from the URL under proof. With no such journey, the
  proof fails, since production then has no proof. Set the variable in the
  deploy environment, so the API and the proof read the same value.
- **The deployment says which mode runs.** Each `Actors` Layer names its
  `access`, `sign-in` or `public`. `GET /health` answers it as JSON, such as
  `{ "status": "ok", "access": "public" }`. In public mode, the proof reads
  `/health` at the URL under proof before any browser runs. It fails unless
  the answer says `public`, so a proof step cannot skip the core journeys of
  a sign-in deployment. Route `/health` at that URL to the API, as `/sync`
  and `/mcp` are.

## What to read when changing it

<!-- kickoff: The files that define the shape, the derivation and the entry points. -->

- [Authorization](./authorization.md): the access check that reads this shape
