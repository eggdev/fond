# Workout screen on a phone

Decided on 2026-11-13 from the prototype `proto/workout-screen` (four versions behind a picker, since removed).

## Decision

**Direction: Stage.** The figure fills the screen. The chrome is a segmented progress line with the time left at the top, and one small sheet at the bottom with the move name and the measure. The sheet pulls up into the overview list of all moves, where the current move is opened in place.

Values, as they were in the prototype when it was chosen:

- Sheet resting height: 204 px
- Sheet settle: 420 ms, `cubic-bezier(0.32, 0.72, 0, 1)`, shortened when the sheet is released at speed
- Flick speed that snaps the sheet open or closed: 0.3 px/ms
- Move name change: 240 ms. A step change made by a key or a tap is instant.
- Figure framing: 2 m of world width across the screen
- Get-ready count before the first step: 5 s
- Figure catch-up after a jump to another step: 600 ms
- Only transform and opacity animate. With reduced motion turned on, nothing animates.

## Behaviour that every version shared, and that stays

- A time-based step shows a countdown. A rep-based step shows its rep target.
- A workout has one of two pacing models:
  - `continuous` (yoga, Pilates): the workout plays straight through. Every step runs on its clock and moves on by itself. A rep-based step shows the rep target as the main number and the time left as a small second line.
  - `self_paced` (strength, free weights, HIIT): a rep-based step waits until the person marks it done, and shows elapsed time counting up. Holds and rests count down and move on by themselves.
- A "get into position" count runs when the body position changes.
- The person can review all moves before the start and at any time, and can jump to a move.

## Rejected

- **Current** (the first follow-along page at phone size): it cannot wait for the person, and it has no list of moves to review.
- **Timeline** (the list of moves is the screen, the current move opens in place): the figure is about a fifth of the screen, and it is the busiest screen of the four. Its strength, always seeing what comes next, is covered in Stage by the "Next" line and the pull-up overview.
- **Glance** (a very large countdown or rep count, tap anywhere to pause, hold anywhere to mark done): the figure is small, and the hold gesture has to be learned. It was the best version for a phone propped across a room. If reading distance becomes a problem in Stage, take the large number from here.

## Known weaknesses of Stage, accepted for now

- The stick figure is thin, so low poses leave empty bands above and below it. A fuller body model will help more than a layout change.
- The measure is set at 34 px and cannot be read from across a room.
- While the workout runs, "previous step" is reachable only from the paused state and from the overview.

## Not decided here

- The start screen and the desktop layout. Each needs its own prototype run.
- The values above were the prototype's defaults. Nobody tuned them on a real phone.

## Changes after the decision

2026-11-14:

- **No stop between moves in a continuous workout.** The "get into position" count ran for 5 seconds at every change of body position, and the figure stood still for most of it. The source videos have no such gap, so the generator no longer leaves one. The figure moves into the new position in the first seconds of the step (1 to 3 seconds). The count still runs before the first step, and in a self-paced workout where the workout file leaves time before a step.
- **A phone turned sideways gets the split layout** (figure left, information column right), as an opened folding phone does. It is the laptop layout with type sized to the height of the screen; it applies to any landscape screen at least 560 px wide. The Stage layout in landscape cut off the figure, and its sheet took half the screen. The laptop layout itself is still not tuned by a prototype run.
- **Polish pass.** The overview is ready while the sheet is dragged, a settling sheet can be grabbed, a drag that stops before release is not a flick, and the sheet's parts keep their positions in every state. None of the values above changed.

2026-11-27:

- **The figure is a mannequin.** This answers the weakness "The stick figure is thin". Arms and legs are round tubes, the torso is a rounded block (the hull of both shoulders and both hips), and the head is a plain disc. Each part has an even dark outline, painted far to near, so a nearer part's outline cuts across the part behind it. At the elbow, knee and ankle, where two parts of one tone form one tube, the outline seam is painted over, so a limb reads as one tube. At the shoulder, hip and neck each part keeps its whole outline: an arm in front of the torso is an outlined tube with a round top, an arm behind it is cut by the torso's edge, and the torso's lower edge stays outlined over the legs. Sizes are in metres: arm 0.095, leg 0.12, foot 0.075, neck 0.075, torso 0.2 deep from the side, outline 0.02 (never under one device pixel, so thumbnails stay clean). A small dark mark on the head shows the face while it turns to the camera, so face up and face down differ.
- **Sides by tone, not hue.** The left side is light and the right side dark; the far side is no longer pale. Dark theme: left #f4f4f6, right #585a62, torso #a4a6ae, head #9fa0a6, outline #0b0c0f. Light theme: left #ffffff, right #5c5f68, torso #b4b7bf, head #c2c4ca, outline #16171b. The side swatch in the sheet uses the same tones with a 1 px ring in the muted text colour, so both sides read on the sheet in both themes.
- **Equipment by role.** Equipment that is held or loaded is blue (#2e8bff dark, #1f7ae8 light); fixed equipment (bench, box, bar, rings, parallel bars, bike, wall) is grey (#6f7178 dark, #8d9098 light). Both have the outline. A dumbbell paints as one piece: the handle, then two solid heads over it.
- **Equipment in depth (later the same day).** Bars are drawn thicker (barbell 0.045 m, fixed bars 0.045 m, posts 0.04 m) and lie across the fingers, plates and dumbbell heads are solid drums, and a kettlebell has a handle and rolls over the forearm in a rack or overhead. Long bars are cut into pieces of 0.2 m that each take their own place among the body parts, so a bar passes behind one arm and in front of the other. Fixed equipment is no longer always behind the body: a block (box, bench, step) or the bike's flywheel is painted as one solid, after every body part behind it and before every part on the camera's side of one of its faces, so feet on a box and a body on a bench show from every side. The body keeps its own order whatever the equipment does (the neck before the torso and the head). A bar or band is wholly in front of or wholly behind the torso and the head, by the side of the body it lies on, and a band never goes over the arm or leg it is tied to. A kettlebell's handle is an arch from the bell past the fist, drawn facing the camera. A wall stays behind the figure; seen from behind it is see-through (a faint fill under a thin line). A move with equipment is framed for every camera turn (its widest view fits 90 percent of the width), so a turn never cuts off a barbell's plates and the figure keeps its size. A held weight never sinks into the floor, a plate or ball held at the chest stays out of the torso, in a one-sided move with a single one-handed weight, the weight travels to the other hand during each side change that plays, passing in front of the body (a weight in each hand stays put), and a band tied to a post is hidden while the sides change. When a step with equipment is drawn smaller, the size glides with the floor at a step change.
- **A stage.** The figure stands on a gradient from top left to bottom right (#31465c to #24272e dark, #eef1f5 to #d9dce3 light), on the phone stage, the wide screen's figure pane and the overview's opened move. On a phone the browser bar takes the stage's colour at the top edge (#2f4155 dark, #ebeef2 light); the split layout keeps the page background. The flat mat is now a faint floor of thin lines on the same footprint, with a soft shadow under the body. Thumbnails have neither.
- **Drag to turn the camera.** A horizontal drag on the figure turns the camera around the vertical axis, 180 degrees per width of the figure's canvas, with no easing while dragging; the tilt stays. A press becomes a drag after 6 px, and the click after a drag is swallowed, so a tap keeps its meaning; a vertical drag still scrolls. The turn holds for the step; at a step change the camera glides back over the catch-up blend (600 ms), and at once with reduced motion. The framing keeps using the step's own view, and the camera moves with the turn, so the figure turns in place.

