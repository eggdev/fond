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

## Gotchas

Local web uses a development actor. Run the Worker suite separately. Physical HealthKit and BLE Peloton require dev-hub device testing. Never accept a web UI label as proof.
