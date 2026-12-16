# How the reference transferred

Look first at what helps someone tell two similar records apart. Then open
one, change a detail and check what stays visible when they return.

| Task                            | Desktop web                 | Phone web                 | iPhone simulator        |
| ------------------------------- | --------------------------- | ------------------------- | ----------------------- |
| Find an issue in the study      | [List](../1440-list.png)    | [List](../390-list.png)   | Browser study only      |
| Find the right pier in 16 notes | [List](1440-pier-list.png)  | [List](390-pier-list.png) | [List](notes-ios.png)   |
| Identify one of 18 repairs      | [Book](repairs-desktop.png) | [Book](repairs-phone.png) | [Book](repairs-ios.png) |

Notes gives the text room to wrap. Open the [editor](390-pier-edit.png),
try to leave with [unsaved changes](390-pier-discard.png), then check the
[return to search](390-pier-return.png). A repair needs a tag, owner and
status instead. The [web pickup](pickup-phone.png) and [iOS pickup](pickup-ios.png)
show separate handovers with different items and recipients.

## What a fresh build inherited

The [shared workspace](../../../docs/design/workspace.md) and feature
generator survived kickoff. The first destination opened at the root after
removing Notes. A clean Catalog project passed validation, web journeys
and its generated opening journey on iOS. Run
`mise exec -- bun tools/kickoff-proof.ts --keep` to inspect the generated
project and repeat the web checks.

Two fresh builders used a private repair café brief at Clutch revision
`947514944`. The benchmark pinned the inputs and the first build
(`b52b260d`) before revealing the pickup request to the next builder
(`684e18da`). The project contained neither Notes nor the study. The
builders supplied their own fields, actions and queries.

The kickoff harness verified the pinned inputs and recorded each result.
For this trial two live clients exercised each revision at 1440 × 900 and
390 × 844 against a separate seeded service per width. Both checks passed
at both widths. The first revision kept the search after an offline status
change and recovered a duplicate tag without retyping the entry. The second
blocked unfinished work and blank recipients. A competing handover could
not replace the confirmed one. Both clients could find the recipient after
reload. Targeted iOS runs separately checked search, correction, offline
return and the server record after pickup.

## Limits

The trial measured behavior. The owner has not scored these builds.
The frozen repair project did not pass its entire repository check.
Deployment was unconfigured and registry access was disabled. Its tooling
also exposed stale example and generated contract paths, corrected in
Clutch after the snapshot. The original trial results stand.

The default queue is in memory. Reconnecting with the client open sends
the pending change. Force-quitting iOS before reconnect lost a pending
rename in a separate Notes check. See the [local-first guidance](../../../docs/principles/local-first.md)
before promising offline recovery across restarts.
