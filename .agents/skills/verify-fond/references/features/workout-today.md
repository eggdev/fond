# Workout Today

## Sub-features

Plan generation, adjustment, earned short sessions and guided playback.

## How to get to it (user POV)

Open Today, try Low energy 15m without a token, enter “My calf is sore” and apply. Select Start workout. Check Skip step and return to Today.

## Driving it with verify-fond

Run `workout-open`. Inspect the Today, adjusted plan, player and gear captures. Run `workout-open-native` on the bound iOS device. Check the same steps on Android and measure a movement loop against 60 fps.

### Route and control checks

- Open `/` or `/workout`. If the loading state appears, wait for `aria-label="Loading today’s workout"` to clear. Require `getByRole('button', { name: 'Start workout' })` before starting the flow.
- Check the generated plan at `/api/workout/generate` and the updated constraint after `/api/workout/adjust`. In the preview, select a different movement in `getByLabel('Scrub workout timeline')`. Confirm the movement title changes.
- Start, pause and resume. Check that `getByRole('button', { name: 'Skip step' })` advances the player.

## Gotchas

Reduced motion should hold a readable pose. A screenshot proves no frame rate. Physical HealthKit and BLE Peloton need dev-hub testing, never a web label.
