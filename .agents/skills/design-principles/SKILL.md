---
name: design-principles
description: Review Fond screens, guided movement or shared Effect UI controls.
---

# Design for an athlete mid-set

- Start from the next action. Keep movement, dose, time left and a way to stop readable at arm’s length. Preserve the route back to Today.
- Use shared Effect 4 state and Effect UI controls. Check touch targets, focus, large text and screen reader names on Web and Expo iOS and Android.
- Frame the joints needed to copy a motion. Inspect a full loop, both sides and transitions. Measure against 60 fps on the target device. Reduced motion needs a useful still.
- Keep offline edits, pending sync, permission refusal and missing readings distinct. Never infer a sensor result from a rendered label.
