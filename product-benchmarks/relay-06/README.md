# Relay Study 06

The owner chose this design as a reference for how a task feels. It is a
directed browser study with scripted data. It supplies no production code,
sync evidence, native evidence or score. Kickoff strips this directory.
Never give the archived solution to a benchmark builder.

[Desktop list](1440-list.png) · [Desktop detail](1440-detail.png) ·
[Phone list](390-list.png) · [Phone detail](390-detail.png) · [Actions](390-more.png)

[Compare the working apps](transfer/README.md) to see the same decisions
in Notes and in a new project after kickoff.

The [original file](relay-portable.html.txt) is stored as text to keep the
exact bytes inert. Its SHA-256 is
`90a2d35998e4345b00d762f1e811b7b33b383ce6e78d16fefcc1670d338e146a`.
From the repository root with Playwright Chromium and WebKit installed,
choose a new output directory.

```sh
mise exec -- node product-benchmarks/relay-06/replay.mjs "$(mktemp -d)/study"
```

Open the printed directory's `relay-portable.html` locally. Start in the
conversation, follow a result, inspect a related record and return a level.
Switch to Issues, search and cancel. Open Improve exports. Check that the
property controls can be edited in place. On phone, open More, dismiss only
that menu, then drag the sheet a little and release. Pull farther to return.
Check that the list is still where you left it.

The replay checks the digest before opening the file offline. It captures
the list and detail at 1440 × 900, 390 × 844 and 320 × 844 in both engines.
It checks search focus and cancellation, menu fit, Escape, nested return,
short and long drags and scroll restoration after backdrop dismissal on
phone. Use the captures for judgment. A pass establishes only the behavior
asserted by the script. When adopting another study, keep this version
intact so changes are reviewable.
