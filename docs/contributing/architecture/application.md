# Shared application and platform ownership

The starter has one application program and deliberate host adapters. The owner
confirmed this in [0008](../decisions/0008-shared-effect-application-and-manual-upgrades.md).
The application package owns shared composition and routes; sync owns generic
durable storage/queue/transport mechanisms. Features own product behavior.

| Owner                             | Responsibilities                                                                             |
| --------------------------------- | -------------------------------------------------------------------------------------------- |
| packages/application              | Shared application composition, route schema and scoped session lifetime                     |
| features/<feature>/model          | Models, Messages, initialization, updates, Commands, Queries and shared decision rules       |
| features/<feature>/web and native | Platform rendering and host command adaptation                                               |
| Platform presentation modules     | Local focus, hover, drawer and other platform-only interaction state                         |
| apps/web and apps/native          | Concrete platform Layers, host mounting, environment configuration and external entry points |
| packages/sync                     | Durable queued writes, actor isolation, replay, refusal, group loading and recovery          |

A view may format a value, choose accessible native controls or compose a host
command. It must not independently decide authorization, pending-write state,
validation or recovery. Structural checks enforce declarations and imports;
review and shared behavioral tests establish the decisions themselves.

## Upstream capability ownership

| Requirement                                   | Owner                                                                    |
| --------------------------------------------- | ------------------------------------------------------------------------ |
| Runtime dependencies and resources            | Effect Context, Layer, Scope and acquire/release                         |
| Concurrency, interruption, retry and signals  | Effect fibers, Schedule, Queue and Deferred                              |
| Input validation and JSON Schema              | Effect Schema, with explicit domain filters where required               |
| Feature execution, commands and subscriptions | Effect UI shared component runtime                                       |
| Application reads                             | Effect UI Query over application-owned durable state                     |
| Browser hosting and history                   | Effect UI HTML host and BrowserRouter                                    |
| Native hosting, stack and device APIs         | Effect UI NativeApp, NativeRouter and kit                                |
| Browser build                                 | Vite with upstream Effect UI integration as required                     |
| Native build and tests                        | Expo/Metro with NativeMetro and NativeVitest; upstream release prebundle |
| Durable offline synchronization               | Existing sync engine until an alternative proves all required semantics  |

Do not add a wrapper that repeats an upstream interface without hiding real
application policy. Do not remove an adapter just because its implementation
calls a Promise-based vendor API. Its interface and Scope ownership determine
whether it belongs.

## Template lifecycle

A new project must build and run from a clean checkout with pinned dependencies.
A generated feature must extend shared logic once and render on both hosts.
Initial installation must preserve project-specific content according to the
reviewed install plan. After adoption, the receiving team owns every source file.
Upgrades are ordinary manual changes, verified by the receiving project's tests;
there is no Clutch project-sync command or automatic upgrade workflow.

The release/native verification must identify its binary, bundled application
source and API independently. A fingerprint matching native dependencies alone
does not establish the identity of an embedded JavaScript release bundle.

## Journey catalogue

`packages/journeys/types/catalog.ts` owns the `.journey.ts` format, shared by
web and native. The runner, CLI risk checker and CODEOWNERS generator consume
that catalogue. The catalogue discovers declarations; runtime receipts establish
actual proof.

## Starter feature extension

The starter Home screen is part of the notes feature: its shared model owns the
open action and default General-space decision. Web and native supply its views.
Host roots compose routes, theme and platform navigation; they do not redefine
Home initialization or updates. A shared behavioral test exercises the real
loading gate before typed navigation.

Doctor recognizes platform views under `web/` and `native/`, and shared
`.journey.ts` declarations. Core goal names come from the same catalogue used by
Effect Schema configuration and the journey runner. Adding an Effect feature
must therefore retain the same project-intent and proof requirements as older
platform-specific features.

Feature generation checks shared route keys and paths before writing files.
A collision cannot overwrite a built-in route or leave a partially generated feature. Route-schema ownership checks apply to every
app directory, including renamed client hosts.

## Elm-style hardening

The template follows the guarantees demonstrated by
[effect-ui-vite](https://github.com/ronanyeah/effect-ui-vite), within the existing
package, feature and platform structure. The shared TypeScript baseline extends
the pinned upstream `@tsconfig/strictest` preset. Generated projects inherit it.
Indexed reads must account for absence. Optional properties are omitted when
absent rather than supplied with an unvalidated undefined value.

Models hold Schema data. Tagged Messages require exhaustive update handlers.
Initialization, updates, views and head callbacks construct state or schedule
Commands; they do not perform I/O or execute Effects. Commands, Subscriptions,
Layers and host entry points own effect execution and resource lifetimes.
Schema decoding and typed errors protect external data boundaries.

The callback lint is a structural guard against direct effects, including named
callbacks and runner aliases. It is not a theorem prover for arbitrary helpers.
Behavioral tests and platform journeys remain required. Tooling may use upstream
Effect utilities, with an explicit root dependency. Existing product import,
server, persistence and feature boundaries remain enforced.

## Note CRUD transitions

`packages/notes/contract/crud.ts` contains production-used record transitions.
Command integration tests cover unrelated-record preservation, duplicate creates,
missing records, rejected-delete rollback and server authorization.
The notes-crud journey checks create, read, edit and delete controls against
server contents while preserving another note.
Both platform views share the DeleteNote command service.
Deletion emits a sync tombstone and schedules the count job in the same transaction.
