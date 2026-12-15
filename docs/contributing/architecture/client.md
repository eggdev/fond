# Client

The web and native apps share Effect services and feature state transitions.
Each platform owns its views, router host and device integration.
The [application owner](./application.md) composes one scoped runtime over those adapters.

| Question             | Answer                                                        |
| -------------------- | ------------------------------------------------------------- |
| Which framework?     | Effect UI over Effect 4                                       |
| Web entry            | `apps/web/src/main.ts`, Vite and the HTML host                |
| Native entry         | `apps/native/src/main.ts`, Expo, Metro and Fabric             |
| Shared feature logic | `features/notes/model/` and `features/notes/gate.ts`          |
| Reads                | `Query.StreamService` watching the live sync store            |
| Writes               | `Command.Service` calls the store through `ClientSync`        |
| Warm read cache      | Effect `KeyValueStore` (Web Storage on web, memory on native) |
| Reusable views       | `packages/design-system/ui/web/` and `native/`                |

## One shape on both hosts

Each host has the same parts, and each part has one owner:

- `apps/<host>/src/main.ts` mounts the app root on its host. It passes the host's failure screen to `clientLifetime`, and defines no component.
- `apps/<host>/lib/start.ts` gives `ClientApplication.layer` the storage, endpoint and device configuration of the host.
- `apps/<host>/src/app.ts` composes routes, reports and navigation. It renders the pages of each feature and holds no feature copy.
- `features/<name>/web/` and `native/` hold the pages and views of a feature. Its `model/` holds what both views share.
- `packages/application/ui/client.ts` builds the application, mounts the root and shows `StartFailure` until the person retries.
- `packages/application/ui/start-failure.ts` defines that screen once. `web.ts` and `native.ts` beside it render it.
- The design system exports the same components with the same options on both hosts. `options.ts` types the options.

Native components read their palette from `NativeThemeProvider`. So a component that renders them lists `nativeThemeReads` in its `reads`, and no call site passes colors.
Web components take their colors from `theme.css`.

## Components and services

Define props, Models and Messages with Schema. Keep `init`, `update` and
`view` pure. Commands own writes; keyed Subscriptions own ongoing work.
Services are supplied with Layers. Only composition roots and tests run an
Effect. Read the guide shipped with the installed Effect release before
changing a component; preview APIs can change between releases.

A feature's `model/` exports its definition and its `init` and `update` as
one logic object, and each host spreads that object into its own `make`. Write
each update handler as a function whose `$` has the type
`Update<typeof Def>` from `packages/application/ui/update.ts`. Read the
message type from the schema, as in `typeof NotesMessage.cases.UpdatedTitle.Type`.
Do not export a handler made with `Def.update(...)`. Its type names an Effect
UI interface that is not exported, so the declaration build fails. The purity
lint treats any function with an `Update` first parameter as an update handler.
`Def.logic(...)` cannot replace this pattern, because a host cannot add
`reads`, and native views read `nativeThemeReads`.

The Model holds interaction state. Fetched records stay in queries, and
durable records and queued changes stay in the object pool. Do not copy
query results into a Model or use the query cache as persistent storage.

## Reading records

`ClientSync` exposes the client boundary of the existing pool. The stream
adapter subscribes before its first snapshot and unsubscribes when its
Scope closes. Unchanged snapshots are suppressed. ID queries watch a model;
row queries watch one record. A rename keeps the ID array and unaffected
rows stable. Each row component has its own query and a stable key.

`NoteIds`, `Note`, `Space`, `MembershipIds` and `SpaceNoteCount` provide
typed stream queries. Their Layers capture `ClientSync` once. An idle query
releases its subscription immediately. The pool remains alive at the app
root, so leaving a page never deletes queued work.

## Pending writes

Local commands update the pool optimistically. Server-waiting commands keep
their transaction ID in the control's Model. `PendingTransaction` watches
that ID until a delta or refusal settles it. The control stays disabled
while its command runs or its transaction remains pending. `LastRejection`
provides the reason displayed by the screen. IDs and times continue to be
stamped by the pool, never by a view.

## Routes and gates

The shared application declares Schema-typed routes in `packages/application/ui/routes.ts`. Web uses
`BrowserRouter`; native uses `NativeRouter` and the kit's stack, slide and
swipe-back support. The notes page is loaded lazily on web.

On native, `routed` in `apps/native/src/app.ts` provides the Router around the
mount and the wait after it. The Router's Layer lives as long as the effect it
is provided to, and the mount returns once the root is up. A Router provided to
the mount alone still pushes. But it hears no history pop, so the header's Back
and the iOS edge swipe do nothing ([CL-973](https://github.com/eggdev/clutch/blob/main/.clutch/issues/CL-973.md)).
The header shows Back while the stack can go back, and nothing on Home.

A feature's gate settles its data requirements before navigating.
`OpenNotes` loads the selected group, with a three-second offline timeout,
then navigates. The one-gate rule applies to both app route files and to
HTML builder links. No screen starts its own network connection or writes
device storage.

## Profiles

The starter ships separate web and iOS apps. Android remains an explicit
project choice. React is a peer of React Native in the native app; application
views use Fabric through Effect UI and import no React renderer or hooks.
The backend stays on Effect, with the same RPC contracts and storage format.

## Local database

The client sync runtime uses Effect's native `KeyValueStore` (`effect/persistence/KeyValueStore`) as a lightweight warm read cache. The cache is `packages/sync/runtime/cache.ts`, keyed at `clutch:sync:cache`. There is no custom IndexedDB or native SQLite database layer. See [decision 0015](../decisions/0015-pure-effect-sql-and-stream-sync.md).

- On web, `apps/web/lib/start.ts` provides `KeyValueStore.layerStorage(() => window.localStorage)`.
- On native and in tests, `apps/native/lib/start.ts` provides `KeyValueStore.layerMemory`.
- `hydrateCache` validates the cached JSON snapshot against the build's contract digest and loads confirmed records before the WebSocket connects, dropping any prior-session pending writes. Corrupt or mismatched entries are ignored so startup never blocks.
- `watchCache` writes updated confirmed snapshots in a scoped background fiber, ignoring storage quota errors cleanly so the live screen keeps working.

### The end of a session

The server can end a session with close code `4401`, or `Pull` can fail with `SessionEnded`. Then `acquireClient` in `packages/sync/ui/client-runtime.ts` clears the in-memory store (`pool.clear()`) and removes `clutch:sync:cache` from `KeyValueStore`. `clientLifetime` unmounts writable views before clearing and restarts the app cleanly. If the first `Groups` message of a pull names a different actor, `pool.confirmActor` drops the prior account's records and pulls again from sync ID 0.

The live sync store has three focused modules. `packages/sync/runtime/pool.ts` holds the reactive store and command lifecycle. `packages/sync/runtime/draft.ts` holds immutable view reconciliation, snapshots and sorted IDs. `packages/sync/runtime/cache.ts` holds the `KeyValueStore` warm cache. Products that need durable offline write queuing across reloads adopt the opt-in `effect/eventlog` addon.

## Design system

`packages/design-system/ui/` holds the shared components and `theme.css` holds
the tokens. Read [DESIGN.md](../../../DESIGN.md) for component choice, variants,
and layout rules, and [styling](./styling.md) for cross-platform compilation.

## What to read when changing it

- `apps/web/src/app.ts`, `packages/application/ui/routes.ts` and `apps/web/lib/start.ts`
- `packages/application/ui/client.ts` and `features/notes/web/pages.ts`
- `packages/sync/ui/client.ts`
- [Client performance](./client-performance.md)
- [Lint rules for client code](../setup/lint-rules.md#client-code)
- [Effect UI coding traits](../../../.agents/traits/) and [trait manifest](../../../.clutch/effect-traits.yaml)

## Framework capabilities and ownership

| Capability                         | Use in this repository                                                  |
| ---------------------------------- | ----------------------------------------------------------------------- |
| Schema Models and tagged Messages  | Shared interaction state in `features/notes/model/`                     |
| Commands and execution modes       | Queued edits; switching gates; explicit pending server transactions     |
| Scoped Subscriptions               | Route, appearance and pool watchers end with their owning scope         |
| Stream queries and query lifetimes | Pool snapshots remain reactive without becoming a second durable cache  |
| Headless components and providers  | Shared theme context and platform control wrappers                      |
| Typed routing and lazy components  | Browser route splitting; native stacks and swipe-back                   |
| HTML and native kits               | Accessible buttons, controlled inputs, safe areas and native navigation |
| TestHost, Play and TestDevice      | Real service Layers exercise each platform vocabulary                   |

The framework also provides ordinary and infinite queries, forms, overlays,
virtual lists, animation, SSR/hydration, keep-alive children and development
tools. Use these when a feature needs them. This starter keeps account data
local-first and renders its web routes in the browser.

Read documentation at the installed release. `effect` ships Effect UI as
`effect/ui`, with the HTML host at `effect/ui/html` and the HTML kit at
`effect/ui/kit`; its guide is `node_modules/effect/ai-docs/src/90_ui/`. The
native host is `@effect/ui-native`, documented in
`node_modules/@effect/ui-native/README.md`.
The [Effect documentation](https://effect.website/docs/) covers service Layers,
structured concurrency, resource safety, typed errors, streams and testing.
Check APIs against the pinned Effect 4 types before adopting an example.

## Platform boundaries

Application components and services use Effect on both hosts. The native
composition root injects Expo randomness into pool stamps and SQLite generation
IDs. Shared collection sorting uses Effect Array and Order without changing
contract ordering. Nothing patches global crypto or Array.prototype.

Platform dependencies stay in native integration modules. React is only a peer
of the documented Fabric host. The Metro prebundle and Expo type stripper
follow the pinned upstream setup; neither translates React application views.
