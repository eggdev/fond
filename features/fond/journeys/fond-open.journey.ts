/**
 * fond-open: A user opens the fond screen.
 * State: draft. Replace the goal and the steps with the feature's real user goal.
 * Contract: none (UI only)
 * Actor and platform: the dev actor, web and native
 * Entry: the `/fond` route, until a button or link calls the gate
 * Prerequisites: the dev servers, from `mise exec -- bun run dev`
 * Isolation and cleanup: it writes nothing
 * Budget: 30 s
 *
 * | User action | Expected observation | Proof |
 * | --- | --- | --- |
 * | Open the fond screen | The screen shows its heading, and axe finds no violation | heading assertion, axe check |
 *
 * Driver: `mise exec -- bun run journey fond-open`
 * Limits: it proves only that the screen renders.
 */
import * as Journey from '@repo/journeys/testing/journey';
import * as Steps from '@repo/journeys/testing/steps';

export const fondOpen = Journey.journey('the fond screen opens', [
  Steps.open('/fond'),
  Steps.see(Steps.heading('Pantry', 1)),
  Steps.webOnly(Steps.accessible('fond screen'), 'axe reads a web page'),
]);
