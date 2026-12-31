# Offline sync and export

## Sub-features

Live playback, completion, streak updates, pending writes and Athletic Standard ZIP export.

## How to get to it (user POV)

Start on one device and choose Join live session on another in the same household. Finish early. Open Gear & streak, disconnect, log an active day, reconnect and export the ATH package.

## Driving it with verify-fond

Run `workout-flow`. Check that the second device joined, the streak advanced once and pending commands settled. The downloaded ZIP must import as version 3.2.0 with one completed session and five records. Run `mise exec -- bun test ./packages/workout/runtime/ath-package.test.ts` for the CLI round-trip and corrupt manifest cases.

### Route and control checks

Open `/` on both devices. After `/sync` settles, choose `getByRole('button', { name: 'Join live session' })` on the second device. Pause on the first and wait for Resume on the second. After completion, take the first device offline and use `getByRole('button', { name: 'Log Apple Health active day' })`. Reconnect and check that pending writes clear before choosing `getByRole('button', { name: 'Export ATH package' })`.

## Gotchas

Use disposable fixtures. Do not attach an athlete’s export to a PR. The manual active-day button proves an edit. Physical HealthKit and BLE Peloton require dev-hub testing, never a web label.
