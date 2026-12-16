# Sign up journey template

Copy this into `features/<feature>/journeys/sign-up.journey.ts`.
The same declaration runs on web and compiles for native. Replace each
placeholder with the project's full UI sequence, selectors and literal inputs.
Set `Contract:` to record, command or load names from `contract.json`.
Keep the outcome names from the [core catalog](../../../../../docs/contributing/journeys/core.md).
These sketches are drafts; follow the setup-verification skill's prerequisites
before claiming execution proof.

```ts
/**
 * sign-up: A visitor makes an account on the free plan from the first screen.
 * State: draft
 * Contract: <name from contract.json>
 * Actor and platform: a visitor with no account, web and native
 * Entry: the first screen, then its Sign up button
 * Prerequisites: the dev servers, and the vendors in test mode
 * Isolation and cleanup: each run makes a new account with a unique address. <how the project deletes it>
 * Core: sign-up
 *
 * | User action | Expected observation | Proof |
 * | --- | --- | --- |
 * | Open the first screen and tap Sign up | The sign-up form shows | visible controls used by following steps |
 * | Fill the form with a unique address and submit | The user is signed in on the first screen after sign-up | `outcome('signed-up')` |
 * | Open the link in the test inbox | The address shows as verified | `outcome('email-verified')` |
 *
 * Failure condition: an address that has an account is refused (`email-taken-refused`), and so is a weak password (`weak-password-refused`).
 * Driver: `mise exec -- bun run journey sign-up`
 * Evidence: the Playwright list output, and a trace and the axe report in `test-results/journeys/` on failure
 * Limits: <what this journey does not prove>
 */
import { journey } from '@repo/journeys/testing/journey';
import { button, field, fill, open, outcome, tap } from '@repo/journeys/testing/steps';

export const coreJourney = journey('a visitor makes an account on the free plan from the first screen', [

  // Sign up through the sign-up screens, from the entry.
  open('/'),
  tap(button('Sign up')),
  fill(field('Email'), '<unused address for this run>'),
  fill(field('Password'), '<a strong test password>'),
  tap(button('Create account')),
  outcome('signed-up', { url: '<the first screen after sign-up>', text: '<its heading>' }),

  // The steps of this journey, from the first screen after sign-up.
  tap(button('<the step that leads to email-verified>')),
  outcome('email-verified', { text: 'Email verified' }),
  // Failure states: sign up again with the same address, then with a weak password.
  tap(button('<the step that leads to email-taken-refused>')),
  outcome('email-taken-refused', { text: '<the whole refusal, such as That email already has an account.>' }),
  tap(button('<the step that leads to weak-password-refused>')),
  outcome('weak-password-refused', { text: 'Use a longer password' }),
]);
```
