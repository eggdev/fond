/**
 * workout-open: An athlete opens Fond, inspects today's auto-queued workout,
 * checks the earned low-energy guard, adjusts for a sore calf, launches the
 * guided 3D mannequin player, and inspects household gear & streak.
 * State: retained
 * Contract: QueuedWorkout, HouseholdEquipment
 * Actor and platform: the dev actor, web and native
 * Entry: the `/workout` route.
 * Prerequisites: the dev servers, from `mise exec -- bun run dev`
 * Isolation and cleanup: leaves today's queued workout startable so parallel viewports never collide.
 * Budget: 45 s
 *
 * | User action | Expected observation | Proof |
 * | --- | --- | --- |
 * | Open Today | Auto-queued workout with stretching warmup appears | visible heading, Start workout button, axe, shot |
 * | Tap Low energy (15m) with 0 tokens | Refusal alert explains the 3-workout rule | visible refusal text |
 * | Enter "My calf is sore" and apply | Workout swaps around calf soreness and tags active constraint | visible constraint badge, shot |
 * | Tap Start workout | Guided 3D mannequin player opens with step controls | visible Skip step button, axe, shot |
 * | Return to Today and open Gear & streak | Household gear inventory and streak card render cleanly | visible Gear & streak heading, axe, shot |
 *
 * Driver: `mise exec -- bun run journey workout-open`
 * Limits: leaves completion and offline sync assertions to the isolated per-user flow journey.
 */
import * as Journey from '@repo/journeys/testing/journey';
import * as Steps from '@repo/journeys/testing/steps';

const axe = 'axe reads a web page';

export const workoutOpen = Journey.journey(
  'today queues a workout, adjusts for calf soreness, and opens the guided player',
  [
    Steps.open('/workout'),
    Steps.see(Steps.heading('Today', 1)),
    Steps.see(Steps.button('Start workout'), { within: 10_000 }),
    Steps.webOnly(Steps.accessible('today screen'), axe),
    Steps.webOnly(Steps.shot('workout-today'), 'visual check of Today screen'),
    Steps.tap(Steps.button('Low energy 15m')),
    Steps.see(
      Steps.text(
        'Earn a short session by completing 3 consecutive scheduled workouts. Try another adjustment or open Gear to check your streak.',
      ),
    ),
    Steps.fill(Steps.field("Adjust today's workout"), 'My calf is sore'),
    Steps.tap(Steps.button('Apply adjustment')),
    Steps.see(Steps.text('My calf is sore'), { within: 10_000 }),
    Steps.webOnly(Steps.shot('workout-adjusted'), 'visual check after calf soreness adjustment'),
    Steps.webOnly(Steps.pauseClock(true), 'start and pause at the same timer tick'),
    Steps.tap(Steps.button('Start workout')),
    Steps.see(Steps.button('Skip step')),
    // Pause the countdown through the player so both themes capture the same instant.
    Steps.tap(Steps.button('Pause')),
    Steps.see(Steps.button('Resume')),
    Steps.webOnly(Steps.pauseClock(false), 'restore real time after the player pauses'),
    Steps.webOnly(Steps.accessible('guided player'), axe),
    Steps.webOnly(Steps.shot('workout-player'), 'visual check of guided 3D mannequin player'),
    Steps.tap(Steps.button('Resume')),
    Steps.see(Steps.button('Pause')),
    Steps.tap(Steps.button('Today')),
    Steps.see(Steps.heading('Today', 1)),
    Steps.tap(Steps.button('Gear & streak')),
    Steps.see(Steps.heading('Gear & streak', 1)),
    Steps.webOnly(Steps.accessible('gear and streak screen'), axe),
    Steps.webOnly(Steps.shot('workout-gear'), 'visual check of household gear and streak screen'),
    Steps.tap(Steps.button('Back to Today')),
    Steps.see(Steps.heading('Today', 1)),
  ],
);
