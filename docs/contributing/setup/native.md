# Native builds and devices

A native app runs on a simulator, an emulator or a phone. Agents work on many
tasks at once, so they share one pool of devices. This page describes the
rules that keep them from building or starting devices they do not need.

- An agent opens a device of the shared pool with T3 Code's device tools, and
  closes it when the work ends. It never creates, clones, boots or erases a
  device with `simctl`, `adb` or Xcode.
- An agent gets a native build only through `native:build`. It makes the build
  only when no build of the native fingerprint exists.
- A script in this repository drives the device that its caller opened. It
  never opens or closes one.

The template has one native app, `apps/native`. It runs on iOS through Effect UI and Fabric. Web has a separate app.
The app declares an Android app ID too, but Android is not proven yet. See [Android](#android).

## The device pool

The owner's machines share one pool of iOS simulators and Android emulators.
A lease gives one session a clean device with no app installed. T3 Code's
device tools take and end the lease:

1. `device_list` lists the device hosts and their devices. The pool is the
   host of kind `simlock`.
2. `device_open` with that host and a device leases the device. It returns the
   path of an `agent-device` command that is bound to that device and session.
3. `device_screenshot` shows the screen.
4. `device_close` with `shutdown: true` ends the lease. Always call it, also
   after a failure.

Each install, launch, tap and screenshot on the device goes through the bound
`agent-device` command. The scripts of this repository take its path in one
environment variable, `AGENT_DEVICE`:

```sh
AGENT_DEVICE=<path from device_open> mise exec -- bun run journey --native ios
```

With no variable, or with the command of a closed device, a script stops at
its first device call and names these steps. A new `device_open` gives a new
path, so pass the path of the device that is open.

The pool gives each lease its own device, so two sessions never drive one
device. No device lock exists.

A session with no T3 Code device tools cannot run a native journey. Mark the
flow as not verified.

## Device host

The device host is the one adapter that drives a device.
[`tools/native/device-host.ts`](../../../tools/native/device-host.ts)
defines it. The template has one host, `pool`. It drives the device that the
caller opened, through the command that `AGENT_DEVICE` names. A host has two
calls:

| Call     | Does                                                 |
| -------- | ---------------------------------------------------- |
| `device` | Runs one command of the bound `agent-device` command |
| `id`     | Names the opened device: the path of its command     |

`install`, `runFlow` and `deviceName` use the `device` call. `install` puts a
built app on the device. `runFlow` runs a flow in the Maestro format with
`agent-device replay --maestro`. `deviceName` reads the model of the device,
such as `iPhone 17`.

A build needs no device, so the device host makes no build. The
[build machine](#the-build-machine) makes it.

To run a Maestro flow on the opened device:

```sh
AGENT_DEVICE=<path> mise exec -- bun tools/native/device-host.ts flow features/<feature>/journeys/<id>.maestro.yaml
```

This command sends the whole file to the device. The device pool refuses a
script step in it. The journey runner cuts a flow into parts. See
[native journeys](#native-journeys).

## The build machine

An iOS build needs Xcode, so a Mac makes it. This machine reaches that Mac
over ssh. The Mac is the build machine.

The setting is the file `~/.config/clutch/build-machine.json`:

```json
{ "ssh": "<host>", "root": "<absolute folder>" }
```

On the build Mac itself, set `ssh` to `local` and `devicePort` to the dev
proxy port. The simulator shares that port. Offline journeys still require
a separate forwarded device so they can disconnect without stopping the proxy.

`ssh` is the name that `ssh` uses for the Mac. `root` is the folder on the Mac
that holds the builds. The setting belongs to the machine, so one file serves
all projects on it. The repository holds no machine name. With no file, the
build stops before any ssh call and names the file and its two fields. Each
value holds only letters, digits, `.`, `_`, `/`, `@` and `-`, and does not
start with `-`. `clutch doctor` uses the same rule.

Each remote command runs in a login shell, and the build reads its output. So
the login files of the build machine must print nothing. Each ssh call stops
when it cannot connect in 15 seconds, or when the link goes quiet for 90
seconds.

The build is of the head commit, never of a working tree. `git archive` sends
the commit to the build machine, with the fingerprint of this checkout. A
native change that no commit holds stops the build before the prebuild, and
the message gives both fingerprints. Commit the change, then run the command
again.

[`tools/native/ios-simulator-build.sh`](../../../tools/native/ios-simulator-build.sh)
makes the build on the build machine. It does these steps:

1. It takes the build lock. When another build of the project runs, it stops
   with exit 75.
2. It unpacks the commit into `work/<revision>/`.
3. It runs `bun install --frozen-lockfile`.
4. It makes the native fingerprint, before the prebuild writes `ios/`.
5. When the fingerprint is not the one of the checkout, it stops with exit 76.
   It prints the fingerprint of the commit as its last line.
6. When `artifacts/<fingerprint>/` exists, it has nothing to build.
7. Otherwise it runs `prebuild:native`. Then `xcodebuild` builds the app for
   the simulator, signed to run locally, with no team and no profile.
8. It moves the app to `artifacts/<fingerprint>/`. The folder appears only
   when the app in it is whole.
9. It removes `work/<revision>/` and the lock.

The last line of its output is the fingerprint. The script writes only under
`<root>/<project>/`. `<project>` is the `name` in the root `package.json`,
without its scope.

| Folder                     | Holds                                         |
| -------------------------- | --------------------------------------------- |
| `bin/`                     | The script, as the last command sent it       |
| `work/<revision>/`         | The commit and the build products of one run  |
| `cache/`                   | The package caches of Bun, npm and CocoaPods  |
| `artifacts/<fingerprint>/` | The finished app, and the commit that made it |
| `build.lock/`              | The lock, while a build runs                  |

The script installs no tool. When mise on the build machine lacks the Bun or
Node version of `mise.toml`, the script stops. Ask the owner to install it.

## Native builds

Before launching a native build or device journey, run preflight to catch host
and environment problems fast:

```sh
mise exec -- bun run native:preflight --platform ios [--configuration Debug|Release] [--runner <name>] [--require-metro] [--device] [--json]
```

[`tools/native/preflight.ts`](../../../tools/native/preflight.ts) reads `native_build` and `device_host` from `<factory.root>/runners/<name>.yaml` (`factory.root` in `clutch.yaml`, default `factory`). It stops on a missing or invalid runner, or when several runners exist without `--runner`. It checks:

- Build host readiness (`eas` CLI and `eas.json` for `strategy: eas`, or SSH reachability and free disk space on `build_volume` for `strategy: local-mac`).
- Disk space against `device_host.min_free_gb` (the larger of both limits on a shared build host, or local disk when `device_host.kind` is `local`).
- Freshness and valid JSON in `apps/<app>/native-fingerprint.json` against current native inputs.
- Metro status (must be stopped for `Release`, optionally required for `Debug`).
- Local simulator or emulator tooling when `device_host.kind` is `local`, or `AGENT_DEVICE` lease health for `simlock` and `t3-code`.

The native fingerprint is a hash of each input that goes into the native
binary: the native folders, the config plugins and the native dependencies.
A JavaScript-only change keeps the same fingerprint. The dev build on the
device loads the JavaScript of the dev server, so it needs no new native
build.

`mise exec -- bun run native:build` is the one way to get a native build. Pass `--preflight` to run preflight before building:

```sh
mise exec -- bun run native:build --platform ios [--preflight]
AGENT_DEVICE=<path> mise exec -- bun run native:build --platform ios --install
```

1. It finds the native app: an app in `apps/` that depends on `expo` or
   `react-native`. With more than one, name the app before the flags.
2. With `--install`, it reads `AGENT_DEVICE` first. With no device, it stops
   before any build.
3. It makes the fingerprint of the app with `@expo/fingerprint`.
4. It looks for the build in `tmp/native/<fingerprint>/` of this checkout.
5. With none there, it looks on the build machine.
6. With none there, it makes the build on the build machine.
7. It copies the build to `tmp/native/<fingerprint>/`.
8. When the fingerprint differs from the one in
   `apps/<app>/native-fingerprint.json`, it lists the changed sources and
   writes the new fingerprint. Commit that file with the native change that
   caused the build.
9. With `--install`, it installs the app on the opened device. Then it records
   the fingerprint of the device in `tmp/native/devices/`.

A lease gives a device with no app, so each lease needs `--install`. When a
build of the fingerprint exists, the command makes no new build.

Android builds are not made yet. `--platform android` stops with one sentence.
See [Android](#android).

A repository with no native app has nothing to build. The command prints
`No native app in this repository.` and exits 0.

The app lists `@expo/fingerprint` in its devDependencies, at an exact version.
The command `mise exec -- bun run native:build <app> --record` records the
first fingerprint, with no build.

A review flags a change to `native-fingerprint.json` that has no native change
with it.

## Native journeys

One command runs each native journey on the opened device:

```sh
AGENT_DEVICE=<path> mise exec -- bun run journey --native ios
```

Do these steps in this order:

1. Open a device of the [device pool](#the-device-pool).
2. Start the dev servers: `mise exec -- bun run dev`.
3. Install the build of the sources:
   `AGENT_DEVICE=<path> mise exec -- bun run native:build --platform ios --install`.
4. Run the journeys with the command above.

5. Close the device with `device_close` and `shutdown: true`, also after a
   failure, and stop the dev servers with `mise exec -- bun run dev --stop`.

The runner stops before the first flow when the device has no build of the
sources, or when a dev server is down. Each message names the fix. See
[native journeys](../end-to-end-testing.md#native-journeys) for how a flow runs.

### Evidence and cleanup

Each run writes to `test-results/journeys/native/runs/<time>-<platform>/`:
the compiled flow `<id>.maestro.yaml`, and `<id>/` with `output.txt`, the
flow of each part in `parts/`, each screenshot and `final-screen.png`. A run
removes no folder of another run, except the oldest beyond the last 10.

After each flow, pass or fail, the runner saves the final screen and stops the
app with a flow of one `stopApp` step, `parts/stop.maestro.yaml`. It does not
run `agent-device close`, which ends the session and the lease of the device.
At the end of the run, it stops the forward of
[the dev server link](#the-dev-server-link) when the run started it. A
forward that another run started stays up. The runner starts no dev server and opens no device, so the
caller stops the dev servers and closes the device.

### Offline steps and relaunch

A simulator shares the network of its Mac, and airplane mode on an iOS
simulator changes only its status bar. So an `offline(true)` step cuts the
link instead: the runner stops the forward of the dev server link, and the
device reaches no dev server. The step fails when the forward still runs 5
seconds later, or when a dev server still answers on the build machine.
`offline(false)` starts the forward again and probes each dev server. Both run
on this machine, as a script step that calls `network.offline(...)`. The same
form runs on Android.

The forward serves each checkout of this machine. So only the run that
started the forward may cut it. When the run found the forward of another run,
an `offline` step fails and names the fix: stop the other native run first.

The first `open('/')` of a flow launches the app with no state. Each later
`open('/')` stops the app and launches it again with its state, so it is a
relaunch. A journey that opens `/` while it is offline proves that its queued
writes survive a relaunch, as
[decision 0008](../decisions/0008-shared-effect-application-and-manual-upgrades.md)
asks.

On 2026-12-01 the notes journeys passed on a pool iPhone 17 Pro, on a debug
build. A dev proxy of another project held port 1355 of the build machine at
the time. The notes-sync journey cut the link, renamed a note offline and restored the
link. Then the server held the rename. No journey yet relaunches the app while
it is offline, so no device has proven that queued writes survive a relaunch.

A debug build loads its bundle through the link at each launch. So the first
`see` after a launch waits up to 60 seconds, unless it names its own `within`.
CL-955 removes that load.

### The dev server link

A pool device runs on the build machine. It cannot reach the dev servers of
this machine by a `localhost` name. A simulator shares the network of its Mac,
and the Mac resolves each `*.localhost` name to itself. So the runner forwards
a port of the build machine, the device port, to the port of the dev proxy of
this machine. Each dev server then answers on the build machine at its own
name and the device port.

The device port is 11355 unless the build machine setting names another, as
`"devicePort": <port>`. It differs from the port of a dev proxy, 1355, so the
dev servers of a project on the build machine never block the link.
[`tools/native/dev-link.ts`](../../../tools/native/dev-link.ts) makes the link:

1. It reads the dev proxy port from the dev server URLs. All of them carry one port.
2. It looks for the forward on this machine, with `pgrep -f`.
3. When no forward runs, it starts one:
   `ssh -f -N -o ExitOnForwardFailure=yes -R <device port>:127.0.0.1:<dev proxy port> <build machine>`.
   When the forward fails, it stops and names the port.
4. It probes each dev server from the build machine, at its name and the
   device port, with `curl` over ssh. For HTTPS, it supplies the public
   portless CA over ssh stdin. When a server does not answer, the runner
   stops the forward it started and names the server.

The probe comes after the forward, so an answer of another server on that
port never counts. The forward runs in the background until the run that
started it ends. One listener at a time can hold the device port on the build
machine. When another listener holds it, the forward fails, and the message
names the setting that changes the port. A dev server URL that holds a quote,
`$`, a backtick or `\` stops the probe.

The forward carries the HTTPS connection unchanged. It does not use the
tailnet URLs. A person must install the dev machine's public portless CA
on the Simulator before the first run from that machine. Copy only
`~/.portless/ca.pem` to the build Mac (use `PORTLESS_STATE_DIR` if set).
On the Mac, run `xcrun simctl keychain <device-id> add-root-cert <path-to-ca.pem>`
for the chosen Simulator. Repeat for a new or erased Simulator or a new CA.
The curl probe does not change trust on the Mac or Simulator.

The runner passes the dev server's host and port in `RCT_jsLocation` and the
protocol in `RCT_packager_scheme`. It passes the HTTPS API origin in
`devApiOrigin`. Only a debug build reads `devApiOrigin`. The API accepts its
own origin at the device port too, since the app's WebSocket carries that
origin. A release build embeds its API origin, for example
`--api-origin https://api.clutch.localhost:11355`.

Hot reload does not reach the device. Each journey launches the app, and the
launch loads the JavaScript of the dev server.

## Commands that agents do not run

The `guard-dev-servers` hook refuses each command below and names the fix. It
reads each command of a shell line after its runner, such as `npx`, `bunx`,
`pnpm dlx`, `yarn` or `mise exec --`.

| Command                                                      | Does                      | Fix                                    |
| ------------------------------------------------------------ | ------------------------- | -------------------------------------- |
| `xcrun simctl create`, `clone`, `boot` or `erase`            | Makes or starts a device  | Open a [pool device](#the-device-pool) |
| `open -a Simulator`                                          | Starts a simulator        | Open a [pool device](#the-device-pool) |
| `emulator -avd`, `emulator @<name>`, `adb emu`, `avdmanager` | Starts or makes a device  | Open a [pool device](#the-device-pool) |
| `eas simulator`                                              | Starts a cloud simulator  | Open a [pool device](#the-device-pool) |
| `eas build`, `eas build:dev`, `eas build:run`                | Makes a native build      | `mise exec -- bun run native:build`    |
| `expo run:ios`, `expo run:android`, `expo prebuild`          | Makes a native build      | `mise exec -- bun run native:build`    |
| `one run:ios`, `one run:android`, `expo prebuild`            | Makes a native build      | `mise exec -- bun run native:build`    |
| `react-native run-ios` and the other run and build commands  | Makes a native build      | `mise exec -- bun run native:build`    |
| `xcodebuild`, except `-list` and the other read flags        | Makes a native build      | `mise exec -- bun run native:build`    |
| `gradlew` with an `assemble`, `bundle` or `install` task     | Makes or installs a build | `mise exec -- bun run native:build`    |

Commands that only read stay allowed. Examples are `xcrun simctl list`,
`xcodebuild -list`, `eas build:list` and `eas update`.

The Claude desktop app has iOS Simulator tools. `.claude/settings.json` sends
them to the same hook:

- A `build` call of `mcp__Claude_Code_iOS_Simulator__build` is refused. Use
  `mise exec -- bun run native:build`. A `build_status` call stays allowed.
- A call of `mcp__Claude_Code_iOS_Simulator__control` with `device` or `udid`
  is refused. Open a [pool device](#the-device-pool) with `device_open`
  instead.

`check-agent-hooks` fails when the hook matcher misses one of these tools.
Codex has no such tools.

A shell script that runs one of these commands does not trigger the hook.
Pre-CI review and owner approval hold. A change that weakens the gate in
`tools/native/` needs the owner's approval.

## Android

The app declares the Android app ID `dev.clutch.app` in `apps/native/app.json`,
so the reach rule counts Android and the runner can name the app. Android is
not proven yet: no Android build exists, and no journey has passed on an
Android device. These issues hold each blocker, with its steps:

- [CL-946](https://github.com/eggdev/clutch/blob/main/.clutch/issues/CL-946.md): an Android debug build on the
  build machine, which also needs free disk space there.
- [CL-947](https://github.com/eggdev/clutch/blob/main/.clutch/issues/CL-947.md): the link of an Android emulator
  to the dev servers, and the run settings, which `agent-device` passes as
  launch arguments to Apple apps only.

Until they are done, run the native journeys on iOS only.

## CI

No CI job runs a native journey for now. An agent runs one from its session,
on a device of the shared pool. CL-596 adds a native check to local CI. See
[native journeys](../end-to-end-testing.md#native-journeys).

### Embedded Release verification

Use the upstream Release bundling path when checking launch without Metro:

```sh
mise exec -- bun run native:build --platform ios --configuration Release --api-origin https://api.clutch.localhost:11355 --install
```

Commit application and tooling source before this command. The native fingerprint
identifies native inputs; Release artifacts additionally identify the committed
JavaScript source and explicit API origin. Debug and Release caches are separate.
Release builds set NODE_ENV=production for upstream NativeMetro prebundling.
Expo extra.apiOrigin carries the public endpoint through both bundlers; the
host reads it through expo-constants. The build checks the embedded value.
The tracked fingerprint describes default native inputs. Release fingerprints
use an isolated build environment and stay with their artifact metadata.
Do not accept a matching native fingerprint as proof that embedded JavaScript is
current. The installed build record retains its source/configuration identity.

On the leased device, prove initial launch with Metro unavailable. Queue edits
while the API is unavailable, then relaunch and verify those edits remain.
Restore the API and verify server confirmation. Keep binary/build metadata and action/result
screens with the transcript. A Debug session fetching code from Metro does not
establish these assertions. Follow simlock and use the device tools for all UI
interaction; close the owned device and servers afterward.
