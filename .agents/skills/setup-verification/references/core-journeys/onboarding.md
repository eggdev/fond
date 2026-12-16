# Onboarding journey template

Copy this into `features/<feature>/journeys/onboarding.journey.ts`.
The same declaration runs on web and compiles for native. Replace each
placeholder with the project's full UI sequence, selectors and literal inputs.
Set `Contract:` to record, command or load names from `contract.json`.
Keep the outcome names from the [core catalog](../../../../../docs/contributing/journeys/core.md).
These sketches are drafts; follow the setup-verification skill's prerequisites
before claiming execution proof.

```ts
/**
 * onboarding: A new user finishes onboarding and reaches the activation event.
 * State: draft
 * Contract: <name from contract.json>
 * Actor and platform: the new account, just after sign-up, web and native
 * Entry: the first screen after sign-up
 * Prerequisites: the dev servers, and the vendors in test mode
 * Isolation and cleanup: each run makes a new account with a unique address. <how the project deletes it>
 * Core: onboarding
 *
 * | User action | Expected observation | Proof |
 * | --- | --- | --- |
 * | Sign up | The first onboarding step shows | `outcome('signed-up')` |
 * | Leave during a step and come back | The same step shows | `outcome('onboarding-resumed')` |
 * | Finish each step | The activation event happens | `outcome('onboarded')` |
 *
 * Failure condition: an empty field that a step needs is refused (`required-field-refused`).
 * Driver: `mise exec -- bun run journey onboarding`
 * Evidence: the Playwright list output, and a trace and the axe report in `test-results/journeys/` on failure
 * Limits: <what this journey does not prove>
 */
import { journey } from '@repo/journeys/testing/journey';
import { button, field, fill, open, outcome, tap } from '@repo/journeys/testing/steps';

export const coreJourney = journey('a new user finishes onboarding and reaches the activation event', [

  // Sign up through the sign-up screens, from the entry.
  open('/'),
  tap(button('Sign up')),
  fill(field('Email'), '<unused address for this run>'),
  fill(field('Password'), '<a strong test password>'),
  tap(button('Create account')),
  outcome('signed-up', { url: '<the first screen after sign-up>', text: '<its heading>' }),

  // The steps of this journey, from the first screen after sign-up.
  tap(button('<the step that leads to required-field-refused>')),
  outcome('required-field-refused', { text: 'This field is required' }),
  open('/'),
  outcome('onboarding-resumed', { text: 'Step 2' }),
  tap(button('<the step that leads to onboarded>')),
  outcome('onboarded', { text: '<the activation event>' }),
]);
```
