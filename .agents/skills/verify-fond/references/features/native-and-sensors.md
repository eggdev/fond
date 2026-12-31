# Native and sensors

## Sub-features

Expo iOS and Android playback, HealthKit permission, bike connection and live telemetry.

## How to get to it (user POV)

Open Today on the device. Start a ride with the supported bike connected. Check the permission prompt, vary cadence and disconnect. On iOS, check health access with permission denied and granted.

## Driving it with verify-fond

Bind an available device and use its bound driver. Run `workout-open-native` for iOS. On Android, use `mise exec -- bun run journey --native android workout-open` with an installed build. On physical hardware compare readings to the source and check that disconnect stops fresh readings.

### Playback anchors

On `/workout`, check the movement catalog at `/api/workout/catalog` and the selected clip at `/api/workout/motion/:id`. In the native player, locate `.prop('testID', 'workout-stage')` and its `.prop('testID', 'workout-stage-art')` drawing. For a ride, check `.prop('testID', 'peloton-live-stats')`, `.prop('testID', 'peloton-road-profile')` and the final `.prop('testID', 'peloton-ride-summary')` against the physical readings.

## Gotchas

Physical HealthKit and BLE Peloton require dev-hub device testing. Never fake either with web UI labels, a simulator or a fixture. Record the actual transport. A USB ride proves USB only. Mark missing equipment UNVERIFIED.
