# Fond feature map

## Sub-features

- [Auth and household](auth-and-household.md)
- [Workout Today](workout-today.md)
- [Offline sync and export](offline-sync-and-export.md)
- [Native and sensors](native-and-sensors.md)

## How to get to it (user POV)

Open Fond, sign in, and return to Today. From there, start the workout or open Gear & streak.

## Driving it with verify-fond

Follow [Launch and Doctor](../../SKILL.md#launch), then choose the feature’s named flow. Record the revision and device for each observation.

### Source coverage

Each journey runs against the feature model and its platform views. Compare the same state on web and native.

| Feature | State | Views and input handling | Journeys and baselines |
| --- | --- | --- | --- |
| `features/auth` | `features/auth/model` | `features/auth/web`, `features/auth/native`, `features/auth/native/presentation` | `features/auth/journeys`, `features/auth/journeys/__screenshots__` |
| `features/workout` | `features/workout/model` | `features/workout/web`, `features/workout/native`, `features/workout/native/presentation` | `features/workout/journeys`, `features/workout/journeys/__screenshots__` |

### Isolate a shared input regression

The development gallery at `/gallery` renders the same examples on web and native. Use these controls to isolate focus, paste or disabled-state bugs. Rerun the affected journey for product evidence.

- On `/gallery/password-input`, compare `getByLabel('Password')` with `getByLabel('Disabled password')`.
- On `/gallery/number-input`, step `getByLabel('Quantity')` and confirm `getByLabel('Disabled quantity')` stays fixed.
- On `/gallery/input-otp`, enter six digits in `getByLabel('Verification code')` and four in `getByLabel('PIN')`. Compare pasting into `getByLabel('Pasted code')` and `getByLabel('Plain code')`. Check that `getByLabel('Digits only')` filters letters and `getByLabel('Locked code')` refuses edits.

## Gotchas

Local web uses a development actor. Run the Worker suite separately. Physical HealthKit and BLE Peloton require dev-hub device testing. Never accept a web UI label as proof.
