# Client performance

| Budget                                | Limit        | Evidence                            |
| ------------------------------------- | ------------ | ----------------------------------- |
| Input to next paint for a local write | 50 ms at p75 | Journey trace                       |
| Requests for a warm screen's records  | 0            | `withoutNetwork` and warm-view test |
| Longest main-thread task              | 50 ms        | Journey trace                       |

## Build

The [bundle budget](../../../clutch.yaml) is enforced by
[check-bundle](../../../tools/check-bundle.ts). Its
[tests](../../../tools/check-bundle.test.ts) show how the first screen
and its static imports are counted. Review whether a lazy boundary
keeps work off the first screen, even when the budget passes.

## Startup and cache

The inline boot script marks `appStart` and applies the scheme before paint.
The composition root loads the existing local database before mounting the
app, then connects the transport after paint. The service worker precaches
the production assets. A warm visit preloads cached transport chunks; a cold
visit does not preload the transport.

The pool keeps IDs and unchanged records stable. Stream queries keep row
subscriptions separate from list subscriptions. A local write never waits
for a request. Server refusals roll back through the same pool and queries.

## Verification

The test host proves behavior and watcher lifetime. The browser journey
proves two-client sync, offline edits, reconnect and server-tool writes.
Trace budgets require measured browser/device traces; a passing typecheck
or bundle count does not establish them.
