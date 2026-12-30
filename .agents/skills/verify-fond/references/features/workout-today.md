# Workout Today

## Sub-features

Plan generation, adjustment, earned short sessions and guided playback.

## How to get to it (user POV)

Open Today, try Low energy 15m without a token, enter “My calf is sore” and apply. Select Start workout. Check Skip step and return to Today.

## Driving it with verify-fond

Run `workout-open`. Inspect the Today, adjusted plan, player and gear captures. Run `workout-open-native` on the bound iOS device. Check the same steps on Android and measure a movement loop against 60 fps.

## Gotchas

Reduced motion should hold a readable pose. A screenshot proves no frame rate. Physical HealthKit and BLE Peloton need dev-hub testing, never a web label.
