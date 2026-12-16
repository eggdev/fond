# Server

How server code is written. All server code uses Effect 4. The API app,
`apps/api`, runs on Bun and serves the sync protocol over one WebSocket.

The [API composition root](../../../apps/api/src/main.ts) selects the Layers.
For examples, start at the service and its test adapter rather than copying a
Layer from another package.

## Services and Layers

A service is the interface of one area of the product. Its Live Layer uses the real
vendor, and its Test Layer uses a fake. Both satisfy the same service, so a
change of vendor is a new Layer and one line in the composition root. See
[generic platform](../../principles/generic-platform.md).

[Actor service](../../../packages/identity/service/actors.ts) and
[test adapter](../../../packages/identity/testing/actor.ts) show the boundary.
[Session tests](../../../apps/api/src/sessions.test.ts) cover socket behavior.

## Services in a server change

A server change may use a service only if the service is transaction-safe.
Such a service reads and writes only the transaction that it is given, so a
rollback undoes all of its work.

- A transaction-safe service has `[transactionSafe]: true` in its shape. The
  mark is in `packages/sync/service/transaction-safe.ts`.
- The registry grants the mark. List the service key under `transactionSafe`
  of its package in
  [`primitives.yaml`](./primitives.yaml). `check-transaction-safe` rejects a
  marked service that the registry does not list. A grant is a new escape
  hatch, so pre-CI review flags it for the owner.
- `serverChange` accepts only marked services. A vendor service has no
  mark, so a server change that uses one fails the typecheck.
  `packages/sync/commands/server-change.server.test.ts` proves it.
- `SyncServer` needs the services of every server change, so the composition
  root must provide each one. A missing one fails the typecheck of the app.
- A vendor call goes in a job, which runs after the commit. See
  [jobs and the outbox](#jobs-and-the-outbox).

Each server change also declares its access rule. See
[one door for each write](./authorization.md#one-door-for-each-write).

## Edges and errors

- Only an edge calls `Effect.runPromise`, `runSync`, `runFork` or their
  relatives. The `repo-effect/run-at-edges` lint rule enforces it.
- `service/` and `.server.ts` files in a `type:package` package never `throw`,
  use `async` or call `new Promise`. The `repo-effect/tagged-errors` rule
  enforces it.
- An error is a `Schema.TaggedError`. Handle one with `Effect.catchTag` or
  `Effect.matchEffect`.
- A server half refuses a transaction with `refuse(code, reason)` from its run
  context. The code must be one that its command declares, or a built-in one. The sync
  server rolls the database transaction back and tells the client the code and
  the reason. See [refusal codes](./contract.md#refusal-codes).

## Configuration

Effect `Config` reads each environment variable. A `Config` is an Effect, so a
Layer reads it when it builds. Use `Config.String`, `Config.Port`,
`Config.option` and `Config.withDefault`. Each package reads its own keys in
`config/`. See [environment variables](../setup/environment-variables.md).

## Database

Use [the database service](../../../packages/sync/service/database.ts) and
[SQLite driver](../../../packages/sync/runtime/database.server.ts). Keep queries
and table definitions inside the owning repo. Map rows to public contract records,
and prove the mapping by round trip. A write returns the stored row, not its input.
See [storedRow](../../../packages/sync/service/stored-row.ts) and
[migrations](../setup/migrations.md).

## Sync server

The [sync server](../../../packages/sync/runtime/server.server.ts) assembles the
WebSocket protocol from [registered API packages](../../../apps/api/src/packages.ts).
See [local-first sync](./local-first-sync.md) for the protocol decisions.

## The event log

The event log is the boundary for changed records. Keep commits replay-safe even
after trimming events. Prefer reading the saved group snapshot over reconstructing
it from history. Refer to the [protocol](./local-first-sync.md) before changing
backlog, acknowledgement or load behavior.

Executable examples cover [contract checks and deduplication](../../../packages/sync/service/event-log.test.ts),
[trimmed transactions](../../../apps/api/src/trimmed-log.test.ts),
[retry and final outcomes](../../../packages/sync/service/settle.test.ts),
[push limits](../../../apps/api/src/push-limit.test.ts) and
[overlapping pulls](../../../apps/api/src/second-pull.test.ts).

## Wake and live signals

Publish wake signals after commit only. Keep replay correct even if a wake is
lost. See [live-start tests](../../../packages/sync/service/live-start.test.ts),
[live feed tests](../../../packages/sync/service/live.test.ts), and
[process-to-process tests](../../../apps/api/src/processes.test.ts). When moving
away from single-process SQLite, use a driver and wake implementation that
preserve those semantics without changing contracts, commands or UI.

One limit stays. `fillRecords` in `packages/sync/repo/events.ts` fills `sync_records` from the log only while the table is empty. During a rolling deploy from a build before that table, an older process can still write events without their record state. The fill then never sees those events. Deploy that change with every process stopped, or run the fill again by hand.

## Jobs and the outbox

Use the outbox for work that cannot safely run inside the originating
transaction. A job can run again after a failure, so choose an ID tied to the
operation and make the handler safe to repeat.

Use the [job contract](../../../packages/sync/contract/job.ts) and
[runner tests](../../../packages/sync/runtime/job-runner.test.ts) for payload,
registration, retry and scheduling behavior. The
[count job](https://github.com/eggdev/clutch/blob/main/packages/notes/jobs/count-notes.ts)
shows a command enqueueing work in its transaction.

## Application workflows

Application workflows live in `packages/<pkg>/workflows/` and run on SQLite and `Outbox`.
They remain decoupled from `factory/workflows/` while sharing the same LemmaScript `*.machine.ts` proof gate.

Use the [workflow contract](../../../packages/sync/contract/workflow.ts) and
[workflow tests](../../../packages/sync/service/workflows.test.ts) for the
transition, replay and rollback guarantees. The
[application workflow generator](../../../tools/generators/app-workflow/generator.ts)
prepares the machine, proof artifacts, server handlers and client query.

## System writes, routes and webhooks

Code that is not a command writes through `commitAsSystem` in
`packages/sync/service/system-write.ts`. No person acts, so no access rule
runs. The `key` must be the same for each repeat of one outside event, so the
event log commits it once.

A package declares its HTTP routes in its contract, with `route` from
`packages/sync/contract/route.ts`. Its code is `defineRoute` in
`runtime/routes.server.ts`, and the `routes` of `runtime/server.server.ts` list the
code. `HttpRoutes` adds the list to the router of the server app, with the contracts. A route that fails
answers 500. `HttpRoutes` stops at start when a contract declares a route that
no list lists. `packages/sync/runtime/http-routes.server.test.ts` tests it.

A webhook follows four steps. `packages/notes/runtime/routes.server.ts` shows
them in the note import route.

1. Check the signature of the raw body through a service, such as
   `WebhookSignature`.
2. Decode the body with a schema. A body that does not decode gets 400.
3. Commit with `commitAsSystem`, keyed by the sender's event ID.
4. Ask for a job for slow or outside work, in the same transaction.

## Add a package with server code

1. Run `mise exec -- bun nx g @tools/generators:package <name>
   --sections=contract,commands,repo,runtime --record=<record>
   --group=<group>`. It declares the first record in the contract, and it
   writes `runtime/server.server.ts` with the migrations. `nx sync` then adds
   the package to each app's list.
2. Add a command with the `command` generator. It declares the command in the
   contract and registers the server change. See the
   [contract page](./contract.md#change-a-contract).
   Add a job with `mise exec -- bun nx g @tools/generators:job <name> <job>`.
   It registers the job in the package's `runtime/server.server.ts`.
3. Add a numbered `<NNNN>_<name>.sql` migration under `repo/migrations/` after
   each table change, and update the `Schema` decoders in `repo/schema.ts`.

## Tests of the whole API

The tests in `apps/api/src` run the whole API on a test HTTP server. `testApi`
in `apps/api/src/test/socket.ts` builds it. They drive the engine through
access and through the probe package in `apps/api/src/test/probe.ts`, which
only tests use. The probe has what access lacks. It has a record in a
space group, a command that shows at once, a write and a read tool, a route
and a job. `api(database, [probeServer])` adds it to the API's own packages.
The public-mode tests spawn `apps/api/src/test/probe-main.ts`, which runs
`launch([probeServer])` from `main.ts`, so a real process offers the probe's
tools. So these tests keep their coverage when kickoff replaces the notes
example. A product
package tests its own commands, jobs and routes in its package.

## What to read when changing it

- `apps/api/src/main.ts` and `apps/api/src/server.ts`
- `packages/sync/service/event-log.ts` and `packages/sync/runtime/server.server.ts`
- `packages/sync/commands/server-change.server.ts`, which builds each server half
- [Contract](./contract.md)
- [Lint rules for Effect code](../setup/lint-rules.md#effect-code)
- [Effect coding traits](../../../.agents/traits/) and [trait manifest](../../../.clutch/effect-traits.yaml)
- [API errors](./api-errors.md)
